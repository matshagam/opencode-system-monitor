import { describe, expect, test } from "bun:test"
import { CELL_GAP, freeParts, gridRows, tempParts } from "../src/layout"
import { usageColor } from "../src/scale"
import { colors as c, fullStats } from "./fixtures"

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

describe("tempParts", () => {
  test("formats one decimal like the free line", () => {
    expect(tempParts(43.234)).toEqual({ word: "temp", value: "43.2°" })
    expect(tempParts(40.888)).toEqual({ word: "temp", value: "40.9°" })
  })

  test("a trailing .0 is dropped", () => {
    expect(tempParts(45)).toEqual({ word: "temp", value: "45°" })
    expect(tempParts(45.0)).toEqual({ word: "temp", value: "45°" })
  })

  test("null when the temperature is unknown", () => {
    expect(tempParts(null)).toBeNull()
    expect(tempParts(undefined)).toBeNull()
    expect(tempParts(Number.NaN)).toBeNull()
    expect(tempParts(Number.POSITIVE_INFINITY)).toBeNull()
  })
})

describe("gridRows", () => {
  test("the single row is CPU/RAM/SWAP", () => {
    const rows = gridRows(c, fullStats)
    expect(rows.map((row) => row.map((cell) => cell.label.text))).toEqual([["CPU", "RAM", "SWAP"]])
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
    expect(rows[0]![0]!.bar.accent).toBe(usageColor(c, 30))
    expect(rows[0]![1]!.bar.accent).toBe(usageColor(c, 56))
    expect(rows[0]![2]!.bar.accent).toBe(usageColor(c, 12.5))
    for (const cell of rows.flat()) expect(cell.bar.track).toBe(c.border)
  })

  test("details: temp under CPU, free under RAM and SWAP", () => {
    const rows = gridRows(c, fullStats)
    expect(rows[0]![0]!.detail?.left.text).toBe("temp")
    expect(rows[0]![0]!.detail?.right.text).toBe("43.2°")
    expect(rows[0]![1]!.detail?.left.text).toBe("free")
    expect(rows[0]![1]!.detail?.right.text).toBe("7G")
    expect(rows[0]![2]!.detail?.right.text).toBe("7G")
    expect(rows[0]![1]!.detail?.left.fg).toBe(c.muted)
  })
})

describe("gridRows degraded inputs", () => {
  test("unknown cpu and swap show an em dash and no free line", () => {
    const rows = gridRows(c, { ...fullStats, cpu: null, swap: null })
    expect(rows[0]![0]!.value.text).toBe("—")
    expect(rows[0]![0]!.bar.percent).toBeNull()
    expect(rows[0]![2]!.value.text).toBe("—")
    expect(rows[0]![2]!.detail).toBeNull()
  })

  test("unknown ram keeps its cell without a free line", () => {
    const rows = gridRows(c, { ...fullStats, ram: null })
    expect(rows[0]![1]!.value.text).toBe("—")
    expect(rows[0]![1]!.bar.percent).toBeNull()
    expect(rows[0]![1]!.detail).toBeNull()
  })

  test("unknown temperature leaves the CPU cell without a detail line", () => {
    const rows = gridRows(c, { ...fullStats, tempC: null })
    expect(rows[0]![0]!.value.text).toBe("30%")
    expect(rows[0]![0]!.detail).toBeNull()
  })
})
