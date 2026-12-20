// 🔁 Recurring business expenses
// template (users/<uid>/recurring/<id>): { category, amount, method, note, day, startMonth, active }
// Each month gets ONE expense with a fixed id "rec-<templateId>-<YYYY-MM>",
// so running this on several devices never makes duplicates.

function addMonth(month) {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

// Expenses that should exist by today but don't yet: [{ id, data }]
export function dueRecurring(templates, existingIds, todayStr) {
  const out = [];
  const thisMonth = todayStr.slice(0, 7);
  const todayDay = Number(todayStr.slice(8, 10));
  templates.forEach((t) => {
    if (!t.active || !t.startMonth) return;
    let guard = 0;
    for (let month = t.startMonth; month <= thisMonth && guard < 120; month = addMonth(month), guard++) {
      if (month === thisMonth && t.day > todayDay) break; // not due yet this month
      const id = `rec-${t.docId}-${month}`;
      if (existingIds.has(id)) continue;
      const date = `${month}-${String(t.day).padStart(2, "0")}`;
      out.push({
        id,
        data: {
          kind: "expense",
          category: t.category,
          amount: t.amount,
          method: t.method,
          note: t.note || "",
          date,
          recurringId: t.docId,
          createdAt: new Date(date + "T00:00:00").getTime(),
        },
      });
    }
  });
  return out;
}
