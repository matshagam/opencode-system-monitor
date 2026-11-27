// src/tui.tsx
import { createComponent as _$createComponent2 } from "opentui:runtime-module:%40opentui%2Fsolid";
import { createSignal } from "opentui:runtime-module:solid-js";

// src/stats/collect.ts
import { cpus, totalmem } from "node:os";

// src/stats/macmon.ts
var MACMON_ARGS = ["pipe", "-s", "1", "-i", "0"];
function parseMacmonTemp(stdout) {
  const line = stdout.trim().split(`
`).filter((entry) => entry.trim().startsWith("{")).pop();
  if (!line)
    return null;
  try {
    const value = JSON.parse(line).temp?.cpu_temp_avg;
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}
async function readCpuTemp(run, signal) {
  try {
    return parseMacmonTemp(await run("macmon", MACMON_ARGS, signal));
  } catch {
    return null;
  }
}

// src/stats/parse.ts
function cpuPercent(prev, next) {
  if (!prev || !next)
    return null;
  const dTotal = next.total - prev.total;
  if (dTotal <= 0)
    return null;
  return (1 - (next.idle - prev.idle) / dTotal) * 100;
}

// src/stats/run.ts
import { spawn } from "node:child_process";
var MAX_ERROR_CHARS = 200;
function abortError(file) {
  return Object.assign(new Error(`${file} aborted`), { name: "AbortError", code: "ABORT_ERR" });
}
function runCommand(file, args, opts) {
  const { timeoutMs, maxBytes, signal } = opts;
  return new Promise((resolve, reject) => {
    if (signal?.aborted)
      return reject(abortError(file));
    const child = spawn(file, [...args], { stdio: ["ignore", "pipe", "pipe"], shell: false, windowsHide: true });
    let out = "";
    let err = "";
    let done = false;
    const finish = (action, kill = false) => {
      if (done)
        return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (kill)
        child.kill("SIGKILL");
      action();
    };
    const onAbort = () => finish(() => reject(abortError(file)), true);
    const timer = setTimeout(() => finish(() => reject(new Error(`${file} timed out after ${timeoutMs} ms`)), true), timeoutMs);
    const overflow = () => finish(() => reject(new Error(`${file} output exceeded ${maxBytes} bytes`)), true);
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.on("data", (chunk) => {
      out += chunk;
      if (Buffer.byteLength(out) > maxBytes)
        overflow();
    });
    child.stderr.on("data", (chunk) => {
      err += chunk;
      if (Buffer.byteLength(err) > maxBytes)
        overflow();
    });
    child.on("error", (e) => finish(() => reject(e)));
    child.on("close", (code) => finish(() => {
      if (code === 0)
        resolve(out);
      else
        reject(new Error(err.trim().slice(0, MAX_ERROR_CHARS) || `${file} exited with code ${code}`));
    }));
  });
}

// src/stats/parse-os.ts
var BYTES_PER_GIB = 1024 ** 3;
var UNIT_BYTES = { K: 1024, M: 1024 ** 2, G: BYTES_PER_GIB, T: 1024 ** 4 };
function cpuTimesFromCpus(cpus) {
  if (cpus.length === 0)
    return null;
  let idle = 0;
  let total = 0;
  for (const { times } of cpus) {
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
}
function ramStats(used, total) {
  return { percent: used / total * 100, usedGiB: used / BYTES_PER_GIB, totalGiB: total / BYTES_PER_GIB };
}
function vmStatPages(stdout, label) {
  const match = new RegExp(`^${label}:\\s+(\\d+)\\.?\\s*$`, "m").exec(stdout);
  return match?.[1] === undefined ? null : Number(match[1]);
}
function parseVmStat(stdout, totalBytes) {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0)
    return null;
  const pageSize = Number(/page size of (\d+) bytes/.exec(stdout)?.[1] ?? 4096);
  const pages = ["Pages active", "Pages wired down", "Pages occupied by compressor"].map((l) => vmStatPages(stdout, l));
  if (pages.some((p) => p === null) || !(pageSize > 0))
    return null;
  const used = pages.reduce((a, b) => a + b, 0) * pageSize;
  return ramStats(Math.min(used, totalBytes), totalBytes);
}
function swapStats(usedBytes, totalBytes) {
  if (!Number.isFinite(usedBytes) || !Number.isFinite(totalBytes) || totalBytes <= 0)
    return null;
  const used = Math.min(Math.max(usedBytes, 0), totalBytes);
  return { percent: used / totalBytes * 100, usedGiB: used / BYTES_PER_GIB, totalGiB: totalBytes / BYTES_PER_GIB };
}
function swapField(stdout, key) {
  const match = new RegExp(`${key}\\s*=\\s*([\\d.]+)\\s*([KMGT])`, "i").exec(stdout);
  const unit = UNIT_BYTES[match?.[2]?.toUpperCase() ?? ""];
  return match?.[1] === undefined || unit === undefined ? null : Number(match[1]) * unit;
}
function parseSwapUsage(stdout) {
  const total = swapField(stdout, "total");
  const used = swapField(stdout, "used");
  return total === null || used === null ? null : swapStats(used, total);
}

// src/stats/sources/darwin.ts
function darwinSource(deps) {
  const attempt = async (task) => {
    try {
      return await task();
    } catch {
      return null;
    }
  };
  return {
    async cpuTimes() {
      return cpuTimesFromCpus(deps.cpus());
    },
    async memory(signal) {
      const [ram, swap] = await Promise.all([
        attempt(async () => parseVmStat(await deps.run("vm_stat", [], signal), deps.totalmem())),
        attempt(async () => parseSwapUsage(await deps.run("sysctl", ["-n", "vm.swapusage"], signal)))
      ]);
      return { ram, swap };
    }
  };
}

// src/stats/collect.ts
var RUN_TIMEOUT_MS = 3000;
var RUN_MAX_BYTES = 64 * 1024;
var TEMP_TTL_MS = 1e4;
var defaultDeps = {
  run: (file, args, signal) => runCommand(file, args, { timeoutMs: RUN_TIMEOUT_MS, maxBytes: RUN_MAX_BYTES, signal }),
  cpus,
  totalmem,
  now: Date.now
};
var settled = (r) => r.status === "fulfilled" ? r.value : null;
function createCollector(overrides = {}) {
  const deps = { ...defaultDeps, ...overrides };
  const source = darwinSource(deps);
  let prevCpu = null;
  let tempC = null;
  let tempAt = Number.NEGATIVE_INFINITY;
  const cpu = async () => {
    const next = await source.cpuTimes();
    const prev = prevCpu;
    prevCpu = next;
    return next ? { percent: cpuPercent(prev, next) } : null;
  };
  const temperature = async (signal) => {
    const at = deps.now();
    if (at - tempAt < TEMP_TTL_MS)
      return tempC;
    tempAt = at;
    tempC = await readCpuTemp(deps.run, signal);
    return tempC;
  };
  return {
    async collect(signal) {
      const [c, m, t] = await Promise.allSettled([cpu(), source.memory(signal), temperature(signal)]);
      const mem = m.status === "fulfilled" ? m.value : null;
      return {
        cpu: settled(c),
        tempC: settled(t),
        ram: mem?.ram ?? null,
        swap: mem?.swap ?? null
      };
    }
  };
}

// src/options.ts
var DEFAULT_REFRESH_MS = 2000;
var MIN_REFRESH_MS = 500;
var MAX_REFRESH_MS = 60000;
var field = (raw, key) => typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw[key] : undefined;
function parseRefreshMs(value) {
  if (typeof value !== "number" || !Number.isFinite(value))
    return DEFAULT_REFRESH_MS;
  return Math.max(MIN_REFRESH_MS, Math.min(MAX_REFRESH_MS, Math.round(value)));
}
function parseOptions(raw) {
  return {
    refreshMs: parseRefreshMs(field(raw, "refreshMs"))
  };
}

// src/view.tsx
import { insertNode as _$insertNode } from "opentui:runtime-module:%40opentui%2Fsolid";
import { effect as _$effect } from "opentui:runtime-module:%40opentui%2Fsolid";
import { memo as _$memo } from "opentui:runtime-module:%40opentui%2Fsolid";
import { insert as _$insert } from "opentui:runtime-module:%40opentui%2Fsolid";
import { createComponent as _$createComponent } from "opentui:runtime-module:%40opentui%2Fsolid";
import { setProp as _$setProp } from "opentui:runtime-module:%40opentui%2Fsolid";
import { createElement as _$createElement } from "opentui:runtime-module:%40opentui%2Fsolid";
import { For } from "opentui:runtime-module:solid-js";

// src/scale.ts
var USAGE_HIGH = 65;
var USAGE_WARN = 80;
var USAGE_CRIT = 92;
var hex2 = (n) => Math.round(n).toString(16).padStart(2, "0");
var toHex = ([r, g, b]) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
function toRgb(color) {
  if (typeof color !== "string") {
    const [r, g, b] = color.toInts();
    return [r, g, b];
  }
  const n = parseInt(color.slice(1, 7), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function lerp(from, to, t) {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = toRgb(from);
  const [r2, g2, b2] = toRgb(to);
  return toHex([r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k]);
}
function stops(points, v) {
  const first = points[0];
  const last = points[points.length - 1];
  if (v >= last[0])
    return lerp(last[1], last[1], 0);
  if (v <= first[0])
    return lerp(first[1], first[1], 0);
  const i = points.findIndex(([x]) => v < x);
  const [x0, c0] = points[i - 1];
  const [x1, c1] = points[i];
  return lerp(c0, c1, (v - x0) / (x1 - x0));
}
function usageColor(colors, value) {
  if (value >= USAGE_HIGH) {
    return stops([[USAGE_HIGH, colors.yellow], [USAGE_WARN, colors.warning], [USAGE_CRIT, colors.error]], value);
  }
  return lerp(colors.success, colors.yellow, value / USAGE_HIGH);
}

// src/layout.ts
var CELL_GAP = 1;
var MISSING = "—";
var known = (n) => n != null && Number.isFinite(n);
var clamp = (p) => Math.max(0, Math.min(100, p));
var seg = (text, fg, bold = false) => ({ text, fg, bold });
function freeParts(mem) {
  if (!mem || !known(mem.usedGiB) || !known(mem.totalGiB) || mem.totalGiB <= 0)
    return null;
  const free = Math.max(0, mem.totalGiB - mem.usedGiB);
  const tenths = free.toFixed(1);
  return { word: "free", value: `${tenths.endsWith(".0") ? free.toFixed(0) : tenths}G` };
}
function tempParts(celsius) {
  if (!known(celsius))
    return null;
  const tenths = celsius.toFixed(1);
  return { word: "temp", value: `${tenths.endsWith(".0") ? celsius.toFixed(0) : tenths}°` };
}
var percentValue = (colors, percent, accent) => known(percent) ? seg(`${Math.round(clamp(percent))}%`, clamp(percent) >= USAGE_HIGH ? accent : colors.base, true) : seg(MISSING, colors.muted);
function usageCell(colors, label, percent, detail) {
  const accent = known(percent) ? usageColor(colors, clamp(percent)) : colors.muted;
  return {
    label: seg(label, colors.muted),
    value: percentValue(colors, percent, accent),
    bar: {
      percent: known(percent) ? Math.round(clamp(percent)) : null,
      accent,
      track: colors.border
    },
    detail: detail ? {
      left: seg(detail.word, colors.muted),
      right: seg(detail.value, colors.muted)
    } : null
  };
}
function gridRows(colors, stats) {
  const row = [
    usageCell(colors, "CPU", stats.cpu?.percent ?? null, tempParts(stats.tempC)),
    usageCell(colors, "RAM", stats.ram?.percent ?? null, freeParts(stats.ram)),
    usageCell(colors, "SWAP", stats.swap?.percent ?? null, freeParts(stats.swap))
  ];
  return [row];
}

// src/palette.ts
function palette(theme) {
  const t = theme;
  return {
    base: t.text.base,
    muted: t.text.muted,
    border: t.border.base,
    success: t.text.feedback.success.base,
    warning: t.text.feedback.warning.base,
    yellow: t.syntax.type,
    error: t.text.feedback.error.base
  };
}

// src/view.tsx
function Line(props) {
  return (() => {
    var _el$ = _$createElement("box");
    _$setProp(_el$, "flexDirection", "row");
    _$setProp(_el$, "gap", 0);
    _$insert(_el$, _$createComponent(For, {
      get each() {
        return props.segments;
      },
      children: (s) => (() => {
        var _el$2 = _$createElement("text");
        _$insert(_el$2, (() => {
          var _c$ = _$memo(() => !!s.bold);
          return () => _c$() ? (() => {
            var _el$3 = _$createElement("b");
            _$insert(_el$3, () => s.text);
            return _el$3;
          })() : s.text;
        })());
        _$effect((_$p) => _$setProp(_el$2, "fg", s.fg, _$p));
        return _el$2;
      })()
    }));
    return _el$;
  })();
}
function FillLine(props) {
  return (() => {
    var _el$4 = _$createElement("box");
    _$setProp(_el$4, "flexDirection", "row");
    _$setProp(_el$4, "justifyContent", "space-between");
    _$setProp(_el$4, "width", "100%");
    _$insert(_el$4, _$createComponent(Line, {
      get segments() {
        return props.left;
      }
    }), null);
    _$insert(_el$4, _$createComponent(Line, {
      get segments() {
        return props.right;
      }
    }), null);
    return _el$4;
  })();
}
function Bar(props) {
  return (() => {
    var _el$5 = _$createElement("box"), _el$6 = _$createElement("box");
    _$insertNode(_el$5, _el$6);
    _$setProp(_el$5, "flexDirection", "row");
    _$setProp(_el$5, "width", "100%");
    _$setProp(_el$5, "height", 1);
    _$insert(_el$5, (() => {
      var _c$2 = _$memo(() => props.bar.percent !== null);
      return () => _c$2() ? (() => {
        var _el$7 = _$createElement("box");
        _$setProp(_el$7, "height", 1);
        _$effect((_p$) => {
          var _v$ = `${props.bar.percent}%`, _v$2 = props.bar.accent;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$7, "width", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$7, "backgroundColor", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$7;
      })() : null;
    })(), _el$6);
    _$setProp(_el$6, "flexGrow", 1);
    _$setProp(_el$6, "height", 1);
    _$effect((_$p) => _$setProp(_el$6, "backgroundColor", props.bar.track, _$p));
    return _el$5;
  })();
}
function CellView(props) {
  return (() => {
    var _el$8 = _$createElement("box");
    _$setProp(_el$8, "gap", 0);
    _$setProp(_el$8, "flexGrow", 1);
    _$setProp(_el$8, "flexShrink", 1);
    _$setProp(_el$8, "flexBasis", 0);
    _$insert(_el$8, _$createComponent(FillLine, {
      get left() {
        return [props.cell.label];
      },
      get right() {
        return [props.cell.value];
      }
    }), null);
    _$insert(_el$8, _$createComponent(Bar, {
      get bar() {
        return props.cell.bar;
      }
    }), null);
    _$insert(_el$8, (() => {
      var _c$3 = _$memo(() => !!props.cell.detail);
      return () => _c$3() ? _$createComponent(FillLine, {
        get left() {
          return [props.cell.detail.left];
        },
        get right() {
          return [props.cell.detail.right];
        }
      }) : null;
    })(), null);
    return _el$8;
  })();
}
function MonitorView(props) {
  const colors = () => palette(props.theme);
  return (() => {
    var _el$9 = _$createElement("box");
    _$setProp(_el$9, "width", "100%");
    _$setProp(_el$9, "border", true);
    _$setProp(_el$9, "borderStyle", "rounded");
    _$setProp(_el$9, "paddingX", 1);
    _$setProp(_el$9, "paddingY", 0);
    _$setProp(_el$9, "gap", 0);
    _$insert(_el$9, _$createComponent(For, {
      get each() {
        return gridRows(colors(), props.stats());
      },
      children: (row) => (() => {
        var _el$0 = _$createElement("box");
        _$setProp(_el$0, "flexDirection", "row");
        _$setProp(_el$0, "gap", CELL_GAP);
        _$setProp(_el$0, "width", "100%");
        _$insert(_el$0, _$createComponent(For, {
          each: row,
          children: (c) => _$createComponent(CellView, {
            cell: c
          })
        }));
        return _el$0;
      })()
    }));
    _$effect((_$p) => _$setProp(_el$9, "borderColor", colors().border, _$p));
    return _el$9;
  })();
}

// src/tui.tsx
var ID = "opencode-system-monitor";
var EMPTY = {
  cpu: null,
  tempC: null,
  ram: null,
  swap: null
};
var plugin = {
  id: ID,
  setup(context) {
    const options = parseOptions(context.options);
    const collector = createCollector();
    const [stats, setStats] = createSignal(EMPTY);
    let disposed = false;
    let timer;
    const controller = new AbortController;
    const poll = async () => {
      try {
        const next = await collector.collect(controller.signal);
        if (!disposed)
          setStats(next);
      } finally {
        if (!disposed)
          timer = setTimeout(fire, options.refreshMs);
      }
    };
    const fire = () => {
      poll().catch((error) => {
        if (!disposed)
          console.error("[opencode-system-monitor] poll failed:", error);
      });
    };
    fire();
    const removeSidebar = context.ui.slot({
      append: "sidebar.content",
      render: () => _$createComponent2(MonitorView, {
        get theme() {
          return context.theme;
        },
        stats
      })
    });
    return () => {
      disposed = true;
      controller.abort();
      if (timer !== undefined)
        clearTimeout(timer);
      removeSidebar();
    };
  }
};
var tui_default = plugin;
export {
  tui_default as default
};
