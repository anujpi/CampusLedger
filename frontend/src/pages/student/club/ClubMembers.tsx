import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/format";
import type { ClubMember } from "./shared";

const rank = { LEADER: 0, CO_LEADER: 1, MEMBER: 2 };

export function ClubMembers({ members, myId }: { members: ClubMember[]; myId?: number }) {
  if (members.length === 0) {
    return (
      <div className="panel">
        <EmptyState title="No members yet" description="People appear here once they join the club." />
      </div>
    );
  }
  const sorted = [...members].sort(
    (a, b) => rank[a.role ?? "MEMBER"] - rank[b.role ?? "MEMBER"] || a.user.fullName.localeCompare(b.user.fullName),
  );
  return (
    <ul className="panel divide-y divide-border">
      {sorted.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
          <div className="min-w-0 break-words">
            <p className="font-semibold">
              {m.user.fullName}
              {m.user.id === myId && <span className="font-normal text-muted-foreground"> (you)</span>}
            </p>
            {m.user.email && <p className="text-sm text-muted-foreground">{m.user.email}</p>}
            {m.joinedAt && <p className="text-sm text-muted-foreground">Joined {formatDate(m.joinedAt)}</p>}
          </div>
          <StatusBadge status={m.role ?? "MEMBER"} />
        </li>
      ))}
    </ul>
  );
}
