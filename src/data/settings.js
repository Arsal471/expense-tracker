// ⚙️ Business settings: users/<uid>/settings/profile
import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { getCurrency } from "../utils/currency";
import { formatMoney } from "../utils/helpers";
import { isUrdu, ltr, t } from "../i18n";
import { useUserCollection } from "../hooks/useUserCollection";
import { save } from "./save";

// Written for rupees; with another currency the amount brings its own mark
const RUPEES = [["PKR {amount}", "{currency}"], ["{amount} روپے", "{currency}"]];

const TEMPLATE_EN =
  "Assalam-o-Alaikum {customer_name},\n\n" +
  "This is a friendly reminder regarding your outstanding balance of PKR {amount}.\n\n" +
  "Please clear your pending payment at your convenience.\n\nThank you!\n{business_name}";
const TEMPLATE_UR =
  "السلام علیکم {customer_name}،\n\n" +
  "یاد دہانی: آپ کے ذمے {amount} روپے باقی ہیں۔\n\n" +
  "مہربانی کر کے جلد ادا کر دیں۔ شکریہ!\n{business_name}";
export const DEFAULT_TEMPLATE = isUrdu ? TEMPLATE_UR : TEMPLATE_EN;
// The default message follows the app language, so it is not saved as the user's own
export const isDefaultTemplate = (text) => !text || text === TEMPLATE_EN || text === TEMPLATE_UR;

// Resolves to false when it was refused; the user has then seen a message
export function saveSettings(uid, data) {
  return save(() => setDoc(doc(db, "users", uid, "settings", "profile"), data, { merge: true }));
}

// 🖼️ Profile photo: users/<uid>/settings/photo { dataUrl }, a small picture so it needs no paid storage
const photoDoc = (uid) => doc(db, "users", uid, "settings", "photo");
export const savePhoto = (uid, dataUrl) => save(() => setDoc(photoDoc(uid), { dataUrl }));
export const removePhoto = (uid) => save(() => deleteDoc(photoDoc(uid)));
export const usePhoto = (uid) => useUserCollection(uid, "settings").items.find((d) => d.docId === "photo")?.dataUrl || "";

// { businessName, phone (personal), businessPhone, paymentDetails, reminderTemplate } with sensible defaults
export function useSettings(user) {
  const { items, loading } = useUserCollection(user.uid, "settings");
  const saved = items.find((d) => d.docId === "profile") || {};
  return {
    loading,
    businessName: saved.businessName || user.displayName || "",
    phone: saved.phone || "",
    businessPhone: saved.businessPhone || "",
    paymentDetails: saved.paymentDetails || "", // e.g. "Easypaisa 0300-1234567 (Arsal)"
    reminderTemplate: isDefaultTemplate(saved.reminderTemplate) ? DEFAULT_TEMPLATE : saved.reminderTemplate,
    saved,
  };
}

// Payment details go where the message has {payment_details}, otherwise at the end
export function fillTemplate(template, { name, amount, businessName, paymentDetails }) {
  const pay = paymentDetails ? t("Pay here: {0}", ltr(paymentDetails)) : "";
  const full = template.includes("{payment_details}") || !pay ? template : template + "\n\n{payment_details}";
  // the default messages say "rupees" in words: change that when the user has another currency
  const text = isDefaultTemplate(template) && getCurrency() !== "PKR" ? RUPEES.reduce((s, [from, to]) => s.replace(from, to), full) : full;
  return text
    .replaceAll("{currency}", formatMoney(Number(amount)))
    .replaceAll("{payment_details}", pay)
    .replaceAll("{customer_name}", name)
    .replaceAll("{amount}", ltr(Number(amount).toLocaleString("en-PK")))
    .replaceAll("{business_name}", businessName || "")
    .trim();
}
