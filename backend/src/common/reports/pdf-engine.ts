import {
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PDFDocument } from '@pdfme/pdf-lib';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReportData } from './fill-template.js';

export function pdfEngine(value = process.env.PDF_ENGINE ?? 'pdfme') {
  if (value === 'pdfme' || value === 'gotenberg') return value;
  throw new Error('PDF_ENGINE must be pdfme or gotenberg');
}
export type Phases = Record<string, number>;
export const route = '/forms/chromium/convert/html';
export function settings() {
  const url = new URL(process.env.GOTENBERG_URL ?? 'http://127.0.0.1:3001');
  const timeout = Number(process.env.GOTENBERG_TIMEOUT_MS ?? 65000);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    !Number.isSafeInteger(timeout) ||
    timeout < 1 ||
    timeout > 2147483647
  )
    throw new Error('Invalid Gotenberg configuration');
  return { origin: url.origin, timeout };
}
const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escape = (value: string) => value.replace(/[&<>"']/g, (c) => entities[c]);
export function html(template: string, data: ReportData) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key === 'rows'
      ? data.rows.invoices
          .map(
            (r) =>
              '<tr>' +
              [
                r.invoiceNumber,
                r.studentName + ' (' + r.studentCode + ')',
                r.class,
                r.issueDate,
                r.dueDate,
                r.total,
                r.paid,
                r.balance,
                r.status,
              ]
                .map((value) => '<td>' + escape(value) + '</td>')
                .join('') +
              '</tr>',
          )
          .join('')
      : escape(data.fields[key]),
  );
}
const assets = join(import.meta.dirname, '../../../assets');
const folder = join(assets, 'reports/gotenberg');
let fonts: Promise<Blob[]> | undefined;
const names = ['Mukta-Regular.ttf', 'Mukta-Bold.ttf'];
export async function convert(data: ReportData, metrics: Phases) {
  const { origin, timeout } = settings();
  const start = performance.now();
  const template = await readFile(join(folder, 'index.html'), 'utf8');
  const loaded = performance.now();
  const document = html(template, data);
  const filled = performance.now();
  const body = new FormData();
  body.append(
    'files',
    new Blob([document], { type: 'text/html' }),
    'index.html',
  );
  body.append(
    'files',
    new Blob([await readFile(join(folder, 'invoice.css'))], {
      type: 'text/css',
    }),
    'invoice.css',
  );
  const files = await (fonts ??= Promise.all(
    names.map(
      async (name) =>
        new Blob([await readFile(join(assets, 'fonts', name))], {
          type: 'font/ttf',
        }),
    ),
  ));
  files.forEach((file, i) => body.append('files', file, names[i]));
  body.set('preferCssPageSize', 'true');
  body.set('printBackground', 'true');
  const request = new Request(origin + route, {
    method: 'POST',
    body,
    redirect: 'error',
  });
  metrics.uploadAssetBytes = body
    .getAll('files')
    .reduce((sum, file) => sum + (file as Blob).size, 0);
  const sent = performance.now();
  Object.assign(metrics, {
    templateMs: loaded - start,
    fillMs: filled - loaded,
    assetsMs: sent - filled,
  });
  const signal = AbortSignal.timeout(timeout);
  let pdf: Buffer;
  try {
    const response = await fetch(request, { signal });
    if (
      response.status !== 200 ||
      response.headers.get('content-type')?.split(';')[0] !== 'application/pdf'
    ) {
      await response.body?.cancel();
      const message = 'Gotenberg response ' + response.status;
      if ([429, 503].includes(response.status))
        throw new ServiceUnavailableException(message);
      if ([408, 504].includes(response.status))
        throw new GatewayTimeoutException(message);
      throw new BadGatewayException(message);
    }
    pdf = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    if (signal.aborted)
      throw new GatewayTimeoutException('Gotenberg timed out');
    if (error instanceof TypeError)
      throw new ServiceUnavailableException('Gotenberg connection failed');
    throw error;
  } finally {
    metrics.roundTripMs = performance.now() - sent;
  }
  try {
    if (
      pdf.subarray(0, 5).toString() !== '%PDF-' ||
      !pdf.subarray(-1024).includes('%%EOF') ||
      !(await PDFDocument.load(pdf)).getPageCount()
    )
      throw new Error();
  } catch {
    throw new BadGatewayException('Invalid Gotenberg PDF');
  }
  metrics.validationMs = performance.now() - sent - metrics.roundTripMs;
  return pdf;
}
