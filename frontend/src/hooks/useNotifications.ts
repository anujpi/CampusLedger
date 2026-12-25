import { useEffect, useRef } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient } from "@/lib/stomp";

/** Matches backend FeeNotificationDTO */
export interface FeeNotification {
  id: number;
  context: string;
  semester: number;
  createdAt: string;
  dueDate: string;
}

/** Matches backend ClubEventNotificationDTO */
export interface ClubEventNotification {
  type: "clubEvent";
  clubId: number;
  clubName: string;
  eventId: number;
  eventName: string;
  venue?: string | null;
  dueAt: string;
}

export interface ClubInvite {
  clubId: number;
  clubName: string;
  description: string;
  leaderName: string;
}

export interface NotificationHandlers {
  onFee: (n: FeeNotification) => void;
  onClubInvite: (invite: ClubInvite) => void;
  onClubEvent: (n: ClubEventNotification) => void;
}

/** Listens while `userKey` is set, and reconnects when it changes. */
export function useNotifications(userKey: string | null, handlers: NotificationHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    if (!userKey) return;
    const listen = <T>(client: Client, destination: string, handle: (body: T) => void) =>
      client.subscribe(destination, (frame) => {
        let body: T;
        try {
          body = JSON.parse(frame.body) as T;
        } catch {
          return; // ignore malformed messages
        }
        handle(body);
      });

    const client = createStompClient(
      (c) => {
        listen<FeeNotification>(c, "/user/queue/notifications", (n) => latest.current.onFee(n));
        listen<ClubEventNotification>(c, "/user/queue/club-notifications", (n) => {
          if (n?.type === "clubEvent") latest.current.onClubEvent(n);
        });
        listen<ClubInvite>(c, "/topic/club-invites", (invite) => latest.current.onClubInvite(invite));
      },
      (frame) => console.warn("STOMP error (notifications):", frame.headers?.message),
    );

    return () => {
      client?.deactivate();
    };
  }, [userKey]);
}
