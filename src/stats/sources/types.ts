import type { RamStats, SwapStats } from "../../types"
import type { CpuTimes } from "../parse"

export interface CollectorDeps {
  run(file: string, args: readonly string[], signal?: AbortSignal): Promise<string>
  cpus(): ReadonlyArray<{ times: { user: number; nice: number; sys: number; idle: number; irq: number } }>
  totalmem(): number
  now(): number
}

export interface MemoryStats {
  ram: RamStats | null
  swap: SwapStats | null
}

/** Platform-specific metric sources; each method may reject, the collector maps that to null. */
export interface StatsSource {
  cpuTimes(): Promise<CpuTimes | null>
  memory(signal?: AbortSignal): Promise<MemoryStats>
}
