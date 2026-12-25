import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { api, errorMessage } from "@/lib/api";
import type { ClubMember } from "./shared";

export function ClubRequests({ clubId, applicants, onChanged }: {
  clubId: number;
  applicants: ClubMember[];
  onChanged: () => Promise<void>;
}) {
  const [accepting, setAccepting] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<ClubMember | null>(null);
  const busy = useRef(false);
  const list = useRef<HTMLDivElement>(null);

  // the row that held focus is gone after accept or reject; do not drop focus on the page
  const acted = useRef(false);
  useEffect(() => {
    if (rejecting) acted.current = true;
    else if (acted.current && document.activeElement === document.body) list.current?.focus({ preventScroll: true });
  }, [rejecting, applicants]);

  // accept and reject take the id of the request row, not the applicant's user id
  const accept = async (a: ClubMember) => {
    if (busy.current) return;
    busy.current = true;
    setAccepting(a.id);
    try {
      await api(`/api/club/accept/${clubId}/${a.id}`, { method: "POST" });
      toast.success(`${a.user.fullName} is now a member`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
    await onChanged();
    list.current?.focus();
    busy.current = false;
    setAccepting(null);
  };

  return (
    <div ref={list} tabIndex={-1} className="focus:outline-none">
      {applicants.length === 0 ? (
        <div className="panel">
          <EmptyState title="No requests waiting" description="When a student asks to join, you can accept or reject them here." />
        </div>
      ) : (
        <ul className="panel divide-y divide-border">
          {applicants.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 break-words">
                <p className="font-semibold">{a.user.fullName}</p>
                {a.user.email && <p className="text-sm text-muted-foreground">{a.user.email}</p>}
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-primary btn-sm" aria-disabled={accepting === a.id} onClick={() => accept(a)}>
                  {accepting === a.id ? "Accepting…" : "Accept"}
                  <span className="sr-only"> {a.user.fullName}</span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRejecting(a)}>
                  Reject<span className="sr-only"> {a.user.fullName}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={rejecting !== null}
        danger
        onClose={() => setRejecting(null)}
        title={`Reject ${rejecting?.user.fullName}?`}
        description="Their request is removed. They can ask to join again."
        confirmLabel="Reject request"
        onConfirm={async () => {
          await api(`/api/club/reject/${clubId}/${rejecting!.id}`, { method: "POST" });
          await onChanged();
          toast.success("Request rejected");
        }}
      />
    </div>
  );
}
