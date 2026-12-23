import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { newEntryId, saveSharedPhoto, saveStep } from "../data/shares";
import { notifyMember } from "../data/notify";
import { acceptStep, editStep, newItem, otherMember, rejectStep, removeStep, toValues, withdrawStep } from "../utils/shares";
import { showDone } from "../utils/notice";
import { t } from "../i18n";

// ✍️ Everything a user can do with entries of a shared khata. entry = an entry from useKhata()
export function useSharedKhata() {
  const { user } = useAuth();
  const { groups } = useKhata();
  const uid = user.uid;

  const find = (entry) => {
    const group = groups.find((g) => g.share.docId === entry.shareId);
    return { share: group.share, item: group.entries.find((e) => e.docId === entry.docId) };
  };

  async function save(share, id, data, event, amount, isNew) {
    const ok = await saveStep(share.docId, id, data, isNew);
    if (!ok || !event) return;
    notifyMember(user, { shareId: share.docId, entryId: id, customerId: share.parties[uid], name: share.names[otherMember(share, uid)] || "", event, amount });
  }

  return {
    // form = { type, amount, date, note, method, attachmentId, dueDate }, photo = a new picture (data URL) or ""
    add(share, form, photo) {
      const values = toValues({ ...form, attachmentId: photo ? saveSharedPhoto(share.docId, uid, photo) : "" }, share, uid);
      const id = newEntryId();
      const item = newItem(values, uid);
      save(share, id, item, "add", form.amount, true);
      return () => save(share, id, withdrawStep(item, uid)); // undo, refused if they have accepted it by then
    },
    edit(entry, form, photo) {
      const { share, item } = find(entry);
      const values = toValues({ ...form, attachmentId: photo ? saveSharedPhoto(share.docId, uid, photo) : form.attachmentId }, share, uid);
      save(share, item.docId, editStep(item, uid, values), "edit", form.amount);
    },
    remove(entry) {
      const { share, item } = find(entry);
      save(share, item.docId, removeStep(item, uid), "remove", entry.amount);
    },
    accept(entry) {
      const { share, item } = find(entry);
      save(share, item.docId, acceptStep(item, uid), "accept", (entry.change || entry).amount);
      showDone(t("Accepted"));
    },
    reject(entry, reason) {
      const { share, item } = find(entry);
      save(share, item.docId, rejectStep(item, uid, reason), "reject", (entry.change || entry).amount);
      showDone(t("Rejected"));
    },
    withdraw(entry) {
      const { share, item } = find(entry);
      save(share, item.docId, withdrawStep(item, uid));
    },
  };
}
