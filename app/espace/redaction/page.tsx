import type { Metadata } from "next";
import Link from "next/link";
import { AccessDenied } from "@/components/family/access-denied";
import { AdForm, NewsForm, PublicEventForm } from "@/components/editorial/editorial-forms";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canEditPublicContent, canValidateAds } from "@/lib/authorization";
import {
  decideAdAction,
  publishNewsAction,
  publishPublicEventAction,
  submitAdAction,
  withdrawAdAction,
  withdrawNewsAction,
  withdrawPublicEventAction,
} from "@/lib/editorial/actions";
import { advertisementStatusLabel, publicationStatusLabel } from "@/lib/editorial/labels";
import { listEditorialDesk } from "@/lib/editorial/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Rédaction" };

function formatDate(date: Date | null) {
  if (!date) return "Date non fixée";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(date);
}

export default async function EditorialDeskPage() {
  const actor = await getActor();
  if (!canEditPublicContent(actor) || !actor.user) {
    return <AccessDenied title="Rédaction" description="Cet espace est réservé aux éditeurs et à l'administration." />;
  }

  const admin = canValidateAds(actor);
  const { value, unavailable } = await loadGenealogy(() => listEditorialDesk(actor), {
    news: [],
    events: [],
    ads: [],
    history: [],
  });

  return (
    <div className="grid gap-8">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Site public</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Rédaction</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Préparez une actualité, un événement public ou une annonce. L&apos;aperçu montre le rendu avant publication. Le retrait est immédiat et reste dans l&apos;historique.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}

      <section className="grid gap-4">
        <h2 className="font-heading text-2xl">Actualités</h2>
        <NewsForm ownerId={actor.user.id} />
        {value.news.map((item) => (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle>{item.title}</CardTitle>
              <CardDescription>
                {publicationStatusLabel(item.status)} · {formatDate(item.publishedAt)}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={`/espace/redaction/apercu/actualite/${item.id}`}>Aperçu</Link>
              </Button>
              {item.status !== "PUBLISHED" ? (
                <form action={publishNewsAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit">Publier</Button>
                </form>
              ) : null}
              {item.status !== "WITHDRAWN" ? (
                <form action={withdrawNewsAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit" variant="outline">Retirer</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4">
        <h2 className="font-heading text-2xl">Événements publics</h2>
        <PublicEventForm ownerId={actor.user.id} />
        {value.events.map((item) => (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle>{item.title}</CardTitle>
              <CardDescription>
                {publicationStatusLabel(item.status)} · {formatDate(item.startsAt)}
                {item.location ? ` · ${item.location}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={`/espace/redaction/apercu/evenement/${item.id}`}>Aperçu</Link>
              </Button>
              {item.status !== "PUBLISHED" ? (
                <form action={publishPublicEventAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit">Publier</Button>
                </form>
              ) : null}
              {item.status !== "WITHDRAWN" ? (
                <form action={withdrawPublicEventAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit" variant="outline">Retirer</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4">
        <h2 className="font-heading text-2xl">Annonces et publicités</h2>
        <AdForm ownerId={actor.user.id} />
        {value.ads.map((item) => (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle>{item.advertiserName}</CardTitle>
              <CardDescription>
                {advertisementStatusLabel(item.status)} · {formatDate(item.startsAt)} — {formatDate(item.endsAt)}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={`/espace/redaction/apercu/annonce/${item.id}`}>Aperçu</Link>
              </Button>
              {item.status === "DRAFT" || item.status === "REJECTED" ? (
                <form action={submitAdAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit">Soumettre à l&apos;administration</Button>
                </form>
              ) : null}
              {admin && item.status === "PENDING" ? (
                <>
                  <form action={decideAdAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="decision" value="APPROVED" />
                    <Button type="submit">Valider</Button>
                  </form>
                  <form action={decideAdAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="decision" value="REJECTED" />
                    <Button type="submit" variant="outline">Refuser</Button>
                  </form>
                </>
              ) : null}
              {item.status !== "WITHDRAWN" ? (
                <form action={withdrawAdAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit" variant="outline">Retirer</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-3">
        <h2 className="font-heading text-2xl">Historique des modifications</h2>
        {value.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune modification enregistrée pour le moment.</p>
        ) : (
          <ol className="grid gap-2 text-sm">
            {value.history.map((entry) => (
              <li key={entry.id} className="rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
                <span className="font-medium">{entry.action}</span>
                {" · "}
                {entry.entityType}
                {" · "}
                {formatDate(entry.createdAt)}
                {" · "}
                {entry.actor?.email ?? "Système"}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
