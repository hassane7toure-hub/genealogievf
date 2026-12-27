import type { Metadata } from "next";
import { TimelineList } from "@/components/v3/timeline-list";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { listTimeline } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Chronologie" };

export default async function FamilyTimelinePage() {
  const actor = await getActor();
  const { value: entries, unavailable } = await loadGenealogy(() => listTimeline(actor, "family"), []);

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">V3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Chronologie</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Naissances, décès, témoignages, documents, événements et réunions visibles avec votre accès. Un témoignage n&apos;est pas un fait établi.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      {!unavailable && entries.length === 0 ? (
        <EmptyState title="Chronologie encore vide" description="Les dates visibles apparaîtront ici lorsqu'elles seront documentées." />
      ) : (
        <TimelineList entries={entries} />
      )}
    </div>
  );
}
