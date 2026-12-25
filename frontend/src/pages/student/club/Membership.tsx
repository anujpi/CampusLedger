import { useRef, useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/StatusBadge";
import { api, errorMessage } from "@/lib/api";
import type { Club } from "./shared";

/** What the viewer is to this club, or the button to ask to join it. */
export function Membership({ club, otherClub, onChanged }: { club: Club; otherClub?: string; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  if (club.myStatus === "ACTIVE") return <StatusBadge status={club.myRole ?? "MEMBER"} />;
  const quiet = "text-sm font-semibold text-muted-foreground";
  if (club.myStatus === "PENDING") return <span className="rounded-full bg-pending-bg px-2.5 py-0.5 text-xs font-semibold text-pending">Request sent</span>;
  if (club.myStatus === "LEFT") return <span className={quiet}>You left this club</span>;
  if (club.myStatus === "KICKED") return <span className={quiet}>You were removed from this club</span>;
  if (otherClub) return null;

  const ask = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await api("/api/club/request", { method: "POST", body: { clubId: club.id } });
      toast.success("Request sent");
    } catch (e) {
      toast.error(errorMessage(e, "The request was not sent. Try again."));
    }
    await onChanged();
    sending.current = false;
    setBusy(false);
  };

  return (
    <button type="button" className="btn btn-primary btn-sm" onClick={ask} aria-disabled={busy}>
      {busy ? "Sending…" : "Ask to join"}
      <span className="sr-only"> {club.name}</span>
    </button>
  );
}
