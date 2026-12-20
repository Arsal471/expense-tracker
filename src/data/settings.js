// ⚙️ Business settings: users/<uid>/settings/profile
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useUserCollection } from "../hooks/useUserCollection";

export const DEFAULT_TEMPLATE =
  "Assalam-o-Alaikum {customer_name},\n\n" +
  "This is a friendly reminder regarding your outstanding balance of PKR {amount}.\n\n" +
  "Please clear your pending payment at your convenience.\n\nThank you!\n{business_name}";

export function saveSettings(uid, data) {
  return setDoc(doc(db, "users", uid, "settings", "profile"), data, { merge: true });
}

// { businessName, businessPhone, reminderTemplate } with sensible defaults
export function useSettings(user) {
  const { items, loading } = useUserCollection(user.uid, "settings");
  const saved = items.find((d) => d.docId === "profile") || {};
  return {
    loading,
    businessName: saved.businessName || user.displayName || "",
    businessPhone: saved.businessPhone || "",
    reminderTemplate: saved.reminderTemplate || DEFAULT_TEMPLATE,
    saved,
  };
}

export function fillTemplate(template, { name, amount, businessName }) {
  return template
    .replaceAll("{customer_name}", name)
    .replaceAll("{amount}", Number(amount).toLocaleString("en-PK"))
    .replaceAll("{business_name}", businessName || "")
    .trim();
}
