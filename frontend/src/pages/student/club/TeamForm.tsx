import { useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { Field } from "@/components/Field";
import { errorMessage, fieldErrorsOf } from "@/lib/api";
import type { ClubEvent } from "./shared";

export function TeamForm({ event, onSubmit, onClose }: {
  event: ClubEvent;
  onSubmit: (team: { teamName: string; teamDetails: string }) => Promise<void>;
  onClose: () => void;
}) {
  const [teamName, setTeamName] = useState("");
  const [teamDetails, setTeamDetails] = useState("");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    const blank: Record<string, string> = {};
    if (!teamName.trim()) blank.teamName = "Enter a team name.";
    if (!teamDetails.trim()) blank.teamDetails = "Enter the names of your team members.";
    setFields(blank);
    if (Object.keys(blank).length) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      await onSubmit({ teamName: teamName.trim(), teamDetails: teamDetails.trim() });
    } catch (err) {
      setError(errorMessage(err));
      setFields(fieldErrorsOf(err));
      setBusy(false);
      sending.current = false;
    }
  };

  return (
    <Dialog open onClose={onClose} title={`Register a team for ${event.name}`} description={event.teamSize ? `Teams of ${event.teamSize}. One person registers for the whole team.` : "One person registers for the whole team."}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Team name" error={fields.teamName}>
          <input className="input" required maxLength={100} value={teamName} onChange={(e) => setTeamName(e.target.value)} />
        </Field>
        <Field label="Team members" hint="Names of everyone on the team, one per line." error={fields.teamDetails}>
          <textarea className="input" required rows={4} maxLength={2000} value={teamDetails} onChange={(e) => setTeamDetails(e.target.value)} />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Registering…" : "Register team"}
        </button>
      </form>
    </Dialog>
  );
}
