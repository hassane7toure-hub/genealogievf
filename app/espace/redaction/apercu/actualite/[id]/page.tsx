import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentImage } from "@/components/editorial/content-image";
import { AccessDenied } from "@/components/family/access-denied";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth";
import { canEditPublicContent } from "@/lib/authorization";
import { publishNewsAction } from "@/lib/editorial/actions";
import { editorialImageHref, publicationStatusLabel } from "@/lib/editorial/labels";
import { getNewsForEditor } from "@/lib/editorial/queries";

export const metadata: Metadata = { title: "Aperçu de l'actualité" };

export default async function NewsPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!canEditPublicContent(actor)) {
    return <AccessDenied title="Aperçu" description="L'aperçu est réservé aux éditeurs et à l'administration." />;
  }
  const { id } = await params;
  const article = await getNewsForEditor(actor, id);
  if (!article) notFound();

  return (
    <article className="grid gap-4">
      <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Aperçu · {publicationStatusLabel(article.status)}</p>
      <h1 className="font-heading text-3xl leading-tight sm:text-4xl">{article.title}</h1>
      <ContentImage src={editorialImageHref("actualite", article.id, article.imageUrl)} alt={article.title} />
      <p className="whitespace-pre-wrap leading-8 text-muted-foreground">{article.body}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/espace/redaction">Retour à la rédaction</Link>
        </Button>
        {article.status !== "PUBLISHED" ? (
          <form action={publishNewsAction}>
            <input type="hidden" name="id" value={article.id} />
            <Button type="submit">Publier</Button>
          </form>
        ) : null}
      </div>
    </article>
  );
}
