import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { NavLink } from "react-router-dom";
import InstallButton from "./InstallButton";

function Header() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  // No display name (email-only user)? Use the part before @
  // user?. = optional chaining: returns undefined if user is null
  const name = user?.displayName || user?.email?.split("@")[0];

  return (
    <>
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-xl text-white shadow">
          💸
        </span>
        <div>
          <h1 className="text-xl font-bold leading-tight">Budget Tracker + Khata</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user ? `Hi, ${name} 👋` : "Track your money in and out"}
          </p>
        </div>
      </div>

      <nav className="flex items-center gap-2">
        <InstallButton />
        {user?.emailVerified && (
          <NavLink
            to="/settings"
            aria-label="Settings"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm transition hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            ⚙️
          </NavLink>
        )}
        <button
          onClick={toggleTheme}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm transition hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
          aria-label="Toggle theme"
        >
          {theme === "light" ? "🌙" : "☀️"}
        </button>

        {user && (
          <div className="ml-2 flex items-center gap-2 border-l border-slate-300 pl-3 dark:border-slate-700">
            {user.photoURL ? (
              <img src={user.photoURL} alt="" referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full" />
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-sm font-bold uppercase text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                {name?.[0]}
              </span>
            )}
            <button
              onClick={logout}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              Logout
            </button>
          </div>
        )}
      </nav>
    </header>

    {/* 🧭 Personal Finance ↔ Digital Khata */}
    {user?.emailVerified && (
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
        {[
          { to: "/", label: "💸 Personal", end: true },
          { to: "/khata", label: "📒 Khata", end: false },
          { to: "/cashbook", label: "💵 Cashbook", end: true },
          { to: "/business-expenses", label: "🧾 Expenses", end: true },
          { to: "/reports", label: "📊 Reports", end: true },
        ].map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              "flex-1 shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-center text-xs font-semibold transition sm:px-3 sm:text-sm " +
              (isActive
                ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100")
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
    )}
    </>
  );
}

export default Header;
