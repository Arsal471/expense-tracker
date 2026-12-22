import { Link, NavLink } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useKhata } from "../context/KhataContext";
import { useUserCollection } from "../hooks/useUserCollection";
import { shareEvents } from "../utils/shares";
import { useSettings } from "../data/settings";
import { iconButton } from "../constants/styles";
import InstallButton from "./InstallButton";
import Icon from "./Icon";
import Logo from "./Logo";
import { t } from "../i18n";

const TABS = [
  { to: "/", label: t("Home"), icon: "home", end: true },
  { to: "/personal", label: t("Personal"), icon: "user", end: true },
  { to: "/khata", label: t("Khata"), icon: "book", end: false },
  { to: "/cashbook", label: t("Cashbook"), icon: "cash", end: true },
  { to: "/business-expenses", label: t("Expenses"), icon: "receipt", end: true },
  { to: "/reports", label: t("Reports"), icon: "chart", end: true },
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
          {ready && (
            <Bell uid={user.uid} />
          )}
          {/* 📱 On phones, dark mode and logout live in Settings */}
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

      {ready && (
        <>
          {/* 💻 Bigger screens: tabs under the header */}
          <nav aria-label={t("Main")} className="mb-6 hidden gap-1 border-b border-slate-200 sm:flex dark:border-slate-800">
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  "-mb-px flex items-center gap-1.5 border-b-2 px-2 py-3 md:gap-2 md:px-3 text-sm font-semibold transition " +
                  (isActive
                    ? "border-indigo-600 text-indigo-600 dark:border-indigo-300 dark:text-indigo-300"
                    : "border-transparent text-slate-500 hover:text-indigo-900 dark:text-slate-400 dark:hover:text-slate-100")
                }
              >
                <Icon name={tab.icon} className="text-lg" />
                {tab.label}
              </NavLink>
            ))}
          </nav>

          {/* 📱 Phones: menu fixed at the bottom */}
          <nav
            aria-label={t("Main")}
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-slate-200 bg-white px-1 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:hidden dark:border-slate-800 dark:bg-slate-950"
          >
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  "flex min-h-12 flex-col items-center justify-center gap-1 text-[11px] font-semibold " +
                  (isActive ? "text-indigo-600 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400")
                }
              >
                <Icon name={tab.icon} className="text-lg" />
                {tab.label}
              </NavLink>
            ))}
          </nav>
        </>
      )}
    </>
  );
}

// 🔔 With the number of things that wait for an answer or are new
function Bell({ uid }) {
  const { items, groups } = useKhata();
  const settings = useUserCollection(uid, "settings");
  const seenAt = settings.items.find((d) => d.docId === "notices")?.seenAt || 0;
  const waiting = items.filter((e) => e.needsMe);
  const ids = new Set(waiting.map((e) => e.docId));
  const news = settings.loading ? [] : shareEvents(groups, uid).filter((e) => e.at > seenAt && !ids.has(e.entryId));
  const count = waiting.length + news.length;
  const label = count ? t("Notifications ({0} new)", count) : t("Notifications");
  return (
    <Link to="/notifications" aria-label={label} title={label} className={iconButton + " relative"}>
      <Icon name="bell" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute end-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white tabular-nums">{count > 99 ? "99+" : count}</span>
      )}
    </Link>
  );
}

// Business name from Settings (or the user's own name)
function BusinessName({ user }) {
  const { businessName } = useSettings(user);
  return businessName || "Budget Khata";
}

export default Header;
