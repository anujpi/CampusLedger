import { useEffect } from "react";

/** "Fees | CampusLedger" while the page is shown. Anything but a string leaves the plain name. */
export function useTitle(title: unknown) {
  useEffect(() => {
    if (typeof title !== "string") return;
    document.title = `${title} | CampusLedger`;
    return () => {
      document.title = "CampusLedger";
    };
  }, [title]);
}
