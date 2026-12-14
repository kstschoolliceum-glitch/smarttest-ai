export type ReportRow = {
  work: string;
  student: string;
  question: string;
  answer: string;
  points: number | null;
  max: number;
  note: string;
};
const headers = [
  "Работа",
  "Ученик",
  "Вопрос",
  "Ответ",
  "Балл",
  "Максимум",
  "Комментарий",
];
function cells(r: ReportRow) {
  return [r.work, r.student, r.question, r.answer, r.points, r.max, r.note];
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCsv(rows: ReportRow[]) {
  const lines = [headers, ...rows.map(cells)].map((row) =>
    row
      .map((value) => {
        let s = String(value ?? "");
        if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
        return '"' + s.replaceAll('"', '""') + '"';
      })
      .join(";"),
  );
  download(
    new Blob(["\uFEFF", lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
    "SmartTest-journal.csv",
  );
}
export async function exportExcel(rows: ReportRow[]) {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook(),
    ws = wb.addWorksheet("Журнал");
  ws.addRow(headers);
  rows.forEach((r) => ws.addRow(cells(r)));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF673AB7" },
  };
  ws.columns.forEach((col, i) => {
    col.width = [28, 36, 44, 46, 10, 12, 35][i];
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = "A1:G1";
  const data = await wb.xlsx.writeBuffer();
  download(new Blob([new Uint8Array(data)]), "SmartTest-journal.xlsx");
}
