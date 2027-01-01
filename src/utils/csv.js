// 📊 Download rows as a .csv file (opens in Excel / Google Sheets)
// rows = [["Name", "Amount"], ["Ali", 500], ...]
// A name like "=1+1" would run as a formula in Excel. An apostrophe in front makes it plain text.
// Numbers, phone numbers and amounts ("-500", "+923001234567", "-Rs 500") are safe and stay as they are
const SAFE = /^[+-]?([^\s\d=+@|(!-]{1,4}[\s\u00a0])?[\d\s.,-]+$/;
export const plainText = (s) => (/^[=+\-@\t\r]/.test(s) && !SAFE.test(s) ? "'" + s : s);

export function downloadCsv(filename, rows) {
  const escape = (v) => {
    const s = v === null || v === undefined ? "" : typeof v === "string" ? plainText(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = "\uFEFF" + rows.map((r) => r.map(escape).join(",")).join("\r\n"); // BOM so Excel reads Urdu/UTF-8
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
