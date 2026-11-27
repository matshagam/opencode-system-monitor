import { cpus, totalmem } from "node:os"
import type { CpuStats, SystemStats } from "../types"
import { readCpuTemp } from "./macmon"
import { cpuPercent } from "./parse"
import type { CpuTimes } from "./parse"
import { runCommand } from "./run"
import { darwinSource } from "./sources/darwin"
import type { CollectorDeps, MemoryStats } from "./sources/types"

export type { CollectorDeps } from "./sources/types"

const RUN_TIMEOUT_MS = 3000
const RUN_MAX_BYTES = 64 * 1024
// macmon spawns a process per probe; temperature moves slowly, so refresh it less often than the card.
const TEMP_TTL_MS = 10_000

const defaultDeps: CollectorDeps = {
  run: (file, args, signal) => runCommand(file, args, { timeoutMs: RUN_TIMEOUT_MS, maxBytes: RUN_MAX_BYTES, signal }),
  cpus: cpus,
  totalmem,
  now: Date.now,
}

const settled = <T>(r: PromiseSettledResult<T | null>): T | null => (r.status === "fulfilled" ? r.value : null)

/** Creates a stats collector; CPU deltas and the temperature cache are kept inside the instance. */
export function createCollector(overrides: Partial<CollectorDeps> = {}): { collect(signal?: AbortSignal): Promise<SystemStats> } {
  const deps: CollectorDeps = { ...defaultDeps, ...overrides }
  const source = darwinSource(deps)
  let prevCpu: CpuTimes | null = null
  let tempC: number | null = null
  let tempAt = Number.NEGATIVE_INFINITY

  const cpu = async (): Promise<CpuStats | null> => {
    const next = await source.cpuTimes()
    const prev = prevCpu
    prevCpu = next
    return next ? { percent: cpuPercent(prev, next) } : null
  }

  const temperature = async (signal?: AbortSignal): Promise<number | null> => {
    const at = deps.now()
    if (at - tempAt < TEMP_TTL_MS) return tempC
    tempAt = at
    tempC = await readCpuTemp(deps.run, signal)
    return tempC
  }

  return {
    async collect(signal) {
      const [c, m, t] = await Promise.allSettled([cpu(), source.memory(signal), temperature(signal)])
      const mem: MemoryStats | null = m.status === "fulfilled" ? m.value : null
      return {
        cpu: settled(c),
        tempC: settled(t),
        ram: mem?.ram ?? null,
        swap: mem?.swap ?? null,
      }
    },
  }
}
