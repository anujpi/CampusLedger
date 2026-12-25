import { cn } from "@/lib/utils";

export function SemesterTabs({ active, onChange }: { active: number; onChange: (sem: number) => void }) {
  return (
    <div role="group" aria-label="Semester" className="mb-6 flex gap-1 overflow-x-auto border-b border-border p-1 pb-0">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
        <button
          key={sem}
          type="button"
          aria-pressed={active === sem}
          onClick={() => onChange(sem)}
          className={cn(
            "min-h-[44px] shrink-0 whitespace-nowrap border-b-[3px] px-4 text-sm font-semibold",
            active === sem ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          Sem {sem}
        </button>
      ))}
    </div>
  );
}
