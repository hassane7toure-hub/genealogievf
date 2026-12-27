import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { ContentImage } from "@/components/editorial/content-image";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { editorialImageHref } from "@/lib/editorial/labels";
import { listPublishedNews } from "@/lib/editorial/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Actualités" };

export default async function NewsPage() {
  const { value: articles, unavailable } = await loadGenealogy(() => listPublishedNews(), []);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Site public</p>
        <h1 className="mt-3 font-heading text-3xl leading-tight sm:text-4xl">Actualités</h1>
        <p className="mt-3 text-muted-foreground">Les textes publiés par la rédaction. Un brouillon ou un contenu retiré n&apos;apparaît pas ici.</p>
        <div className="mt-8 grid gap-6">
          {unavailable ? <DatabaseUnavailable /> : null}
          {!unavailable && articles.length === 0 ? (
            <EmptyState title="Aucune actualité" description="Les publications apparaîtront ici dès qu'elles seront mises en ligne." />
          ) : (
            articles.map((article) => (
              <article key={article.id} className="grid gap-3 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
                <ContentImage src={editorialImageHref("actualite", article.id, article.imageUrl)} alt={article.title} />
                <p className="text-sm text-muted-foreground">
                  {article.publishedAt
                    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(article.publishedAt)
                    : ""}
                </p>
                <h2 className="font-heading text-2xl">
                  <Link href={`/actualites/${article.id}`} className="hover:underline">
                    {article.title}
                  </Link>
                </h2>
                <p className="line-clamp-3 text-muted-foreground">{article.body}</p>
              </article>
            ))
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
