import { Link } from "react-router-dom";
import { LoadError } from "@/components/LoadError";
import { useLoad } from "@/hooks/useLoad";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SkeletonRows } from "@/components/Skeletons";
import { Membership } from "./club/Membership";
import { oneClubRule, type Club } from "./club/shared";

const rank = (c: Club) => (c.myStatus === "ACTIVE" ? 0 : c.myStatus === "PENDING" ? 1 : 2);

export default function StudentClubs() {
  const { data, error, reload } = useLoad<Club[]>("/api/club/find/all");
  const mine = data?.find((c) => c.myStatus === "ACTIVE");

  return (
    <>
      <PageHeader title="Clubs" description={mine ? oneClubRule(mine.name) : "You can be a member of one club at a time."} />
      {error && (
        <div className="mb-4">
          <LoadError message={error} onRetry={reload} />
        </div>
      )}
      {!data ? (
        !error && <SkeletonRows rows={3} />
      ) : data.length === 0 ? (
        <div className="panel">
          <EmptyState title="No clubs yet" description="Clubs appear here once the college office creates them." />
        </div>
      ) : (
        <ul className="panel divide-y divide-border">
          {[...data]
            .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
            .map((club) => (
              <li key={club.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1 basis-60">
                  <h2 className="break-words text-xl">
                    <Link to={`/student/clubs/${club.id}`} className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline">
                      {club.name}
                    </Link>
                  </h2>
                  {club.description && <p className="max-w-[65ch] break-words text-sm text-muted-foreground">{club.description}</p>}
                </div>
                <Membership club={club} otherClub={mine?.name} onChanged={reload} />
              </li>
            ))}
        </ul>
      )}
    </>
  );
}
