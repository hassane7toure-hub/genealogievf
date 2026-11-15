import { cashStatement } from "@/lib/family/cash";
import { formatFamilyDay, formatMoney } from "@/lib/family/labels";

type Line = {
  id: string;
  kind: "INCOME" | "EXPENSE";
  label: string;
  amount: { toString(): string };
  occurredAt: Date;
  detail: string | null;
};

export function CashStatement({
  reference,
  meetingTitle,
  meetingDate,
  openingBalance,
  currency,
  notes,
  lines,
}: {
  reference: string | null;
  meetingTitle: string;
  meetingDate: Date;
  openingBalance: { toString(): string };
  currency: string;
  notes: string | null;
  lines: Line[];
}) {
  const totals = cashStatement(openingBalance, lines);
  const incomes = lines.filter((line) => line.kind === "INCOME");
  const expenses = lines.filter((line) => line.kind === "EXPENSE");
  const money = (value: number) => formatMoney({ toString: () => String(value) }, currency);

  return (
    <article className="grid gap-6 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-8">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-primary">Rapport de caisse · accès C3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight">{meetingTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {reference ?? "Référence en cours"} · {formatFamilyDay(meetingDate)}
        </p>
      </header>

      <section className="grid gap-1 border-y border-foreground/10 py-4">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Solde de la veille</p>
        <p className="font-heading text-3xl">{money(totals.opening)}</p>
      </section>

      <LineTable title="Entrées" lines={incomes} currency={currency} totalLabel="Total des entrées" total={money(totals.income)} />
      <LineTable title="Dépenses" lines={expenses} currency={currency} totalLabel="Total des dépenses" total={money(totals.expenses)} />

      <section className="grid gap-1 border-t border-foreground/10 pt-4">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Solde après réunion</p>
        <p className="text-sm text-muted-foreground">Solde de la veille + entrées − dépenses</p>
        <p className="font-heading text-3xl">{money(totals.closing)}</p>
      </section>

      {notes ? <p className="whitespace-pre-wrap text-sm text-muted-foreground">{notes}</p> : null}
    </article>
  );
}

function LineTable({
  title,
  lines,
  currency,
  totalLabel,
  total,
}: {
  title: string;
  lines: Line[];
  currency: string;
  totalLabel: string;
  total: string;
}) {
  return (
    <section className="grid gap-3">
      <h2 className="font-heading text-2xl">{title}</h2>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune écriture.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Libellé</th>
                <th className="py-2 pr-3 font-medium">Précision</th>
                <th className="py-2 text-right font-medium">Montant</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id} className="border-t border-foreground/10">
                  <td className="py-2 pr-3">{formatFamilyDay(line.occurredAt)}</td>
                  <td className="py-2 pr-3">{line.label}</td>
                  <td className="py-2 pr-3 text-muted-foreground">{line.detail || "—"}</td>
                  <td className="py-2 text-right">{formatMoney(line.amount, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm">
        {totalLabel} <span className="font-heading text-xl">{total}</span>
      </p>
    </section>
  );
}
