import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { addContacts, canReadContacts, clearContacts, parseVcf, pickFromPhone, readContacts, searchContacts } from "../utils/contacts";
import { iconButton, inputClass, primaryButton, secondaryButton } from "../constants/styles";
import Icon from "./Icon";
import { ask } from "../utils/ask";
import { t, ltr } from "../i18n";

const SHOWN = 100; // more than this is found by searching

// 📇 Contact list inside the app, with search. onSelect({ name, phone }), onClose() = add by hand instead
function ContactPicker({ uid, onSelect, onClose }) {
  const [list, setList] = useState(() => readContacts(uid));
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null); // contact with several numbers: choose one
  const [message, setMessage] = useState("");
  const dialog = useRef(null);
  const file = useRef(null);
  const canRead = canReadContacts();
  const found = searchContacts(list, search);

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  function add(contacts) {
    if (contacts.length === 0) return;
    try {
      const next = addContacts(uid, contacts);
      setList(next);
      setMessage(next.length ? "" : t("No phone numbers found."));
    } catch (err) {
      console.error("Contacts:", err); // the phone has no space left for the list
      setMessage(t("Could not save the contacts on this phone."));
    }
  }

  async function load() {
    setMessage("");
    try {
      add(await pickFromPhone());
    } catch (err) {
      console.error("Contacts:", err);
      setMessage(t("The phone did not allow contacts. Open the phone's Settings → Apps → Chrome → Permissions → Contacts and allow it, then try again. You can also type the name and number yourself."));
    }
  }

  async function readFile(e) {
    const [vcf] = e.target.files;
    e.target.value = "";
    if (!vcf) return;
    const contacts = parseVcf(await vcf.text());
    if (contacts.length) add(contacts);
    else setMessage(t("This is not a contacts file (.vcf)."));
  }

  async function clear() {
    if (!(await ask({ text: t("Remove the contact list from this phone?"), detail: t("The contacts in your phone stay as they are."), yes: t("Remove") }))) return;
    clearContacts(uid);
    setList([]);
    setSearch("");
  }

  const choose = (contact, phone) => onSelect({ name: contact.name.slice(0, 40), phone });

  // outside the customer form, so Enter in the search box does not save the customer
  return createPortal(
    <dialog ref={dialog} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={t("Contacts")} className="m-auto h-[min(40rem,92dvh)] w-[min(28rem,94vw)] rounded-2xl bg-white p-0 text-inherit backdrop:bg-black/60 dark:bg-slate-900">
      <div className="flex h-full flex-col p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{t("Contacts")}</h2>
          <button type="button" onClick={onClose} aria-label={t("Close")} className={iconButton + " -me-2 text-lg"}><Icon name="close" /></button>
        </div>

        {list.length > 0 && (
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass + " mt-1"} placeholder={t("Search name or number")} aria-label={t("Search name or number")} />
        )}

        <div className="-mx-2 mt-2 min-h-0 flex-1 overflow-y-auto px-2">
          {list.length === 0 && (
            <p className="py-4 text-sm text-slate-600 dark:text-slate-300">
              {canRead
                ? t("The first time, your phone shows its contacts. Mark the people you want (or all of them) and tap Done. After that they are here with search. They stay on this phone only.")
                : t("This browser can't open the phone's contacts. In your contacts app choose Share or Export, save the .vcf file, and open it here. They stay on this phone only.")}
            </p>
          )}
          {list.length > 0 && found.length === 0 && <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t("Nothing matches.")}</p>}
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {found.slice(0, SHOWN).map((c) => (
              <li key={c.name}>
                <button type="button" aria-expanded={c.phones.length > 1 ? open === c.name : undefined} onClick={() => (c.phones.length === 1 ? choose(c, c.phones[0]) : setOpen(open === c.name ? null : c.name))} className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-start">
                  <span className="min-w-0 truncate font-semibold">{c.name}</span>
                  <span className="shrink-0 text-[13px] text-slate-500 tabular-nums dark:text-slate-400">{c.phones.length === 1 ? ltr(c.phones[0]) : t("{0} numbers", c.phones.length)}</span>
                </button>
                {open === c.name && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {c.phones.map((phone) => <button key={phone} type="button" dir="ltr" onClick={() => choose(c, phone)} className={secondaryButton + " min-h-11 tabular-nums"}>{phone}</button>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {found.length > SHOWN && <p className="py-3 text-center text-sm text-slate-500 dark:text-slate-400">{t("{0} more. Search to find them.", found.length - SHOWN)}</p>}
        </div>

        {message && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{message}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {canRead && <button type="button" onClick={load} className={(list.length ? secondaryButton : primaryButton) + " flex-1"}>{list.length ? t("Add more from phone") : t("Open phone contacts")}</button>}
          <button type="button" onClick={() => file.current.click()} className={(canRead || list.length ? secondaryButton : primaryButton) + " flex-1"}>{t("Open .vcf file")}</button>
          <input ref={file} type="file" accept=".vcf,text/vcard,text/x-vcard" onChange={readFile} className="hidden" />
        </div>
        <div className="mt-1 flex justify-between">
          <button type="button" onClick={onClose} className="min-h-11 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300">{t("Type it myself")}</button>
          {list.length > 0 && <button type="button" onClick={clear} className="min-h-11 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">{t("Remove list from this phone")}</button>}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export default ContactPicker;
