# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Pin the card to the bottom of the sidebar: it now appends to `sidebar.footer` instead of
  `sidebar.content`, so it stays visible while the session content above it scrolls.

## [0.2.0] - 2026-11-27

### Added

- A CPU temperature line under the CPU cell (`temp 43.2°`) read from `macmon pipe`; it is cached
  for 10 s and omitted when `macmon` is missing or fails, so the card keeps working without it.

### Changed

- Remove the card title entirely: the top border is plain, with no `System` label and no GPU
  temperature.

### Removed

- GPU and VRAM cells and the whole `nvidia-smi` path (`runNvidiaSmi`, `parseNvidiaSmi`, `GpuStats`,
  the `gpu` field in stats and the GPU temperature color scale).
- Non-macOS sources (`linux`, `win32`, `generic`) and their parsers (`/proc/stat`, `/proc/meminfo`,
  the Windows page file); the package is now macOS-only (`os: ["darwin"]`).

## [0.1.0] - 2026-11-27

Fork of [`opencode-system-monitor`](https://github.com/Caio2a7/opencode-system-monitor) v0.2.0,
republished under the `@matshagam` scope.

### Changed

- Drop the `DISK` cell and the whole disk path (`statfs`, `diskPercent`, `diskRoot`, the `diskPath`
  option): three cells per row are `CPU`, `RAM`, `SWAP`, and the second row is `GPU`, `VRAM`.
- Size cells with `flexGrow`/`flexBasis` instead of the fixed `CELL_WIDTH`, and draw bars as
  percentage-width blocks over a full-width track; `CELL_GAP` is one column.
- Lay out the label/value and free rows with `justifyContent: "space-between"` instead of padding
  them with spaces, so the percent and the free amount sit on the cell edges at any width.
- Remove the unused `gpuIndex` option.

### Added

- A third cell line with the free memory: `free` on the left, the amount on the right, one decimal
  and no trailing `.0`.

### Removed

- `gridText` and the `barSegments` helper; the bundle now renders blocks through the view layer.
