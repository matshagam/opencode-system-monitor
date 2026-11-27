import { describe, expect, test } from "bun:test"
import { cpuTimesFromCpus, parseSwapUsage, parseVmStat } from "../src/stats/parse-os"
import { SWAPUSAGE_G, SWAPUSAGE_M, VM_STAT } from "./fixtures"

const GiB = 1024 ** 3
const core = (user: number, nice: number, sys: number, idle: number, irq: number) => ({ times: { user, nice, sys, idle, irq } })

describe("cpuTimesFromCpus", () => {
  test("sums across cores", () => {
    expect(cpuTimesFromCpus([core(1, 2, 3, 4, 5), core(10, 20, 30, 40, 50)])).toEqual({ idle: 44, total: 165 })
  })
  test("empty list -> null", () => {
    expect(cpuTimesFromCpus([])).toBeNull()
  })
})

describe("parseVmStat", () => {
  test("Apple Silicon 16 KiB pages", () => {
    const total = 8 * GiB
    const r = parseVmStat(VM_STAT, total)!
    const used = 170000 * 16384
    expect(r.usedGiB).toBeCloseTo(used / GiB, 10)
    expect(r.totalGiB).toBeCloseTo(8, 10)
    expect(r.percent).toBeCloseTo((used / total) * 100, 10)
  })
  test("defaults to 4096-byte pages without a header", () => {
    const body = VM_STAT.split("\n").slice(1).join("\n")
    expect(parseVmStat(body, 8 * GiB)!.usedGiB).toBeCloseTo((170000 * 4096) / GiB, 10)
  })
  test("used is clamped to total", () => {
    expect(parseVmStat(VM_STAT, 1024)!.percent).toBeCloseTo(100, 10)
  })
  test("missing required line -> null", () => {
    expect(parseVmStat(VM_STAT.replace(/Pages wired down.*\n/, ""), 8 * GiB)).toBeNull()
    expect(parseVmStat(VM_STAT.replace(/Pages occupied by compressor.*\n/, ""), 8 * GiB)).toBeNull()
  })
  test("total <= 0 or garbage -> null", () => {
    expect(parseVmStat(VM_STAT, 0)).toBeNull()
    expect(parseVmStat("garbage", 8 * GiB)).toBeNull()
    expect(parseVmStat("", 8 * GiB)).toBeNull()
  })
})

describe("parseSwapUsage", () => {
  test("megabytes", () => {
    const s = parseSwapUsage(SWAPUSAGE_M)!
    expect(s.totalGiB).toBeCloseTo(2, 10)
    expect(s.usedGiB).toBeCloseTo(1080.25 / 1024, 10)
    expect(s.percent).toBeCloseTo((1080.25 / 2048) * 100, 10)
  })
  test("gigabytes", () => {
    const s = parseSwapUsage(SWAPUSAGE_G)!
    expect(s).toEqual({ percent: 25, usedGiB: 1, totalGiB: 4 })
  })
  test("kilobytes use base 1024", () => {
    const s = parseSwapUsage("total = 1048576.00K  used = 524288.00K  free = 524288.00K")!
    expect(s.totalGiB).toBeCloseTo(1, 10)
    expect(s.percent).toBeCloseTo(50, 10)
  })
  test("zero total -> null", () => {
    expect(parseSwapUsage("total = 0.00M  used = 0.00M  free = 0.00M  (encrypted)")).toBeNull()
  })
  test("garbage -> null", () => {
    expect(parseSwapUsage("")).toBeNull()
    expect(parseSwapUsage("sysctl: unknown oid")).toBeNull()
  })
})
