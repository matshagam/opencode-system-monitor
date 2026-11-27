import type { CollectorDeps } from "./sources/types"

export const MACMON_ARGS = ["pipe", "-s", "1", "-i", "0"] as const

/** Reads `temp.cpu_temp_avg` from the one-line `macmon pipe` JSON. */
export function parseMacmonTemp(stdout: string): number | null {
  const line = stdout
    .trim()
    .split("\n")
    .filter((entry) => entry.trim().startsWith("{"))
    .pop()
  if (!line) return null
  try {
    const value = (JSON.parse(line) as { temp?: { cpu_temp_avg?: unknown } }).temp?.cpu_temp_avg
    return typeof value === "number" && Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

/** Optional macOS temperature probe; any failure (missing macmon, bad output) is just "unknown". */
export async function readCpuTemp(
  run: CollectorDeps["run"],
  signal?: AbortSignal,
): Promise<number | null> {
  try {
    return parseMacmonTemp(await run("macmon", MACMON_ARGS, signal))
  } catch {
    return null
  }
}
