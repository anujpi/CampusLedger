import { Alert } from "@/components/Alert";

export function LoadError({ message, onRetry }: { message: string; onRetry: () => unknown }) {
  return (
    <Alert
      tone="error"
      action={
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      }
    >
      {message}
    </Alert>
  );
}
