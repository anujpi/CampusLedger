import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { Field } from "@/components/Field";
import { api, errorMessage, fieldErrorsOf } from "@/lib/api";
import type { ClubEvent } from "./shared";

/** Create (no `event`) or edit. The server replaces what it is sent, so edits send every field. */
export function EventForm({ clubId, event, priceLocked, onSaved, onClose }: {
  clubId: number;
  event?: ClubEvent;
  priceLocked?: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(event?.name ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [dueDate, setDueDate] = useState(event?.dueAt?.slice(0, 16) ?? "");
  const [venue, setVenue] = useState(event?.venue ?? "");
  const [amount, setAmount] = useState(String(event?.amount ?? 0));
  const [team, setTeam] = useState(event?.solo === false);
  const [teamSize, setTeamSize] = useState(String(event?.teamSize ?? 2));
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    setFields({});
    const body = {
      name: name.trim(),
      description: description.trim(),
      dueDate,
      venue: venue.trim(),
      amount: Number(amount) || 0,
      solo: !team,
      teamSize: team ? Number(teamSize) : null,
    };
    try {
      await api(event ? `/api/event/request/${clubId}/${event.id}` : `/api/event/request/${clubId}`, {
        method: event ? "PUT" : "POST",
        body,
      });
      toast.success(event ? "Changes saved" : "Event created");
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setFields(fieldErrorsOf(err));
      setBusy(false);
      saving.current = false;
    }
  };

  return (
    <Dialog open onClose={onClose} title={event ? "Edit event" : "Create event"}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Event name" error={fields.name}>
          <input className="input" required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Description" error={fields.description}>
          <textarea className="input" rows={3} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date and time" error={fields.dueDate}>
            <input className="input" type="datetime-local" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Venue" error={fields.venue}>
            <input className="input" maxLength={200} value={venue} onChange={(e) => setVenue(e.target.value)} />
          </Field>
        </div>
        <Field
          label="Price in rupees"
          hint={priceLocked ? "Students have registered, so the price cannot change." : "Enter 0 for a free event."}
          error={fields.amount}
        >
          <input className="input" type="number" min="0" step="0.01" required disabled={priceLocked} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <label className="flex min-h-[44px] items-center gap-3">
          <input type="checkbox" className="h-4 w-4" checked={team} onChange={(e) => setTeam(e.target.checked)} />
          Students register as a team
        </label>
        {team && (
          <Field label="Team size" error={fields.teamSize}>
            <input className="input" type="number" min="2" step="1" required value={teamSize} onChange={(e) => setTeamSize(e.target.value)} />
          </Field>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : event ? "Save changes" : "Create event"}
        </button>
      </form>
    </Dialog>
  );
}
