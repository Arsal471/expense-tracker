// 📱 "0300-1234567" → "923001234567" (WhatsApp needs the country code). Also used by api/whatsapp.js
export function toWhatsAppNumber(phone = "") {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = "92" + digits.slice(1);
  if (digits.length === 10 && digits.startsWith("3")) digits = "92" + digits;
  if (digits.startsWith("920")) digits = "92" + digits.slice(3); // "+92 (0)300..."
  return digits;
}

export const isPhone = (phone = "") => /^[\d\s()+.-]+$/.test(phone.trim()) && /^[1-9]\d{9,14}$/.test(toWhatsAppNumber(phone));
