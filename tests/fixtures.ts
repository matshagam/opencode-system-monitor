import type { Palette, SystemStats } from "../src/types"

export const colors: Palette = {
  base: "#ffffff",
  muted: "#888888",
  border: "#333333",
  success: "#00ff00",
  warning: "#ff8800",
  yellow: "#ffff00",
  error: "#ff0000",
}

export const fullStats: SystemStats = {
  cpu: { percent: 30 },
  tempC: 43.234,
  ram: { percent: 56, usedGiB: 8.9, totalGiB: 15.9 },
  swap: { percent: 12.5, usedGiB: 1, totalGiB: 8 },
}

// macOS Apple Silicon: 16384-byte pages; used = active + wired + compressor = 170000 pages
export const VM_STAT = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                                3000.
Pages active:                            100000.
Pages inactive:                           90000.
Pages speculative:                         2000.
Pages throttled:                              0.
Pages wired down:                         50000.
Pages purgeable:                           5000.
"Translation faults":                 123456789.
Pages occupied by compressor:             20000.
`

export const SWAPUSAGE_M = "total = 2048.00M  used = 1080.25M  free = 967.75M  (encrypted)\n"
export const SWAPUSAGE_G = "total = 4.00G  used = 1.00G  free = 3.00G  (encrypted)\n"
