import { useRef, useState, type FormEvent } from "react";
import { LogOut } from "lucide-react";
import { Alert } from "@/components/Alert";
import { Bahi } from "@/components/Bahi";
import { Field } from "@/components/Field";
import { errorMessage, fieldErrorsOf } from "@/lib/api";
import { useTitle } from "@/hooks/useTitle";
import { useAuth } from "@/lib/auth";
import { PasswordInput } from "@/components/PasswordInput";

type Name = "currentPassword" | "newPassword" | "confirmPassword";

const FIELDS: { name: Name; label: string; toggle: string; autoComplete: string; hint?: string }[] = [
  { name: "currentPassword", label: "Current password", toggle: "Show current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", toggle: "Show new password", autoComplete: "new-password", hint: "At least 8 characters." },
  { name: "confirmPassword", label: "Type the new password again", toggle: "Show repeated password", autoComplete: "new-password" },
];

const NONE: Record<Name, string> = { currentPassword: "", newPassword: "", confirmPassword: "" };

/** The server's rules, checked here so the message lands on the right field. */
function check({ currentPassword, newPassword, confirmPassword }: Record<Name, string>): Partial<Record<Name, string>> {
  if (newPassword.length < 8) return { newPassword: "Use at least 8 characters." };
  if (new TextEncoder().encode(newPassword).length > 72) return { newPassword: "This is too long. Use at most 72 characters." };
  if (newPassword === currentPassword) return { newPassword: "Choose a password different from the current one." };
  if (confirmPassword !== newPassword) return { confirmPassword: "This does not match the new password." };
  return {};
}

export default function ChangePasswordPage() {
  useTitle("Change your password");
  const { user, changePassword, logout } = useAuth();
  const [values, setValues] = useState(NONE);
  const [shown, setShown] = useState<Partial<Record<Name, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    const problems = check(values);
    setErrors(problems);
    const first = Object.keys(problems)[0];
    if (first) {
      form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      // on success App swaps this page for the app
      await changePassword(values.currentPassword, values.newPassword);
    } catch (err) {
      const fields = fieldErrorsOf(err);
      setErrors(fields);
      if (!FIELDS.some((f) => fields[f.name])) setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <header className="on-cover flex items-center justify-between gap-3 border-b-2 border-dashed border-haldi bg-cover px-4 py-2 text-cover-foreground md:px-8">
        <div className="flex items-center gap-2.5">
          <Bahi size={32} />
          <span className="font-display text-xl font-bold">CampusLedger</span>
        </div>
        <button type="button" onClick={logout} className="flex min-h-[44px] items-center gap-2 rounded-md px-1 text-cover-muted hover:text-cover-foreground">
          <LogOut aria-hidden className="h-4 w-4" />
          Sign out
        </button>
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-8 md:py-16">
        <h1 className="text-2xl">Choose your own password</h1>
        <p className="mt-2 text-muted-foreground">
          You signed in with a temporary password. Replace it with one only you know before you continue.
        </p>

        <form ref={form} onSubmit={handleSubmit} noValidate className="panel mt-6 space-y-4 p-6">
          {/* tells password managers which account the new password belongs to */}
          <input type="email" autoComplete="username" value={user?.email ?? ""} readOnly hidden />
          {FIELDS.map(({ name, label, toggle, autoComplete, hint }) => (
            <Field key={name} label={label} hint={hint} error={errors[name]}>
              <PasswordInput
                name={name}
                toggleLabel={toggle}
                show={!!shown[name]}
                onToggle={() => setShown({ ...shown, [name]: !shown[name] })}
                autoComplete={autoComplete}
                required
                value={values[name]}
                onChange={(e) => {
                  setValues({ ...values, [name]: e.target.value });
                  setErrors({});
                  setError("");
                }}
              />
            </Field>
          ))}
          {error && <Alert tone="error">{error}</Alert>}
          <button type="submit" className="btn btn-primary w-full aria-disabled:opacity-55" aria-disabled={busy}>
            {busy ? "Saving password…" : "Save password"}
          </button>
        </form>
      </main>
    </div>
  );
}
