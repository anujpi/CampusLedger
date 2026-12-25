import { Link } from "react-router-dom";
import { Bahi } from "@/components/Bahi";
import { useTitle } from "@/hooks/useTitle";

export default function NotFound() {
  useTitle("Page not found");
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-12 text-center">
      <Bahi pose="confused" size={128} />
      <h1 className="mt-6 text-2xl">This page does not exist</h1>
      <p className="mt-2 max-w-sm text-muted-foreground">Check the address for a typing mistake, or start again from home.</p>
      <Link to="/" className="btn btn-primary mt-6">
        Go to home
      </Link>
    </div>
  );
}
