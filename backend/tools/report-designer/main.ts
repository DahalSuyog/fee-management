import type { BlankPdf, Schema, Template } from '@pdfme/common';
import { Designer } from '@pdfme/ui';
import boldUrl from '../../assets/fonts/Mukta-Bold.ttf?url';
import regularUrl from '../../assets/fonts/Mukta-Regular.ttf?url';
import { REPORT_PLUGINS } from '../../src/common/reports/report-plugins.js';

interface Report {
  template: Template;
  fields: string[];
  rows: { table: string; fields: string[] }[];
}
type Part = 'body' | 'static';

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const reportSelect = element<HTMLSelectElement>('report');
const partSelect = element<HTMLSelectElement>('part');
const rowsSelect = element<HTMLSelectElement>('rows');
const statusText = element('status');

let designer: Designer;
/** The whole layout. The designer only holds the part that is being edited. */
let layout: Template;
let part: Part = 'body';
let saved = '';

async function api(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`/api/reports/${path}`, init);
  if (!response.ok) throw new Error(await response.text());
  return response;
}

/**
 * pdfme's designer can't edit the elements that repeat on every page. So they
 * are shown as if they were the content of a page without margins.
 */
function toDesigner(): Template {
  if (part === 'body') return layout;
  const { width, height, staticSchema = [] } = layout.basePdf as BlankPdf;
  return {
    ...layout,
    basePdf: { width, height, padding: [0, 0, 0, 0] },
    schemas: [staticSchema],
  };
}

/** Copies the edits from the designer back into the layout. */
function readDesigner(): Template {
  const { schemas } = designer.getTemplate();
  layout =
    part === 'body'
      ? { ...layout, schemas }
      : {
          ...layout,
          basePdf: {
            ...(layout.basePdf as BlankPdf),
            staticSchema: schemas.flat() as Schema[],
          },
        };
  return layout;
}

const isDirty = () => JSON.stringify(readDesigner()) !== saved;

/** Runs an action, and shows its result or its error next to the buttons. */
async function run(action: () => Promise<string>) {
  statusText.className = '';
  statusText.textContent = 'Working...';
  try {
    statusText.textContent = await action();
  } catch (error) {
    statusText.className = 'error';
    statusText.textContent = (error as Error).message;
  }
}

function showPlaceholders({ fields, rows }: Report) {
  const group = (title: string, names: string[]) => {
    const label = document.createElement('b');
    label.textContent = title;
    return [
      label,
      ...names.map((name) => {
        const button = document.createElement('button');
        button.textContent = `{${name}}`;
        button.title = 'Copy';
        button.onclick = () =>
          run(async () => {
            await navigator.clipboard.writeText(`{${name}}`);
            return `Copied {${name}}`;
          });
        return button;
      }),
    ];
  };
  element('placeholders').replaceChildren(
    ...group('Anywhere:', fields),
    ...rows.flatMap(({ table, fields }) =>
      group(`In the "${table}" table:`, fields),
    ),
    ...group('Page number:', ['currentPage', 'totalPages']),
  );
}

const post = (method: string): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(readDesigner()),
});

const save = () =>
  run(async () => {
    const request = post('PUT');
    await api(reportSelect.value, request);
    saved = request.body as string;
    return `Saved to backend/assets/reports/${reportSelect.value}.json`;
  });

const preview = () =>
  run(async () => {
    const path = `${reportSelect.value}?rows=${rowsSelect.value}`;
    const pdf = await (await api(path, post('POST'))).blob();
    const frame = element<HTMLIFrameElement>('pdf');
    URL.revokeObjectURL(frame.src);
    frame.src = URL.createObjectURL(pdf);
    element<HTMLDialogElement>('dialog').showModal();
    return '';
  });

async function openReport(name: string) {
  const report = (await (await api(name)).json()) as Report;
  layout = report.template;
  showPlaceholders(report);
  designer.updateTemplate(toDesigner());
  saved = JSON.stringify(readDesigner());
}

async function start() {
  const [names, regular, bold] = await Promise.all([
    api('').then((response) => response.json() as Promise<string[]>),
    ...[regularUrl, boldUrl].map((url) =>
      fetch(url).then((response) => response.arrayBuffer()),
    ),
  ] as const);
  reportSelect.replaceChildren(...names.map((name) => new Option(name, name)));

  designer = new Designer({
    domContainer: element('designer'),
    template: {
      basePdf: { width: 210, height: 297, padding: [10, 10, 10, 10] },
      schemas: [[]],
    },
    plugins: REPORT_PLUGINS,
    options: {
      font: {
        Mukta: { data: regular, fallback: true },
        'Mukta Bold': { data: bold },
      },
    },
  });
  designer.onSaveTemplate(() => void save());
  await openReport(names[0]);

  let openName = names[0];
  reportSelect.onchange = () => {
    const name = reportSelect.value;
    if (isDirty() && !confirm('Discard the changes that are not saved?')) {
      reportSelect.value = openName;
      return;
    }
    openName = name;
    void run(async () => {
      await openReport(name);
      return '';
    });
  };
  partSelect.onchange = () => {
    readDesigner();
    part = partSelect.value as Part;
    designer.updateTemplate(toDesigner());
  };
  element('save').onclick = () => void save();
  element('preview').onclick = () => void preview();
  window.addEventListener('beforeunload', (event) => {
    if (isDirty()) event.preventDefault();
  });
}

void run(async () => {
  await start();
  return '';
});
