# @matshagam/opencode-system-monitor

System monitor card for the [OpenCode](https://opencode.ai) TUI sidebar: live CPU, RAM and swap
usage, a free-memory readout under the memory bars, and GPU/VRAM when `nvidia-smi` is available.
Bars and numbers follow the active OpenCode theme and update live.

This is a fork of [Caio2a7/opencode-system-monitor](https://github.com/Caio2a7/opencode-system-monitor)
(MIT). It keeps the rendering approach and the per-platform collectors, but drops the disk cell,
adds the free-memory line and sizes the cells with flexbox instead of a fixed character width.

## Card

```
╭─ System ───────────────╮
│ CPU        30%   RAM   56%   SWAP  13% │
│ ███░░░░░░░      ████░░░░░      █░░░░░░░░ │
│                  free 7G         free 7G │
│ GPU        89%  VRAM   58%              │
│ █████████░      ██████░░░               │
╰─────────────────────────╯
```

- Row one: `CPU`, `RAM`, `SWAP`. Row two appears only when a GPU is reported: `GPU`, `VRAM`.
- RAM and swap carry a third line: `free` on the left edge and the free amount on the right.
  One decimal is kept, but a trailing `.0` is dropped — `free 10.2G`, `free 18G`, `free 0G`.
- `free` is `total - used`, where `used` is what the platform reports as used (on macOS
  `active + wired + compressor`). It is therefore larger than `MemAvailable`-style figures.
- Cells have no fixed width: they share the sidebar width with `flexGrow`, so the row always fills
  the slot minus the border, the horizontal padding and the one-column gaps.
- An unknown metric shows `—` and an unfilled bar.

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

## Options

| Option      | Type     | Default | Range        | Meaning                        |
| ----------- | -------- | ------- | ------------ | ------------------------------ |
| `refreshMs` | `number` | `2000`  | 500–60000 ms | Poll interval for system stats |

Invalid values fall back to the default; the value is rounded and clamped.

## Data sources

| Platform | CPU                                  | RAM / swap                                                                 |
| -------- | ------------------------------------ | -------------------------------------------------------------------------- |
| Linux    | `/proc/stat` deltas                  | `/proc/meminfo` (`MemTotal`/`MemAvailable`, `SwapTotal`/`SwapFree`)         |
| macOS    | `os.cpus()` deltas                   | `vm_stat` and `sysctl -n vm.swapusage`                                     |
| Windows  | `os.cpus()` deltas                   | `os.totalmem()`/`os.freemem()`, page file via PowerShell every 30 s max    |
| Other    | `os.cpus()` deltas                   | `os.totalmem()`/`os.freemem()`, no swap                                    |

GPU, VRAM and GPU temperature come from `nvidia-smi` where the platform reports a GPU; macOS never
spawns it. When `nvidia-smi` is missing the GPU cells are hidden; when it fails the cells show `—`.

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
