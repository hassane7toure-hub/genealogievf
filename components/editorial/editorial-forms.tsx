"use client";

import { useActionState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  saveAdAction,
  saveNewsAction,
  savePublicEventAction,
  type EditorialFormState,
} from "@/lib/editorial/actions";
import { HeritageFileField } from "@/components/heritage/file-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function FormNotice({ state }: { state: EditorialFormState }) {
  if (state?.error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>Enregistrement impossible</AlertTitle>
        <AlertDescription>{state.error}</AlertDescription>
      </Alert>
    );
  }
  if (state?.saved) {
    return (
      <Alert>
        <AlertTitle>Brouillon enregistré</AlertTitle>
        <AlertDescription>Le contenu reste invisible tant qu&apos;il n&apos;est pas publié ou validé. Utilisez l&apos;aperçu avant publication.</AlertDescription>
      </Alert>
    );
  }
  return null;
}

function ImageFields({ ownerId }: { ownerId: string }) {
  return (
    <div className="grid gap-3">
      <HeritageFileField ownerId={ownerId} kind="editorial" pathName="imagePath" label="Visuel" />
      <div className="grid gap-2">
        <Label htmlFor="imageUrl">Ou adresse https du visuel</Label>
        <Input id="imageUrl" name="imageUrl" placeholder="https://" />
      </div>
    </div>
  );
}

export function NewsForm({ ownerId }: { ownerId: string }) {
  const [state, action, pending] = useActionState<EditorialFormState, FormData>(saveNewsAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl">Nouvelle actualité</h2>
      <FormNotice state={state} />
      <div className="grid gap-2">
        <Label htmlFor="news-title">Titre</Label>
        <Input id="news-title" name="title" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="news-body">Texte</Label>
        <Textarea id="news-body" name="body" rows={6} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="news-date">Date de publication</Label>
        <Input id="news-date" name="publishedAt" type="datetime-local" />
      </div>
      <ImageFields ownerId={ownerId} />
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le brouillon"}</Button>
    </form>
  );
}

export function PublicEventForm({ ownerId }: { ownerId: string }) {
  const [state, action, pending] = useActionState<EditorialFormState, FormData>(savePublicEventAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl">Nouvel événement public</h2>
      <p className="text-sm text-muted-foreground">Distinct des événements familiaux privés de l&apos;espace famille.</p>
      <FormNotice state={state} />
      <div className="grid gap-2">
        <Label htmlFor="event-title">Titre</Label>
        <Input id="event-title" name="title" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="event-start">Début</Label>
          <Input id="event-start" name="startsAt" type="datetime-local" required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="event-end">Fin</Label>
          <Input id="event-end" name="endsAt" type="datetime-local" />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="event-location">Lieu</Label>
        <Input id="event-location" name="location" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="event-description">Texte</Label>
        <Textarea id="event-description" name="description" rows={4} />
      </div>
      <ImageFields ownerId={ownerId} />
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le brouillon"}</Button>
    </form>
  );
}

export function AdForm({ ownerId }: { ownerId: string }) {
  const [state, action, pending] = useActionState<EditorialFormState, FormData>(saveAdAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl">Nouvelle annonce</h2>
      <p className="text-sm text-muted-foreground">Une annonce n&apos;apparaît sur le site qu&apos;après validation par un administrateur, et seulement entre ses dates.</p>
      <FormNotice state={state} />
      <div className="grid gap-2">
        <Label htmlFor="ad-name">Nom de l&apos;annonceur</Label>
        <Input id="ad-name" name="advertiserName" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="ad-link">Lien</Label>
        <Input id="ad-link" name="linkUrl" placeholder="https://" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="ad-start">Début</Label>
          <Input id="ad-start" name="startsAt" type="datetime-local" required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="ad-end">Fin</Label>
          <Input id="ad-end" name="endsAt" type="datetime-local" required />
        </div>
      </div>
      <ImageFields ownerId={ownerId} />
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le brouillon"}</Button>
    </form>
  );
}
