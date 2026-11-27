import type { Color, Palette } from "./types"

// The theme is an external object; the tokens below are narrowed structurally instead of via `any`.
interface Theme {
  border: { base: Color }
  text: {
    base: Color
    muted: Color
    feedback: Record<"success" | "warning" | "error", { base: Color }>
  }
  syntax: { type: Color }
}

/** Palette from the active theme tokens; no fixed colors. */
export function palette(theme: unknown): Palette {
  const t = theme as Theme
  return {
    base: t.text.base,
    muted: t.text.muted,
    border: t.border.base,
    success: t.text.feedback.success.base,
    warning: t.text.feedback.warning.base,
    yellow: t.syntax.type,
    error: t.text.feedback.error.base,
  }
}
