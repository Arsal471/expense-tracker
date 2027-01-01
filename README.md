# Expense Tracker

A personal budget tracker built with **React**, **Tailwind CSS** and **Firebase Authentication**.
Track money coming in and going out — each user logs in and sees only their own data.

## ✨ Features

- 🔐 Sign up / log in with **Email & Password** or **Google**, plus password reset
- 📧 **Email verification** — new email accounts must verify before using the app
- ➕➖ Track **income**, **expenses** and **savings** (add, edit in a modal, delete) with validation
- 🏦 **Savings** — move money into savings pots (General, Emergency Fund, Goal or your own) and withdraw it back
- 🏠 **Home dashboard** — money spent, in, out and net for this week, this month or your own dates; tabs for Expenses (pie chart and spending over time), Khata (who owes whom) and Loans
- 📋 **Loans list** — everyone you lent to (or borrowed from) with amount, date, due date and note; part payments lower what is left, and paid loans move to the history
- 🤝 **Loans** — record money you borrowed or lent and every repayment; see who owes whom per person and filter the list by person
- 🏷️ Categories for expenses (Food, Travel, Bills…) and income sources (Salary, Freelance, Business…), plus **custom categories** under "Other"
- 📊 Summary cards: **total balance** (current + savings), **current balance**, **savings**, this month's income & expenses, and spending this week
- 🔍 Filter by type, category / person and month
- 📅 Monthly summary with income vs expense bars and net total — click a month to filter
- 📄 **PDF report** of the filtered entries — totals, breakdown by category / source / savings pot, loan balances per person and full table
- 🌙 Dark mode (remembered across visits)
- 📱 Responsive layout for mobile and desktop
- 💾 **Backup & Restore** — save all data as a JSON file (share sheet on phones) and restore it on any device without duplicates
- 📒 **Digital Khata** — customers with opening balance, "You Gave" (udhaar) / "You Got" (payment, with method: Cash, Easypaisa, JazzCash, Raast…), per-customer running balance, total Lena/Dena, search & filter, saved entries stay as written (only the "what for" note can be changed, no delete), a person can be deleted only when their balance is zero, WhatsApp payment reminder and customer ledger PDF
- 🚚 **Suppliers** — separate supplier ledgers (purchases on credit, payments made, outstanding payable)
- 💵 **Cashbook** — daily / weekly / monthly opening, cash in, cash out and closing cash; cash expenses and cash khata payments are added automatically
- 🧾 **Business expenses** — kept separate from personal ones, PRD default categories plus custom ones, monthly breakdown
- 📊 **Business dashboard** and **CSV export** (balances, cashbook, expenses)
- 🔔 **Payment reminders** — due date per customer, overdue / due-soon list on the dashboard, editable WhatsApp or SMS message (never sent automatically) and reminder history
- 📊 **Reports** — receivables, payables, monthly cashbook, business expenses, income and transaction history as PDF or CSV
- 📎 **Receipt photos** on khata entries and business expenses (compressed and stored in Firestore, no paid Storage plan needed)
- ⚙️ **Settings** — business name and phone (used on PDFs and reminders) and your own reminder message
- 🔁 **Recurring business expenses** — rent, salaries etc. are added automatically every month (no duplicates across devices)
- 📇 **Contacts inside the app** with search — filled once from the phone's own picker (Android Chrome) or a `.vcf` file (any phone), kept on that phone only; numbers are saved with the country code
- 🔔 **Daily notification** for due / overdue payments when the app is opened (opt-in in Settings)
- 💾 **Khata backup & restore** — JSON copy of customers, suppliers, khata, cashbook, expenses and settings
- ☁️ **Cloud sync with Firestore** — data syncs across all your devices and works offline; old localStorage data is moved to the cloud automatically
- 🧾 **WhatsApp receipt** for any khata entry, with your Easypaisa / JazzCash details in receipts and reminders
- 🔒 **PIN lock** per device, **Undo** after deleting an entry, and a warning before adding the same person twice
- 🌐 **English and Urdu** — pick the language on the login screen or in Settings; Urdu runs right to left, and WhatsApp messages are in Urdu too (PDF and CSV files stay in English)
- 🤝 **Live Khata** — its own tab in the khata list, and one button on a customer's page for keeping the khata together or sending the customer link
- 🔎 **Search and sort** the entries of one khata by description, amount or date
- 🔗 **Customer link** — a read-only page of one customer's khata, opened without login; they can answer "right" or "wrong", and you can turn the link off
- 🤝 **Khata kept by two people** — invite a customer or supplier who has an account; both can add entries and change their note, invited by email inside the app or by link; a change counts only after the other one accepts it (or rejects it with a reason), with the full change history on every entry
- 🔔 **Notifications** — push or in-app for people with an account, a ready WhatsApp message or SMS for everyone else (you press Send), and a log of how each one was sent
- 🛎️ **Notifications tab** with unread badge and "Mark all as read"; tapping one opens the entry, loan or expense
- 👤 **Profile tab** — photo, name, phone, password, notification types, theme, currency (display only) and log out
- ⏱️ **Payment record** — how many days a customer usually takes to pay, and how many payments came by the due date
- 📲 **Installable PWA** — add it to your phone's home screen; opens full-screen and works offline

## 🛠️ Tech Stack

- React 19 + Vite
- Tailwind CSS v4
- Firebase Authentication + Cloud Firestore (offline cache)
- React Router (protected routes)
- jsPDF + jspdf-autotable (PDF reports, loaded on demand)
- Hooks used: `useReducer`, `useMemo`, `useCallback`, `useContext`, `useRef`, `useEffect`, `React.memo`

## 🚀 Run Locally

```bash
git clone https://github.com/Arsal471/expense-tracker.git
cd expense-tracker
npm install
```

Create a `.env` file in the project root (see `.env.example`) and add your Firebase web app config:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

In the Firebase console, enable **Email/Password** and **Google** under *Authentication → Sign-in method*. Then:

```bash
npm run dev
```

### ☁️ Firestore setup (one time)

1. Firebase console → **Build → Firestore Database → Create database** (production mode, any location).
2. **Rules** tab → paste the contents of [`firestore.rules`](firestore.rules) → **Publish**.

### 📲 Push notifications (optional, free)

Without this, the other person still sees everything live inside the app. To also reach a closed app:

1. Run `npx web-push generate-vapid-keys`.
2. In Vercel → **Settings → Environment Variables**, add `VITE_VAPID_PUBLIC_KEY` (Public Key) and `VAPID_PRIVATE_KEY` (Private Key, keep it secret), then redeploy.
3. In the app, turn on notifications in **Settings**. On iPhone, add the app to the Home Screen first.

The sender is [`api/notify.js`](api/notify.js), a Vercel function. It reads Firestore with the sender's own login, so it needs no Firebase admin key.

### 💬 Send links on WhatsApp from inside the app (optional, paid)

Without this, the WhatsApp buttons open WhatsApp and you press Send. With it, one tap sends the invitation or customer link and the app stays open. Meta charges per message.

1. [Meta for Developers](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started) → create an app with the WhatsApp use case, add a phone number and a payment method. The number becomes the sender.
2. WhatsApp Manager → **Message templates**: make two **Utility** templates in the same language, each with one **Visit website** button of type **Dynamic**:

   | Name | Body | Button URL |
   | --- | --- | --- |
   | `khata_invite` | `Assalam-o-Alaikum {{1}}, {{2}} has invited you to keep your khata together. Open the link below, log in and join.` | `https://<your app>/join/{{1}}` |
   | `khata_link` | `Assalam-o-Alaikum {{1}}, your khata with {{2}} is ready. Open the link below to check your entries and balance.` | `https://<your app>/k/{{1}}` |

3. Business Settings → **System users** → make a permanent token with the `whatsapp_business_messaging` permission.
4. In Vercel add `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` (the phone number ID, not the number), `WHATSAPP_SENDERS` (login emails that may send at your cost, separated by commas) and `WHATSAPP_LANG` (the template language, `en` by default), then redeploy.

The sender is [`api/whatsapp.js`](api/whatsapp.js). It only sends these two templates, and only to numbers saved in the sender's own khata.

## 📌 Notes

Data is stored in **Cloud Firestore** under `users/<uid>/` (`expenses`, `customers`, `khata`, `business`, `reminders`, `attachments`, `recurring`, `settings`, `notifications`), so each user only sees their own data. Customer links are separate copies in `links/<token>` (anyone with the link can open that one khata) and the answers are in `linkReplies/<token>`. A khata kept by two people is in `shares/<id>`, readable only by those two (and, until someone joins, by a logged-in person who has the invitation link or whose email it was sent to). Publish `firestore.rules` again whenever it changes. The rules also limit the size of what can be saved: a new setting in `settings/profile` or a new field in a customer link must be added to the rules first.
On first login on a device, entries saved in that browser's `localStorage` are uploaded once (a copy is kept as `expenses_backup_<uid>`).

## 👤 Author

**Arsal Mustafa** — [GitHub](https://github.com/Arsal471) · [LinkedIn](https://www.linkedin.com/in/arsal-mustafa-a04903185)
