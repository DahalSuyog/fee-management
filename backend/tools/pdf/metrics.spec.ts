import { expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error benchmark helpers run in plain Node
import { summary, delta, resources, percentile } from './resources.mjs';
// @ts-expect-error benchmark helpers run in plain Node
import { savePdf } from './artifacts.mjs';
it('calculates medians and handles missing and zero baselines', () => {
  expect(summary([{ a: 3 }, { a: 1 }, { a: 2 }])).toEqual({ a: 2 });
  expect(percentile([1, 3])).toBe(2);
  expect(delta({ a: 100, b: 0 }, { a: 80, b: 3, c: 4 })).toEqual({
    a: -20,
    b: null,
    c: null,
  });
});
it('uses simultaneous peaks and divides batch CPU only once', () => {
  const metrics = { cpuMs: 20 };
  const samples = [0, 1, 2].map((i) => ({
    window: 'batch',
    t: i * 100,
    node: { mib: 10 + i, ms: i * 10 },
    got: { mib: 20 - i, ms: i * 20 },
    combined: { mib: 30, ms: i * 30 },
  }));
  resources(samples, metrics, 2);
  expect(metrics).toMatchObject({
    combinedPeakMiB: 30,
    combinedCpuPerReportMs: 30,
    reportsPerMin: 600,
  });
});
it('keeps distinct final files and refuses overwrites', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bench-'));
  try {
    const candidate = { run: 6, request: 2, pdf: Buffer.from('test') };
    const a = savePdf('id', 'pdfme', candidate, dir);
    const b = savePdf('id', 'gotenberg', candidate, dir);
    expect(a.file).not.toBe(b.file);
    expect(a).toMatchObject({ run: 6, request: 2 });
    expect(readFileSync(join(dir, 'pdfs', a.file))).toEqual(candidate.pdf);
    expect(() => savePdf('id', 'pdfme', candidate, dir)).toThrow();
  } finally {
    rmSync(dir, { recursive: true });
  }
});

it('retains sampled peak RSS if the last sample loses the worker', () => {
  const metrics = { cpuMs: 200 };
  const samples = [100, 180, NaN].map((mib, i) => ({
    window: 'batch',
    t: i * 100,
    node: { mib, ms: i * 100 },
  }));
  resources(samples, metrics, 0);
  expect(metrics).toMatchObject({
    nodePeakMiB: 180,
    nodeCpuPerReportMs: null,
    reportsPerMin: 0,
  });
});
