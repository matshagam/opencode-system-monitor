import { createCollector } from "../src/stats/collect"

const isPercent = (n: unknown): boolean => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100
const isTemp = (n: unknown): boolean => n === null || (typeof n === "number" && Number.isFinite(n))

const collector = createCollector()
await collector.collect()
await new Promise((resolve) => setTimeout(resolve, 1100))
const stats = await collector.collect()
console.log(JSON.stringify(stats, null, 2))

const failures: string[] = []
if (!isPercent(stats.cpu?.percent)) failures.push("cpu.percent")
if (!isPercent(stats.ram?.percent)) failures.push("ram.percent")
if (stats.swap !== null && !isPercent(stats.swap.percent)) failures.push("swap.percent")
if (!isTemp(stats.tempC)) failures.push("tempC")

if (failures.length > 0) {
  console.error(`smoke failed: invalid ${failures.join(", ")}`)
  process.exit(1)
}
console.log(`smoke ok (${process.platform})`)
