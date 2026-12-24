import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Header from "./components/Header";
import BackgroundJobs from "./components/BackgroundJobs";
import LockGate from "./components/LockGate";
import NoticeBar from "./components/NoticeBar";
import ConfirmDialog from "./components/ConfirmDialog";
import OfflineBar from "./components/OfflineBar";
import ProtectedRoute from "./components/ProtectedRoute";
import GuidePage from "./pages/GuidePage";
import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";
import SummaryPage from "./pages/SummaryPage";
import TrackerPage from "./pages/Tracker";
import KhataPage from "./pages/KhataPage";
import CustomerPage from "./pages/CustomerPage";
import CashbookPage from "./pages/CashbookPage";
import BusinessExpensesPage from "./pages/BusinessExpensesPage";
import ReportsPage from "./pages/ReportsPage";
import SharedKhataPage from "./pages/SharedKhataPage";
import JoinPage from "./pages/JoinPage";
import ProfilePage from "./pages/ProfilePage";
import NotificationsPage from "./pages/NotificationsPage";
import { AuthProvider } from "./context/AuthContext";
import { KhataProvider } from "./context/KhataContext";
import { isFirebaseConfigured } from "./firebase";
import { cardClass } from "./constants/styles";

function App() {
  // Show setup instructions if .env is missing (Firebase would crash otherwise)
  if (!isFirebaseConfigured) return <SetupNotice />;

  return (
    <BrowserRouter>
      <Routes>
        {/* 🔗 A customer's link: no login, no PIN, no menu */}
        <Route path="/k/:token" element={<SharedKhataPage />} />
        <Route path="*" element={<OwnerApp />} />
      </Routes>
    </BrowserRouter>
  );
}

function OwnerApp() {
  return (
    <AuthProvider>
      <KhataProvider>
      <div className="mx-auto max-w-5xl px-5 pt-[max(1.1rem,env(safe-area-inset-top))] pb-32 sm:pb-12">
        <LockGate>
          <Header />
          <OfflineBar />
          <BackgroundJobs />

          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <HomePage />
                </ProtectedRoute>
              }
            />
            <Route path="/summary" element={<ProtectedRoute><SummaryPage /></ProtectedRoute>} />
            <Route path="/personal" element={<ProtectedRoute><TrackerPage /></ProtectedRoute>} />
            <Route path="/loans" element={<OldLoansLink />} />
            <Route
              path="/khata"
              element={
                <ProtectedRoute>
                  <KhataPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/khata/:id"
              element={
                <ProtectedRoute>
                  <CustomerPage />
                </ProtectedRoute>
              }
            />
            <Route path="/cashbook" element={<ProtectedRoute><CashbookPage /></ProtectedRoute>} />
            <Route path="/business-expenses" element={<ProtectedRoute><BusinessExpensesPage /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
            <Route path="/settings" element={<Navigate to="/profile" replace />} />
            <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/join/:sid" element={<ProtectedRoute><JoinPage /></ProtectedRoute>} />
            {/* unknown URL → home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <NoticeBar />
        </LockGate>
        <ConfirmDialog />
      </div>
      </KhataProvider>
    </AuthProvider>
  );
}

// Loans are a tab of Personal now. Notifications that were sent before still say /loans?side=...
function OldLoansLink() {
  const { search } = useLocation();
  return <Navigate to={"/personal?view=loans" + search.replace("?", "&")} replace />;
}

function SetupNotice() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className={cardClass}>
        <h1 className="text-lg font-bold">Firebase setup required</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Create a <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">.env</code>{" "}
          file in the project root (see <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">.env.example</code>), add your Firebase keys, then restart <code>npm run dev</code>.
        </p>
      </div>
    </div>
  );
}

export default App;
