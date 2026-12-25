import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { useNotificationContext, type ClubInvite } from "@/context/NotificationContext";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";

/** Matches the backend FeeNotificationDTO; `id` is the fee request. */
interface FeeNotice {
  id: number;
  title: string;
  context: string | null;
  semester: number;
  createdAt: string;
  dueDate: string;
}

interface Club {
  id: number;
  name: string;
  myStatus: string | null;
}

const rowLink = "block min-h-[44px] px-4 py-3 hover:bg-muted";

function Invite({ invite, clubs, onJoined, onDismiss }: { invite: ClubInvite; clubs: Club[]; onJoined: () => void; onDismiss: () => void }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const mine = clubs.find((c) => c.id === invite.clubId)?.myStatus;
  const otherClub = clubs.find((c) => c.id !== invite.clubId && c.myStatus === "ACTIVE");
  const state =
    mine === "ACTIVE" ? "You are a member."
    : sent || mine === "PENDING" ? "Request sent. A club leader will review it."
    : otherClub ? `You are in ${otherClub.name}. You can be in one club at a time.`
    : null;

  const join = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/api/club/request", { method: "POST", body: { clubId: invite.clubId } });
      setSent(true);
      toast.success("Request sent");
    } catch (e) {
      setError(errorMessage(e, "The request was not sent. Try again."));
    }
    onJoined();
    setBusy(false);
  };

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="min-w-0 break-words">
        <h3>{invite.clubName}</h3>
        {invite.description && <p className="text-sm text-muted-foreground">{invite.description}</p>}
        <p className="text-sm text-muted-foreground">Invited by {invite.leaderName}</p>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {state ? (
          <p role="status" className="mr-auto text-sm font-semibold">{state}</p>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={join} disabled={busy}>
            {busy ? "Sending…" : "Ask to join"}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss} aria-label={`Dismiss invitation from ${invite.clubName}`}>
          Dismiss
        </button>
      </div>
    </li>
  );
}

export default function Notifications() {
  const { latestNotification, clubActivityNotifications, clubInvites, dismissInvite } = useNotificationContext();
  const { items, loading, error, hasMore, loadMore, loaderRef } =
    useInfiniteScroll<FeeNotice>("/api/student/notifications/fees", latestNotification?.id);
  // the student's memberships; the page works without them and the server still decides
  const clubs = useLoad<Club[]>("/api/club/find/all");

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Notifications" />

      {clubInvites.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Club invitations</h2>
          <ul className="panel divide-y divide-border">
            {clubInvites.map((invite) => (
              <Invite
                key={invite.clubId}
                invite={invite}
                clubs={clubs.data ?? []}
                onJoined={clubs.reload}
                onDismiss={() => {
                  dismissInvite(invite.clubId);
                  document.getElementById("main")?.focus();
                }}
              />
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl">Fees</h2>
        {items.length > 0 && (
          <ul className="panel divide-y divide-border">
            {items.map((n) => (
              <li key={n.id}>
                <Link to="/student/fees" className={rowLink}>
                  <span className="block break-words font-semibold">{n.title}</span>
                  {n.context && n.context !== n.title && <span className="block break-words text-sm">{n.context}</span>}
                  <span className="block text-sm text-muted-foreground">
                    Semester {n.semester}. Due {formatDate(n.dueDate)}, raised {formatDate(n.createdAt)}.
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <div className="mt-3">
            <LoadError message={error} onRetry={loadMore} />
          </div>
        )}
        {loading && items.length === 0 && <SkeletonRows rows={3} />}
        {!loading && !error && items.length === 0 && (
          <div className="panel">
            <EmptyState title="No fee notices" description="A notice appears here when the office raises a fee for you." />
          </div>
        )}
        {hasMore && !error && items.length > 0 && (
          <div ref={loaderRef} className="mt-3 flex justify-center">
            <button type="button" className="btn btn-secondary" onClick={loadMore} aria-disabled={loading}>
              {loading ? "Loading…" : "Load more"}
            </button>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl">Club activity</h2>
        {clubActivityNotifications.length === 0 ? (
          <p className="panel px-4 py-5 text-muted-foreground">
            New events from your club show up here as they are published.
          </p>
        ) : (
          <ul className="panel divide-y divide-border">
            {clubActivityNotifications.map((n) => (
              <li key={`${n.clubId}-${n.eventId}`}>
                <Link to={`/student/clubs/${n.clubId}`} className={rowLink}>
                  <span className="block break-words font-semibold">{n.eventName}</span>
                  <span className="block break-words text-sm text-muted-foreground">
                    {n.clubName}{n.venue ? `, ${n.venue}` : ""}. {formatDateTime(n.dueAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
