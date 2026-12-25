import type { ComponentProps, ReactNode } from "react";
import { Bahi } from "@/components/Bahi";

export interface EmptyStateProps {
  title: ReactNode;
  description: ReactNode;
  pose?: ComponentProps<typeof Bahi>["pose"];
  action?: ReactNode;
}

export function EmptyState({ title, description, pose = "sleep", action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Bahi pose={pose} size={72} />
      <p className="mt-3 text-lg font-semibold text-foreground">{title}</p>
      <p className="mt-1 max-w-[40ch] text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
