import 'dotenv/config';
import { parseArgs } from 'node:util';
import { fork } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { randomUUID, createHash } from 'node:crypto';
import { save, savePdf } from './artifacts.mjs';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import {
  host,
  container,
  capture,
  sample,
  resources,
  summary,
  percentile,
  mean,
  delta,
} from './resources.mjs';
import { session } from './http.mjs';

import {
  pdfEngine,
  settings,
  route,
} from '../../dist/common/reports/pdf-engine.js';

const bool = { type: 'boolean' },
  str = { type: 'string' };
const {
  values: v,
  positionals: [size, ...extra],
} = parseArgs({
  allowPositionals: true,
  options: {
    repeat: bool,
    save: bool,
    'save-all': bool,
    engine: str,
    concurrency: str,
    load: bool,
    renderer: bool,
  },
});
const search = new Map([
  ['100', 'PDFT-000'],
  ['1000', 'PDFT-00'],
  ['10000', 'PDFT-0'],
  ['100000', 'PDFT-'],
]).get(size);
const concurrency = Number(v.concurrency ?? 1);
if (
  !search ||
  extra.length ||
  (v.save && v['save-all']) ||
  (v.load && v.renderer) ||
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > 10
)
  throw Error(
    'Expected 100|1000|10000|100000 [--engine pdfme|gotenberg|both] [--renderer] [--concurrency 1..10] [--repeat] [--save|--save-all]',
  );
const engines =
  v.engine === 'both' ? ['pdfme', 'gotenberg'] : [pdfEngine(v.engine)];
const mode = v.load ? 'http' : v.renderer ? 'renderer' : 'service';
const startedAt = new Date().toISOString();
const id = [
  mode,
  size,
  concurrency,
  startedAt.replaceAll(':', '-'),
  randomUUID().slice(0, 8),
].join('-');
const local = (url) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
if (!local(process.env.DATABASE_URL))
  throw Error('Only local test databases are supported');
const got = container('gotenberg'),
  pg = container('postgres');
const config = engines.includes('gotenberg') ? settings() : undefined;
if (config && !local(config.origin)) throw Error('Use a local renderer');
const hash = (file) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');
const environment = {
  revision: capture('git', 'rev-parse', 'HEAD'),
  cpu: os.cpus()[0].model,
  cores: os.cpus().length,
  ramMiB: os.totalmem() / 1048576,
  os: os.type() + ' ' + os.release(),
  node: process.version,
  docker: capture('docker', 'version', '--format', '{{.Server.Version}}'),
  got,
  pg,
  host: host(),
  versions: Object.fromEntries(
    [
      '@pdfme/generator',
      '@pdfme/pdf-lib',
      '@nestjs/core',
      '@prisma/client',
      'better-auth',
    ].map((name) => [
      name,
      JSON.parse(readFileSync('node_modules/' + name + '/package.json'))
        .version,
    ]),
  ),
  hashes: Object.fromEntries(
    [
      'package-lock.json',
      '../docker-compose.yml',
      'assets/reports/invoice-report.json',
      'assets/reports/gotenberg/index.html',
      'assets/reports/gotenberg/invoice.css',
    ].map((f) => [f, hash(f)]),
  ),
};
const report = {
  id,
  mode,
  settings: {
    repeat: !!v.repeat,
    intervalMs: 100,
    workerDeadlineMs: 120000,
    workerHeapMiB: 1536,
    probeTimeoutMs: 10000,
    probeWindowMs: v.repeat ? 1000 : 3000,
    probeMaxPending: 24,
    downloadTimeoutMs: 90000,
    profile: config
      ? capture(
          'docker',
          'inspect',
          '--format',
          '{{json .Config.Cmd}}',
          got?.id ?? '',
        )
      : undefined,
  },
  startedAt,
  invoiceCount: +size,
  search,
  concurrency,
  environment,
  config,
  route,
  order: [],
  results: {},
  comparisons: [],
  missing:
    'N/A if cgroup inaccessible, renderer unused, or no successful request. Queue and browser-only timing unavailable.',
};
let snapshot;
// Each process retains its own font cache and process high-water mark across warm runs.
function worker(engine, type = mode) {
  const child = fork('tools/pdf/worker.mjs', [type, search, size], {
    env: { ...process.env, PDF_ENGINE: engine },
    serialization: 'advanced',
    silent: true,
    execArgv: ['--max-old-space-size=1536'],
  });
  child.stdout.resume();
  let heapExhausted = false;
  child.stderr.on('data', (chunk) => {
    if (/heap out of memory|Reached heap limit/i.test(chunk.toString()))
      heapExhausted = true;
  });
  function call(op, data) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => {
          child.kill('SIGKILL');
          fail();
        },
        op === 'stop' ? 5000 : 120000,
      );
      function clean() {
        clearTimeout(timeout);
        child.off('exit', fail);
        child.off('message', done);
      }
      function fail() {
        clean();
        reject(
          Error(
            heapExhausted
              ? 'Worker exhausted the Node heap'
              : 'Worker stopped or deadline exceeded: ' + op,
          ),
        );
      }
      function done(msg) {
        clean();
        if (msg.error) reject(Error(msg.error));
        else resolve(msg);
      }
      if (!child.connected) return fail();
      child.once('exit', fail);
      child.once('message', done);
      child.send({ op, data }, (error) => {
        if (error) fail();
      });
    });
  }
  return {
    child,
    call,
    async stop() {
      if (child.connected) await call('stop').catch(() => {});
      child.kill();
    },
  };
}
const paths = {
  postgres:
    process.env.BENCH_PG_CGROUP ??
    pg?.path ??
    '/sys/fs/cgroup/system.slice/system-postgresql.slice',
};
async function batch(w, engine, run) {
  const { child, call, http } = w;
  const samples = [];
  const record = { run, startedAt: new Date().toISOString(), samples };
  const result = report.results[engine];
  result.runs.push(record);
  console.log(engine, 'run', run, 'of', v.repeat ? 6 : 1);
  let window = 'idle',
    pressure = false;
  function observe() {
    if (pressure) return;
    try {
      const s = sample(child.pid, {
        ...paths,
        gotenberg:
          engine === 'gotenberg' ? (got?.path ?? 'missing') : undefined,
      });
      samples.push({
        ...s,
        window,
        intervalMs: samples.length ? s.t - samples.at(-1).t : null,
      });
      if (s.got?.oom > samples[0].got?.oom)
        pressure = 'Gotenberg cgroup reported OOM';
      else if (s.available < 1500) pressure = 'Less than 1500 MiB available';
      else if (s.node.mib > 1900) pressure = 'Node RSS exceeded 1900 MiB';
      else if (s.swap - samples[0].swap > 384)
        pressure = 'Swap grew by more than 384 MiB';
    } catch {
      pressure = 'Lost worker or could not read /proc';
    }
    if (pressure) child.kill('SIGKILL');
  }
  observe();
  const timer = setInterval(observe, 100);
  let requests, server, downloads;
  try {
    if (http) record.idle = await http.idle(call);
    else await sleep(500);
    window = 'batch';
    observe();
    if (http) {
      const loaded = await http.window(call, () =>
        Promise.all(
          Array.from({ length: concurrency }, (_, i) =>
            http.download(search, i),
          ),
        ),
      );
      downloads = loaded.result;
      delete loaded.result;
      record.loaded = loaded;
      server = loaded.server;
    } else {
      await call('start');
      server = await call('batch', concurrency);
    }
    observe();
    window = 'recovery';
    if (http) record.recovery = await http.idle(call);
    else await sleep(600);
    observe();
  } catch (error) {
    pressure ||= error.message;
  } finally {
    clearInterval(timer);
    if (pressure || interrupted) {
      record.failures = concurrency;
      record.success = 0;
      record.failure = interrupted ? 'Interrupted' : pressure;
      const active = samples.filter((s) => s.window === 'batch');
      if (active.length > 1) {
        record.partial = true;
        record.cpuMs = active.at(-1).node.ms - active[0].node.ms;
        resources(samples, record, 0);
      }
      throw Error(record.failure);
    }
  }
  requests = server.requests;
  delete server.requests;
  record.requests = requests;
  Object.assign(record, server);
  for (let i = 0; i < concurrency; i++) {
    const r = requests[i] ?? (requests[i] = {});
    const { pdf, ...info } = http ? downloads[i] : await call('file', i);
    Object.assign(r, info);
    if (!pdf) {
      r.failure ??= 'No PDF';
      continue;
    }
    try {
      const { validate } = await import('./validate.mjs');
      Object.assign(r, validate(pdf, snapshot));
    } catch {
      r.errors = ['PDF inspection failed'];
    }
    if (r.errors.length) r.failure = 'Incorrect PDF';
    if (!r.failure && v['save-all'])
      result.candidate = { run, request: i + 1, pdf };
  }
  const valid = requests.filter((r) => !r.failure);
  record.timeouts = requests.filter(
    (r) =>
      r.failure === 504 || r.failure === 'TimeoutError' || r.status === 504,
  ).length;
  const latencies = valid.map((r) => r.downloadMs ?? r.totalMs);
  Object.assign(record, summary(valid), {
    success: valid.length,
    failures: concurrency - valid.length,
    meanMs: mean(latencies),
    medianMs: percentile(latencies),
    p95Ms: percentile(latencies, 0.95),
  });
  resources(samples, record, valid.length);
  for (const key of ['idle', 'loaded', 'recovery'])
    if (record[key])
      for (const [name, value] of Object.entries(record[key].stats))
        record[key + '_' + name] = value;
  if (record.combinedCpuMs === undefined || record.stackCpuMs === undefined)
    console.warn(
      'N/A for inaccessible container or PostgreSQL cgroup counters',
    );
  if (record.failures) {
    console.error(
      engine,
      requests.find((r) => r.failure),
    );
    process.exitCode = 1;
  }
}
function compare(label, a = {}, b = {}) {
  const change = delta(summary([a]), summary([b]));
  delete change.run;
  delete change.status;
  report.comparisons.push({ label, change });
  const fmt = (x) => (Number.isFinite(x) ? +x.toFixed(2) : 'N/A');
  console.log(label, mode, size, 'invoices x', concurrency);
  console.table(
    Object.fromEntries(
      Object.keys(change)
        .filter((k) => Number.isFinite(a[k]) || Number.isFinite(b[k]))
        .map((k) => [
          k,
          {
            pdfme: fmt(a[k]),
            gotenberg: fmt(b[k]),
            'change %': fmt(change[k]),
          },
        ]),
    ),
  );
}
const workers = {};
// Preserve completed trials on interruption. A cancelled batch has no valid timing.
let interrupted = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    interrupted = true;
    for (const w of Object.values(workers)) w.child.kill();
  });
}
try {
  // A single isolated service worker is bounded by its RSS cutoff. Reserve
  // the unused conversion cgroup budget separately when configured.
  const estimate = 2000 + size * concurrency * 0.06;
  const isolated = mode === 'service' && engines.length === 1 && !v.repeat;
  const containerMiB = config ? Number(got?.memory) / 1048576 : 0;
  const currentMiB =
    config && got?.path
      ? (sample(process.pid, { ...paths, gotenberg: got.path }).got?.mib ?? 0)
      : 0;
  report.settings.containerBaselineMiB = currentMiB;
  const budget =
    config && containerMiB > 0
      ? 1500 + 800 + Math.max(0, containerMiB - currentMiB)
      : config
        ? estimate
        : 1500 + 1900 + 400;
  report.settings.requiredAvailableMiB =
    isolated && +size <= 10000 ? Math.min(estimate, budget) : estimate;
  if (host().available < report.settings.requiredAvailableMiB)
    throw Error('Insufficient memory headroom for requested batch');
  if (config) {
    const health = await fetch(config.origin + '/health', {
      signal: AbortSignal.timeout(5000),
    });
    if (!health.ok || (await health.json()).status !== 'up')
      throw Error('Gotenberg unhealthy');
  }
  environment.pgCgroup = paths.postgres;
  const source = worker('pdfme', 'snapshot');
  try {
    const { report: data, ...counts } = await source.call('init');
    snapshot = data;
    Object.assign(environment, counts);
    report.generatedAt = data.generatedAt;
    report.totals = data.totals;
  } finally {
    await source.stop();
  }
  for (const engine of engines) {
    const w = (workers[engine] = worker(engine));
    report.results[engine] = { runs: [] };
    const { url } = await w.call('init', snapshot);
    if (url) w.http = await session(url, report.settings.probeWindowMs);
  }
  for (let i = 0; i < (v.repeat ? 6 : 1); i++) {
    for (const engine of i % 2 ? [...engines].reverse() : engines) {
      if (interrupted) throw Error('Interrupted');
      report.order.push(engine);
      await batch(workers[engine], engine, i + 1);
      // Release a large retained heap before the next engine in single-pass trials.
      if (!v.repeat && !v.load) {
        await workers[engine].stop();
        delete workers[engine];
      }
    }
    compare(
      'Run ' + (i + 1),
      report.results.pdfme?.runs[i],
      report.results.gotenberg?.runs[i],
    );
    if (process.exitCode) break;
  }
  if (v.repeat && !process.exitCode) {
    for (const r of Object.values(report.results))
      r.warmMedian = summary(r.runs.slice(1));
    compare(
      'Warm median',
      report.results.pdfme?.warmMedian,
      report.results.gotenberg?.warmMedian,
    );
  }
} catch (error) {
  report.error = error.message;
  console.error(report.error);
  process.exitCode = 1;
} finally {
  for (const w of Object.values(workers)) {
    await w.http?.logout().catch(() => console.error('Session cleanup failed'));
    await w.stop();
  }
  for (const [engine, r] of Object.entries(report.results)) {
    if (r.candidate) {
      r.pdf = savePdf(id, engine, r.candidate);
      delete r.candidate;
    }
    if (engines.length === 1) Object.assign(report, r);
  }
  if (v.save || v['save-all'])
    save(
      'reports',
      'benchmark-' + id + '.json',
      JSON.stringify(report, null, 2) + '\n',
    );
}
