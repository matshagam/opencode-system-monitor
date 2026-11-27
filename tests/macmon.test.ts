import { describe, expect, test } from "bun:test"
import { MACMON_ARGS, parseMacmonTemp, readCpuTemp } from "../src/stats/macmon"

describe("parseMacmonTemp", () => {
  test("reads temp.cpu_temp_avg", () => {
    expect(parseMacmonTemp('{"temp":{"cpu_temp_avg":43.234,"gpu_temp_avg":37}}')).toBe(43.234)
  })

  test("uses the last JSON line when macmon prints more than one", () => {
    expect(parseMacmonTemp('{"temp":{"cpu_temp_avg":40}}\n{"temp":{"cpu_temp_avg":45.5}}\n')).toBe(45.5)
  })

  test("null for missing, non-numeric or malformed values", () => {
    expect(parseMacmonTemp("")).toBeNull()
    expect(parseMacmonTemp("no json here")).toBeNull()
    expect(parseMacmonTemp("{not json}")).toBeNull()
    expect(parseMacmonTemp('{"temp":{}}')).toBeNull()
    expect(parseMacmonTemp('{"temp":{"cpu_temp_avg":null}}')).toBeNull()
    expect(parseMacmonTemp('{"temp":{"cpu_temp_avg":"43"}}')).toBeNull()
  })

  test("accepts a zero or negative reading and rejects non-finite numbers", () => {
    expect(parseMacmonTemp('{"temp":{"cpu_temp_avg":0}}')).toBe(0)
    expect(parseMacmonTemp('{"temp":{"cpu_temp_avg":-3.5}}')).toBe(-3.5)
  })
})

describe("readCpuTemp", () => {
  const run = (output: string) => async () => output

  test("spawns macmon with fixed arguments", async () => {
    const calls: Array<[string, readonly string[]]> = []
    const probe = async (file: string, args: readonly string[]) => {
      calls.push([file, args])
      return '{"temp":{"cpu_temp_avg":42}}'
    }
    expect(await readCpuTemp(probe)).toBe(42)
    expect(calls).toEqual([["macmon", MACMON_ARGS]])
  })

  test("any spawn failure means unknown temperature", async () => {
    const fail = async () => {
      throw Object.assign(new Error("ENOENT"), { code: "ENOENT" })
    }
    expect(await readCpuTemp(fail)).toBeNull()
    expect(await readCpuTemp(run("junk"))).toBeNull()
  })
})
