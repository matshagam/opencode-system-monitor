export interface CpuTimes {
  idle: number
  total: number
}

export function cpuPercent(prev: CpuTimes | null, next: CpuTimes | null): number | null {
  if (!prev || !next) return null
  const dTotal = next.total - prev.total
  if (dTotal <= 0) return null
  return (1 - (next.idle - prev.idle) / dTotal) * 100
}
