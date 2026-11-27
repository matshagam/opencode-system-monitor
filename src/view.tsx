import { For } from "solid-js"
import { CELL_GAP, gridRows, titleSegments } from "./layout"
import { palette } from "./palette"
import type { Cell, CellBar, Segment, SystemStats } from "./types"

const NBSP = "\u00a0"

function Line(props: { segments: Segment[] }) {
  return (
    <box flexDirection="row" gap={0}>
      <For each={props.segments}>
        {(s) => <text fg={s.fg}>{s.bold ? <b>{s.text}</b> : s.text}</text>}
      </For>
    </box>
  )
}

/** Two text pieces pinned to the cell edges; the gap between them is whatever width is left. */
function FillLine(props: { left: Segment[]; right: Segment[] }) {
  return (
    <box flexDirection="row" justifyContent="space-between" width="100%">
      <Line segments={props.left} />
      <Line segments={props.right} />
    </box>
  )
}

/** Filled block sized in percent over a track that takes the rest of the cell. */
function Bar(props: { bar: CellBar }) {
  return (
    <box flexDirection="row" width="100%" height={1}>
      {props.bar.percent !== null ? (
        <box width={`${props.bar.percent}%`} height={1} backgroundColor={props.bar.accent} />
      ) : null}
      <box flexGrow={1} height={1} backgroundColor={props.bar.track} />
    </box>
  )
}

function CellView(props: { cell: Cell }) {
  return (
    <box gap={0} flexGrow={1} flexShrink={1} flexBasis={0}>
      <FillLine left={[props.cell.label]} right={[props.cell.value]} />
      <Bar bar={props.cell.bar} />
      {props.cell.detail ? <FillLine left={[props.cell.detail.left]} right={[props.cell.detail.right]} /> : null}
    </box>
  )
}

// The native `title` prop takes one plain string with one color, so the title is a text overlay on the top border row.
// Plain spaces are transparent cells that would let the border line show through, so they become no-break spaces.
// The wrapper has no border, so `top: 0` is the border row of the inner box; `left: 2` sits after the corner and dash.
function Title(props: { segments: Segment[] }) {
  return (
    <text position="absolute" top={0} left={2}>
      <For each={props.segments}>{(s) => <span style={{ fg: s.fg }}>{s.text.replaceAll(" ", NBSP)}</span>}</For>
    </text>
  )
}

/** Bordered grid panel; `theme` is the host theme (narrowed by palette()), read at render time so switches apply live. */
export function MonitorView(props: { theme: unknown; stats: () => SystemStats }) {
  const colors = () => palette(props.theme)
  return (
    <box>
      <box width="100%" border borderStyle="rounded" borderColor={colors().border} paddingX={1} paddingY={0} gap={0}>
        <For each={gridRows(colors(), props.stats())}>
          {(row) => (
            <box flexDirection="row" gap={CELL_GAP} width="100%">
              <For each={row}>{(c) => <CellView cell={c} />}</For>
            </box>
          )}
        </For>
      </box>
      <Title segments={titleSegments(colors(), props.stats())} />
    </box>
  )
}
