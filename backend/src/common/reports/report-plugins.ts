import { image, line, barcodes, rectangle, table, text } from '@pdfme/schemas';

/**
 * The elements a report can contain. The designer shows these in its toolbar
 * and the backend draws them, so both must use this same list.
 */
export const REPORT_PLUGINS = {
  Text: text,
  Table: table,
  Image: image,
  Line: line,
  Rectangle: rectangle,
  QR: barcodes.qrcode,
};
