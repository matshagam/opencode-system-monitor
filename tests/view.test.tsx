import { afterEach, describe, expect, test } from "bun:test"
import { createSignal } from "solid-js"
import { testRender } from "@opentui/solid"
import { MonitorView } from "../src/view"
import type { SystemStats } from "../src/types"
import { lerp, tempColor } from "../src/scale"
import { colors, fullStats } from "./fixtures"

const theme = {
  border: { base: colors.border },
  text: {
    base: colors.base,
    muted: colors.muted,
    feedback: { success: { base: colors.success }, warning: { base: colors.warning }, error: { base: colors.error } },
  },
  syntax: { type: colors.yellow, keyword: colors.purple },
}

// The card fills its container: 3 cells + 2 gaps inside 2 padding and 2 border columns.
const CARD_WIDTH = 35

type Setup = Awaited<ReturnType<typeof testRender>>
let setup: Setup | undefined

async function frame(stats: SystemStats): Promise<{ setup: Setup; lines: string[] }> {
  const [signal] = createSignal(stats)
  setup = await testRender(
    () => (
      <box width={CARD_WIDTH}>
        <MonitorView theme={theme} stats={signal} />
      </box>
    ),
    { width: 40, height: 12 },
  )
  await setup.renderOnce()
  // The title overlay uses no-break spaces so it masks the border line; compare as plain spaces.
  return { setup, lines: setup.captureCharFrame().replaceAll("\u00a0", " ").split("\n") }
}

const bottom = (lines: string[]): number => lines.findIndex((l) => l.trimEnd().startsWith("╰"))

afterEach(() => {
  setup?.renderer.destroy()
  setup = undefined
})

describe("MonitorView", () => {
  test("title shares the top border row of a card as wide as its container", async () => {
    const { lines } = await frame(fullStats)
    const top = lines[0]!.trimEnd()
    expect(top.startsWith("╭─ System · 62° ─")).toBe(true)
    expect(top.endsWith("╮")).toBe(true)
    expect([...top]).toHaveLength(CARD_WIDTH)
    const last = bottom(lines)
    expect(last).toBeGreaterThan(1)
    expect([...lines[last]!.trimEnd()]).toHaveLength(CARD_WIDTH)
  })

  test("every content row spans the full card width", async () => {
    const { lines } = await frame(fullStats)
    const last = bottom(lines)
    for (const line of lines.slice(1, last)) {
      const row = line.trimEnd()
      expect(row.startsWith("│")).toBe(true)
      expect(row.endsWith("│")).toBe(true)
      expect([...row]).toHaveLength(CARD_WIDTH)
    }
  })

  test("title without GPU temperature has no temperature part", async () => {
    const { lines } = await frame({ ...fullStats, gpu: null })
    expect(lines[0]!.startsWith("╭─ System ─")).toBe(true)
  })

  test("label is base-colored, temperature follows tempColor, border keeps its color", async () => {
    const { setup } = await frame(fullStats)
    const spans = setup.captureSpans().lines[0]!.spans
    const fg = (text: string) => {
      const [r, g, b] = spans.find((sp) => sp.text.includes(text))?.fg.toInts() ?? []
      return `#${[r, g, b].map((n) => (n ?? 0).toString(16).padStart(2, "0")).join("")}`
    }
    const norm = (color: Parameters<typeof lerp>[0]) => lerp(color, color, 0)
    expect(fg("System")).toBe(norm(colors.base))
    expect(fg("62°")).toBe(norm(tempColor(colors, 62)))
    expect(fg("╭")).toBe(norm(colors.border))
  })
})
