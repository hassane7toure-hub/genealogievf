"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type TreePersonOption = { id: string; label: string };

export function TreePersonChoice({
  people,
  selectedId,
  actionPath,
  view,
}: {
  people: TreePersonOption[];
  selectedId?: string;
  actionPath: string;
  view?: string;
}) {
  const [query, setQuery] = useState("");
  const options = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    const matches = needle
      ? people.filter((person) => person.label.toLocaleLowerCase("fr").includes(needle))
      : people;
    if (!selectedId || matches.some((person) => person.id === selectedId)) return matches;
    const selected = people.find((person) => person.id === selectedId);
    return selected ? [selected, ...matches] : matches;
  }, [people, query, selectedId]);

  return (
    <form action={actionPath} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <div className="grid gap-2">
        <Label htmlFor="filtre-personne">Choisir un membre</Label>
        <p className="text-sm text-muted-foreground">
          La lignée affichée relie ce membre au premier ancêtre. Les frères, sœurs et autres branches restent masqués. La lignée complète montre tout l&apos;arbre.
        </p>
        <Input
          id="filtre-personne"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filtrer par nom ou prénom"
          autoComplete="off"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="grid gap-2">
          <Label htmlFor="personne">Personne</Label>
          <select
            id="personne"
            name="personne"
            key={selectedId ?? "aucune"}
            defaultValue={selectedId ?? ""}
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            <option value="">Choisir une personne</option>
            <option value="lignee">Lignée complète</option>
            {options.map((person) => (
              <option key={person.id} value={person.id}>
                {person.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">Afficher</Button>
      </div>
      {selectedId && selectedId !== "lignee" ? (
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href={`${actionPath}?personne=${selectedId}`} className="text-primary underline-offset-4 hover:underline">
            Lignée jusqu&apos;au premier ancêtre
          </Link>
          <Link
            href={`${actionPath}?personne=${selectedId}&vue=descendants`}
            className="text-primary underline-offset-4 hover:underline"
            aria-current={view === "descendants" ? "page" : undefined}
          >
            Descendance de cette personne
          </Link>
          <Link href={`${actionPath}?personne=lignee`} className="text-primary underline-offset-4 hover:underline">
            Afficher la lignée complète
          </Link>
        </div>
      ) : null}
    </form>
  );
}
