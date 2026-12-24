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
  { to: "/khata", label: t("Khata"), icon: "book", end: false },
  { to: "/notifications", label: t("Notifications"), icon: "bell", end: true },
  { to: "/personal", label: t("Personal"), icon: "wallet", end: true },
  { to: "/cashbook", label: t("Cashbook"), icon: "cash", end: true },
  { to: "/business-expenses", label: t("Shop costs"), icon: "receipt", end: true },
  { to: "/reports", label: t("Reports"), icon: "chart", end: true },
  { to: "/profile", label: t("Profile"), icon: "user", end: true },
];
// 📱 The bar at the bottom of a phone. The other pages open from Home
const PHONE = ["/", "/personal", "/khata", "/profile"].map((to) => TABS.find((tab) => tab.to === to));

function Header() {
  const { user } = useAuth();
  // logged in and allowed to see the pages
  return user?.emailVerified ? <FullHeader user={user} /> : <TopBar user={user} />;
}

function FullHeader({ user }) {
  const { unread } = useNotifications(user.uid);
  return (
    <>
      <TopBar user={user} ready unread={unread} />
      <Menu unread={unread} />
    </>
  );
}

function TopBar({ user, ready = false, unread = 0 }) {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  return (
      <header className="mb-5 flex items-center gap-3">
        <Link to="/" aria-label={t("Home")} title={t("Home")} className="shrink-0">
          <Logo />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">
          {ready ? <BusinessName user={user} /> : "Expense Tracker"}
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
          {/* 📱 On phones the bell is here. Settings are in Profile */}
          {ready && (
            <>
              <NavLink to="/notifications" aria-label={t("Notifications")} title={t("Notifications")} className={iconButton + " sm:hidden"}>
                <span className="relative grid">
                  <Icon name="bell" />
                  <Unread count={unread} />
                </span>
              </NavLink>
            </>
          )}
          {user && (
            <button onClick={logout} aria-label={t("Log out")} title={t("Log out")} className={iconButton + (ready ? " max-sm:hidden" : "")}>
              <Icon name="logout" />
            </button>
          )}
        </nav>
      </header>
  );
}

// The red number of unread alerts, on the corner of an icon
function Unread({ count }) {
  if (count === 0) return null;
  return (
    <span className="absolute -end-2.5 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
      {count > 99 ? "99+" : count}<span className="sr-only"> {t("Unread")}</span>
    </span>
  );
}

function Menu({ unread }) {
  const { pathname } = useLocation();
  const icon = (tab) => (
    <span className="relative">
      <Icon name={tab.icon} className="text-lg" />
      {tab.to === "/notifications" && <Unread count={unread} />}
    </span>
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
              "flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-2 text-sm font-semibold transition lg:px-2.5 " +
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

      {/* 📱 Phones: a bar floating at the bottom. Not on Home, which has an icon for every page */}
      {pathname !== "/" && (
        <nav aria-label={t("Main")} className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden *:pointer-events-auto">
          <div className="grid h-13 grid-cols-4 gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-[0_6px_20px_rgb(6_46_51/0.18)] dark:border-slate-700 dark:bg-slate-900">
            {PHONE.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  "flex flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold " +
                  (isActive ? "bg-indigo-100 text-indigo-600 dark:bg-slate-700 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400")
                }
              >
                {icon(tab)}
                {tab.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}

// Business name from Settings (or the user's own name)
function BusinessName({ user }) {
  const { businessName } = useSettings(user);
  return businessName || "Expense Tracker";
}

export default Header;
