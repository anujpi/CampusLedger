import { useEffect, useRef, useState, type FormEvent } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeader } from "@/components/PageHeader";
import { api, apiBlob, errorMessage } from "@/lib/api";

interface ImportResult { imported: number; failed: number; errors: string[] }

const EXAMPLE = "fullName,email,year,branch,joinDate\nExample Student,example.student@college.test,1,Computer Science,31-07-2025\n";
const MAX_BYTES = 1024 * 1024;

function save(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

export default function CSVImport() {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [passwordFile, setPasswordFile] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pending = useLoad<number>("/api/admin/csv/pending-credentials-count");

  useEffect(() => () => void (passwordFile && URL.revokeObjectURL(passwordFile)), [passwordFile]);

  const choose = (f: File | null) => {
    setResult(null);
    const problem = !f ? "" : !/\.csv$/i.test(f.name) ? "Choose a file ending in .csv." : f.size > MAX_BYTES ? "This file is over 1 MB. Split it into smaller files." : "";
    setError(problem);
    setFile(problem ? null : f);
  };

  const upload = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (!file) {
      setError("Choose a CSV file first.");
      input.current?.focus();
      return;
    }
    setUploading(true);
    setError("");
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await api<ImportResult>("/api/admin/csv/import-students", { method: "POST", body });
      setResult(res);
      setFile(null);
      if (input.current) input.current.value = "";
      if (res.imported > 0) toast.success("Students imported");
      pending.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const download = async () => {
    setDownloadError("");
    try {
      const blob = await apiBlob("/api/admin/csv/download-credentials");
      const url = URL.createObjectURL(blob);
      setPasswordFile(url);
      save(url, "student-credentials.csv");
      toast.success("Password file downloaded");
    } catch (e) {
      setDownloadError(
        `The download failed: ${errorMessage(e)} Check the number waiting below. If passwords are still waiting, try again. ` +
          "If none are, the server has already deleted them and they cannot be recovered.",
      );
    }
    pending.reload();
  };

  const count = pending.data ?? 0;

  return (
    <>
      <PageHeader title="Import students" description="Add a batch of student accounts from a CSV file." />
      <div className="max-w-2xl space-y-6">
        <section aria-labelledby="format-heading" className="panel p-4">
          <h2 id="format-heading" className="text-xl">What the file needs</h2>
          <p className="mt-2">A first line naming these five columns, in this order, then one student per line.</p>
          <code className="mt-2 block overflow-x-auto rounded-md bg-muted px-3 py-2 font-sans text-sm font-semibold">fullName,email,year,branch,joinDate</code>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Year is 1, 2, 3 or 4.</li>
            <li>Join date is day-month-year, like 31-07-2025.</li>
            <li>A branch name not on record is created as a new branch, so spell it exactly.</li>
            <li>At most 200 students and 1 MB per file.</li>
          </ul>
          <button type="button" className="btn btn-secondary mt-3" onClick={() => {
            const url = URL.createObjectURL(new Blob([EXAMPLE], { type: "text/csv" }));
            save(url, "students-example.csv");
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}>
            <Download aria-hidden className="h-4 w-4" />
            Download example file
          </button>
        </section>

        <form noValidate onSubmit={upload} className="panel space-y-3 p-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (uploading) return;
              if (input.current) input.current.value = "";
              choose(e.dataTransfer.files[0] ?? null);
            }}
            className={`rounded-md border-2 border-dashed p-4 ${dragging ? "border-info bg-info-bg" : "border-input"}`}
          >
            <label htmlFor="csv-file" className="mb-2 block font-semibold">CSV file (choose one, or drop it here)</label>
            <input
              id="csv-file"
              ref={input}
              type="file"
              accept=".csv,text/csv"
              disabled={uploading}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "csv-error" : undefined}
              onChange={(e) => choose(e.target.files?.[0] ?? null)}
              className="block min-h-[44px] w-full text-sm file:mr-3 file:min-h-[44px] file:rounded-md file:border file:border-input file:bg-card file:px-4 file:font-semibold file:text-foreground"
            />
            {file && <p className="mt-2 break-all text-sm">Ready to import: <strong>{file.name}</strong></p>}
          </div>
          {error && <div id="csv-error"><Alert tone="error">{error}</Alert></div>}
          <button type="submit" className="btn btn-primary" disabled={uploading}>
            {uploading ? "Importing students" : "Import students"}
          </button>
          {uploading && <p role="status" className="text-sm text-muted-foreground">A large file can take a few minutes. Keep this page open.</p>}
        </form>

        {result && (
          <section aria-label="Import result" className="space-y-3">
            <Alert tone={result.failed ? "warning" : "success"}>
              {result.imported} {result.imported === 1 ? "student" : "students"} imported, {result.failed}{" "}
              {result.failed === 1 ? "row" : "rows"} failed.
              {result.failed > 0 && " Fix the rows below and import only those."}
            </Alert>
            {result.errors.length > 0 && (
              <ul className="panel max-h-80 divide-y divide-border overflow-y-auto text-sm" tabIndex={0} aria-label="Rows that failed">
                {result.errors.map((message) => (
                  <li key={message} className="break-words px-4 py-2">{message}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section aria-labelledby="passwords-heading" className="panel space-y-3 p-4">
          <h2 id="passwords-heading" className="text-xl">First passwords</h2>
          {downloadError && <Alert tone="error">{downloadError}</Alert>}
          {passwordFile && (
            <Alert
              tone="warning"
              action={<a href={passwordFile} download="student-credentials.csv" className="btn btn-secondary btn-sm">Save the file again</a>}
            >
              Check that student-credentials.csv is saved before you leave this page. The server no longer has these passwords.
            </Alert>
          )}
          {pending.error ? (
            <LoadError message={pending.error} onRetry={pending.reload} />
          ) : pending.data === undefined ? (
            <div role="status" aria-label="Loading" className="h-6 w-2/3 animate-pulse rounded-sm bg-muted" />
          ) : count === 0 ? (
            <p className="text-muted-foreground">No passwords are waiting. After an import, you can download them here.</p>
          ) : (
            <>
              <p>
                <strong>{count}</strong> first {count === 1 ? "password is" : "passwords are"} waiting. The file can be downloaded only once.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)}>
                Download passwords
              </button>
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Download passwords once?"
        description={`The server deletes all ${count} waiting passwords as it sends them. You cannot download this file a second time, so save it somewhere safe.`}
        confirmLabel="Download and delete"
        onConfirm={download}
      />
    </>
  );
}
