import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  useNotifications, type ClubEventNotification, type ClubInvite, type FeeNotification,
} from "@/hooks/useNotifications";
import { useAuth } from "@/lib/auth";

export type { ClubEventNotification, ClubInvite, FeeNotification };
export type StoredClubActivity = ClubEventNotification & { receivedAt: string };

interface NotificationContextValue {
  unreadCount: number;
  latestNotification: FeeNotification | null;
  clearUnread: () => void;
  clubActivityNotifications: StoredClubActivity[];
  clubInvites: ClubInvite[];
  dismissInvite: (clubId: number) => void;
}

interface State {
  key: string | null;
  unread: number;
  latest: FeeNotification | null;
  activity: StoredClubActivity[];
  invites: ClubInvite[];
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

function readList<T>(key: string): T[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function load(key: string | null): State {
  return {
    key,
    unread: 0,
    latest: null,
    activity: key ? readList(`clubActivity:${key}`) : [],
    invites: key ? readList(`clubInvites:${key}`) : [],
  };
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  // only students are sent anything here, and the server refuses a CONNECT until the password is changed
  const userKey = user && user.role === "STUDENT" && !user.mustChangePassword ? String(user.id) : null;

  const [state, setState] = useState<State>(() => load(userKey));
  // adjust during render so one user's items are never shown, or saved, under another's key
  if (state.key !== userKey) setState(load(userKey));

  useEffect(() => {
    if (!state.key) return;
    try {
      localStorage.setItem(`clubActivity:${state.key}`, JSON.stringify(state.activity));
      localStorage.setItem(`clubInvites:${state.key}`, JSON.stringify(state.invites));
    } catch {
      // storage full or blocked: the list just does not survive a reload
    }
  }, [state.key, state.activity, state.invites]);

  useNotifications(userKey, {
    onFee: (n) => setState((s) => ({ ...s, latest: n, unread: s.unread + 1 })),
    onClubInvite: (invite) => {
      setState((s) =>
        s.invites.some((i) => i.clubId === invite.clubId)
          ? s
          : { ...s, invites: [invite, ...s.invites].slice(0, 40), unread: s.unread + 1 },
      );
      toast(`Invitation to join ${invite.clubName}`, {
        id: `invite-${invite.clubId}`,
        description: `${invite.leaderName}: ${invite.description}`,
        action: { label: "View", onClick: () => navigate("/student/notifications") },
      });
    },
    onClubEvent: (n) => {
      setState((s) => ({
        ...s,
        unread: s.unread + 1,
        activity: [
          { ...n, receivedAt: new Date().toISOString() },
          ...s.activity.filter((x) => !(x.clubId === n.clubId && x.eventId === n.eventId)),
        ].slice(0, 40),
      }));
      toast(`New event: ${n.eventName}`, {
        description: n.venue ? `${n.clubName}, ${n.venue}` : n.clubName,
        action: { label: "Open club", onClick: () => navigate(`/student/clubs/${n.clubId}`) },
      });
    },
  });

  const clearUnread = useCallback(() => setState((s) => ({ ...s, unread: 0 })), []);
  const dismissInvite = useCallback(
    (clubId: number) => setState((s) => ({ ...s, invites: s.invites.filter((i) => i.clubId !== clubId) })),
    [],
  );

  return (
    <NotificationContext.Provider
      value={{
        unreadCount: state.unread,
        latestNotification: state.latest,
        clearUnread,
        clubActivityNotifications: state.activity,
        clubInvites: state.invites,
        dismissInvite,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationContext() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("Must be inside NotificationProvider");
  return ctx;
}
