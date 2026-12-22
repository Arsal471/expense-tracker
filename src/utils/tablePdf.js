import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatDateEn as formatDate, today } from "./helpers";

const BRAND = [10, 104, 112];
const MARGIN = 14;

// 📄 Generic report PDF: header band, summary lines, one table
// report = { title, subtitle, summary: [[label, value]], head: [...], body: [[...]], filename }
export function downloadTablePdf(report, { businessName, email }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, w, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(report.title, MARGIN, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`${report.subtitle}  ·  Generated on ${formatDate(today())}`, MARGIN, 24);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(businessName || "", w - MARGIN, 16, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(email || "", w - MARGIN, 24, { align: "right" });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  let y = 44;
  report.summary.forEach(([label, value]) => {
    doc.setFont("helvetica", "normal");
    doc.text(label, MARGIN, y);
    doc.setFont("helvetica", "bold");
    doc.text(String(value), MARGIN + 55, y);
    y += 6;
  });

  autoTable(doc, {
    startY: y + 2,
    head: [report.head],
    body: report.body.length ? report.body : [[{ content: "No entries", colSpan: report.head.length }]],
    headStyles: { fillColor: BRAND },
    styles: { fontSize: 9 },
    margin: { left: MARGIN, right: MARGIN },
  });

  doc.save(report.filename + ".pdf");
}
