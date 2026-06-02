// CSV serialization for Float64Array rows, with browser-download helper.
export function toCsv(rows: Float64Array[], precision = 8): string {
  const lines: string[] = [];
  for (const row of rows) {
    const cells: string[] = new Array(row.length);
    for (let i = 0; i < row.length; i++) cells[i] = row[i].toPrecision(precision);
    lines.push(cells.join(','));
  }
  return lines.join('\n') + '\n';
}

export function downloadCsv(rows: Float64Array[], filename: string, precision = 8): void {
  const csv = toCsv(rows, precision);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
