const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

export function csvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);

  let text = String(value);
  if (FORMULA_START.test(text)) text = "'" + text;
  if (NEEDS_QUOTES.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
  return text;
}

export function toCsv(columns, rows) {
  const lines = [columns.map((c) => csvCell(c.header)).join(",")];
  for (const row of rows) {
    lines.push(columns.map((c) => csvCell(row[c.key])).join(","));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}