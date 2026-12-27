import Link from "next/link";
import type { TimelineEntry } from "@/lib/v3/queries";

export function TimelineList({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="grid gap-4">
      {entries.map((entry) => (
        <li key={entry.id} className="grid gap-1 rounded-2xl bg-card px-4 py-4 ring-1 ring-foreground/10 sm:grid-cols-[10rem_1fr] sm:gap-4">
          <p className="text-sm text-muted-foreground">{entry.dateLabel}</p>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-primary">{entry.kind}</p>
            {entry.href ? (
              <Link href={entry.href} className="font-heading text-xl hover:underline">
                {entry.title}
              </Link>
            ) : (
              <p className="font-heading text-xl">{entry.title}</p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">{entry.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
