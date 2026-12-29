import { afterEach, expect, it, vi } from 'vitest';
import { convert, html, pdfEngine, route, settings } from './pdf-engine.js';
import { invoicePdfData } from '../../invoices/report/invoice-report.pdf.js';
import { createInvoiceReport } from '../../invoices/report/invoice-report.js';

const data = invoicePdfData(
  createInvoiceReport([], { search: '<script>"&\'{rows}' }),
);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('defaults to pdfme and rejects CLI-only values', () => {
  vi.stubEnv('PDF_ENGINE', undefined);
  expect(pdfEngine()).toBe('pdfme');
  expect(pdfEngine('gotenberg')).toBe('gotenberg');
  expect(() => pdfEngine('both')).toThrow();
  vi.stubEnv('GOTENBERG_TIMEOUT_MS', '0');
  expect(() => settings()).toThrow();
});
it('escapes filters and student cells without expanding braces', () => {
  const rows = {
    invoices: [
      {
        invoiceNumber: 'A',
        studentName: 'राम <img>',
        studentCode: '&',
        class: '1',
        issueDate: '',
        dueDate: '',
        total: '',
        paid: '',
        balance: '',
        status: 'Paid',
      },
    ],
  };
  const result = html('{searchFilter}{rows}', { ...data, rows });
  expect(result).toContain('&lt;script&gt;&quot;&amp;&#39;{rows}');
  expect(result).toContain('राम &lt;img&gt; (&amp;)');
});
it('sends only local assets, rejects malformed documents', async () => {
  const fetcher = vi.fn(async (request: Request) => {
    expect(request.url).toBe(settings().origin + route);
    const form = await request.formData();
    expect(form.getAll('files').map((f) => (f as File).name)).toEqual([
      'index.html',
      'invoice.css',
      'Mukta-Regular.ttf',
      'Mukta-Bold.ttf',
    ]);
    expect(form.get('preferCssPageSize')).toBe('true');
    expect(form.get('printBackground')).toBe('true');
    return new Response('%PDF-fake%%EOF', {
      headers: { 'content-type': 'application/pdf' },
    });
  });
  vi.stubGlobal('fetch', fetcher);
  await expect(convert(data, {})).rejects.toThrow('Invalid Gotenberg PDF');
  expect(fetcher).toHaveBeenCalledOnce();
});
it.each([
  [429, 503],
  [503, 503],
  [504, 504],
  [200, 502],
  [500, 502],
])('handles response %i', async (status, expected) => {
  vi.stubGlobal('fetch', async () => new Response('error', { status }));
  await expect(convert(data, {})).rejects.toMatchObject({ status: expected });
});
it('handles unavailable or restarted conversion service', async () => {
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('connection reset');
  });
  await expect(convert(data, {})).rejects.toMatchObject({ status: 503 });
});
it('aborts pending transfers', async () => {
  vi.stubEnv('GOTENBERG_TIMEOUT_MS', '15');
  vi.stubGlobal(
    'fetch',
    (_: Request, { signal }: { signal: AbortSignal }) =>
      new Promise((_, reject) => {
        signal.throwIfAborted();
        signal.addEventListener('abort', () => reject(signal.reason));
      }),
  );
  await expect(convert(data, {})).rejects.toMatchObject({ status: 504 });
});
