const bar = "h-4 animate-pulse rounded-sm bg-muted";

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="panel divide-y divide-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex justify-between gap-6 px-4 py-4">
          <div className={`${bar} w-1/2`} />
          <div className={`${bar} w-1/6`} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="panel space-y-3 p-5">
          <div className={`${bar} w-1/3`} />
          <div className={`${bar} h-7 w-2/3`} />
        </div>
      ))}
    </div>
  );
}
