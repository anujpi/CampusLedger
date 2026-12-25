import type { ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordInput({ show, onToggle, toggleLabel = "Show password", ...input }: ComponentProps<"input"> & {
  show: boolean;
  onToggle: () => void;
  toggleLabel?: string;
}) {
  return (
    <div className="relative">
      <input {...input} type={show ? "text" : "password"} className="input pr-12" />
      <button
        type="button"
        aria-label={toggleLabel}
        aria-pressed={show}
        // a click or tap must not take focus (and the phone keyboard) from the input
        onMouseDown={(e) => e.preventDefault()}
        onClick={onToggle}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff aria-hidden className="h-5 w-5" /> : <Eye aria-hidden className="h-5 w-5" />}
      </button>
    </div>
  );
}
