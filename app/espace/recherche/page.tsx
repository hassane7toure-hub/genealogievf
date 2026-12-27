import type { Metadata } from "next";
import { SearchForm } from "@/components/genealogy/search-form";
import { SearchResults } from "@/components/v3/search-results";
import { EmptyState } from "@/components/heritage/empty-state";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { searchHeritage } from "@/lib/v3/queries";

export const metadata: Metadata = {
  title: "Recherche interne",
};

export default async function FamilySearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";
  const actor = await getActor();
  const { value: hits, unavailable } = await loadGenealogy(
    () => searchHeritage(actor, query, "family"),
    [],
  );

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-3xl leading-tight sm:text-4xl">Recherche interne</h1>
        <p className="mt-2 text-muted-foreground">
          Personnes, branches, sources, témoignages, documents, événements et réunions. Les résultats ne dépassent jamais votre niveau de confidentialité.
        </p>
      </div>
      <div className="max-w-xl">
        <SearchForm action="/espace/recherche" defaultQuery={query} />
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      {!query && !unavailable ? (
        <EmptyState title="Saisissez une recherche" description="Un nom, une branche, un lieu, un titre ou une réunion suffit." />
      ) : query && hits.length === 0 && !unavailable ? (
        <EmptyState title="Aucun résultat" description="Modifiez la requête ou vérifiez votre niveau d'accès." />
      ) : (
        <SearchResults hits={hits} />
      )}
    </div>
  );
}
