import { USAGE_HIGH, usageColor } from "./scale"
import type { Cell, Color, Palette, RamStats, Segment, SystemStats } from "./types"

export const CELL_GAP = 1

const MISSING = "—"

const known = (n: number | null | undefined): n is number => n != null && Number.isFinite(n)
const clamp = (p: number): number => Math.max(0, Math.min(100, p))
const seg = (text: string, fg: Color, bold = false): Segment => ({ text, fg, bold })

export interface DetailParts {
  word: string
  value: string
}

/** Free memory under the bar: one decimal, but a trailing ".0" is dropped (18.0 -> 18, 10.2 -> 10.2). */
export function freeParts(mem: Pick<RamStats, "usedGiB" | "totalGiB"> | null | undefined): DetailParts | null {
  if (!mem || !known(mem.usedGiB) || !known(mem.totalGiB) || mem.totalGiB <= 0) return null
  const free = Math.max(0, mem.totalGiB - mem.usedGiB)
  const tenths = free.toFixed(1)
  return { word: "free", value: `${tenths.endsWith(".0") ? free.toFixed(0) : tenths}G` }
}

/** CPU temperature under the bar, formatted like the free line: 45.0 -> 45°, 43.24 -> 43.2°. */
export function tempParts(celsius: number | null | undefined): DetailParts | null {
  if (!known(celsius)) return null
  const tenths = celsius.toFixed(1)
  return { word: "temp", value: `${tenths.endsWith(".0") ? celsius.toFixed(0) : tenths}°` }
}

const percentValue = (colors: Palette, percent: number | null, accent: Color): Segment =>
  known(percent)
    ? seg(`${Math.round(clamp(percent))}%`, clamp(percent) >= USAGE_HIGH ? accent : colors.base, true)
    : seg(MISSING, colors.muted)

/**
 * A cell carries no fixed width: flexGrow sizes it, so the bar is a percentage-width block and the
 * label/value and detail rows are spread by `justifyContent` instead of padding with spaces.
 */
function usageCell(colors: Palette, label: string, percent: number | null, detail: DetailParts | null): Cell {
  const accent = known(percent) ? usageColor(colors, clamp(percent)) : colors.muted
  return {
    label: seg(label, colors.muted),
    value: percentValue(colors, percent, accent),
    bar: {
      percent: known(percent) ? Math.round(clamp(percent)) : null,
      accent,
      track: colors.border,
    },
    detail: detail
      ? {
          left: seg(detail.word, colors.muted),
          right: seg(detail.value, colors.muted),
        }
      : null,
  }
}

/** Grid rows: CPU (with temperature), RAM and SWAP (with free memory) share the single row. */
export function gridRows(colors: Palette, stats: SystemStats): Cell[][] {
  const row = [
    usageCell(colors, "CPU", stats.cpu?.percent ?? null, tempParts(stats.tempC)),
    usageCell(colors, "RAM", stats.ram?.percent ?? null, freeParts(stats.ram)),
    usageCell(colors, "SWAP", stats.swap?.percent ?? null, freeParts(stats.swap)),
  ]
  return [row]
}
