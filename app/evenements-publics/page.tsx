import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { ContentImage } from "@/components/editorial/content-image";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { editorialImageHref } from "@/lib/editorial/labels";
import { listPublishedPublicEvents } from "@/lib/editorial/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Événements publics" };

export default async function PublicEventsPage() {
  const { value: events, unavailable } = await loadGenealogy(() => listPublishedPublicEvents(), []);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Site public</p>
        <h1 className="mt-3 font-heading text-3xl leading-tight sm:text-4xl">Événements publics</h1>
        <p className="mt-3 text-muted-foreground">
          Ces rendez-vous sont distincts des événements familiaux privés, réservés à l&apos;espace famille.
        </p>
        <div className="mt-8 grid gap-6">
          {unavailable ? <DatabaseUnavailable /> : null}
          {!unavailable && events.length === 0 ? (
            <EmptyState title="Aucun événement public" description="Les dates publiées apparaîtront ici." />
          ) : (
            events.map((event) => (
              <article key={event.id} className="grid gap-3 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
                <ContentImage src={editorialImageHref("evenement", event.id, event.imageUrl)} alt={event.title} />
                <h2 className="font-heading text-2xl">{event.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(event.startsAt)}
                  {event.location ? ` · ${event.location}` : ""}
                </p>
                {event.description ? <p className="whitespace-pre-wrap text-muted-foreground">{event.description}</p> : null}
              </article>
            ))
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
