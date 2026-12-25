import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useModal } from "@/hooks/useModal";
import { cn } from "@/lib/utils";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const widths = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };

export function Dialog({ open, onClose, title, description, children, footer, size = "md", className }: DialogProps) {
  const id = useId();
  const modal = useModal(open, onClose);

  if (!open) return null;

  return createPortal(
    <dialog
      {...modal}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cn(
        "m-auto focus:outline-none max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-lg border border-border bg-card p-0 text-left text-foreground shadow-2xl backdrop:bg-black/50",
        widths[size],
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 pt-1.5">
            <h2 id={`${id}-title`} className="break-words text-xl">
              {title}
            </h2>
            {description && (
              <p id={`${id}-description`} className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {description}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="no-print -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-muted">
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        {children}
        {footer && <div className="no-print flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </dialog>,
    document.body,
  );
}
