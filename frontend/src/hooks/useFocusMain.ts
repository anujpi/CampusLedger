import { useEffect, useRef } from "react";

/** Moves focus to the page body when `key` changes (a drill-down step), not on first load. */
export function useFocusMain(key: string) {
  const previous = useRef(key);
  useEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    document.getElementById("main")?.focus();
  }, [key]);
}
