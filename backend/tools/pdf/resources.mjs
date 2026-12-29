import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const read = (file) => readFileSync(file, 'utf8');
const stat = (file) =>
  Object.fromEntries(
    read(file)
      .trim()
      .split('\n')
      .map((line) => line.split(/:?\s+/)),
  );
export function host() {
  const m = stat('/proc/meminfo');
  return {
    available: +m.MemAvailable / 1024,
    swap: (m.SwapTotal - m.SwapFree) / 1024,
  };
}
export function capture(...args) {
  try {
    return execFileSync(args[0], args.slice(1), {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}
export function container(service) {
  const id = capture(
    'docker',
    'compose',
    '--profile',
    'pdf',
    'ps',
    '-q',
    service,
  );
  if (!id) return null;
  const details = capture(
    'docker',
    'inspect',
    '--format',
    '{{.State.Pid}} {{.Image}} {{.HostConfig.Memory}} {{.HostConfig.NanoCpus}}',
    id,
  );
  if (!details) return null;
  const [pid, image, memory, nanoCpus] = details.split(' ');
  return {
    id,
    image,
    memory,
    nanoCpus,
    digest: capture(
      'docker',
      'image',
      'inspect',
      '--format',
      '{{json .RepoDigests}}',
      image,
    ),
    path:
      '/sys/fs/cgroup' +
      read('/proc/' + pid + '/cgroup')
        .trim()
        .split('::')[1],
  };
}
function group(path) {
  try {
    const cpu = stat(path + '/cpu.stat');
    const events = stat(path + '/memory.events');
    return {
      ms: cpu.usage_usec / 1000,
      mib: +read(path + '/memory.current') / 1048576,
      throttleMs: cpu.throttled_usec / 1000,
      oom: +events.oom,
      kill: +events.oom_kill,
    };
  } catch {
    return null;
  }
}
const tick = 1000 / Number(capture('getconf', 'CLK_TCK') || 100);
export function sample(pid, paths) {
  const proc = read('/proc/' + pid + '/stat').split(' ');
  const node = {
    ms: (+proc[13] + +proc[14]) * tick,
    mib: stat('/proc/' + pid + '/status').VmRSS / 1024,
  };
  const got = paths.gotenberg ? group(paths.gotenberg) : undefined;
  const pg = group(paths.postgres);
  const combined =
    got === null
      ? null
      : { ms: node.ms + (got?.ms ?? 0), mib: node.mib + (got?.mib ?? 0) };
  const stack =
    combined && pg
      ? { ms: combined.ms + pg.ms, mib: combined.mib + pg.mib }
      : null;
  return { t: performance.now(), ...host(), node, got, pg, combined, stack };
}
export const mean = (a) =>
  a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
export function percentile(a, p = 0.5) {
  const b = [...a].sort((x, y) => x - y);
  if (!b.length) return null;
  return p === 0.5
    ? (b[Math.floor((b.length - 1) / 2)] + b[Math.floor(b.length / 2)]) / 2
    : b[Math.ceil(p * b.length) - 1];
}
export function summary(rows) {
  const keys = new Set(rows.flatMap(Object.keys));
  return Object.fromEntries(
    [...keys].flatMap((k) => {
      const values = rows.map((row) => row[k]).filter(Number.isFinite);
      return values.length ? [[k, percentile(values)]] : [];
    }),
  );
}
export function delta(a, b) {
  return Object.fromEntries(
    [...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [
      k,
      a[k] && Number.isFinite(b[k]) ? (100 * (b[k] - a[k])) / a[k] : null,
    ]),
  );
}
export function resources(samples, metrics, success) {
  const active = samples.filter((s) => s.window === 'batch');
  const first = active[0],
    last = active.at(-1);
  const wall = last.t - first.t;
  metrics.wallMs = wall;
  metrics.reportsPerMin = (success * 60000) / wall;
  for (const k of ['node', 'got', 'pg', 'combined', 'stack']) {
    if (!samples.every((s) => s[k])) continue;
    const cpu =
      k === 'node'
        ? metrics.cpuMs
        : k === 'combined' || k === 'stack'
          ? metrics.cpuMs +
            last[k].ms -
            first[k].ms -
            (last.node.ms - first.node.ms)
          : last[k].ms - first[k].ms;
    // A dying worker can lose VmRSS before its CPU counters disappear.
    const readings = active.map((s) => s[k].mib).filter(Number.isFinite);
    const peak = readings.length ? Math.max(...readings) : null;
    metrics[k + 'CpuMs'] = cpu;
    metrics[k + 'CpuPerReportMs'] = success ? cpu / success : null;
    metrics[k + 'Cores'] = cpu / wall;
    metrics[k + 'Pct'] = (100 * cpu) / wall;
    metrics[k + 'PeakPct'] = Math.max(
      ...active
        .slice(1)
        .map(
          (s, i) => (100 * (s[k].ms - active[i][k].ms)) / (s.t - active[i].t),
        ),
    );
    metrics[k + 'IdleMiB'] = first[k].mib;
    metrics[k + 'PeakMiB'] = peak;
    metrics[k + 'IncreaseMiB'] =
      peak !== null && Number.isFinite(first[k].mib) ? peak - first[k].mib : null;
    metrics[k + 'RecoveryMiB'] = samples.at(-1)[k].mib;
  }
}
