import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentImage } from "@/components/editorial/content-image";
import { AccessDenied } from "@/components/family/access-denied";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth";
import { canEditPublicContent } from "@/lib/authorization";
import { publishPublicEventAction } from "@/lib/editorial/actions";
import { editorialImageHref, publicationStatusLabel } from "@/lib/editorial/labels";
import { getPublicEventForEditor } from "@/lib/editorial/queries";

export const metadata: Metadata = { title: "Aperçu de l'événement" };

export default async function PublicEventPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!canEditPublicContent(actor)) {
    return <AccessDenied title="Aperçu" description="L'aperçu est réservé aux éditeurs et à l'administration." />;
  }
  const { id } = await params;
  const event = await getPublicEventForEditor(actor, id);
  if (!event) notFound();

  return (
    <article className="grid gap-4">
      <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Aperçu · {publicationStatusLabel(event.status)}</p>
      <h1 className="font-heading text-3xl leading-tight sm:text-4xl">{event.title}</h1>
      <p className="text-sm text-muted-foreground">
        {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(event.startsAt)}
        {event.location ? ` · ${event.location}` : ""}
      </p>
      <ContentImage src={editorialImageHref("evenement", event.id, event.imageUrl)} alt={event.title} />
      {event.description ? <p className="whitespace-pre-wrap leading-8 text-muted-foreground">{event.description}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/espace/redaction">Retour à la rédaction</Link>
        </Button>
        {event.status !== "PUBLISHED" ? (
          <form action={publishPublicEventAction}>
            <input type="hidden" name="id" value={event.id} />
            <Button type="submit">Publier</Button>
          </form>
        ) : null}
      </div>
    </article>
  );
}
