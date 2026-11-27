import { USAGE_HIGH, tempColor, usageColor } from "./scale"
import type { Cell, Color, GpuStats, MetricKind, Palette, RamStats, Segment, SystemStats } from "./types"

export const CELL_GAP = 1

const MISSING = "—"

const known = (n: number | null | undefined): n is number => n != null && Number.isFinite(n)
const clamp = (p: number): number => Math.max(0, Math.min(100, p))
const seg = (text: string, fg: Color, bold = false): Segment => ({ text, fg, bold })

/** Free memory under the bar: one decimal, but a trailing ".0" is dropped (18.0 -> 18, 10.2 -> 10.2). */
export function freeParts(mem: Pick<RamStats, "usedGiB" | "totalGiB"> | null | undefined): { word: string; value: string } | null {
  if (!mem || !known(mem.usedGiB) || !known(mem.totalGiB) || mem.totalGiB <= 0) return null
  const free = Math.max(0, mem.totalGiB - mem.usedGiB)
  const tenths = free.toFixed(1)
  return { word: "free", value: `${tenths.endsWith(".0") ? free.toFixed(0) : tenths}G` }
}

const percentValue = (colors: Palette, percent: number | null, accent: Color): Segment =>
  known(percent)
    ? seg(`${Math.round(clamp(percent))}%`, clamp(percent) >= USAGE_HIGH ? accent : colors.base, true)
    : seg(MISSING, colors.muted)

/**
 * A cell carries no fixed width: flexGrow sizes it, so the bar is a percentage-width block and the
 * label/value and free rows are spread by `justifyContent` instead of padding with spaces.
 */
function usageCell(
  colors: Palette,
  label: string,
  kind: MetricKind,
  percent: number | null,
  mem?: Pick<RamStats, "usedGiB" | "totalGiB"> | null,
): Cell {
  const accent = known(percent) ? usageColor(colors, kind, clamp(percent)) : colors.muted
  const free = freeParts(mem)
  return {
    label: seg(label, colors.muted),
    value: percentValue(colors, percent, accent),
    bar: {
      percent: known(percent) ? Math.round(clamp(percent)) : null,
      accent,
      track: colors.border,
    },
    detail: free
      ? {
          left: seg(free.word, colors.muted),
          right: seg(free.value, colors.muted),
        }
      : null,
  }
}

const gpuOf = (stats: SystemStats): GpuStats | null => (stats.gpu && "util" in stats.gpu ? stats.gpu : null)

/** Grid rows: [CPU, RAM, SWAP] and [GPU, VRAM] when a GPU is present. */
export function gridRows(colors: Palette, stats: SystemStats): Cell[][] {
  const first = [
    usageCell(colors, "CPU", "cpu", stats.cpu?.percent ?? null),
    usageCell(colors, "RAM", "ram", stats.ram?.percent ?? null, stats.ram),
    usageCell(colors, "SWAP", "swap", stats.swap?.percent ?? null, stats.swap),
  ]
  const gpu = gpuOf(stats)
  const second = stats.gpu
    ? [usageCell(colors, "GPU", "gpu", gpu?.util ?? null), usageCell(colors, "VRAM", "vram", gpu?.vramPercent ?? null)]
    : []
  return [first, second].filter((row) => row.length > 0)
}

/** Title pieces: the label stays in the base text color, only the GPU temperature follows tempColor. */
export function titleSegments(colors: Palette, stats: SystemStats): Segment[] {
  const temp = gpuOf(stats)?.temp
  if (!known(temp)) return [seg(" System ", colors.base)]
  return [
    seg(" System ·", colors.base),
    seg(` ${Math.round(temp)}°`, tempColor(colors, temp)),
    seg(" ", colors.base),
  ]
}
