import { setTimeout as sleep } from 'node:timers/promises';
import { percentile } from './resources.mjs';
const now = () => performance.now();
export async function session(url, idleMs = 3000) {
  let cookie = '';
  async function auth(path, body) {
    const response = await fetch(url + '/api/auth/' + path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie,
        origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    await response.body?.cancel();
    if (!response.ok)
      throw Error('Local authentication failed ' + response.status);
    cookie = response.headers
      .getSetCookie()
      .map((s) => s.split(';')[0])
      .join('; ');
  }
  await auth('sign-in/email', {
    email: process.env.BENCH_EMAIL || process.env.SEED_ADMIN_EMAIL,
    password: process.env.BENCH_PASSWORD || process.env.SEED_ADMIN_PASSWORD,
  });
  const get = (path, ms, index) =>
    fetch(url + '/api/' + path, {
      headers: {
        cookie,
        ...(index === undefined ? {} : { 'x-bench-request': String(index) }),
      },
      signal: AbortSignal.timeout(ms),
      redirect: 'error',
    });
  async function probe(path) {
    const start = now();
    let status;
    try {
      const response = await get(path + '?page=1&limit=10', 10000);
      status = response.status;
      const json = await response.json();
      if (
        !response.ok ||
        json.meta.limit !== 10 ||
        !json.data.length ||
        !json.data.every(
          (r) =>
            r.id && r[path === 'students' ? 'studentCode' : 'invoiceNumber'],
        )
      )
        throw Error();
      return { path, status, ms: now() - start };
    } catch (error) {
      return {
        path,
        status,
        ms: now() - start,
        failed: true,
        error: error.name,
      };
    }
  }
  async function download(search, index) {
    const start = now();
    let status, firstByteMs;
    try {
      const response = await get(
        'invoices/report?format=pdf&search=' + search,
        90000,
        index,
      );
      status = response.status;
      const chunks = [];
      for await (const chunk of response.body) {
        firstByteMs ??= now() - start;
        chunks.push(chunk);
      }
      if (
        !response.ok ||
        !response.headers.get('content-type')?.startsWith('application/pdf') ||
        !response.headers.get('content-disposition')?.includes('invoices.pdf')
      )
        throw Error();
      return {
        status,
        firstByteMs,
        downloadMs: now() - start,
        pdf: Buffer.concat(chunks),
      };
    } catch (error) {
      return {
        status,
        firstByteMs,
        downloadMs: now() - start,
        failure: error.name,
      };
    }
  }
  async function window(call, work) {
    const probes = [],
      pending = new Set();
    let missed = 0;
    const launch = () => {
      for (const path of ['invoices', 'students']) {
        if (pending.size >= 24) {
          missed++;
          continue;
        }
        const task = probe(path).then((p) => {
          probes.push(p);
          pending.delete(task);
        });
        pending.add(task);
      }
    };
    await call('start');
    const start = now();
    const timer = setInterval(launch, 100);
    launch();
    let result, elapsed;
    try {
      result = await work();
    } finally {
      clearInterval(timer);
      elapsed = now() - start;
    }
    const server = await call('end');
    await Promise.all(pending);
    const values = probes.filter((p) => !p.failed).map((p) => p.ms);
    const errors = probes.length - values.length;
    return {
      result,
      server,
      probes,
      elapsed,
      stats: {
        count: probes.length,
        errors,
        errorPct: (100 * errors) / probes.length,
        missed: Math.max(missed, Math.floor(elapsed / 100) * 2 - probes.length),
        stalled: probes.filter((p) => p.ms > 500).length,
        medianMs: percentile(values),
        p95Ms: percentile(values, 0.95),
        loopP95Ms: server.loopP95Ms,
        loopMaxMs: server.loopMaxMs,
      },
    };
  }
  if ((await probe('invoices')).failed || (await probe('students')).failed) {
    await auth('sign-out', {});
    throw Error('Authenticated readiness failed');
  }
  return {
    window,
    download,
    logout: () => auth('sign-out', {}),
    idle: (call) => window(call, () => sleep(idleMs)),
  };
}
