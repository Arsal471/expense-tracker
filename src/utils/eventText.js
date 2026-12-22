import { formatMoney } from "./helpers";
import { t } from "../i18n";

const TEXT = {
  join: "{0} joined. You now keep this khata together.",
  add: "{0} added an entry of {1}",
  edit: "{0} changed an entry to {1}",
  remove: "{0} wants to delete an entry of {1}",
  accept: "{0} accepted your entry of {1}",
  reject: "{0} rejected your entry of {1}",
  withdraw: "{0} took back an entry of {1}",
};

// One event from shareEvents() as a sentence
export const eventText = ({ action, name, amount, reason }) => t(TEXT[action], name, formatMoney(amount)) + (reason ? `: ${reason}` : "");
