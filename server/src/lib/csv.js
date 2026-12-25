// Spreadsheet apps run a cell that starts with one of these as a formula.
// A leading apostrophe makes Excel and Sheets show it as plain text instead (CSV injection).
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeField(value) {
  let text = value == null ? '' : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  // A comma, quote or line break would split the cell, so wrap it in quotes and double any quotes inside.
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

// rows: an array of arrays, the first being the header row.
// The BOM at the start makes Excel read the file as UTF-8, so "₹" and accented names show correctly.
export function toCsv(rows) {
  return '\uFEFF' + rows.map((row) => row.map(escapeField).join(',')).join('\r\n') + '\r\n';
}

// A date -> "2026-12-26", or '' when there is none.
export function csvDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}
