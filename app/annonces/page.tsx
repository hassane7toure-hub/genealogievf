import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { ContentImage } from "@/components/editorial/content-image";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { editorialImageHref } from "@/lib/editorial/labels";
import { listActiveAds } from "@/lib/editorial/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Annonces" };

export default async function AdsPage() {
  const { value: ads, unavailable } = await loadGenealogy(() => listActiveAds(), []);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Site public</p>
        <h1 className="mt-3 font-heading text-3xl leading-tight sm:text-4xl">Annonces</h1>
        <p className="mt-3 text-muted-foreground">
          Seules les annonces validées par l&apos;administration, et encore dans leurs dates, sont affichées.
        </p>
        <div className="mt-8 grid gap-6">
          {unavailable ? <DatabaseUnavailable /> : null}
          {!unavailable && ads.length === 0 ? (
            <EmptyState title="Aucune annonce en cours" description="Les annonces validées apparaîtront ici pendant leur période de diffusion." />
          ) : (
            ads.map((ad) => (
              <article key={ad.id} className="grid gap-3 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
                <ContentImage src={editorialImageHref("annonce", ad.id, ad.imageUrl)} alt={ad.advertiserName} />
                <h2 className="font-heading text-2xl">{ad.advertiserName}</h2>
                <a href={ad.linkUrl} className="break-all text-primary underline-offset-4 hover:underline" target="_blank" rel="noreferrer">
                  {ad.linkUrl}
                </a>
              </article>
            ))
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
