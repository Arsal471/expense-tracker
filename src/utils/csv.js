// 📊 Download rows as a .csv file (opens in Excel / Google Sheets)
// rows = [["Name", "Amount"], ["Ali", 500], ...]
export function downloadCsv(filename, rows) {
  const escape = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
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
