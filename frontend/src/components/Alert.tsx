import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AlertProps {
  tone: "error" | "info" | "success" | "warning";
  children: ReactNode;
  action?: ReactNode;
}

const tones = {
  error: { Icon: CircleAlert, classes: "bg-late-bg text-late" },
  info: { Icon: Info, classes: "bg-info-bg text-info" },
  success: { Icon: CircleCheck, classes: "bg-paid-bg text-paid" },
  warning: { Icon: TriangleAlert, classes: "bg-pending-bg text-pending" },
};

export function Alert({ tone, children, action }: AlertProps) {
  const { Icon, classes } = tones[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md px-4 py-3 text-sm", classes)}>
      <Icon aria-hidden className="h-5 w-5 shrink-0" />
      <div className="min-w-[12rem] flex-1 font-semibold">{children}</div>
      {action}
    </div>
  );
}
