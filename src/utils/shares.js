// 🤝 Khata kept by two people (no Firestore in here, only the logic).
// shares/<sid>/entries/<id>:
//   accepted   the version both agreed on, or null. ONLY this one counts in balances
//   proposed   the new version that waits for an answer (or was rejected), or null
//   remove     true: someone asked to delete the entry
//   status     pending | accepted | rejected | deleted
//   by         who asked for the last change
//   history    [{ by, at, action, values?, reason? }], oldest first
// "type" is always as the OWNER of the share sees it. For the other person it is turned around:
// what the shop "gave" is what the customer "got".
import { openingSigned, kindOf } from "./khata.js";

const flip = (type) => (type === "gave" ? "got" : "gave");
const isOwner = (share, uid) => share.owner === uid;
export const otherMember = (share, uid) => share.members.find((m) => m !== uid);

// An entry from the form or the private khata → what is stored
export function toValues(entry, share, uid) {
  return {
    type: isOwner(share, uid) ? entry.type : flip(entry.type),
    amount: entry.amount,
    date: entry.date,
    note: (entry.note || "").slice(0, 1000),
    method: entry.method || "",
    attachmentId: entry.attachmentId || "",
    dueDate: entry.dueDate || "",
  };
}

const fromValues = (values, share, uid) => values && { ...values, type: isOwner(share, uid) ? values.type : flip(values.type) };

// A stored entry → the same shape as an entry in the private khata, as this user sees it
export function toEntry(item, share, uid) {
  const { accepted, proposed, remove, status, by, reason, history, createdAt, createdBy, docId } = item;
  const open = status === "pending" || status === "rejected";
  return {
    ...fromValues(accepted || proposed, share, uid),
    docId,
    shareId: share.docId,
    customerId: share.parties[uid],
    reversed: false,
    createdAt,
    counted: Boolean(accepted) && status !== "deleted",
    approval: status,
    change: accepted && open && !remove ? fromValues(proposed, share, uid) : null, // the asked-for new version
    removing: open && remove,
    mine: by === uid,
    needsMe: status === "pending" && by !== uid,
    reason,
    history: history.map((h) => ({ ...h, mine: h.by === uid, values: fromValues(h.values, share, uid) || null })),
    // Cash the other person wrote down before you joined was never in your cashbook
    noCash: !isOwner(share, uid) && createdBy !== uid && createdAt < (share.joinedAt || 0),
  };
}

// 🔀 Private entries + shared ones. The private copy of a shared entry stays as a safety copy and is left out here.
// groups = [{ share, entries }] for live and ended shares. Returns { items, removed }
export function mergeEntries(privateItems, groups, uid) {
  const shared = groups.flatMap(({ share, entries }) => entries.map((e) => toEntry(e, share, uid)));
  const ids = new Set(shared.map((e) => e.docId));
  return {
    items: [...privateItems.filter((e) => !ids.has(e.docId)), ...shared.filter((e) => e.approval !== "deleted")],
    removed: shared.filter((e) => e.approval === "deleted"),
  };
}

// What each step does to the stored entry
const step = (item, uid, action, extra, change) => ({
  ...change,
  history: [...item.history, { by: uid, at: Date.now(), action, ...extra }],
});

export const newItem = (values, uid, createdAt = Date.now()) => ({
  accepted: null, proposed: values, remove: false, status: "pending", by: uid, reason: "",
  history: [{ by: uid, at: Date.now(), action: "add", values }],
  createdAt, createdBy: uid,
});

// The owner's khata as it was before the other person joined: they agree to it by joining
export const copiedItem = (values, uid, createdAt) => ({
  accepted: values, proposed: null, remove: false, status: "accepted", by: uid, reason: "",
  history: [{ by: uid, at: createdAt, action: "add", values }],
  createdAt, createdBy: uid,
});

export const editStep = (item, uid, values) =>
  step(item, uid, "edit", { values }, { proposed: values, remove: false, status: "pending", by: uid, reason: "" });

export const removeStep = (item, uid) =>
  step(item, uid, "remove", {}, { proposed: null, remove: true, status: "pending", by: uid, reason: "" });

export const acceptStep = (item, uid) =>
  step(item, uid, "accept", {}, {
    accepted: item.remove ? item.accepted : item.proposed,
    proposed: null, remove: false, status: item.remove ? "deleted" : "accepted", reason: "",
  });

export const rejectStep = (item, uid, reason) =>
  step(item, uid, "reject", { reason }, { status: "rejected", reason });

export const withdrawStep = (item, uid) =>
  step(item, uid, "withdraw", {}, { proposed: null, remove: false, status: item.accepted ? "accepted" : "deleted", reason: "" });

// The other person's new customer / supplier when they join: everything turned around
export function partyFromShare(share) {
  const opening = -share.opening;
  return {
    name: (share.names[share.owner] || "Khata").slice(0, 40),
    phone: share.phones[share.owner] || "",
    address: "",
    notes: "",
    openingBalance: Math.abs(opening),
    openingType: opening < 0 ? "payable" : "receivable",
    kind: share.kind === "supplier" ? "customer" : "supplier",
  };
}

export const shareInfo = (customer) => ({ opening: openingSigned(customer), kind: kindOf(customer) });

export const joinUrl = (sid) => `${window.location.origin}/join/${sid}`;

// 🔔 What the OTHER person did, newest first: [{ key, at, action, name, customerId, shareId, entryId, amount, reason }]
export function shareEvents(groups, uid) {
  const events = [];
  groups.forEach(({ share, entries }) => {
    const other = otherMember(share, uid);
    if (share.state !== "live" || !other) return;
    const base = { name: share.names[other] || "", customerId: share.parties[uid], shareId: share.docId };
    if (share.owner === uid) events.push({ ...base, key: share.docId, at: share.joinedAt, action: "join" });
    entries.forEach((item) => {
      let amount = 0; // of the version this step was about
      item.history.forEach((h, i) => {
        amount = h.values?.amount || amount;
        if (h.by === uid || (h.action === "add" && h.at < share.joinedAt)) return;
        events.push({ ...base, key: item.docId + ":" + i, at: h.at, action: h.action, entryId: item.docId, amount, reason: h.reason || "" });
      });
    });
  });
  return events.sort((a, b) => b.at - a.at);
}
