import type { Metadata } from "next";
import Link from "next/link";
import { AccessDenied } from "@/components/family/access-denied";
import { ContributionForm, ExpenseForm } from "@/components/family/family-forms";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canManageFinance } from "@/lib/authorization";
import { cashStatement } from "@/lib/family/cash";
import { formatFamilyDay, formatMoney, paymentStatusLabel } from "@/lib/family/labels";
import { listCashReports, listContributions, listExpenses } from "@/lib/family/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Caisse" };

export default async function TreasuryPage() {
  const actor = await getActor();
  if (!canManageFinance(actor)) {
    return (
      <AccessDenied
        title="Caisse familiale"
        description="Les cotisations et dépenses sont réservées au comité restreint (C3)."
      />
    );
  }

  const { value, unavailable } = await loadGenealogy(async () => {
    const [contributions, expenses, reports] = await Promise.all([
      listContributions(actor),
      listExpenses(actor),
      listCashReports(actor),
    ]);
    return { contributions, expenses, reports };
  }, { contributions: [], expenses: [], reports: [] });

  const inflow = value.contributions.reduce((sum, item) => sum + Number(item.amount.toString()), 0);
  const outflow = value.expenses.reduce((sum, item) => sum + Number(item.amount.toString()), 0);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-3xl leading-tight sm:text-4xl">Caisse familiale</h1>
        <p className="mt-2 text-muted-foreground">
          Cotisations, dépenses et, pour chaque réunion, un rapport détaillé conservé en base : solde de la veille, entrées, dépenses et solde.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat title="Cotisations" value={formatMoney({ toString: () => String(inflow) }, "GNF")} />
        <Stat title="Dépenses" value={formatMoney({ toString: () => String(outflow) }, "GNF")} />
        <Stat title="Solde" value={formatMoney({ toString: () => String(inflow - outflow) }, "GNF")} />
      </div>
      <section className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-heading text-2xl">Rapports de réunion</h2>
          <Button asChild variant="outline">
            <Link href="/espace/reunions">Choisir une réunion</Link>
          </Button>
        </div>
        {value.reports.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun rapport de caisse n&apos;est encore établi. Il se crée depuis la réunion concernée.</p>
        ) : (
          value.reports.map((report) => {
            const totals = cashStatement(report.openingBalance, report.lines);
            return (
              <Card key={report.id}>
                <CardHeader>
                  <CardTitle>{report.meeting.title}</CardTitle>
                  <CardDescription>
                    {report.reference ?? "Référence en cours"} · {formatFamilyDay(report.meeting.startsAt)} · Accès C3
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 text-sm">
                  <p>Solde de la veille : {formatMoney({ toString: () => String(totals.opening) }, report.currency)}</p>
                  <p>Entrées : {formatMoney({ toString: () => String(totals.income) }, report.currency)}</p>
                  <p>Dépenses : {formatMoney({ toString: () => String(totals.expenses) }, report.currency)}</p>
                  <p className="font-heading text-lg">
                    Solde : {formatMoney({ toString: () => String(totals.closing) }, report.currency)}
                  </p>
                  <Button asChild variant="outline" className="w-fit">
                    <Link href={`/espace/caisse/${report.meetingId}`}>Présentation détaillée</Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })
        )}
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <ContributionForm />
        <ExpenseForm />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="grid gap-3">
          <h2 className="font-heading text-2xl">Cotisations</h2>
          {value.contributions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune cotisation enregistrée.</p>
          ) : (
            value.contributions.map((item) => (
              <Card key={item.id}>
                <CardHeader>
                  <CardTitle>{item.contributorName}</CardTitle>
                  <CardDescription>
                    {formatFamilyDay(item.paidAt)} · {paymentStatusLabel(item.status)}
                    {item.purpose ? ` · ${item.purpose}` : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent className="font-heading text-lg">{formatMoney(item.amount, item.currency)}</CardContent>
              </Card>
            ))
          )}
        </section>
        <section className="grid gap-3">
          <h2 className="font-heading text-2xl">Dépenses</h2>
          {value.expenses.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune dépense enregistrée.</p>
          ) : (
            value.expenses.map((item) => (
              <Card key={item.id}>
                <CardHeader>
                  <CardTitle>{item.title}</CardTitle>
                  <CardDescription>
                    {formatFamilyDay(item.spentAt)}
                    {item.category ? ` · ${item.category}` : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent className="font-heading text-lg">{formatMoney(item.amount, item.currency)}</CardContent>
              </Card>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="font-heading text-2xl">{value}</CardContent>
    </Card>
  );
}
