import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { FamilyTreeCanvas } from "@/components/genealogy/family-tree";
import { TreePersonChoice } from "@/components/genealogy/tree-person-choice";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { getActor } from "@/lib/auth";
import { getRootPerson, listFamilyBranches, listVisiblePeopleForTree } from "@/lib/genealogy/queries";
import { filterTreeByBranch, prepareVisibleTree } from "@/lib/genealogy/tree";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { personDisplayName } from "@/lib/genealogy/format";

export const metadata: Metadata = {
  title: "Arbre familial",
};

export default async function PublicTreePage({
  searchParams,
}: {
  searchParams: Promise<{ personne?: string; vue?: string; branche?: string }>;
}) {
  const { personne, vue, branche } = await searchParams;
  const actor = await getActor();
  const { value, unavailable } = await loadGenealogy(async () => {
    const [root, people, branches] = await Promise.all([
      getRootPerson(actor),
      listVisiblePeopleForTree(actor),
      listFamilyBranches(actor),
    ]);
    return { root, people, branches };
  }, { root: null, people: [], branches: [] });

  const viewRequested = Boolean(personne);
  const prepared = viewRequested
    ? prepareVisibleTree(value.people, value.root?.id, personne === "lignee" ? undefined : personne, vue)
    : { tree: null, detached: [], focusedId: null, unknown: false, lineageOnly: false };
  const branch = value.branches.find((item) => item.id === branche);
  const tree = prepared.tree && branch && !prepared.lineageOnly ? filterTreeByBranch(prepared.tree, branch.name) : prepared.tree;
  const { detached, focusedId, unknown, lineageOnly } = prepared;
  const focused = focusedId ? value.people.find((person) => person.id === focusedId) : null;
  const options = value.people
    .map((person) => ({ id: person.id, label: personDisplayName(person) }))
    .sort((left, right) => left.label.localeCompare(right.label, "fr"));

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-heading text-3xl leading-tight sm:text-4xl">Arbre familial</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {focused && vue === "descendants"
            ? `Descendance de ${personDisplayName(focused)}. Les ancêtres et les autres branches restent masqués.`
            : focused
              ? `Lignée de ${personDisplayName(focused)} jusqu'au premier ancêtre. Les autres membres n'apparaissent pas.`
              : personne === "lignee"
                ? "Lignée publique complète, de la racine jusqu'aux descendants visibles."
                : "Choisissez une personne pour voir uniquement sa lignée jusqu'au premier ancêtre."}
        </p>
        <div className="mt-8 grid gap-6">
          <TreePersonChoice
            people={options}
            selectedId={personne === "lignee" ? "lignee" : focusedId ?? undefined}
            actionPath="/arbre"
            view={vue}
          />
          {personne === "lignee" ? (
            <form className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <input type="hidden" name="personne" value="lignee" />
              <label className="grid gap-2 text-sm">
                Branche
                <select name="branche" defaultValue={branch?.id ?? ""} className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm sm:w-72">
                  <option value="">Toutes les branches visibles</option>
                  {value.branches.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="h-8 rounded-lg bg-primary px-3 text-sm text-primary-foreground">
                Filtrer
              </button>
            </form>
          ) : null}
          {unavailable ? <DatabaseUnavailable /> : null}
          {tree ? (
            <FamilyTreeCanvas
              key={tree.id}
              root={tree}
              selectedId={focusedId ?? value.root?.id}
              personBasePath="/genealogie"
              lineageOnly={lineageOnly}
            />
          ) : !unavailable && !viewRequested ? (
            <EmptyState title="Aucune personne choisie" description="Sélectionnez une personne pour afficher sa lignée jusqu'au premier ancêtre." />
          ) : !unavailable && unknown ? (
            <EmptyState title="Personne inaccessible" description="Cette fiche n'est pas visible avec votre accès." />
          ) : !unavailable && branch ? (
            <EmptyState title="Aucune fiche dans cette branche" description="Choisissez une autre branche ou affichez toute la lignée visible." />
          ) : !unavailable ? (
            <EmptyState title="Arbre encore vide" description="Ajoutez DATABASE_URL puis lancez le seed pour afficher Lanfia TOURÉ." />
          ) : null}
          {detached.length > 0 ? (
            <section>
              <h2 className="font-heading text-2xl">Personnes non rattachées à la racine</h2>
              <ul className="mt-3 grid gap-2 text-sm">
                {detached.map((person) => (
                  <li key={person.id}>
                    <Link href={`/genealogie/${person.id}`} className="hover:underline">
                      {personDisplayName(person)}
                    </Link>
                    <span className="text-muted-foreground"> — filiation à documenter</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
