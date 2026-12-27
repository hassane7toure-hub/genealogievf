import Link from "next/link";
import type { SearchHit } from "@/lib/v3/queries";
import { searchKindLabel } from "@/lib/v3/labels";

export function SearchResults({ hits }: { hits: SearchHit[] }) {
  return (
    <div className="grid gap-3">
      {hits.map((hit) => (
        <Link
          key={`${hit.kind}-${hit.id}`}
          href={hit.href}
          className="rounded-2xl bg-card px-4 py-4 ring-1 ring-foreground/10 transition-colors hover:ring-primary/40"
        >
          <p className="text-xs uppercase tracking-[0.18em] text-primary">{searchKindLabel(hit.kind)}</p>
          <p className="mt-1 font-heading text-xl">{hit.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{hit.detail}</p>
        </Link>
      ))}
    </div>
  );
}
