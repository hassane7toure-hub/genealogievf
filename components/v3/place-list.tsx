import Link from "next/link";
import type { PlaceGroup } from "@/lib/v3/queries";

export function PlaceList({ places }: { places: PlaceGroup[] }) {
  return (
    <div className="grid gap-4">
      {places.map((place) => (
        <article key={place.key} className="rounded-2xl bg-card px-4 py-4 ring-1 ring-foreground/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-2xl">{place.name}</h2>
            <a
              href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(place.name)}`}
              className="text-sm text-primary underline-offset-4 hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Voir sur la carte
            </a>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {place.people.length} fiche{place.people.length > 1 ? "s" : ""}
            {place.notes.length > 0 ? ` · ${place.notes.length} pièce${place.notes.length > 1 ? "s" : ""}` : ""}
          </p>
          {place.people.length > 0 ? (
            <ul className="mt-3 grid gap-1 text-sm">
              {place.people.map((person) => (
                <li key={`${person.id}-${person.role}`}>
                  <Link href={person.href} className="hover:underline">
                    {person.label}
                  </Link>
                  <span className="text-muted-foreground"> — {person.role}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {place.notes.length > 0 ? (
            <ul className="mt-3 grid gap-1 text-sm text-muted-foreground">
              {place.notes.map((note) => (
                <li key={note.label}>
                  {note.href ? (
                    <Link href={note.href} className="hover:underline">
                      {note.label}
                    </Link>
                  ) : (
                    note.label
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </article>
      ))}
    </div>
  );
}
