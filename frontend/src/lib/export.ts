import { downloadBlob, toCsv } from './utils';

export type ExportFormat = 'CSV' | 'XLSX' | 'PDF';
export interface ExportColumn<T> {
  key: keyof T & string;
  label: string;
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const cell = (v: unknown) => (v == null ? '' : Array.isArray(v) ? v.join('; ') : typeof v === 'object' ? JSON.stringify(v) : (v as string | number));

/**
 * Client-side export of data the user is already authorised to see on screen.
 * Server-side exports (reports.export) should be preferred for large or audited datasets.
 */
export async function exportRows<T extends Record<string, unknown>>(format: ExportFormat, rows: T[], columns: ExportColumn<T>[], baseName: string, title?: string) {
  const name = `${baseName}-${stamp()}`;
  if (format === 'CSV') {
    downloadBlob(toCsv(rows, columns), `${name}.csv`);
    return;
  }
  if (format === 'XLSX') {
    const { default: writeXlsxFile } = await import('write-excel-file/browser');
    const header = columns.map((c) => ({ value: c.label, fontWeight: 'bold' as const }));
    const data = rows.map((r) => columns.map((c) => {
      const v = cell(r[c.key]);
      return { value: typeof v === 'number' ? v : String(v) };
    }));
    const blob = await writeXlsxFile([header, ...data], { sheet: (title ?? baseName).slice(0, 30), columns: columns.map(() => ({ width: 22 })), stickyRowsCount: 1 }).toBlob();
    downloadBlob(blob, `${name}.xlsx`);
    return;
  }
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait', unit: 'pt' });
  doc.setFontSize(14);
  doc.text(title ?? baseName, 40, 40);
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text(`CrewRail · Ontario Northland Transportation Commission · Generated ${new Date().toLocaleString('en-CA')}`, 40, 56);
  autoTable(doc, {
    startY: 70,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(cell(r[c.key])))),
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: [15, 23, 42] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });
  doc.save(`${name}.pdf`);
}
