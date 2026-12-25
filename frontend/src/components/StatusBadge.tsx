import { cn } from "@/lib/utils";

export type Status =
  | "PENDING" | "PAID" | "DELAYED"
  | "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"
  | "ACTIVE" | "LEFT" | "KICKED"
  | "LEADER" | "CO_LEADER" | "MEMBER";

export interface StatusBadgeProps {
  status: Status;
  className?: string;
}

const paid = "bg-paid-bg text-paid";
const pending = "bg-pending-bg text-pending";
const late = "bg-late-bg text-late";
const info = "bg-info-bg text-info";
const quiet = "bg-muted text-muted-foreground";

const config: Record<Status, [label: string, classes: string]> = {
  PENDING: ["Pending", pending],
  PAID: ["Paid", paid],
  DELAYED: ["Paid late", late],
  OPEN: ["Open", info],
  IN_PROGRESS: ["In progress", pending],
  RESOLVED: ["Resolved", paid],
  CLOSED: ["Closed", quiet],
  ACTIVE: ["Active", paid],
  LEFT: ["Left", quiet],
  KICKED: ["Removed", late],
  LEADER: ["Leader", info],
  CO_LEADER: ["Co-leader", info],
  MEMBER: ["Member", quiet],
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const [label, classes] = config[status] ?? [status, quiet];
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", classes, className)}>
      {label}
    </span>
  );
}
