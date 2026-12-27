import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { SearchForm } from "@/components/genealogy/search-form";
import { SearchResults } from "@/components/v3/search-results";
import { EmptyState } from "@/components/heritage/empty-state";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { searchHeritage } from "@/lib/v3/queries";

export const metadata: Metadata = {
  title: "Recherche",
};

export default async function PublicSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";
  const actor = await getActor();
  const { value: hits, unavailable } = await loadGenealogy(
    () => searchHeritage(actor, query, "public"),
    [],
  );

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-heading text-3xl leading-tight sm:text-4xl">Recherche</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          La recherche publique porte sur les personnes, branches, sources, témoignages, documents et événements C0. Une pièce C3 n&apos;apparaît jamais ici.
        </p>
        <div className="mt-6 max-w-xl">
          <SearchForm action="/recherche" defaultQuery={query} />
        </div>
        <div className="mt-8 grid gap-4">
          {unavailable ? <DatabaseUnavailable /> : null}
          {!query && !unavailable ? (
            <EmptyState title="Saisissez une recherche" description="Un nom, une branche, un lieu ou un titre suffit pour lancer la recherche publique." />
          ) : query && hits.length === 0 && !unavailable ? (
            <EmptyState title="Aucun résultat" description="Essayez un autre nom, une branche, un lieu ou un titre." />
          ) : (
            <SearchResults hits={hits} />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
