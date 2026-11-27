# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
