import type { Metadata } from "next";
import type { MediaKind } from "@prisma/client";
import { AccessDenied } from "@/components/family/access-denied";
import { HeritageSubnav } from "@/components/heritage/heritage-subnav";
import { StoredFile } from "@/components/heritage/stored-file";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canAccessFamilyLife, confidentialityLabel } from "@/lib/authorization";
import { loadGenealogy } from "@/lib/genealogy/safe";
import { personDisplayName } from "@/lib/genealogy/format";
import { mediaKindLabel } from "@/lib/v3/labels";
import { listVisibleMedia } from "@/lib/v3/queries";

export const metadata: Metadata = { title: "Médias" };

const KINDS: MediaKind[] = ["PHOTO", "AUDIO", "VIDEO", "DOCUMENT", "OTHER"];

function parseKind(value: string | undefined): MediaKind | undefined {
  return KINDS.find((kind) => kind === value);
}

export default async function MediaLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const actor = await getActor();
  if (!canAccessFamilyLife(actor)) {
    return <AccessDenied title="Médias" description="La médiathèque est réservée aux membres reconnus de la Grande Famille (C1)." />;
  }

  const { type } = await searchParams;
  const kind = parseKind(type);
  const { value: media, unavailable } = await loadGenealogy(() => listVisibleMedia(actor, kind), []);

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Héritage</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Médias</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Les fichiers restent servis seulement après le contrôle de confidentialité. Un média lié à une pièce plus restreinte n&apos;apparaît pas.
        </p>
      </div>
      <HeritageSubnav />
      <form className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="grid gap-2 text-sm">
          Type
          <select name="type" defaultValue={kind ?? ""} className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm sm:w-56">
            <option value="">Tous les types</option>
            {KINDS.map((item) => (
              <option key={item} value={item}>
                {mediaKindLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-8 rounded-lg bg-primary px-3 text-sm text-primary-foreground">
          Filtrer
        </button>
      </form>
      {unavailable ? <DatabaseUnavailable /> : null}
      {!unavailable && media.length === 0 ? (
        <EmptyState title="Aucun média" description="Les photos, sons et vidéos visibles apparaîtront ici." />
      ) : (
        <div className="grid gap-4">
          {media.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <CardTitle>{item.title}</CardTitle>
                <CardDescription>
                  {mediaKindLabel(item.kind)} · {confidentialityLabel(item.confidentialityLevel)}
                  {item.person ? ` · ${personDisplayName(item.person)}` : ""}
                  {item.testimony ? ` · ${item.testimony.title}` : ""}
                  {item.document ? ` · ${item.document.title}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                {item.caption ? <p className="text-muted-foreground">{item.caption}</p> : null}
                <StoredFile href={item.href} mime={item.mimeType} label="Ouvrir le média" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
