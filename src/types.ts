import type { RGBA } from "@opentui/core"

/** Anything exposing `toInts()`, as RGBA does; accepted by color math. */
export type ThemeColor = Pick<RGBA, "toInts">
/** A theme color or a "#rrggbb" string. */
export type Color = RGBA | string

export interface Palette {
  base: Color
  muted: Color
  border: Color
  success: Color
  warning: Color
  yellow: Color
  error: Color
  purple: Color
  pink: Color
}

export interface CpuStats {
  percent: number | null
}
export interface RamStats {
  percent: number
  usedGiB: number
  totalGiB: number
}
export interface SwapStats {
  percent: number
  usedGiB: number
  totalGiB: number
}
export interface GpuStats {
  util: number
  temp: number | null
  vramPercent: number
  vramUsedGiB: number
  vramTotalGiB: number
  name: string
}
/** `null` means nvidia-smi is not installed. */
export type GpuResult = GpuStats | { error: string } | null
export interface SystemStats {
  cpu: CpuStats | null
  ram: RamStats | null
  gpu: GpuResult
  swap: SwapStats | null
}

export type MetricKind = "cpu" | "ram" | "gpu" | "vram" | "swap"

export interface Segment {
  text: string
  fg: Color
  bold?: boolean
}

/** Bar of a cell: a percentage-width block over a full-width track. */
export interface CellBar {
  /** Rounded 0–100, or null when the metric is unknown (track only). */
  percent: number | null
  accent: Color
  track: Color
}

/** Secondary line under the bar: word on the left, value on the right. */
export interface CellDetail {
  left: Segment
  right: Segment
}

/** A cell has no fixed width: flexGrow sizes it and the text rows spread with space-between. */
export interface Cell {
  label: Segment
  value: Segment
  bar: CellBar
  detail: CellDetail | null
}
