import type { Schema, Template } from '@pdfme/common';

/** What a report prints. Every value is already formatted as text. */
export interface ReportData {
  /** Single values. `{generatedAt}` in the layout prints `fields.generatedAt`. */
  fields: Record<string, string>;
  /** Lists, by the name of the table that prints them. */
  rows: Record<string, Record<string, string>[]>;
}

/** Values that pdfme fills in by itself. */
export const PDFME_VALUES = ['currentPage', 'totalPages', 'date', 'dateTime'];

const PLACEHOLDER = /\{\s*(\w+)\s*\}/g;

/**
 * Puts the data into a layout made with the report designer.
 *
 * pdfme can do this too, but it evaluates the data as code: "1500.00" becomes
 * 1500 and a search for "{1+1}" becomes 2. So the data is filled in here, and
 * pdfme prints the result as it is.
 */
export function fillTemplate(template: Template, data: ReportData) {
  const input: Record<string, string> = {};

  const fill = (schema: Schema): Schema => {
    if (schema.type === 'table') {
      // pdfme never evaluates the content of a read-only table.
      return { ...schema, readOnly: true, content: fillTable(schema, data) };
    }
    const content = schema.content ?? '';
    const names = placeholders(content);
    const ownNames = names.filter((name) => !PDFME_VALUES.includes(name));
    if (ownNames.length === 0) {
      // Fixed text, or a page number: pdfme evaluates read-only content.
      return { ...schema, readOnly: true };
    }
    if (ownNames.length < names.length) {
      throw new Error(
        `"${schema.name}" mixes report data with a page number or date. Use two separate texts.`,
      );
    }
    const filled = fillText(content, data.fields, schema.name);
    input[schema.name] = filled;
    return { ...schema, readOnly: false, content: filled };
  };

  const { basePdf } = template;
  const filled: Template = {
    ...template,
    schemas: template.schemas.map((page) => page.map(fill)),
    basePdf:
      typeof basePdf === 'object' && 'staticSchema' in basePdf
        ? { ...basePdf, staticSchema: basePdf.staticSchema?.map(fill) }
        : basePdf,
  };
  return { template: filled, input };
}

/**
 * A table named after a list repeats its first row for every item. The cells of
 * any other table are filled in from the single values.
 */
function fillTable(schema: Schema, { fields, rows }: ReportData): string {
  const cells = JSON.parse(schema.content || '[]') as string[][];
  const fillRow = (row: string[], values: Record<string, string>) =>
    row.map((cell) => fillText(cell, values, schema.name));

  const items = Object.hasOwn(rows, schema.name) ? rows[schema.name] : null;
  if (!items) return JSON.stringify(cells.map((row) => fillRow(row, fields)));

  const [pattern] = cells;
  if (!pattern) {
    throw new Error(`Table "${schema.name}" needs one row with placeholders.`);
  }
  return JSON.stringify(
    items.map((item) => fillRow(pattern, { ...fields, ...item })),
  );
}

function fillText(
  text: string,
  values: Record<string, string>,
  element: string,
): string {
  return text.replace(PLACEHOLDER, (placeholder, name: string) => {
    if (!Object.hasOwn(values, name)) {
      throw new Error(
        `"${element}" uses ${placeholder}, which does not exist here. Available: ${Object.keys(values).join(', ')}.`,
      );
    }
    return values[name];
  });
}

const placeholders = (text: string) =>
  [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);
