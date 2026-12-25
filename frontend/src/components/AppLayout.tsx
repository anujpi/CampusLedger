import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Bell, CalendarDays, FileUp, House, IndianRupee, LogOut, Menu, MessageSquare, ReceiptText, Users, X,
} from "lucide-react";
import { Bahi } from "@/components/Bahi";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SkeletonCards } from "@/components/Skeletons";
import { useNotificationContext } from "@/context/NotificationContext";
import { useModal } from "@/hooks/useModal";
import { useAuth } from "@/lib/auth";

const studentLinks = [
  { to: "/student", icon: House, label: "Home" },
  { to: "/student/fees", icon: IndianRupee, label: "Fees" },
  { to: "/student/payments", icon: ReceiptText, label: "Payments" },
  { to: "/student/clubs", icon: Users, label: "Clubs" },
  { to: "/student/events", icon: CalendarDays, label: "Events" },
  { to: "/student/tickets", icon: MessageSquare, label: "Tickets" },
  { to: "/student/notifications", icon: Bell, label: "Notifications" },
];

const adminLinks = [
  { to: "/admin", icon: House, label: "Students" },
  { to: "/admin/fee-requests", icon: IndianRupee, label: "Fees" },
  { to: "/admin/clubs", icon: Users, label: "Clubs" },
  { to: "/admin/tickets", icon: MessageSquare, label: "Tickets" },
  { to: "/admin/import", icon: FileUp, label: "Import students" },
];

const NOTIFICATIONS = "/student/notifications";

function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Bahi size={36} className="bahi-still" />
      <span className="truncate font-display text-xl font-bold">CampusLedger</span>
    </div>
  );
}

function CoverContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotificationContext();
  const links = user?.role === "ADMIN" ? adminLinks : studentLinks;

  return (
    <div className="flex min-h-full flex-col gap-4 py-4 pl-3 pr-5">
      <div className="px-1">
        <Brand />
      </div>
      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-1">
          {links.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/student" || to === "/admin"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center gap-3 rounded-md px-3 ${
                    isActive
                      ? "bg-cover-foreground/15 font-semibold text-cover-foreground [&>svg]:text-haldi"
                      : "text-cover-muted hover:bg-cover-foreground/10 hover:text-cover-foreground"
                  }`
                }
              >
                <Icon aria-hidden className="h-5 w-5 shrink-0" />
                <span>{label}</span>
                {to === NOTIFICATIONS && unreadCount > 0 && (
                  <>
                    <span aria-hidden className="ml-auto min-w-[1.5rem] rounded-full bg-haldi px-1.5 text-center text-xs font-semibold text-haldi-foreground">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                    <span className="sr-only">, {unreadCount} unread</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-cover-foreground/20 px-2 pt-3">
        <p className="truncate font-semibold">{user?.fullName}</p>
        <p className="truncate text-xs text-cover-muted">{user?.email}</p>
        <button type="button" onClick={logout} className="mt-2 flex min-h-[44px] items-center gap-2 text-cover-muted hover:text-cover-foreground">
          <LogOut aria-hidden className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}

// the yellow thread the ledger is tied with
const stitch = <div aria-hidden className="pointer-events-none absolute inset-y-0 right-1.5 border-r-2 border-dashed border-haldi" />;

export default function AppLayout() {
  const { pathname } = useLocation();
  const { unreadCount, clearUnread } = useNotificationContext();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const drawer = useModal(menuOpen, closeMenu);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (pathname === NOTIFICATIONS && unreadCount > 0) clearUnread();
  }, [pathname, unreadCount, clearUnread]);

  // a modal drawer hidden by the desktop layout would leave the page inert
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    const onChange = () => wide.matches && setMenuOpen(false);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="min-h-screen md:flex">
      <a href="#main" className="sr-only z-50 rounded-md bg-card px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>

      <aside className="on-cover relative hidden w-60 shrink-0 bg-cover text-cover-foreground md:sticky md:top-0 md:block md:h-dvh">
        <div className="h-full overflow-y-auto">
          <CoverContent />
        </div>
        {stitch}
      </aside>

      <header className="on-cover sticky top-0 z-30 flex items-center justify-between border-b-2 border-dashed border-haldi bg-cover px-4 py-2 text-cover-foreground md:hidden">
        <Link to="/" aria-label="CampusLedger home" className="flex min-h-[44px] min-w-0 items-center">
          <Brand />
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          className="relative -mr-2 flex h-11 w-11 items-center justify-center rounded-md"
        >
          <Menu aria-hidden className="h-6 w-6" />
          <span className="sr-only">{unreadCount > 0 ? `Menu, ${unreadCount} unread notifications` : "Menu"}</span>
          {unreadCount > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-haldi" />}
        </button>
      </header>

      {menuOpen && (
        <dialog
          {...drawer}
          aria-label="Menu"
          className="on-cover focus:outline-none m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-visible bg-cover p-0 text-cover-foreground backdrop:bg-black/50 md:hidden"
        >
          <div className="h-full overflow-y-auto">
            <button type="button" onClick={closeMenu} aria-label="Close menu" className="absolute right-4 top-3 flex h-11 w-11 items-center justify-center rounded-md">
              <X aria-hidden className="h-6 w-6" />
            </button>
            <CoverContent onNavigate={closeMenu} />
          </div>
          {stitch}
        </dialog>
      )}

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
        <div className="max-w-[1120px] p-4 md:p-8">
          {/* keyed by path so navigating away from a crashed page recovers */}
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<SkeletonCards />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
