import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/Alert";
import { Bahi, type BahiPose } from "@/components/Bahi";
import { Field } from "@/components/Field";
import { PasswordInput } from "@/components/PasswordInput";
import { useTitle } from "@/hooks/useTitle";
import { api, errorMessage, fieldErrorsOf, setToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const WAVE_MS = 1800;
const HAPPY_MS = 700;

export default function LoginPage() {
  const { refreshUser, sessionEnded } = useAuth();
  useTitle("Sign in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [inPassword, setInPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [greeting, setGreeting] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const t = window.setTimeout(() => setGreeting(false), WAVE_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Bahi never reacts to an error: it goes back to neutral.
  const pose: BahiPose = welcome ? "happy"
    : error || fieldErrors.email || fieldErrors.password ? "idle"
    : show ? "peek"
    : inPassword ? "shy"
    : greeting ? "wave"
    : "idle";

  const clearErrors = () => {
    setError("");
    setFieldErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearErrors();
    setBusy(true);
    try {
      // setting the user swaps this page out, so Bahi gets a moment to be glad first
      const res = await api<{ token: string }>("/api/auth/login", { method: "POST", body: { email, password } });
      setWelcome(true);
      await new Promise((done) => window.setTimeout(done, HAPPY_MS));
      setToken(res.token);
      await refreshUser();
    } catch (err) {
      setWelcome(false);
      const fields = fieldErrorsOf(err);
      setFieldErrors(fields);
      if (!fields.email && !fields.password) setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1">
      <header className="on-cover relative grid grid-cols-[auto_1fr] content-center items-center gap-x-4 border-b-2 border-dashed border-haldi bg-cover px-4 py-6 text-cover-foreground md:grid-cols-1 md:grid-rows-[auto_1fr_auto] md:content-stretch md:border-b-0 md:p-10">
        <h1 className="col-start-2 self-end text-2xl text-cover-foreground md:col-start-1 md:row-start-1 md:text-3xl">CampusLedger</h1>
        <div className="col-start-1 row-span-2 row-start-1 md:row-span-1 md:row-start-2 md:self-center md:justify-self-center">
          <Bahi pose={pose} size={288} interactive className="[&_svg]:h-24 [&_svg]:w-24 md:[&_svg]:h-60 md:[&_svg]:w-60 lg:[&_svg]:h-72 lg:[&_svg]:w-72" />
        </div>
        <p className="col-start-2 max-w-sm self-start text-sm text-cover-muted md:col-start-1 md:row-start-3 md:text-lg">
          College fees, clubs, events and help from the office, in one ledger.
        </p>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-1.5 hidden border-r-2 border-dashed border-haldi md:block" />
      </header>

      <main className="relative flex items-start justify-center px-4 py-8 md:items-center md:pl-16 md:pr-8 lg:pr-16">
        {/* the ruled page: a 32px line pitch and the double margin rule of an account book */}
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-border">
          <pattern id="rules" width="64" height="32" patternUnits="userSpaceOnUse">
            <path d="M0 31.5H64" stroke="currentColor" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#rules)" />
        </svg>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-8 hidden border-l-[3px] border-double border-input md:block" />

        <div className="panel relative w-full max-w-sm p-6 md:p-8">
          <h2 className="mb-5 text-xl">Sign in</h2>
          {sessionEnded && !error && (
            <div className="mb-4">
              <Alert tone="info">Your session ended. Sign in again.</Alert>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Email" error={fieldErrors.email}>
              <input
                className="input"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                // on a phone this would open the keyboard over the page before it is read
                autoFocus={window.matchMedia("(pointer: fine)").matches}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrors();
                }}
              />
            </Field>
            <Field label="Password" error={fieldErrors.password}>
              <PasswordInput
                show={show}
                onToggle={() => setShow(!show)}
                autoComplete="current-password"
                required
                value={password}
                onFocus={() => {
                  setGreeting(false);
                  setInPassword(true);
                }}
                onBlur={() => setInPassword(false)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearErrors();
                }}
              />
            </Field>
            {error && <Alert tone="error">{error}</Alert>}
            {/* aria-disabled, not disabled, so keyboard focus stays on the button */}
            <button type="submit" className="btn btn-primary w-full aria-disabled:opacity-55" aria-disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="mt-5 text-sm text-muted-foreground">
            New student? Your college office gives you your first password.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">Payments here are simulated: no money moves.</p>
        </div>
      </main>
    </div>
  );
}
