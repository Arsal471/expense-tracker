import { AttachmentButton } from "./Attachment";
import Badge from "./Badge";
import { EntryApproval } from "./EntryApproval";
import Icon from "./Icon";
import { balanceText, counts } from "../utils/khata";
import { formatDate, formatMoney } from "../utils/helpers";
import { gaveTint, gotTint } from "../constants/styles";
import { t } from "../i18n";

const plain = "flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold bg-slate-100 dark:bg-slate-800";

// 🧾 One entry of a person's khata. A tap opens it: the balance after it, and what can be done with it
//   receipt = { href, onClick } to send it on WhatsApp, or null
function EntryRow({ uid, entry: e, name, words, open, onToggle, receipt, onEdit }) {
  const gave = e.type === "gave";
  const details = [formatDate(e.date), e.method && t(e.method), e.note].filter(Boolean).join(t(", "));

  return (
    <li id={"item-" + e.docId} className="relative rounded-xl">
      <div className={"flex items-center gap-3 px-2 " + (e.reversed ? "opacity-50" : "")}>
        <button onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-start">
          <span className={"grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg " + (gave ? gaveTint : gotTint)}><Icon name={gave ? "up" : "down"} /></span>
          <span className="min-w-0 flex-1">
            <span className={"block font-semibold " + (e.reversed ? "line-through" : "")}>{t(gave ? words.gaveSay : words.gotSay)}</span>
            <span className={"block text-[13px] text-slate-500 dark:text-slate-400 " + (open ? "break-words" : "truncate")}>{details}</span>
          </span>
          <span className="shrink-0 text-end">
            <span className="block font-bold whitespace-nowrap tabular-nums">{formatMoney(e.amount)}</span>
            {e.shareId ? <Badge status={e.approval} /> : e.reversed && <span className="text-[13px]">{t("reversed")}</span>}
          </span>
        </button>
      </div>

      {open && (
        <div className="px-2 pb-3">
          {counts(e) && <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">{t("Balance after this: {0}", balanceText(e.running, formatMoney))}</p>}
          <div className="flex flex-wrap gap-2">
            {!e.reversed && !e.needsMe && <button onClick={onEdit} className={plain}><Icon name="edit" /> {t("Edit what for")}</button>}
            {receipt && <a {...receipt} target="_blank" rel="noreferrer" className={plain}><Icon name="whatsapp" /> {t("Send receipt")}</a>}
            {e.attachmentId && <AttachmentButton uid={uid} id={e.attachmentId} shareId={e.shareId} label={t("Photo")} />}
          </div>
        </div>
      )}
      {e.shareId && (open || e.needsMe) && <div className="px-2 pb-3"><EntryApproval entry={e} name={name} words={words} badge={false} /></div>}
    </li>
  );
}

export default EntryRow;
