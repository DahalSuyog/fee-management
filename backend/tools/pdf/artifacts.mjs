import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function save(folder, file, data, root = 'benchmark-output') {
  const dir = join(root, folder);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, file);
  writeFileSync(path, data, { flag: 'wx', mode: 0o600 });
  console.log('Saved ' + path);
}
export function savePdf(id, engine, { run, request, pdf }, root) {
  const file = 'invoices-' + id + '-' + engine + '.pdf';
  save('pdfs', file, pdf, root);
  return { file, run, request };
}
