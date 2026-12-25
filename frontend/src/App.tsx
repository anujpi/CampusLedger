import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { NotificationProvider } from "@/context/NotificationContext";
import { Toaster } from "sonner";

import LoginPage from "./pages/Login";
import AppLayout from "./components/AppLayout";
import NotFound from "./pages/NotFound";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SkeletonCards } from "./components/Skeletons";
import { Bahi } from "./components/Bahi";
import { LoadError } from "./components/LoadError";

const ChangePasswordPage = lazy(() => import("./pages/ChangePassword"));
const StudentDashboard = lazy(() => import("./pages/student/Dashboard"));
const MyFees = lazy(() => import("./pages/student/MyFees"));
const PaymentHistory = lazy(() => import("./pages/student/PaymentHistory"));
const MyTickets = lazy(() => import("./pages/student/MyTickets"));
const Notifications = lazy(() => import("./pages/student/Notifications"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const FeeRequests = lazy(() => import("./pages/admin/FeeRequests"));
const CSVImport = lazy(() => import("./pages/admin/CSVImport"));
const AdminTickets = lazy(() => import("./pages/admin/Tickets"));
const AdminClubs = lazy(() => import("./pages/admin/Clubs"));
const StudentClubs = lazy(() => import("./pages/student/Clubs"));
const ClubDashboard = lazy(() => import("./pages/student/ClubDashboard"));
const StudentEvents = lazy(() => import("./pages/student/Events"));

function AppRoutes() {
  // AppLayout has its own boundary and fallback; these cover the pages outside it
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="p-6"><SkeletonCards /></div>}>
        <RoleRoutes />
      </Suspense>
    </ErrorBoundary>
  );
}

function RoleRoutes() {
  const { user, loading, restoreError, retryRestore, logout } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Bahi pose="walk" label="Loading" />
      </div>
    );
  }

  // before the redirect to /login, so the address and the token survive a server hiccup
  if (!user && restoreError) {
    return (
      <main className="mx-auto max-w-md space-y-3 p-6">
        <LoadError message={restoreError} onRetry={retryRestore} />
        <button type="button" className="btn btn-ghost" onClick={logout}>Sign out</button>
      </main>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (user.mustChangePassword) {
    return (
      <Routes>
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="*" element={<Navigate to="/change-password" replace />} />
      </Routes>
    );
  }

  const homeRedirect = user.role === "ADMIN" ? "/admin" : "/student";

  return (
    <Routes>
      <Route path="/" element={<Navigate to={homeRedirect} replace />} />
      <Route path="/login" element={<Navigate to={homeRedirect} replace />} />
      <Route path="/change-password" element={<Navigate to={homeRedirect} replace />} />

      {/* Student Routes */}
      {user.role === "STUDENT" && (
        <Route element={<AppLayout />}>
          <Route path="/student" element={<StudentDashboard />} />
          <Route path="/student/fees" element={<MyFees />} />
          <Route path="/student/payments" element={<PaymentHistory />} />
          <Route path="/student/tickets" element={<MyTickets />} />
          <Route path="/student/clubs" element={<StudentClubs />} />
          <Route path="/student/clubs/:clubId" element={<ClubDashboard />} />
          <Route path="/student/events" element={<StudentEvents />} />
          <Route path="/student/notifications" element={<Notifications />} />
        </Route>
      )}

      {/* Admin Routes */}
      {user.role === "ADMIN" && (
        <Route element={<AppLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/fee-requests" element={<FeeRequests />} />
          <Route path="/admin/import" element={<CSVImport />} />
          <Route path="/admin/tickets" element={<AdminTickets />} />
          <Route path="/admin/clubs" element={<AdminClubs />} />
        </Route>
      )}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <NotificationProvider>
        <AppRoutes />
        <Toaster position="top-center" theme="system" />
      </NotificationProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
