import { useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type SyntheticEvent } from "react";

// a stray tap outside must not throw away typed text
const TYPED = 'form textarea, form input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"])';

/**
 * Behaviour for a native modal <dialog>: opens it, returns focus on close, and reports
 * Escape and backdrop clicks to `onClose`. A dialog with a form to type in ignores the backdrop. Spread the result onto the dialog.
 */
export function useModal(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    // focus the dialog, not its first button, so it opens without a focus ring on Close
    dialog.focus();
    return () => {
      dialog.close();
      opener?.focus();
    };
  }, [open]);

  // events also bubble through portals, so stop them before an outer dialog or row reacts
  return {
    ref,
    tabIndex: -1,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // handled here, not by the browser, which force-closes on a repeated Escape
      e.preventDefault();
      e.stopPropagation();
      onClose();
    },
    onCancel: (e: SyntheticEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    },
    onPointerDown: (e: PointerEvent) => {
      pressedBackdrop.current = e.target === ref.current;
    },
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      // a press that started inside and was dragged out is not a backdrop click
      if (pressedBackdrop.current && e.target === ref.current && !ref.current?.querySelector(TYPED)) onClose();
    },
  };
}
