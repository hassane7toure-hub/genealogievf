import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { ContentImage } from "@/components/editorial/content-image";
import { editorialImageHref } from "@/lib/editorial/labels";
import { getPublishedNews } from "@/lib/editorial/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Actualité" };

export default async function NewsArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { value: article, unavailable } = await loadGenealogy(() => getPublishedNews(id), null);
  if (!unavailable && !article) notFound();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {article ? (
          <article className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              {article.publishedAt
                ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(article.publishedAt)
                : ""}
            </p>
            <h1 className="font-heading text-3xl leading-tight sm:text-4xl">{article.title}</h1>
            <ContentImage src={editorialImageHref("actualite", article.id, article.imageUrl)} alt={article.title} />
            <p className="whitespace-pre-wrap leading-8 text-muted-foreground">{article.body}</p>
          </article>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
