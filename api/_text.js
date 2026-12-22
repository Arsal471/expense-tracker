// Texts of push notifications, in the language of the phone that gets them
const TEXT = {
  en: {
    add: "{name} added an entry of {amount}. Accept or reject it.",
    edit: "{name} changed an entry to {amount}. Accept or reject it.",
    remove: "{name} wants to delete an entry of {amount}. Accept or reject it.",
    accept: "{name} accepted your entry of {amount}.",
    reject: "{name} rejected your entry of {amount}.",
  },
  ur: {
    add: "{name} نے {amount} کا اندراج کیا۔ منظور یا مسترد کریں۔",
    edit: "{name} نے اندراج بدل کر {amount} کر دیا۔ منظور یا مسترد کریں۔",
    remove: "{name} {amount} کا اندراج مٹانا چاہتے ہیں۔ منظور یا مسترد کریں۔",
    accept: "{name} نے آپ کا {amount} کا اندراج منظور کر لیا۔",
    reject: "{name} نے آپ کا {amount} کا اندراج مسترد کر دیا۔",
  },
};

export function pushText(lang, action, name, amount) {
  const text = (TEXT[lang] || TEXT.en)[action];
  return text && text.replace("{name}", name).replace("{amount}", "Rs " + Number(amount).toLocaleString("en-PK"));
}
