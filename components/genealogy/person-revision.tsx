import type { ProposalChange } from "@/lib/genealogy/proposal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ChangeList({ changes }: { changes: ProposalChange[] }) {
  if (changes.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucun écart entre les deux versions.</p>;
  }

  return (
    <ul className="grid gap-3">
      {changes.map((change) => (
        <li key={change.label} className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{change.label}</p>
          <p className="mt-1 whitespace-pre-wrap text-muted-foreground">Avant : {change.before}</p>
          <p className="whitespace-pre-wrap">Après : {change.after}</p>
        </li>
      ))}
    </ul>
  );
}

export function PersonAuditTrail({
  entries,
}: {
  entries: {
    id: string;
    when: string;
    actor: string;
    action: string;
    changes: ProposalChange[];
  }[];
}) {
  return (
    <Card id="piste-audit">
      <CardHeader>
        <CardTitle>Piste d&apos;audit</CardTitle>
        <CardDescription>
          Journal des créations, propositions et validations de cette fiche. Visible uniquement avec l&apos;habilitation C3.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune opération n&apos;est encore enregistrée pour cette fiche.</p>
        ) : (
          <ol className="grid gap-4">
            {entries.map((entry) => (
              <li key={entry.id} className="border-b border-foreground/10 pb-4 last:border-0 last:pb-0">
                <p className="text-sm font-medium">{entry.action}</p>
                <p className="text-xs text-muted-foreground">
                  {entry.when} · {entry.actor}
                </p>
                {entry.changes.length > 0 ? (
                  <div className="mt-3">
                    <ChangeList changes={entry.changes} />
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
