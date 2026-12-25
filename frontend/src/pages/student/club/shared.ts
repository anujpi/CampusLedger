export type MemberStatus = "PENDING" | "ACTIVE" | "LEFT" | "KICKED";
export type ClubRole = "LEADER" | "CO_LEADER" | "MEMBER";

export interface Club {
  id: number;
  name: string;
  description: string | null;
  myStatus: MemberStatus | null;
  myRole: ClubRole | null;
}

export interface ClubMember {
  id: number;
  user: { id: number; fullName: string; email: string | null };
  role: ClubRole | null;
  joinedAt: string | null;
}

export interface ClubEvent {
  id: number;
  name: string;
  description: string | null;
  dueAt: string | null;
  paid: boolean;
  amount: number;
  solo: boolean | null;
  teamSize: number | null;
  venue: string | null;
  totalRevenue: number | null;
  myEventMemberId: number | null;
  myPaymentDone: boolean | null;
}

export const isEnded = (e: { dueAt: string | null }) => !!e.dueAt && new Date(e.dueAt).getTime() < Date.now();

/** Upcoming soonest first, then past most recent first. Events with no date count as upcoming. */
export function byDate<T extends { dueAt: string | null }>(events: T[]) {
  const time = (e: T) => (e.dueAt ? new Date(e.dueAt).getTime() : Number.MAX_SAFE_INTEGER);
  return {
    upcoming: events.filter((e) => !isEnded(e)).sort((a, b) => time(a) - time(b)),
    past: events.filter(isEnded).sort((a, b) => time(b) - time(a)),
  };
}

export const oneClubRule = (mine: string) =>
  `You can be a member of one club at a time, and you are in ${mine}, so you cannot ask to join another.`;
