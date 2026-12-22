import { Link, NavLink } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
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
            <Link to="/khata?filter=due" aria-label={t("Payment reminders")} title={t("Payment reminders")} className={iconButton}>
              <Icon name="bell" />
            </Link>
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

// Business name from Settings (or the user's own name)
function BusinessName({ user }) {
  const { businessName } = useSettings(user);
  return businessName || "Budget Khata";
}

export default Header;
