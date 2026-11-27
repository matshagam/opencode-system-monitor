import { describe, expect, test } from "bun:test"
import { cpuPercent } from "../src/stats/parse"

describe("cpuPercent", () => {
  test("computes busy share between two samples", () => {
    expect(cpuPercent({ idle: 850, total: 1000 }, { idle: 900, total: 1100 })).toBeCloseTo(50, 10)
  })

  test("null when either sample is null", () => {
    expect(cpuPercent(null, { idle: 1, total: 2 })).toBeNull()
    expect(cpuPercent({ idle: 1, total: 2 }, null)).toBeNull()
  })

  test("null when total did not advance or went backwards", () => {
    expect(cpuPercent({ idle: 1, total: 10 }, { idle: 1, total: 10 })).toBeNull()
    expect(cpuPercent({ idle: 5, total: 10 }, { idle: 1, total: 4 })).toBeNull()
  })

  test("0% when everything is idle, 100% when nothing is idle", () => {
    expect(cpuPercent({ idle: 0, total: 1 }, { idle: 100, total: 101 })).toBeCloseTo(0, 10)
    expect(cpuPercent({ idle: 5, total: 10 }, { idle: 5, total: 110 })).toBeCloseTo(100, 10)
  })
})
