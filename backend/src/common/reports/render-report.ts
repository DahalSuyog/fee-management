import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Font, Template } from '@pdfme/common';
import { generate } from '@pdfme/generator';
import { fillTemplate, type ReportData } from './fill-template.js';
import { REPORT_PLUGINS } from './report-plugins.js';

// The same relative path works from src/ and from dist/.
const ASSETS_DIR = join(import.meta.dirname, '../../../assets');

export const templatePath = (name: string) =>
  join(ASSETS_DIR, 'reports', `${name}.json`);

let fonts: Promise<Font> | undefined;

/**
 * Mukta has both English and Nepali letters. That matters because pdfme uses
 * one font per text and never falls back to another.
 */
async function loadFonts(): Promise<Font> {
  const read = (file: string) => readFile(join(ASSETS_DIR, 'fonts', file));
  const [regular, bold] = await Promise.all([
    read('Mukta-Regular.ttf'),
    read('Mukta-Bold.ttf'),
  ]);
  return {
    Mukta: { data: regular, fallback: true },
    'Mukta Bold': { data: bold },
  };
}

/** Read on every report, so a saved layout is used without a restart. */
export async function loadTemplate(name: string): Promise<Template> {
  return JSON.parse(await readFile(templatePath(name), 'utf8')) as Template;
}

export async function renderReport(
  layout: Template,
  data: ReportData,
  metrics: Record<string, number> = {},
): Promise<Buffer> {
  const start = performance.now();
  const { template, input } = fillTemplate(layout, data);
  const filled = performance.now();
  const font = await (fonts ??= loadFonts());
  const ready = performance.now();
  const pdf = await generate({
    template,
    inputs: [input],
    plugins: REPORT_PLUGINS,
    options: { font },
  });
  Object.assign(metrics, {
    fillMs: filled - start,
    assetsMs: ready - filled,
    conversionMs: performance.now() - ready,
  });
  return Buffer.from(pdf);
}
