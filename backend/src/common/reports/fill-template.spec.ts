import type { Schema, Template } from '@pdfme/common';
import { fillTemplate, type ReportData } from './fill-template.js';

const data: ReportData = {
  fields: { total: '1500.00', search: '{1+1}' },
  rows: { students: [{ name: 'आशा' }, { name: '{total}' }] },
};

const schema = (content: string, extra: Partial<Schema> = {}): Schema => ({
  name: 'title',
  type: 'text',
  content,
  position: { x: 0, y: 0 },
  width: 10,
  height: 10,
  ...extra,
});

const layout = (page: Schema[], everyPage: Schema[] = []): Template => ({
  schemas: [page],
  basePdf: {
    width: 210,
    height: 297,
    padding: [10, 10, 10, 10],
    staticSchema: everyPage,
  },
});

const fillOne = (element: Schema) => {
  const { template, input } = fillTemplate(layout([element]), data);
  return { schema: template.schemas[0][0], input };
};

describe('fillTemplate', () => {
  it('passes data as input, which pdfme never evaluates', () => {
    const { schema: filled, input } = fillOne(schema('{total} for {search}'));
    expect(input).toEqual({ title: '1500.00 for {1+1}' });
    expect(filled.readOnly).toBe(false);
  });

  it('leaves page numbers to pdfme', () => {
    const { schema: filled, input } = fillOne(schema('Page {currentPage}'));
    expect(filled).toMatchObject({
      content: 'Page {currentPage}',
      readOnly: true,
    });
    expect(input).toEqual({});
  });

  it('fills the elements that repeat on every page', () => {
    const { template } = fillTemplate(layout([], [schema('{total}')]), data);
    expect(template.basePdf).toMatchObject({
      staticSchema: [{ content: '1500.00', readOnly: false }],
    });
  });

  const table = (name: string, rows: string[][]) =>
    schema(JSON.stringify(rows), { name, type: 'table' });

  it('repeats the first row of a list table for every item', () => {
    const { schema: filled } = fillOne(
      table('students', [['{name} ({total})', 'x'], ['ignored']]),
    );
    expect(JSON.parse(filled.content!)).toEqual([
      ['आशा (1500.00)', 'x'],
      ['{total} (1500.00)', 'x'],
    ]);
  });

  it('fills every row of any other table', () => {
    const { schema: filled } = fillOne(table('totals', [['A'], ['{total}']]));
    expect(JSON.parse(filled.content!)).toEqual([['A'], ['1500.00']]);
  });

  it.each([
    ['an unknown placeholder', schema('{nope}'), /uses {nope}/],
    ['a list value outside its table', schema('{name}'), /uses {name}/],
    ['a list table without rows', table('students', []), /needs one row/],
    ['data mixed with a page number', schema('{total} {date}'), /mixes/],
  ])('rejects %s', (_, element, message) => {
    expect(() => fillOne(element)).toThrow(message);
  });
});
