import { AsyncLocalStorage } from 'node:async_hooks';
import { ConfigService } from '@nestjs/config';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { InvoicesService } from '../../dist/invoices/invoices.service.js';
import { PrismaService } from '../../dist/prisma/prisma.service.js';
import { buildInvoicePdf } from '../../dist/invoices/report/invoice-report.pdf.js';
import { isDeepStrictEqual } from 'node:util';

// Undici emits contentLength after multipart framing. No body or credentials are retained.
import { channel } from 'node:diagnostics_channel';
const phases = new AsyncLocalStorage();
channel('undici:request:create').subscribe(({ request }) => {
  const r = phases.getStore();
  if (
    r &&
    request.path === '/forms/chromium/convert/html' &&
    Number.isFinite(request.contentLength)
  )
    r.uploadBytes = request.contentLength;
});
const [mode, search, count] = process.argv.slice(2);
let app, db, service, snapshot, requests, usage, files;
const requestId = new AsyncLocalStorage();
const delay = monitorEventLoopDelay({ resolution: 10 });
const now = () => performance.now();
function observer(r) {
  const start = now();
  return {
    phases: r,
    fetched(n) {
      r.databaseMs = now() - start;
      if (n !== +count) throw Error('Wrong row count');
    },
    prepared(report) {
      r.preparationMs = now() - start - r.databaseMs;
      report.generatedAt = snapshot.generatedAt;
      const check = now();
      if (!isDeepStrictEqual(report, snapshot))
        throw Error('Invoice snapshot changed');
      r.checkMs = now() - check;
    },
  };
}
async function measure(task) {
  const r = {};
  const index = requestId.getStore();
  if (index === undefined) requests.push(r);
  else requests[index] = r;
  const start = now();
  try {
    const pdf = await phases.run(r, () => task(r));
    r.totalMs = now() - start;
    r.pdfMs =
      r.totalMs -
      (r.databaseMs ?? 0) -
      (r.preparationMs ?? 0) -
      (r.checkMs ?? 0);
    return pdf;
  } catch (error) {
    r.totalMs = now() - start;
    r.failure = error.getStatus?.() ?? 'generation failed';
    throw error;
  }
}
function end() {
  const cpu = process.cpuUsage(usage);
  delay.disable();
  return {
    requests,
    cpuMs: (cpu.user + cpu.system) / 1000,
    processPeakMiB: process.resourceUsage().maxRSS / 1024,
    loopSamples: delay.count,
    loopMaxMs: delay.max / 1e6,
    loopP95Ms: delay.percentile(95) / 1e6,
  };
}
async function handle({ op, data }) {
  switch (op) {
    case 'init': {
      snapshot = data;
      if (mode === 'renderer') return {};
      if (mode === 'http') {
        const { createApp } = await import('../../dist/create-app.js');
        app = await createApp();
        app.use((req, res, next) =>
          requestId.run(req.headers['x-bench-request'], next),
        );
        service = app.get(InvoicesService);
        const original = service.createReport.bind(service);
        service.createReport = (query) =>
          measure((r) => original(query, observer(r)));
        await app.listen(0, '127.0.0.1');
        return { url: await app.getUrl() };
      }
      db = new PrismaService(new ConfigService());
      await db.$connect();
      service = new InvoicesService(db);
      if (mode === 'snapshot') {
        const report = await service.prepareReport({ search });
        const ids = new Set(report.invoices.map((row) => row.invoiceNumber));
        if (
          report.invoices.length !== +count ||
          ids.size !== +count ||
          Array.from(
            { length: +count },
            (_, i) => 'PDFT-' + String(i).padStart(5, '0'),
          ).some((id) => !ids.has(id))
        )
          throw Error('Invalid PDFT range');
        return {
          report,
          databaseRows: await db.invoice.count(),
          databaseVersion: (await db.$queryRawUnsafe('SHOW server_version'))[0]
            .server_version,
        };
      }
      return {};
    }
    case 'start':
      requests = [];
      delay.enable();
      delay.reset();
      usage = process.cpuUsage();
      return {};
    case 'batch':
      files = await Promise.all(
        Array.from({ length: data }, () =>
          measure((r) =>
            mode === 'renderer'
              ? buildInvoicePdf(snapshot, r)
              : service.createReport({ format: 'pdf', search }, observer(r)),
          ).catch(() => null),
        ),
      );
      return end();
    case 'end':
      return end();
    case 'file': {
      const pdf = files[data];
      files[data] = null;
      return { pdf };
    }
    case 'stop':
      await app?.close();
      await db?.$disconnect();
      return {};
  }
}
process.on('message', async (message) => {
  try {
    process.send(await handle(message));
  } catch (error) {
    process.send({
      error:
        error.message === 'Invalid PDFT range'
          ? error.message
          : 'Worker failed during ' + message.op,
    });
  }
});
process.on('disconnect', () => process.exit());
