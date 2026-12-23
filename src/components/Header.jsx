import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../hooks/useNotifications";
import { useSettings } from "../data/settings";
import { iconButton } from "../constants/styles";
import InstallButton from "./InstallButton";
import Icon from "./Icon";
import Logo from "./Logo";
import { t } from "../i18n";

const TABS = [
  { to: "/", label: t("Home"), icon: "home", end: true },
  { to: "/personal", label: t("Personal"), icon: "wallet", end: true },
  { to: "/khata", label: t("Khata"), icon: "book", end: false },
  { to: "/cashbook", label: t("Cashbook"), icon: "cash", end: true },
  { to: "/business-expenses", label: t("Expenses"), icon: "receipt", end: true },
  { to: "/reports", label: t("Reports"), icon: "chart", end: true },
  { to: "/notifications", label: t("Alerts"), icon: "bell", end: true },
  { to: "/profile", label: t("Profile"), icon: "user", end: true },
];
// 📱 On a phone these three are always there, everything else opens from "Hub"
const PHONE = ["/", "/khata", "/profile"];
const HUB = [
  ...TABS.filter((tab) => !PHONE.includes(tab.to)),
  { to: "/loans", label: t("Loans"), icon: "swap", end: true },
  { to: "/settings", label: t("Settings"), icon: "gear", end: true },
];

function Header() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const ready = Boolean(user?.emailVerified); // logged in and allowed to see the pages

  return (
    <>
      <header className="mb-5 flex items-center gap-3">
        <Link to="/" aria-label={t("Home")} title={t("Home")} className="shrink-0">
          <Logo />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">
          {ready ? <BusinessName user={user} /> : "Budget Khata"}
        </h1>

        <nav aria-label={t("Account")} className="flex items-center">
          <InstallButton />
          {/* 📱 On phones, dark mode and logout live in Profile */}
          <button
            onClick={toggleTheme}
            className={iconButton + (ready ? " max-sm:hidden" : "")}
            aria-label={theme === "light" ? t("Dark mode") : t("Light mode")}
            title={theme === "light" ? t("Dark mode") : t("Light mode")}
          >
            <Icon name={theme === "light" ? "moon" : "sun"} />
          </button>
          {ready && (
            <NavLink to="/settings" aria-label={t("Settings")} title={t("Settings")} className={iconButton}>
              <Icon name="gear" />
            </NavLink>
          )}
          {user && (
            <button onClick={logout} aria-label={t("Log out")} title={t("Log out")} className={iconButton + (ready ? " max-sm:hidden" : "")}>
              <Icon name="logout" />
            </button>
          )}
        </nav>
      </header>

      {ready && <Menu uid={user.uid} />}
    </>
  );
}

const floating = "border border-slate-200 bg-white shadow-[0_6px_20px_rgb(6_46_51/0.18)] dark:border-slate-700 dark:bg-slate-900 ";

// The red number of unread alerts, on the corner of an icon
function Unread({ count }) {
  if (count === 0) return null;
  return (
    <span className="absolute -end-2.5 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
      {count > 99 ? "99+" : count}<span className="sr-only"> {t("Unread")}</span>
    </span>
  );
}

function Menu({ uid }) {
  const { unread } = useNotifications(uid);
  const { pathname } = useLocation();
  const [openOn, setOpenOn] = useState(null); // the page "Hub" was opened on, so it closes by itself on the next page
  const open = openOn === pathname;
  const icon = (tab) => (
    <span className="relative">
      <Icon name={tab.icon} className="text-lg" />
      {tab.to === "/notifications" && <Unread count={unread} />}
    </span>
  );
  const phoneTab = (active) => "flex flex-col items-center justify-center gap-1 text-xs font-semibold " + (active ? "text-indigo-600 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400");
  const phoneLink = (tab, shape) => (
    <NavLink key={tab.to} to={tab.to} end={tab.end} onClick={() => setOpenOn(null)} className={({ isActive }) => phoneTab(isActive) + " " + shape + (isActive ? " bg-indigo-100 dark:bg-slate-800" : "")}>
      {icon(tab)}
      {tab.label}
    </NavLink>
  );

  return (
    <>
      {/* 💻 Bigger screens: tabs under the header */}
      <nav aria-label={t("Main")} className="mb-6 hidden gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 sm:flex dark:border-slate-800">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              "flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-3 text-sm font-semibold transition lg:gap-2 lg:px-3 " +
              (isActive
                ? "border-indigo-600 text-indigo-600 dark:border-indigo-300 dark:text-indigo-300"
                : "border-transparent text-slate-500 hover:text-indigo-900 dark:text-slate-400 dark:hover:text-slate-100")
            }
          >
            {icon(tab)}
            {tab.label}
          </NavLink>
        ))}
      </nav>

      {/* 📱 Phones: a round "Hub" button and a bar, floating at the bottom */}
      {open && <button aria-label={t("Close")} onClick={() => setOpenOn(null)} className="fixed inset-0 z-40 bg-black/30 sm:hidden" />}
      <nav aria-label={t("Main")} className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden *:pointer-events-auto">
        {open && (
          <div id="hub-menu" className={floating + " mb-2.5 grid grid-cols-3 gap-1 rounded-3xl p-2"}>
            {HUB.map((tab) => phoneLink(tab, "min-h-16 rounded-2xl"))}
          </div>
        )}
        <div className="flex gap-2.5">
          <button aria-expanded={open} aria-controls="hub-menu" onClick={() => setOpenOn(open ? null : pathname)} className={floating + " h-16 w-16 shrink-0 rounded-full " + phoneTab(open || HUB.some((tab) => tab.to === pathname))}>
            <span className="relative">
              <Icon name={open ? "close" : "menu"} className="text-xl" />
              {!open && <Unread count={unread} />}
            </span>
            {t("Hub")}
          </button>
          <div className={floating + " grid h-16 min-w-0 flex-1 grid-cols-3 gap-1 rounded-full p-1"}>
            {TABS.filter((tab) => PHONE.includes(tab.to)).map((tab) => phoneLink(tab, "rounded-full"))}
          </div>
        </div>
      </nav>
    </>
  );
}

// Business name from Settings (or the user's own name)
function BusinessName({ user }) {
  const { businessName } = useSettings(user);
  return businessName || "Budget Khata";
}

export default Header;
