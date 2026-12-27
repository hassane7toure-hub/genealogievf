import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentImage } from "@/components/editorial/content-image";
import { AccessDenied } from "@/components/family/access-denied";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth";
import { canEditPublicContent } from "@/lib/authorization";
import { advertisementStatusLabel, editorialImageHref } from "@/lib/editorial/labels";
import { getAdForEditor } from "@/lib/editorial/queries";

export const metadata: Metadata = { title: "Aperçu de l'annonce" };

export default async function AdPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!canEditPublicContent(actor)) {
    return <AccessDenied title="Aperçu" description="L'aperçu est réservé aux éditeurs et à l'administration." />;
  }
  const { id } = await params;
  const ad = await getAdForEditor(actor, id);
  if (!ad) notFound();

  return (
    <article className="grid gap-4">
      <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Aperçu · {advertisementStatusLabel(ad.status)}</p>
      <h1 className="font-heading text-3xl leading-tight sm:text-4xl">{ad.advertiserName}</h1>
      <ContentImage src={editorialImageHref("annonce", ad.id, ad.imageUrl)} alt={ad.advertiserName} />
      <a href={ad.linkUrl} className="break-all text-primary underline-offset-4 hover:underline" target="_blank" rel="noreferrer">
        {ad.linkUrl}
      </a>
      <Button asChild variant="outline">
        <Link href="/espace/redaction">Retour à la rédaction</Link>
      </Button>
    </article>
  );
}
