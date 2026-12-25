import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { LoadError } from "@/components/LoadError";
import { Crumbs } from "@/components/Crumbs";
import { useFocusMain } from "@/hooks/useFocusMain";
import { useLoad } from "@/hooks/useLoad";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { StatusBadge, type Status } from "@/components/StatusBadge";
import { formatDate, formatINR } from "@/lib/format";

interface YearSummary { year: string; totalStudent: number; activeStudent: number }
interface BranchSummary { branchId: number; branchName: string; totalStudents: number }
interface StudentSummary {
  id: number;
  fullName: string;
  email: string;
  pendingFees: number;
  /** Despite the name, the server sums only fees already paid (on time or late). */
  totalFees: number;
}
interface StudentProfile {
  fullName: string;
  email: string;
  year: number;
  branch: string | null;
  active: boolean;
  feeHistory: { feeTitle: string; semester: number; amount: number; dueDate: string; status: Status; paidAt: string | null }[];
}

const students = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

function RowLinks({ rows }: { rows: { to: string; label: string; detail: string }[] }) {
  return (
    <ul className="panel max-w-2xl divide-y divide-border">
      {rows.map((r) => (
        <li key={r.to}>
          <Link to={{ search: r.to }} className="flex min-h-[56px] flex-wrap items-center justify-between gap-x-4 px-4 py-3 hover:bg-muted">
            <span className="min-w-0 break-words text-lg font-semibold">{r.label}</span>
            <span className="flex items-center gap-2 text-sm tabular-nums text-muted-foreground">
              {r.detail}
              <ChevronRight aria-hidden className="h-4 w-4" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Totals({ items }: { items: [label: string, amount: number][] }) {
  return (
    <dl className="ledger-total flex flex-col gap-y-1 px-4 py-3 sm:flex-row sm:flex-wrap sm:justify-end sm:gap-x-8">
      {items.map(([label, amount]) => (
        <div key={label} className="flex items-baseline justify-between gap-2">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="font-display text-xl">{formatINR(amount)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Years() {
  const { data, error, reload } = useLoad<YearSummary[]>("/api/admin/dashboard/years");
  let body: ReactNode = <SkeletonRows rows={4} />;
  if (error) body = <LoadError message={error} onRetry={reload} />;
  else if (data?.length === 0)
    body = (
      <EmptyState
        title="No students yet"
        description="Years appear here once students are imported."
        action={<Link to="/admin/import" className="btn btn-primary">Import students</Link>}
      />
    );
  else if (data)
    body = (
      <RowLinks
        rows={[...data]
          .sort((a, b) => Number(a.year) - Number(b.year))
          .map((y) => ({ to: `?year=${y.year}`, label: `Year ${y.year}`, detail: `${students(y.totalStudent)}, ${y.activeStudent} active` }))}
      />
    );
  return (
    <>
      <PageHeader title="Students" description="Choose a year, then a branch, to see each student's fees." />
      {body}
    </>
  );
}

function Branches({ year }: { year: string }) {
  const { data, error, reload } = useLoad<BranchSummary[]>(`/api/admin/dashboard/year/${encodeURIComponent(year)}/branch`);
  let body: ReactNode = <SkeletonRows rows={3} />;
  if (error) body = <LoadError message={error} onRetry={reload} />;
  else if (data?.length === 0)
    body = <EmptyState title="No active students in this year" description="Branches appear once this year has active students." />;
  else if (data)
    body = <RowLinks rows={data.map((b) => ({ to: `?year=${year}&branch=${b.branchId}`, label: b.branchName, detail: students(b.totalStudents) }))} />;
  return (
    <>
      <Crumbs items={[{ label: "All years", to: "" }, { label: `Year ${year}` }]} />
      <PageHeader title={`Year ${year}`} description="Choose a branch." />
      {body}
    </>
  );
}

function Students({ year, branch }: { year: string; branch: string }) {
  const base = `/api/admin/dashboard/year/${encodeURIComponent(year)}/branch`;
  const list = useLoad<StudentSummary[]>(`${base}/${encodeURIComponent(branch)}`);
  const branches = useLoad<BranchSummary[]>(base);
  const [query, setQuery] = useState("");
  const name = branches.data?.find((b) => String(b.branchId) === branch)?.branchName ?? "Branch";

  const q = query.trim().toLowerCase();
  const shown = (list.data ?? [])
    .filter((s) => s.fullName.toLowerCase().includes(q) || s.email.toLowerCase().includes(q))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  let body: ReactNode = <SkeletonRows rows={8} />;
  if (list.error) body = <LoadError message={list.error} onRetry={list.reload} />;
  else if (list.data?.length === 0)
    body = <EmptyState title="No active students here" description="Students appear once they are imported into this branch and year." />;
  else if (list.data)
    body = (
      <>
        <div className="mb-4 max-w-sm">
          <label htmlFor="student-search" className="mb-1 block text-sm font-semibold">Search by name or email</label>
          <input id="student-search" type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <p role="status" className="mb-2 text-sm text-muted-foreground">
          {q ? `${shown.length} of ${students(list.data.length)}` : students(list.data.length)}
        </p>
        {shown.length === 0 ? (
          <p className="panel p-4">No student matches “{query.trim()}”.</p>
        ) : (
          <div className="panel">
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col" className="num">Paid</th>
                  <th scope="col" className="num">Pending</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id}>
                    <td data-label="Student">
                      <div className="min-w-0 break-words">
                        <Link to={{ search: `?year=${year}&branch=${branch}&student=${s.id}` }} className="inline-block py-1 text-base font-semibold text-info underline-offset-2 hover:underline">
                          {s.fullName}
                        </Link>
                        <div className="break-all text-muted-foreground">{s.email}</div>
                      </div>
                    </td>
                    <td data-label="Paid" className="num">{formatINR(s.totalFees)}</td>
                    <td data-label="Pending" className={`num ${s.pendingFees > 0 ? "font-semibold text-pending" : ""}`}>{formatINR(s.pendingFees)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Totals items={[["Paid", sum(shown.map((s) => s.totalFees))], ["Pending", sum(shown.map((s) => s.pendingFees))]]} />
          </div>
        )}
      </>
    );

  return (
    <>
      <Crumbs items={[{ label: "All years", to: "" }, { label: `Year ${year}`, to: `?year=${year}` }, { label: name }]} />
      <PageHeader title={name} description={`Year ${year}, active students`} />
      {body}
    </>
  );
}

function Profile({ year, branch, id }: { year: string | null; branch: string | null; id: string }) {
  const { data: s, error, reload } = useLoad<StudentProfile>(`/api/admin/dashboard/student/${encodeURIComponent(id)}`);
  const today = new Date().toLocaleDateString("en-CA");

  const crumbs: { label: string; to?: string }[] = [{ label: "All years", to: "" }];
  if (year) crumbs.push({ label: `Year ${year}`, to: `?year=${year}` });
  if (year && branch) crumbs.push({ label: s?.branch ?? "Branch", to: `?year=${year}&branch=${branch}` });
  crumbs.push({ label: s?.fullName ?? "Student" });

  const history = [...(s?.feeHistory ?? [])].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const pending = sum(history.filter((f) => f.status === "PENDING").map((f) => f.amount));

  return (
    <>
      <Crumbs items={crumbs} />
      <PageHeader title={s?.fullName ?? "Student"} />
      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !s ? (
        <SkeletonRows rows={5} />
      ) : (
        <>
          <dl className="panel mb-6 grid grid-cols-2 gap-x-6 gap-y-3 p-4 sm:grid-cols-[2fr_1fr_1.5fr_1fr]">
            {([
              ["Email", s.email],
              ["Year", s.year],
              ["Branch", s.branch ?? "No branch on record"],
              ["Account", s.active ? "Active" : "Inactive"],
            ] as const).map(([label, value]) => (
              <div key={label} className={`min-w-0 ${label === "Email" ? "col-span-2 sm:col-span-1" : ""}`}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="break-words font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mb-3 text-xl">Fee record</h2>
          {history.length === 0 ? (
            <EmptyState title="No fees raised yet" description="A fee is charged only to students already imported when it is raised, so import students first." />
          ) : (
            <div className="panel">
              <table className="ledger">
                <thead>
                  <tr>
                    <th scope="col">Fee</th>
                    <th scope="col">Semester</th>
                    <th scope="col">Due date</th>
                    <th scope="col">Status</th>
                    <th scope="col">Paid on</th>
                    <th scope="col" className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((f, i) => (
                    <tr key={i}>
                      <td data-label="Fee" className="break-words font-semibold">{f.feeTitle}</td>
                      <td data-label="Semester">{f.semester}</td>
                      <td data-label="Due date">
                        <span>
                          {formatDate(f.dueDate)}
                          {f.status === "PENDING" && f.dueDate < today && <strong className="ml-2 font-semibold text-late">Overdue</strong>}
                        </span>
                      </td>
                      <td data-label="Status"><StatusBadge status={f.status} /></td>
                      <td data-label="Paid on">{f.paidAt ? formatDate(f.paidAt) : "Not paid"}</td>
                      <td data-label="Amount" className="num">{formatINR(f.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Totals items={[["Raised", sum(history.map((f) => f.amount))], ["Paid", sum(history.map((f) => f.amount)) - pending], ["Pending", pending]]} />
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function AdminDashboard() {
  const [params] = useSearchParams();
  useFocusMain(params.toString());
  const year = params.get("year");
  const branch = params.get("branch");
  const student = params.get("student");

  if (student) return <Profile year={year} branch={branch} id={student} />;
  if (year && branch) return <Students key={`${year}-${branch}`} year={year} branch={branch} />;
  if (year) return <Branches year={year} />;
  return <Years />;
}
