import { afterEach, describe, expect, test } from "bun:test"
import { createSignal } from "solid-js"
import { testRender } from "@opentui/solid"
import { MonitorView } from "../src/view"
import type { SystemStats } from "../src/types"
import { colors, fullStats } from "./fixtures"

const theme = {
  border: { base: colors.border },
  text: {
    base: colors.base,
    muted: colors.muted,
    feedback: { success: { base: colors.success }, warning: { base: colors.warning }, error: { base: colors.error } },
  },
  syntax: { type: colors.yellow },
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
  return { setup, lines: setup.captureCharFrame().replaceAll("\u00a0", " ").split("\n") }
}

const bottom = (lines: string[]): number => lines.findIndex((l) => l.trimEnd().startsWith("╰"))

afterEach(() => {
  setup?.renderer.destroy()
  setup = undefined
})

describe("MonitorView", () => {
  test("top border is plain: no title, no temperature", async () => {
    const { lines } = await frame(fullStats)
    const top = lines[0]!.trimEnd()
    expect(top).toBe(`╭${"─".repeat(CARD_WIDTH - 2)}╮`)
    expect(top).not.toContain("System")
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

  test("only the CPU/RAM/SWAP row is rendered", async () => {
    const { lines } = await frame(fullStats)
    const text = lines.join("\n")
    expect(text).toContain("CPU")
    expect(text).toContain("RAM")
    expect(text).toContain("SWAP")
    expect(text).not.toContain("GPU")
    expect(text).not.toContain("VRAM")
  })

  test("shows the free-memory line under RAM and SWAP", async () => {
    const { lines } = await frame(fullStats)
    expect(lines.join("\n").match(/free/g)).toHaveLength(2)
  })

  test("shows the CPU temperature under CPU", async () => {
    const { lines } = await frame(fullStats)
    const text = lines.join("\n")
    expect(text).toContain("temp")
    expect(text).toContain("43.2°")
  })
})
