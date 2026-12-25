import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { api, fieldErrorsOf } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";

interface Branch { branchId: number; branchName: string; totalStudents: number }
interface FeeRequest { id: number; title: string; description: string | null; amount: number; dueDate: string; semester: number; branch: string | null }
interface CreateResult { studentsMatched: number; studentFeesCreated: number }

const YEARS = [1, 2, 3, 4];
const empty = { title: "", description: "", amount: "", dueDate: "", year: "", semester: "1", branchId: "" };
type Form = typeof empty;

/** Mirrors CreateFeeRequestDTO; keys are the server's field names. */
function validate(f: Form, today: string) {
  const errors: Record<string, string> = {};
  const amount = f.amount.replace(/,/g, "").trim();
  if (!f.title.trim()) errors.title = "Enter a title.";
  else if (f.title.length > 150) errors.title = "Use 150 characters or fewer.";
  if (f.description.length > 1000) errors.description = "Use 1000 characters or fewer.";
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0)
    errors.amount = "Enter an amount above zero, with at most two decimal places.";
  if (!f.dueDate || f.dueDate <= today) errors.dueDate = "Choose a date after today.";
  if (!f.branchId) errors.branchId = "Choose a branch.";
  return errors;
}

export default function FeeRequests() {
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState("");
  const [pickedListYear, setListYear] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  // until the admin picks one: the first year that has students to charge
  const years = useLoad<{ year: string; activeStudent: number }[]>("/api/admin/dashboard/years");
  const withStudents = years.data?.filter((y) => y.activeStudent > 0).map((y) => Number(y.year)) ?? [];
  const firstYear = years.data || years.error ? (withStudents.length ? Math.min(...withStudents) : 1) : 0;
  const year = form.year || (firstYear ? String(firstYear) : "");
  const listYear = pickedListYear || firstYear;
  const branches = useLoad<Branch[]>(year ? `/api/admin/dashboard/year/${year}/branch` : null);
  const past = useLoad<FeeRequest[]>(listYear ? `/api/admin/fee-request/year/${listYear}` : null);
  const branch = branches.data?.find((b) => String(b.branchId) === form.branchId);
  const today = new Date().toLocaleDateString("en-CA");
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA");
  const amount = Number(form.amount.replace(/,/g, ""));

  // runs after the errors have rendered, and after a closing dialog has handed focus back
  const focusInvalid = () => setTimeout(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());

  const set = (key: keyof Form) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    // a branch belongs to the year it was listed for
    setForm((f) => ({ ...f, [key]: value, ...(key === "year" && { branchId: "" }) }));
    setErrors((x) => ({ ...x, [key === "year" ? "targetYear" : key]: "" }));
    setResult("");
  };

  const review = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(form, today);
    setErrors(found);
    setResult("");
    if (Object.keys(found).length === 0) setConfirming(true);
    else focusInvalid();
  };

  const create = async () => {
    try {
      const res = await api<CreateResult>("/api/admin/fee-request", {
        method: "POST",
        body: {
          title: form.title.trim(),
          description: form.description.trim(),
          amount,
          dueDate: form.dueDate,
          targetYear: Number(year),
          semester: Number(form.semester),
          branchId: Number(form.branchId),
        },
      });
      setResult(`${form.title.trim()} raised. ${res.studentsMatched} students matched, ${res.studentFeesCreated} fee records created.`);
      toast.success("Fee raised");
      setListYear(Number(year));
      past.reload();
      setForm((f) => ({ ...empty, year, semester: f.semester }));
    } catch (e) {
      const fields = fieldErrorsOf(e);
      if (Object.keys(fields).length === 0) throw e; // shown inside the dialog
      setErrors(fields);
      focusInvalid();
    }
  };

  const list = [...(past.data ?? [])].sort((a, b) => b.id - a.id);

  return (
    <>
      <PageHeader title="Fees" description="Raise a fee for every active student of one year and branch. It is charged only to students already imported, so import students first." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <form ref={formRef} noValidate onSubmit={review} className="panel space-y-4 p-4">
          <h2 className="text-xl">Raise a fee</h2>
          <Field label="Title" error={errors.title}>
            <input className="input" value={form.title} onChange={set("title")} maxLength={150} autoComplete="off" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)" error={errors.amount}>
              <input className="input tabular-nums" value={form.amount} onChange={set("amount")} inputMode="decimal" autoComplete="off" />
            </Field>
            <Field label="Due date" error={errors.dueDate}>
              <input className="input" type="date" min={tomorrow} value={form.dueDate} onChange={set("dueDate")} />
            </Field>
            <Field label="Year" error={errors.targetYear}>
              <select className="input" value={year} onChange={set("year")}>
                {YEARS.map((y) => <option key={y} value={y}>Year {y}</option>)}
              </select>
            </Field>
            <Field label="Semester" error={errors.semester}>
              <select className="input" value={form.semester} onChange={set("semester")}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
              </select>
            </Field>
          </div>
          <Field
            label="Branch"
            error={errors.branchId}
            hint={branches.data?.length === 0 ? `Year ${year} has no active students. A fee is charged only to students already imported, so import students first.` : undefined}
          >
            <select className="input" value={form.branchId} onChange={set("branchId")} disabled={!branches.data?.length}>
              <option value="">{branches.data || branches.error ? "Choose a branch" : "Loading branches"}</option>
              {branches.data?.map((b) => <option key={b.branchId} value={b.branchId}>{b.branchName}</option>)}
            </select>
          </Field>
          {branches.error && <LoadError message={branches.error} onRetry={branches.reload} />}
          <Field label="Description (optional)" error={errors.description}>
            <textarea className="input" rows={3} value={form.description} onChange={set("description")} maxLength={1000} />
          </Field>
          {result && <Alert tone="success">{result}</Alert>}
          <button type="submit" className="btn btn-primary w-full">Raise fee</button>
        </form>

        <section aria-labelledby="past-heading" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="past-heading" className="text-xl">Fees raised</h2>
            <select aria-label="Show fees for year" className="input w-auto" value={listYear || 1} onChange={(e) => setListYear(Number(e.target.value))}>
              {YEARS.map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </div>
          {past.error ? (
            <LoadError message={past.error} onRetry={past.reload} />
          ) : !past.data ? (
            <SkeletonRows rows={4} />
          ) : list.length === 0 ? (
            <EmptyState title={`No fees for year ${listYear}`} description="Fees you raise for this year appear here." />
          ) : (
            <div className="panel">
              <table className="ledger">
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Branch</th>
                    <th scope="col">Semester</th>
                    <th scope="col">Due date</th>
                    <th scope="col" className="num">Amount each</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Title">
                        <div className="min-w-0 break-words">
                          <span className="font-semibold">{r.title}</span>
                          {r.description && <div className="text-muted-foreground">{r.description}</div>}
                        </div>
                      </td>
                      <td data-label="Branch">{r.branch ?? "All"}</td>
                      <td data-label="Semester">{r.semester}</td>
                      <td data-label="Due date" className="whitespace-nowrap">{formatDate(r.dueDate)}</td>
                      <td data-label="Amount each" className="num">{formatINR(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Raise this fee?"
        description={
          <>
            Raise <strong>{form.title.trim()}</strong> of <strong>{formatINR(amount)}</strong> for every year {year}{" "}
            {branch?.branchName} student ({branch?.totalStudents} right now), due {form.dueDate && formatDate(form.dueDate)}? This cannot be undone.
          </>
        }
        confirmLabel="Raise fee"
        onConfirm={create}
      />
    </>
  );
}
