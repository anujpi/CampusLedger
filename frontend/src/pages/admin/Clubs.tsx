import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { Crumbs } from "@/components/Crumbs";
import { useFocusMain } from "@/hooks/useFocusMain";
import { useLoad } from "@/hooks/useLoad";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { StatusBadge } from "@/components/StatusBadge";
import { api, ApiError, errorMessage, fieldErrorsOf } from "@/lib/api";
import { formatDate } from "@/lib/format";

interface Club { id: number; name: string; description: string | null }
interface Member {
  id: number;
  user: { id: number; fullName: string; email: string };
  role: "LEADER" | "CO_LEADER" | "MEMBER";
  joinedAt: string | null;
}
interface Year { year: string }
interface Branch { branchId: number; branchName: string }
interface Student { id: number; fullName: string; email: string }

const RANK = { LEADER: 0, CO_LEADER: 1, MEMBER: 2 };

function NewClubForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (busy) return;
    if (!name.trim()) {
      setErrors({ name: "Enter a club name." });
      form.querySelector("input")?.focus();
      return;
    }
    setBusy(true);
    setErrors({});
    setError("");
    try {
      await api("/api/club/new", { method: "POST", body: { name: name.trim(), description: description.trim() } });
      toast.success("Club created");
      onCreated();
    } catch (err) {
      const fields = err instanceof ApiError && err.status === 409 ? { name: err.message } : fieldErrorsOf(err);
      if (Object.keys(fields).length) setErrors(fields);
      else setError(errorMessage(err));
      if (fields.name) form.querySelector("input")?.focus();
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <Field label="Club name" error={errors.name}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" />
      </Field>
      <Field label="Description (optional)" error={errors.description}>
        <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
      </Field>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>Create club</button>
      </div>
    </form>
  );
}

function AppointForm({ club, onDone }: { club: Club; onDone: () => void }) {
  const [role, setRole] = useState<"LEADER" | "CO_LEADER">("LEADER");
  const [year, setYear] = useState("");
  const [branch, setBranch] = useState("");
  const [student, setStudent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const years = useLoad<Year[]>("/api/admin/dashboard/years");
  const branches = useLoad<Branch[]>(year ? `/api/admin/dashboard/year/${year}/branch` : null);
  const students = useLoad<Student[]>(year && branch ? `/api/admin/dashboard/year/${year}/branch/${branch}` : null);
  const picked = students.data?.find((s) => String(s.id) === student);
  const label = role === "LEADER" ? "leader" : "co-leader";
  const failed = [years, branches, students].find((l) => l.error);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !picked) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/club/${role === "LEADER" ? "addleaders" : "addColeaders"}/${club.id}/${picked.id}`, { method: "POST" });
      toast.success(`${picked.fullName} appointed ${label}`);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Role">
        <select className="input" value={role} onChange={(e) => { setRole(e.target.value as typeof role); setError(""); }}>
          <option value="LEADER">Leader</option>
          <option value="CO_LEADER">Co-leader</option>
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Field label="Year">
          <select className="input" value={year} onChange={(e) => { setYear(e.target.value); setBranch(""); setStudent(""); setError(""); }}>
            <option value="">{years.data ? "Choose" : "Loading"}</option>
            {[...(years.data ?? [])].sort((a, b) => Number(a.year) - Number(b.year)).map((y) => <option key={y.year} value={y.year}>Year {y.year}</option>)}
          </select>
        </Field>
        <Field label="Branch">
          <select className="input" value={branch} disabled={!branches.data} onChange={(e) => { setBranch(e.target.value); setStudent(""); setError(""); }}>
            <option value="">{year && !branches.data && !branches.error ? "Loading" : "Choose a branch"}</option>
            {branches.data?.map((b) => <option key={b.branchId} value={b.branchId}>{b.branchName}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Student" hint={students.data?.length === 0 ? "No active students in this branch and year." : undefined}>
        <select className="input" value={student} disabled={!students.data?.length} onChange={(e) => { setStudent(e.target.value); setError(""); }}>
          <option value="">{branch && !students.data && !students.error ? "Loading" : "Choose a student"}</option>
          {[...(students.data ?? [])].sort((a, b) => a.fullName.localeCompare(b.fullName)).map((s) => (
            <option key={s.id} value={s.id}>{s.fullName} ({s.email})</option>
          ))}
        </select>
      </Field>
      {failed?.error && <LoadError message={failed.error} onRetry={failed.reload} />}
      {picked && (
        <p className="text-sm text-muted-foreground">
          {picked.fullName} will be {label} of {club.name}. This page cannot remove a {label} afterwards.
        </p>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={busy || !picked}>Appoint {label}</button>
      </div>
    </form>
  );
}

function ClubDetail({ club }: { club: Club }) {
  const members = useLoad<Member[]>(`/api/club/members/${club.id}`);
  const [appointing, setAppointing] = useState(false);
  const list = [...(members.data ?? [])].sort((a, b) => RANK[a.role] - RANK[b.role] || a.user.fullName.localeCompare(b.user.fullName));

  return (
    <>
      <Crumbs items={[{ label: "All clubs", to: "" }, { label: club.name }]} />
      <PageHeader
        title={club.name}
        description={club.description || undefined}
        actions={<button type="button" className="btn btn-primary" onClick={() => setAppointing(true)}>Appoint leader or co-leader</button>}
      />
      <h2 className="mb-3 text-xl">Members</h2>
      {members.error ? (
        <LoadError message={members.error} onRetry={members.reload} />
      ) : !members.data ? (
        <SkeletonRows rows={4} />
      ) : list.length === 0 ? (
        <EmptyState title="No members yet" description="Appoint a leader, who can then accept students who ask to join." />
      ) : (
        <div className="panel">
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Joined</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td data-label="Name" className="break-words font-semibold">{m.user.fullName}</td>
                  <td data-label="Email" className="break-all">{m.user.email}</td>
                  <td data-label="Role"><StatusBadge status={m.role} /></td>
                  <td data-label="Joined" className="whitespace-nowrap">{m.joinedAt ? formatDate(m.joinedAt) : "Not recorded"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={appointing} onClose={() => setAppointing(false)} title="Appoint leader or co-leader" description="A club has one leader and one co-leader. A student can be active in only one club.">
        <AppointForm
          club={club}
          onDone={() => {
            setAppointing(false);
            members.reload();
          }}
        />
      </Dialog>
    </>
  );
}

export default function AdminClubs() {
  const clubs = useLoad<Club[]>("/api/club/find/all");
  const [params] = useSearchParams();
  useFocusMain(params.toString());
  const selected = params.get("club");
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");

  if (selected) {
    const club = clubs.data?.find((c) => String(c.id) === selected);
    if (club) return <ClubDetail key={club.id} club={club} />;
    return (
      <>
        <Crumbs items={[{ label: "All clubs", to: "" }, { label: "Club" }]} />
        <PageHeader title="Club" />
        {clubs.error ? (
          <LoadError message={clubs.error} onRetry={clubs.reload} />
        ) : !clubs.data ? (
          <SkeletonRows />
        ) : (
          <p className="panel p-4">Club not found. It may no longer be active. Go back to all clubs.</p>
        )}
      </>
    );
  }

  const q = query.trim().toLowerCase();
  const shown = (clubs.data ?? []).filter((c) => c.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  const newClub = <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>New club</button>;

  return (
    <>
      <PageHeader title="Clubs" description="Create clubs and appoint who leads them." actions={newClub} />
      {clubs.error ? (
        <LoadError message={clubs.error} onRetry={clubs.reload} />
      ) : !clubs.data ? (
        <SkeletonRows />
      ) : clubs.data.length === 0 ? (
        <EmptyState title="No clubs yet" description="Create a club with New club, then appoint its leader." />
      ) : (
        <div className="max-w-3xl">
          <div className="mb-4 max-w-sm">
            <label htmlFor="club-search" className="mb-1 block text-sm font-semibold">Search clubs</label>
            <input id="club-search" type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {shown.length === 0 ? (
            <p role="status" className="panel p-4">No club matches “{query.trim()}”.</p>
          ) : (
            <ul className="panel divide-y divide-border">
              {shown.map((c) => (
                <li key={c.id}>
                  <Link to={{ search: `?club=${c.id}` }} className="block min-h-[56px] px-4 py-3 hover:bg-muted">
                    <span className="block text-lg font-semibold [overflow-wrap:anywhere]">{c.name}</span>
                    {c.description && <span className="line-clamp-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">{c.description}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Dialog open={creating} onClose={() => setCreating(false)} title="New club">
        <NewClubForm
          onCreated={() => {
            setCreating(false);
            clubs.reload();
          }}
        />
      </Dialog>
    </>
  );
}
