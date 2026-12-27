import type { Metadata } from "next";
import { AccessDenied } from "@/components/family/access-denied";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { getActor } from "@/lib/auth";
import { canManageCommittee } from "@/lib/authorization";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { auditActionLabelV3 } from "@/lib/v3/labels";
import { listAuditTrail } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Audit" };

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; entite?: string }>;
}) {
  const actor = await getActor();
  if (!canManageCommittee(actor)) {
    return <AccessDenied title="Audit" description="Le journal d'audit est réservé au comité restreint et à l'administration." />;
  }

  const { action, entite } = await searchParams;
  const { value: logs, unavailable } = await loadGenealogy(
    () => listAuditTrail(actor, { action: action?.trim() || undefined, entityType: entite?.trim() || undefined }),
    [],
  );

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">V3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Journal d&apos;audit</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Les opérations sensibles restent consultables ici. Le journal ne remplace pas le procès-verbal de validation.
        </p>
      </div>
      <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="grid gap-2 text-sm">
          Action
          <input name="action" defaultValue={action ?? ""} className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm" placeholder="CREATE, PUBLISH..." />
        </label>
        <label className="grid gap-2 text-sm">
          Entité
          <input name="entite" defaultValue={entite ?? ""} className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm" placeholder="Person, Source..." />
        </label>
        <button type="submit" className="h-8 rounded-lg bg-primary px-3 text-sm text-primary-foreground">
          Filtrer
        </button>
      </form>
      {unavailable ? <DatabaseUnavailable /> : null}
      {!unavailable && logs.length === 0 ? (
        <EmptyState title="Aucune entrée" description="Aucune opération ne correspond à ce filtre." />
      ) : (
        <ol className="grid gap-3">
          {logs.map((log) => (
            <li key={log.id} className="rounded-2xl bg-card px-4 py-4 text-sm ring-1 ring-foreground/10">
              <p className="font-medium">{auditActionLabelV3(log.action)}</p>
              <p className="mt-1 text-muted-foreground">
                {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(log.createdAt)}
                {" · "}
                {log.actor?.email ?? "Système"}
                {" · "}
                {log.entityType} {log.entityId}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
