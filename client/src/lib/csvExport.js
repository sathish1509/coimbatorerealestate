const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value, { asText = false } = {}) {
  let str = String(value ?? '');
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  } else if (asText && str.length > 0 && !str.startsWith("'")) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvContent(headers, rows, textColumnIndices = []) {
  const textSet = new Set(textColumnIndices);
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) =>
    row.map((cell, idx) => sanitizeCsvCell(cell, { asText: textSet.has(idx) })).join(',')
  );
  return [headerLine, ...dataLines].join('\n');
}

export function downloadCsv(filename, headers, rows, textColumnIndices = []) {
  const csv = buildCsvContent(headers, rows, textColumnIndices);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

