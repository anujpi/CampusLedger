import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export function Crumbs({ items }: { items: { label: ReactNode; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-sm">
      <ol className="flex flex-wrap items-center gap-x-1">
        {items.map((item, i) => (
          <Fragment key={i}>
            {i > 0 && <ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" />}
            <li className="min-w-0 break-words">
              {item.to !== undefined ? (
                <Link to={{ search: item.to }} className="inline-flex min-h-[44px] items-center font-semibold text-info underline-offset-2 hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-muted-foreground">{item.label}</span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
