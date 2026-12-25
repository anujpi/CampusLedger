import { useRef, useState, type ReactNode } from "react";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { errorMessage } from "@/lib/api";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Throw to keep the dialog open and show the message. The dialog calls onClose when it resolves. */
  onConfirm: () => Promise<void>;
  danger?: boolean;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  // unmounting on close resets the error and busy state
  return props.open ? <Confirm {...props} /> : null;
}

function Confirm({ onClose, title, description, confirmLabel, onConfirm, danger }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);

  const close = () => {
    if (!running.current) onClose();
  };

  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
      setBusy(false);
    } finally {
      running.current = false;
    }
  };

  return (
    <Dialog
      open
      onClose={close}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={close} disabled={busy}>
            Go back
          </button>
          <button type="button" className={danger ? "btn btn-danger" : "btn btn-primary"} onClick={confirm} disabled={busy}>
            {confirmLabel}
          </button>
        </>
      }
    >
      {error && <Alert tone="error">{error}</Alert>}
    </Dialog>
  );
}
