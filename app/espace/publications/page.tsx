import type { Metadata } from "next";
import { AccessDenied } from "@/components/family/access-denied";
import { PublishHeritageButton } from "@/components/heritage/heritage-forms";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canAccessFamilyLife, canManageCommittee, confidentialityLabel } from "@/lib/authorization";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { validationStatusLabel } from "@/lib/heritage/labels";
import { listPublicationQueue } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Publications" };

export default async function PublicationsPage() {
  const actor = await getActor();
  if (!canAccessFamilyLife(actor)) {
    return <AccessDenied title="Publications" description="Le suivi des publications est réservé aux membres reconnus de la Grande Famille (C1)." />;
  }

  const committee = canManageCommittee(actor);
  const { value, unavailable } = await loadGenealogy(() => listPublicationQueue(actor), {
    sources: [],
    testimonies: [],
    documents: [],
    ready: [],
    published: [],
  });

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">V3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Publications</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Une pièce n&apos;est publiée sur le site public que si elle est approuvée et classée C0. Le comité seul peut publier.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      <Card>
        <CardHeader>
          <CardTitle>Prêtes à publier</CardTitle>
          <CardDescription>{value.ready.length} pièce{value.ready.length > 1 ? "s" : ""} approuvée{value.ready.length > 1 ? "s" : ""} en C0</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {value.ready.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune pièce C0 approuvée n&apos;attend la publication.</p>
          ) : (
            value.ready.map((item) => (
              <div key={`${item.target}-${item.id}`} className="flex flex-wrap items-center justify-between gap-3">
                <p>{item.title}</p>
                {committee ? <PublishHeritageButton target={item.target} targetId={item.id} /> : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
      {!unavailable && value.published.length === 0 ? (
        <EmptyState title="Aucune publication visible" description="Les pièces publiées apparaîtront ici et, si elles sont C0, sur la page Histoire." />
      ) : (
        <div className="grid gap-3">
          {value.published.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <CardTitle>{item.title}</CardTitle>
                <CardDescription>
                  {validationStatusLabel(item.validationStatus)} · {confidentialityLabel(item.confidentialityLevel)}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
