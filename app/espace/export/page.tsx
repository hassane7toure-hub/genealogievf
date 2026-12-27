import type { Metadata } from "next";
import { AccessDenied } from "@/components/family/access-denied";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canAccessFamilyLife, canManageCommittee } from "@/lib/authorization";

export const metadata: Metadata = { title: "Export" };

export default async function ExportPage() {
  const actor = await getActor();
  if (!canAccessFamilyLife(actor)) {
    return <AccessDenied title="Export" description="L'export des fiches est réservé aux membres reconnus de la Grande Famille (C1)." />;
  }

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">V3</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Export</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Chaque fichier ne contient que les enregistrements visibles avec votre accès. Les fichiers joints restent dans le dépôt privé.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ExportCard title="Personnes" text="Fiches visibles, avec dates, lieux, branche et niveaux." href="/api/v3/export?jeu=personnes" />
        <ExportCard title="Héritage" text="Sources, témoignages et documents visibles, sans le contenu des fichiers." href="/api/v3/export?jeu=heritage" />
        {canManageCommittee(actor) ? (
          <ExportCard title="Journal d'audit" text="Les dernières opérations sensibles, réservées au comité." href="/api/v3/export?jeu=audit" />
        ) : null}
      </div>
    </div>
  );
}

function ExportCard({ title, text, href }: { title: string; text: string; href: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{text}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant="outline">
          <a href={href}>Télécharger le CSV</a>
        </Button>
      </CardContent>
    </Card>
  );
}
