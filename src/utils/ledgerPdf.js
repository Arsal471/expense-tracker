import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatDateEn as formatDate, formatMoneyEn as formatMoney, today } from "./helpers";
import { counts, formatPhone, openingSigned } from "./khata";

const BRAND = [10, 104, 112];
const SLATE_500 = [100, 116, 139];
const MARGIN = 14;

// "Rs 1,500" style but always positive, with Lena/Dena word
const balWord = (n) => (n > 0 ? `${formatMoney(n)} (to get)` : n < 0 ? `${formatMoney(-n)} (to give)` : "Rs 0");

// 📄 Customer ledger PDF: header, summary, every entry with running balance
export function downloadLedger({ customer, ledger, businessName, email, words }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, pageWidth, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(customer.kind === "supplier" ? "Supplier Ledger" : "Customer Ledger", MARGIN, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Generated on ${formatDate(today())}`, MARGIN, 24);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(businessName || "", pageWidth - MARGIN, 16, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(email || "", pageWidth - MARGIN, 24, { align: "right" });

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(customer.name, MARGIN, 46);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...SLATE_500);
  doc.text([formatPhone(customer.phone), customer.address].filter(Boolean).join("  ·  ") || "", MARGIN, 52);

  doc.setTextColor(15, 23, 42);
  doc.text(`Opening balance: ${balWord(openingSigned(customer))}`, MARGIN, 62);
  doc.text(`Total gave: ${formatMoney(customer.gave)}     Total got: ${formatMoney(customer.got)}`, MARGIN, 68);
  doc.setFont("helvetica", "bold");
  doc.text(`Closing balance: ${balWord(customer.balance)}`, MARGIN, 74);

  autoTable(doc, {
    startY: 80,
    head: [["Date", "Description", "Gave", "Got", "Balance"]],
    body: ledger.map((e) => [
      formatDate(e.date),
      (e.note || (e.type === "gave" ? words.gaveNote : words.gotNote)) +
        (e.method ? ` (${e.method})` : "") +
        (e.reversed ? " [REVERSED]" : counts(e) ? "" : e.approval === "pending" ? " [PENDING, NOT COUNTED]" : " [REJECTED]"),
      e.type === "gave" ? formatMoney(e.amount) : "",
      e.type === "got" ? formatMoney(e.amount) : "",
      balWord(e.running),
    ]),
    headStyles: { fillColor: BRAND },
    styles: { fontSize: 9 },
    columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    margin: { left: MARGIN, right: MARGIN },
  });

  const safe = customer.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  doc.save(`ledger-${safe}-${today()}.pdf`);
}
