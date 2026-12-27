import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { PlaceList } from "@/components/v3/place-list";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { listPlaces } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Carte patrimoniale" };

export default async function PublicMapPage() {
  const actor = await getActor();
  const { value: places, unavailable } = await loadGenealogy(() => listPlaces(actor, "public"), []);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Mémoire publique</p>
        <h1 className="mt-3 font-heading text-3xl leading-tight sm:text-4xl">Carte patrimoniale</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Les lieux publics sont regroupés d&apos;après les fiches C0. Aucune coordonnée n&apos;est inventée : chaque lieu renvoie à une recherche cartographique.
        </p>
        <div className="mt-8 grid gap-6">
          {unavailable ? <DatabaseUnavailable /> : null}
          {!unavailable && places.length === 0 ? (
            <EmptyState title="Aucun lieu public" description="Les lieux de naissance, de décès ou de résidence C0 apparaîtront ici." />
          ) : (
            <PlaceList places={places} />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
