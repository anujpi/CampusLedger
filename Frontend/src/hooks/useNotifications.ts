import { useEffect, useRef } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient } from "@/lib/stomp";

interface FeeNotification {
  feeId: number;
  semester: number;
  context: string;
  createdAt: string;
  dueDate: string;
}

/** Matches backend {@link ClubEventNotificationDTO} JSON */
export interface ClubEventNotification {
  type: "clubEvent";
  clubId: number;
  clubName: string;
  eventId: number;
  eventName: string;
  venue?: string | null;
  dueAt: string;
}

export function useNotifications(
  onFeeNotification: (n: FeeNotification) => void,
  onClubInvite?: (payload: { clubId: number; clubName: string; description: string; leaderName: string }) => void,
  onClubEventNotification?: (n: ClubEventNotification) => void
) {
  const clientRef = useRef<Client | null>(null);

  useEffect(() => {
    const client = createStompClient((client) => {
        client.subscribe("/user/queue/notifications", (frame) => {
          try {
            const notification: FeeNotification = JSON.parse(frame.body);
            onFeeNotification(notification);
          } catch {
            // ignore malformed messages
          }
        });

        client.subscribe("/user/queue/club-notifications", (frame) => {
          try {
            const raw = JSON.parse(frame.body) as ClubEventNotification;
            if (raw?.type === "clubEvent" && onClubEventNotification) {
              onClubEventNotification(raw);
            }
          } catch {
            // ignore
          }
        });

        client.subscribe("/topic/club-invites", (frame) => {
          try {
            const invite = JSON.parse(frame.body);
            onClubInvite?.(invite);
          } catch {
            // ignore
          }
        });
    }, (frame) => console.warn("STOMP error (notifications):", frame.headers?.message));
    clientRef.current = client;

    return () => {
      client?.deactivate();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
