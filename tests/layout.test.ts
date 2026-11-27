import { describe, expect, test } from "bun:test"
import { CELL_GAP, freeParts, gridRows, titleSegments } from "../src/layout"
import { tempColor, usageColor } from "../src/scale"
import type { Segment, SystemStats } from "../src/types"
import { colors as c, fullStats } from "./fixtures"

const withGpu = (gpu: SystemStats["gpu"]): SystemStats => ({ ...fullStats, gpu })

describe("constants", () => {
  test("cells are separated by a single column", () => {
    expect(CELL_GAP).toBe(1)
  })
})

describe("freeParts", () => {
  test("subtracts used from total and keeps one decimal", () => {
    expect(freeParts({ usedGiB: 7.8, totalGiB: 18 })).toEqual({ word: "free", value: "10.2G" })
  })

  test("a trailing .0 is dropped", () => {
    expect(freeParts({ usedGiB: 8.9, totalGiB: 15.9 })).toEqual({ word: "free", value: "7G" })
    expect(freeParts({ usedGiB: 18, totalGiB: 18 })).toEqual({ word: "free", value: "0G" })
  })

  test("never reports a negative free value", () => {
    expect(freeParts({ usedGiB: 20, totalGiB: 18 })).toEqual({ word: "free", value: "0G" })
  })

  test("null when the total is unusable or missing", () => {
    expect(freeParts(null)).toBeNull()
    expect(freeParts(undefined)).toBeNull()
    expect(freeParts({ usedGiB: 1, totalGiB: 0 })).toBeNull()
  })
})

describe("gridRows", () => {
  test("first row is CPU/RAM/SWAP, second is GPU/VRAM", () => {
    const rows = gridRows(c, fullStats)
    expect(rows.map((row) => row.map((cell) => cell.label.text))).toEqual([
      ["CPU", "RAM", "SWAP"],
      ["GPU", "VRAM"],
    ])
  })

  test("values are rounded percentages, clamped to 0–100", () => {
    const rounded = gridRows(c, { ...fullStats, cpu: { percent: 30.6 } })
    expect(rounded[0]![0]!.bar.percent).toBe(31)
    expect(rounded[0]![0]!.value.text).toBe("31%")
    const clamped = gridRows(c, { ...fullStats, cpu: { percent: 250 } })
    expect(clamped[0]![0]!.bar.percent).toBe(100)
    expect(clamped[0]![0]!.value.text).toBe("100%")
  })

  test("bar accent follows the usage scale, the track is the border color", () => {
    const rows = gridRows(c, fullStats)
    expect(rows[0]![0]!.bar.accent).toBe(usageColor(c, "cpu", 30))
    expect(rows[0]![1]!.bar.accent).toBe(usageColor(c, "ram", 56))
    expect(rows[0]![2]!.bar.accent).toBe(usageColor(c, "swap", 12.5))
    expect(rows[1]![0]!.bar.accent).toBe(usageColor(c, "gpu", 89))
    expect(rows[1]![1]!.bar.accent).toBe(usageColor(c, "vram", 58))
    for (const cell of rows.flat()) expect(cell.bar.track).toBe(c.border)
  })

  test("the free line sits under RAM and SWAP only", () => {
    const rows = gridRows(c, fullStats)
    expect(rows[0]![0]!.detail).toBeNull()
    expect(rows[0]![1]!.detail?.left.text).toBe("free")
    expect(rows[0]![1]!.detail?.right.text).toBe("7G")
    expect(rows[0]![2]!.detail?.right.text).toBe("7G")
    expect(rows[0]![1]!.detail?.left.fg).toBe(c.muted)
  })
})

describe("gridRows degraded inputs", () => {
  test("no gpu drops the second row entirely", () => {
    const rows = gridRows(c, withGpu(null))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveLength(3)
  })

  test("gpu error keeps GPU/VRAM cells with an em dash and an unfilled bar", () => {
    const rows = gridRows(c, withGpu({ error: "driver" }))
    expect(rows[1]!.map((cell) => cell.value.text)).toEqual(["—", "—"])
    expect(rows[1]![0]!.bar.percent).toBeNull()
    expect(rows[1]![0]!.bar.accent).toBe(c.muted)
  })

  test("unknown cpu and swap show an em dash and no free line", () => {
    const rows = gridRows(c, { ...fullStats, cpu: null, swap: null })
    expect(rows[0]![0]!.value.text).toBe("—")
    expect(rows[0]![0]!.bar.percent).toBeNull()
    expect(rows[0]![2]!.value.text).toBe("—")
    expect(rows[0]![2]!.detail).toBeNull()
  })
})

describe("titleSegments", () => {
  const text = (segs: Segment[]) => segs.map((s) => s.text).join("")
  const withTemp = (temp: number | null) => withGpu({ ...(fullStats.gpu as object), temp } as SystemStats["gpu"])

  test("shows the rounded GPU temperature when known", () => {
    expect(text(titleSegments(c, fullStats))).toBe(" System · 62° ")
    expect(text(titleSegments(c, withTemp(61.6)))).toBe(" System · 62° ")
  })

  test("plain base-colored title for gpu null, error, or unknown temperature", () => {
    for (const stats of [withGpu(null), withGpu({ error: "x" }), withTemp(null)]) {
      expect(titleSegments(c, stats)).toEqual([{ text: " System ", fg: c.base, bold: false }])
    }
  })

  test("only the temperature follows tempColor; the label stays base", () => {
    const segs = titleSegments(c, fullStats)
    expect(segs.filter((s) => s.fg === tempColor(c, 62)).map((s) => s.text)).toEqual([" 62°"])
    expect(segs.filter((s) => s.fg !== tempColor(c, 62)).every((s) => s.fg === c.base)).toBe(true)
  })

  test("cool temperatures are green, hot ones red", () => {
    expect(titleSegments(c, withTemp(40))[1]!.fg).toBe(c.success)
    expect(titleSegments(c, withTemp(90))[1]!.fg).toBe(c.error)
  })
})
