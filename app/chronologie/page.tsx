import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { TimelineList } from "@/components/v3/timeline-list";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { listTimeline } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Chronologie" };

export default async function PublicTimelinePage() {
  const actor = await getActor();
  const { value: entries, unavailable } = await loadGenealogy(() => listTimeline(actor, "public"), []);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Mémoire publique</p>
        <h1 className="mt-3 font-heading text-3xl leading-tight sm:text-4xl">Chronologie</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Seules les fiches et publications C0 apparaissent ici. Un témoignage reste un témoignage, même lorsqu&apos;il est daté.
        </p>
        <div className="mt-8 grid gap-6">
          {unavailable ? <DatabaseUnavailable /> : null}
          {!unavailable && entries.length === 0 ? (
            <EmptyState title="Chronologie encore vide" description="Les dates publiques apparaîtront ici lorsqu'elles seront documentées." />
          ) : (
            <TimelineList entries={entries} />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
