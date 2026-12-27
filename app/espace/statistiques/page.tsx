import type { Metadata } from "next";
import Link from "next/link";
import { StatBars } from "@/components/v3/stat-bars";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { loadStatistics } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Statistiques" };

export default async function StatisticsPage({
  searchParams,
}: {
  searchParams: Promise<{ branche?: string }>;
}) {
  const { branche } = await searchParams;
  const actor = await getActor();
  const { value, unavailable } = await loadGenealogy(
    () => loadStatistics(actor, branche),
    {
      peopleCount: 0,
      livingCount: 0,
      deceasedCount: 0,
      byBranch: [],
      byGender: [],
      byConfidentiality: [],
      byValidation: [],
      heritageByStatus: [],
      heritageByConfidence: [],
      sourceCount: 0,
      testimonyCount: 0,
      documentCount: 0,
      mediaCount: 0,
      meetingCount: 0,
      eventCount: 0,
      discussionCount: 0,
      contributionCount: null,
      expenseCount: null,
      branches: [],
    },
  );

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">V3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Statistiques</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Les totaux ne comptent que les fiches et pièces visibles avec votre accès. Ils décrivent l&apos;état de la base, pas une vérité historique.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      <form className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="grid gap-2 text-sm">
          Branche
          <select name="branche" defaultValue={branche ?? ""} className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm sm:w-72">
            <option value="">Toutes les branches visibles</option>
            {value.branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-8 rounded-lg bg-primary px-3 text-sm text-primary-foreground">
          Filtrer
        </button>
      </form>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Fiches visibles" value={value.peopleCount} />
        <StatCard title="Sans date de décès" value={value.livingCount} />
        <StatCard title="Décès documentés" value={value.deceasedCount} />
        <StatCard title="Médias visibles" value={value.mediaCount} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <StatBars title="Par branche" rows={value.byBranch} />
        <StatBars title="Par sexe" rows={value.byGender} />
        <StatBars title="Par confidentialité" rows={value.byConfidentiality} />
        <StatBars title="Validation des fiches" rows={value.byValidation} />
        <StatBars title="Validation de l'héritage" rows={value.heritageByStatus} />
        <StatBars title="Confiance de l'héritage" rows={value.heritageByConfidence} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Sources" value={value.sourceCount} />
        <StatCard title="Témoignages" value={value.testimonyCount} />
        <StatCard title="Documents" value={value.documentCount} />
        <StatCard title="Réunions" value={value.meetingCount} />
        <StatCard title="Événements" value={value.eventCount} />
        <StatCard title="Discussions" value={value.discussionCount} />
        {value.contributionCount != null ? <StatCard title="Cotisations" value={value.contributionCount} /> : null}
        {value.expenseCount != null ? <StatCard title="Dépenses" value={value.expenseCount} /> : null}
      </div>
      <p className="text-sm text-muted-foreground">
        <Link href="/espace/export" className="text-primary underline-offset-4 hover:underline">
          Exporter les fiches visibles
        </Link>
      </p>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>Selon votre niveau de confidentialité</CardDescription>
      </CardHeader>
      <CardContent className="font-heading text-3xl">{value}</CardContent>
    </Card>
  );
}
