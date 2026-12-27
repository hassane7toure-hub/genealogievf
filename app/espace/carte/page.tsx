import type { Metadata } from "next";
import { PlaceList } from "@/components/v3/place-list";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { listPlaces } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Carte patrimoniale" };

export default async function FamilyMapPage() {
  const actor = await getActor();
  const { value: places, unavailable } = await loadGenealogy(() => listPlaces(actor, "family"), []);

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">V3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Carte patrimoniale</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Les lieux visibles sont regroupés sans inventer de coordonnées. Chaque nom ouvre une recherche cartographique.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      {!unavailable && places.length === 0 ? (
        <EmptyState title="Aucun lieu visible" description="Les lieux de naissance, de décès, de résidence ou d'archive apparaîtront ici." />
      ) : (
        <PlaceList places={places} />
      )}
    </div>
  );
}
