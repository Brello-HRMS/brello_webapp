/**
 * Lazily loads `exceljs` and downloads an array of flat row objects as an `.xlsx` file.
 */
export async function exportRowsToExcel(
  rows: Record<string, unknown>[],
  filename: string,
  sheetName = 'Sheet1',
): Promise<void> {
  if (!rows.length) return;

  const ExcelJS = await import('exceljs');
  const Workbook = ExcelJS.Workbook ?? ExcelJS.default?.Workbook;
  const workbook = new Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  const headers = Object.keys(rows[0]);
  worksheet.columns = headers.map((key) => ({
    header: key,
    key,
    width: Math.max(12, key.length + 4),
  }));

  for (const row of rows) {
    worksheet.addRow(row);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
