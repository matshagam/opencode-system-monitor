import { describe, expect, test } from "bun:test"
import { USAGE_CRIT, USAGE_HIGH, USAGE_WARN, lerp, usageColor } from "../src/scale"
import { colors as c } from "./fixtures"

const theme = (hex: string) => {
  const ints = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
  return { toInts: (): [number, number, number, number] => [...ints, 255] }
}

describe("constants", () => {
  test("thresholds", () => {
    expect([USAGE_HIGH, USAGE_WARN, USAGE_CRIT]).toEqual([65, 80, 92])
  })
})

describe("lerp", () => {
  test("endpoints and midpoint with hex strings", () => {
    expect(lerp("#000000", "#ffffff", 0)).toBe("#000000")
    expect(lerp("#000000", "#ffffff", 1)).toBe("#ffffff")
    expect(lerp("#000000", "#ffffff", 0.5)).toBe("#808080")
  })

  test("accepts toInts() colors and mixes them with hex", () => {
    expect(lerp(theme("#ff0000"), theme("#0000ff"), 1)).toBe("#0000ff")
    expect(lerp(theme("#000000"), "#ffffff", 0.5)).toBe("#808080")
  })

  test("clamps t to [0, 1]", () => {
    expect(lerp("#102030", "#405060", -5)).toBe("#102030")
    expect(lerp("#102030", "#405060", 7)).toBe("#405060")
  })

  test("output is lowercase and zero-padded", () => {
    expect(lerp("#FF00AA", "#FF00AA", 0.3)).toBe("#ff00aa")
    expect(lerp("#000000", "#000000", 0.5)).toBe("#000000")
  })
})

describe("usageColor below the high threshold", () => {
  test("success → yellow", () => {
    expect(usageColor(c, 0)).toBe(c.success)
    expect(usageColor(c, 30)).toBe(lerp(c.success, c.yellow, 30 / 65))
    expect(usageColor(c, 64)).toBe(lerp(c.success, c.yellow, 64 / 65))
  })

  test("RAM at 56% is a green→yellow blend, not warning-ish", () => {
    const got = usageColor(c, 56)
    expect(got).toBe(lerp(c.success, c.yellow, 56 / 65))
    expect(got).not.toBe(c.warning)
    expect(got).not.toBe(c.yellow)
  })
})

describe("usageColor at and above the high threshold", () => {
  test("65 is exactly yellow", () => {
    expect(usageColor(c, 65)).toBe(c.yellow)
  })

  test("interpolates yellow → warning between 65 and 80", () => {
    expect(usageColor(c, 72)).toBe(lerp(c.yellow, c.warning, 7 / 15))
  })

  test("80 is exactly warning", () => {
    expect(usageColor(c, 80)).toBe(c.warning)
  })

  test("interpolates warning → error between 80 and 92", () => {
    expect(usageColor(c, 86)).toBe(lerp(c.warning, c.error, 6 / 12))
  })

  test("92 and above clamp to error", () => {
    expect(usageColor(c, 92)).toBe(c.error)
    expect(usageColor(c, 100)).toBe(c.error)
  })

  test("values just under 65 are not yet yellow", () => {
    expect(usageColor(c, 60)).not.toBe(c.yellow)
  })
})
