import { describe, expect, test } from "bun:test"
import { createCollector, type CollectorDeps } from "../src/stats/collect"
import { SWAPUSAGE_M, VM_STAT } from "./fixtures"

const GiB = 1024 ** 3
const TEMP_JSON = '{"temp":{"cpu_temp_avg":43.234}}'

function fakeDeps(over: Partial<CollectorDeps> = {}) {
  const state = {
    times: { user: 100, nice: 0, sys: 50, idle: 800, irq: 50 },
    vm: VM_STAT,
    swap: SWAPUSAGE_M,
    temp: TEMP_JSON,
    now: 1000,
    macmonCalls: 0,
  }
  const deps: CollectorDeps = {
    run: async (file) => {
      if (file === "vm_stat") return state.vm
      if (file === "sysctl") return state.swap
      if (file === "macmon") {
        state.macmonCalls++
        return state.temp
      }
      throw new Error(`unexpected ${file}`)
    },
    cpus: () => [{ times: state.times }],
    totalmem: () => 8 * GiB,
    now: () => state.now,
    ...over,
  }
  return { deps, state }
}

describe("createCollector on darwin", () => {
  test("first collect: ram/swap/temp present, cpu rate still unknown", async () => {
    const stats = await createCollector(fakeDeps().deps).collect()
    expect(Object.keys(stats).sort()).toEqual(["cpu", "ram", "swap", "tempC"])
    expect(stats.cpu?.percent ?? null).toBeNull()
    expect(stats.ram?.percent).toBeCloseTo(((170000 * 16384) / (8 * GiB)) * 100, 10)
    expect(stats.swap?.percent).toBeCloseTo((1080.25 / 2048) * 100, 10)
    expect(stats.tempC).toBeCloseTo(43.234, 10)
  })

  test("second collect derives cpu percent from deltas", async () => {
    const { deps, state } = fakeDeps()
    const c = createCollector(deps)
    await c.collect()
    state.times = { user: 150, nice: 0, sys: 50, idle: 825, irq: 75 } // Δidle 25, Δtotal 100
    expect((await c.collect()).cpu?.percent).toBeCloseTo(75, 10)
  })

  test("failing vm_stat leaves swap and temperature intact", async () => {
    const { deps, state } = fakeDeps()
    state.vm = "junk"
    const stats = await createCollector(deps).collect()
    expect(stats.ram).toBeNull()
    expect(stats.swap).not.toBeNull()
    expect(stats.tempC).not.toBeNull()
  })

  test("failing sysctl leaves ram intact", async () => {
    const { deps } = fakeDeps()
    const run = deps.run
    deps.run = async (f, a, s) => {
      if (f === "sysctl") throw new Error("x")
      return run(f, a, s)
    }
    const stats = await createCollector(deps).collect()
    expect(stats.swap).toBeNull()
    expect(stats.ram).not.toBeNull()
  })

  test("missing or failing macmon leaves temperature null, other metrics intact", async () => {
    const { deps } = fakeDeps()
    const run = deps.run
    deps.run = async (f, a, s) => {
      if (f === "macmon") throw Object.assign(new Error("ENOENT"), { code: "ENOENT" })
      return run(f, a, s)
    }
    const stats = await createCollector(deps).collect()
    expect(stats.tempC).toBeNull()
    expect(stats.ram).not.toBeNull()
    expect(stats.swap).not.toBeNull()
  })

  test("malformed macmon output is just an unknown temperature", async () => {
    const { deps, state } = fakeDeps()
    state.temp = "junk"
    expect((await createCollector(deps).collect()).tempC).toBeNull()
  })

  test("temperature is cached for 10 s and refreshed after", async () => {
    const { deps, state } = fakeDeps()
    const c = createCollector(deps)
    await c.collect()
    expect(state.macmonCalls).toBe(1)
    state.now += 9_999
    await c.collect()
    expect(state.macmonCalls).toBe(1)
    state.now += 1
    await c.collect()
    expect(state.macmonCalls).toBe(2)
  })

  test("malformed output nulls the metric instead of throwing", async () => {
    const { deps, state } = fakeDeps()
    state.vm = "junk"
    state.swap = "junk"
    const stats = await createCollector(deps).collect()
    expect(stats.cpu).not.toBeNull()
    expect(stats.ram).toBeNull()
    expect(stats.swap).toBeNull()
  })

  test("never throws even if every dependency rejects", async () => {
    const fail = async () => {
      throw new Error("nope")
    }
    const stats = await createCollector({ run: fail, cpus: () => { throw new Error("nope") } }).collect()
    expect([stats.cpu, stats.ram, stats.swap, stats.tempC]).toEqual([null, null, null, null])
  })

  test("collector instances do not share state", async () => {
    const a = fakeDeps()
    const b = fakeDeps()
    const ca = createCollector(a.deps)
    const cb = createCollector(b.deps)
    await ca.collect()
    a.state.times = { user: 150, nice: 0, sys: 50, idle: 825, irq: 75 }
    expect((await ca.collect()).cpu?.percent).toBeCloseTo(75, 10)
    // cb has never collected: its first sample must still be unknown
    b.state.times = { user: 150, nice: 0, sys: 50, idle: 825, irq: 75 }
    expect((await cb.collect()).cpu?.percent ?? null).toBeNull()
  })
})
