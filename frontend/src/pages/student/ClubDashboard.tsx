import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ClubChat } from "./club/ClubChat";
import { ClubEvents } from "./club/ClubEvents";
import { ClubMembers } from "./club/ClubMembers";
import { ClubRequests } from "./club/ClubRequests";
import { Membership } from "./club/Membership";
import { oneClubRule, type Club, type ClubMember } from "./club/shared";
import { useClubChat } from "./club/useClubChat";

const back = (
  <Link to="/student/clubs" className="mb-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-info underline underline-offset-4">
    All clubs
  </Link>
);

export default function ClubDashboard() {
  const clubId = Number(useParams().clubId);
  // keyed so chat and tab state never carry over to another club
  return <ClubPage key={clubId} clubId={clubId} />;
}

function ClubPage({ clubId }: { clubId: number }) {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [inviting, setInviting] = useState(false);

  const clubs = useLoad<Club[]>("/api/club/find/all");
  const club = clubs.data?.find((c) => c.id === clubId);
  const active = club?.myStatus === "ACTIVE";
  const isLeader = active && (club.myRole === "LEADER" || club.myRole === "CO_LEADER");

  const members = useLoad<ClubMember[]>(`/api/club/members/${clubId}`);
  const applicants = useLoad<ClubMember[]>(isLeader ? `/api/club/get/applicants/${clubId}` : null);
  const chat = useClubChat(clubId, active);

  const loadFailed = clubs.error && (
    <div className="mb-4">
      <LoadError message={clubs.error} onRetry={clubs.reload} />
    </div>
  );

  if (!clubs.data) {
    return (
      <>
        {back}
        <PageHeader title="Club" />
        {loadFailed || <SkeletonRows />}
      </>
    );
  }
  if (!club) {
    return (
      <>
        {back}
        <PageHeader title="Club not found" />
        {loadFailed}
        <p className="panel px-4 py-5 text-muted-foreground">It may have been closed. Pick another from the list of clubs.</p>
      </>
    );
  }

  const mine = clubs.data.find((c) => c.myStatus === "ACTIVE");
  const tabs = [
    { id: "events", label: "Events" },
    { id: "members", label: members.data ? `Members (${members.data.length})` : "Members" },
    ...(active ? [{ id: "chat", label: "Chat" }] : []),
    ...(isLeader ? [{ id: "requests", label: applicants.data ? `Requests (${applicants.data.length})` : "Requests" }] : []),
  ];
  const tab = tabs.find((t) => t.id === params.get("tab"))?.id ?? "events";

  const list = (load: typeof members, render: (data: ClubMember[]) => JSX.Element) => (
    <>
      {load.error && <LoadError message={load.error} onRetry={load.reload} />}
      {load.data ? render(load.data) : !load.error && <SkeletonRows rows={3} />}
    </>
  );

  return (
    <>
      {back}
      {loadFailed}
      <PageHeader
        title={club.name}
        description={club.description}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Membership club={club} otherClub={mine?.name} onChanged={clubs.reload} />
            {isLeader && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInviting(true)}>
                Invite all students
              </button>
            )}
          </div>
        }
      />
      {!active && (
        <p className="mb-4 max-w-[65ch] text-sm text-muted-foreground">
          {mine && !club.myStatus
            ? oneClubRule(mine.name)
            : club.myStatus === "PENDING"
              ? "A leader of this club has to accept your request. Chat opens once they do."
              : "Members can use the club chat. You can register for events without joining."}
        </p>
      )}

      <nav aria-label="Club sections" className="mb-4 flex gap-1 overflow-x-auto border-b border-border px-1 pt-1">
        {tabs.map((t) => (
          <Link
            key={t.id}
            to={`?tab=${t.id}`}
            replace
            aria-current={tab === t.id ? "page" : undefined}
            className={`flex min-h-[44px] shrink-0 items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${
              tab === t.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "events" && <ClubEvents clubId={clubId} isLeader={isLeader} />}
      {tab === "members" && list(members, (data) => <ClubMembers members={data} myId={user?.id} />)}
      {tab === "chat" && <ClubChat chat={chat} myId={user?.id} />}
      {tab === "requests" &&
        list(applicants, (data) => (
          <ClubRequests
            clubId={clubId}
            applicants={data}
            onChanged={async () => {
              await Promise.all([applicants.reload(), members.reload()]);
            }}
          />
        ))}

      <ConfirmDialog
        open={inviting}
        onClose={() => setInviting(false)}
        title="Invite all students?"
        description={`Every student who is online now gets an invitation to join ${club.name}.`}
        confirmLabel="Send invitation"
        onConfirm={async () => {
          await api(`/api/club/broadcast/${clubId}`, { method: "POST" });
          toast.success("Invitation sent");
        }}
      />
    </>
  );
}
