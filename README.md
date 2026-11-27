# opencode-system-monitor

macOS system monitor card for the [OpenCode](https://opencode.ai) TUI sidebar: live CPU, RAM and
swap usage with a free-memory readout under the memory bars. Bars and numbers follow the active
OpenCode theme and update live.

This is a fork of [Caio2a7/opencode-system-monitor](https://github.com/Caio2a7/opencode-system-monitor)
(MIT). It keeps the rendering approach and the macOS collector, but drops the disk cell, the GPU
cells and the other platforms, adds the free-memory line and sizes the cells with flexbox instead
of a fixed character width.

## Card

```
╭───────────────────────────────────────╮
│ CPU 30%    RAM 56%    SWAP 13%        │
│ ███░░░    ████░░░    █░░░░░░░         │
│ temp 43.2°   free 7G     free 7G      │
╰───────────────────────────────────────╯
```

- The single row is `CPU`, `RAM`, `SWAP`; there is no title and no GPU/VRAM row.
- CPU carries a temperature line when `macmon` is installed: `temp` on the left edge, `43.2°`
  on the right. RAM and swap carry a free-memory line instead.
- Temperature and free amounts keep one decimal, but a trailing `.0` is dropped — `45°`,
  `free 10.2G`, `free 18G`, `free 0G`.
- `free` is `total - used`, where `used` is `active + wired + compressor` from `vm_stat`. It is
  therefore larger than `MemAvailable`-style figures.
- Cells have no fixed width: they share the sidebar width with `flexGrow`, so the row always fills
  the slot minus the border, the horizontal padding and the one-column gaps.
- The card is pinned to the bottom of the sidebar (`sidebar.footer`): it holds its place while the
  session content above it scrolls.
- An unknown metric shows `—` and an unfilled bar; an unknown temperature simply omits the line.

## Install

```sh
npm install -g @matshagam/opencode-system-monitor
```

Then add the plugin to `~/.config/opencode/cli.json`:

```jsonc
{
  "plugins": [
    { "package": "@matshagam/opencode-system-monitor", "options": { "refreshMs": 2000 } }
  ]
}
```

A new TUI process is required: the card is rendered from `dist/tui.js` at startup.

## Temperature

CPU temperature comes from [`macmon`](https://github.com/vladkens/macmon), which reads the SMC
without `sudo`:

```sh
brew install macmon
```

The plugin runs `macmon pipe -s 1 -i 0` at most once every 10 s and reads `temp.cpu_temp_avg`.
If `macmon` is missing, exits non-zero or prints unexpected output, the temperature line is omitted
and the rest of the card keeps working. When thermals matter, `macmon` also shows fan RPM and GPU
temperature in its own TUI.

## Options

| Option      | Type     | Default | Range        | Meaning                        |
| ----------- | -------- | ------- | ------------ | ------------------------------ |
| `refreshMs` | `number` | `2000`  | 500–60000 ms | Poll interval for system stats |

Invalid values fall back to the default; the value is rounded and clamped.

## Data sources

macOS only (the package `os` field is `["darwin"]`):

| Metric      | Source                                                      |
| ----------- | ----------------------------------------------------------- |
| CPU         | `os.cpus()` deltas                                           |
| CPU temp    | `macmon pipe` (`temp.cpu_temp_avg`, optional, cached 10 s)   |
| RAM         | `vm_stat` (`active + wired + compressor`, clamped to total)  |
| Swap        | `sysctl -n vm.swapusage`                                     |

## Development

```sh
bun install
bun run typecheck
bun test
bun run build     # scripts/build.ts -> dist/tui.js
bun run smoke     # real-machine collection check
```

`dist/tui.js` is committed: the host loads the bundle, not the sources.

## License

MIT — see [LICENSE](LICENSE). Original work © 2026 Caio2a7; fork changes © 2026 matshagam.
