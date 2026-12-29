import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkTemplate, type Template } from '@pdfme/common';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';

const ROOT = import.meta.dirname;
const BACKEND = join(ROOT, '../..');

type Samples = typeof import('./samples.js');
type RenderReport = typeof import('../../src/common/reports/render-report.js');

/**
 * GET  /api/reports                  the report names
 * GET  /api/reports/:name            the layout and the placeholders it can use
 * PUT  /api/reports/:name            saves the layout file
 * POST /api/reports/:name?rows=60    a PDF of the posted layout with sample data
 */
async function handle(
  server: ViteDevServer,
  method: string,
  url: URL,
  body: string,
): Promise<{ type: string; data: string | Buffer }> {
  // The real backend code, so a preview is the PDF that users will download.
  const load = (file: string) => server.ssrLoadModule(join(BACKEND, file));
  const { SAMPLES } = (await load(
    'tools/report-designer/samples.ts',
  )) as Samples;
  const { loadTemplate, renderReport, templatePath } = (await load(
    'src/common/reports/render-report.ts',
  )) as RenderReport;
  const json = (value: unknown) => ({
    type: 'application/json',
    data: JSON.stringify(value),
  });

  const name = url.pathname.slice(1);
  if (!name) return json(Object.keys(SAMPLES));
  // Only known names, so a request can't reach any other file.
  if (!Object.hasOwn(SAMPLES, name)) throw new Error(`No report "${name}".`);
  const sample = SAMPLES[name];

  if (method === 'GET') {
    const { fields, rows } = sample(1);
    return json({
      template: await loadTemplate(name),
      fields: Object.keys(fields),
      rows: Object.entries(rows).map(([table, items]) => ({
        table,
        fields: Object.keys(items[0]),
      })),
    });
  }

  const template = JSON.parse(body) as Template;
  checkTemplate(template);
  const pdf = await renderReport(
    template,
    sample(Number(url.searchParams.get('rows') ?? 3)),
  );
  if (method === 'POST') return { type: 'application/pdf', data: pdf };

  // Reached only if the layout above rendered, so a broken one is never saved.
  const file = templatePath(name);
  const text = `${JSON.stringify(template, null, 2)}\n`;
  if (text !== (await readFile(file, 'utf8'))) await writeFile(file, text);
  return json({ saved: true });
}

const reportsApi: Plugin = {
  name: 'reports-api',
  configureServer(server) {
    server.middlewares.use('/api/reports', (req, res, next) => {
      if (!['GET', 'PUT', 'POST'].includes(req.method ?? '')) return next();
      void (async () => {
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const { type, data } = await handle(
            server,
            req.method!,
            new URL(req.url ?? '/', 'http://localhost'),
            Buffer.concat(chunks).toString(),
          );
          res.setHeader('Content-Type', type);
          res.end(data);
        } catch (error) {
          res.statusCode = 400;
          res.end(error instanceof Error ? error.message : String(error));
        }
      })();
    });
  },
};

export default defineConfig({
  root: ROOT,
  cacheDir: join(BACKEND, 'node_modules/.vite-report-designer'),
  plugins: [reportsApi],
  server: {
    // This computer only: the page can write files.
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    fs: {
      allow: [
        '.',
        '../../assets/fonts',
        '../../src/common/reports',
        '../../node_modules',
      ],
    },
  },
});
