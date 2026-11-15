import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PersonForm, type PersonFormValues } from "@/components/genealogy/person-form";
import { ChangeList } from "@/components/genealogy/person-revision";
import { AccessDenied } from "@/components/family/access-denied";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canRevisePerson } from "@/lib/authorization";
import { personDisplayName } from "@/lib/genealogy/format";
import { PERSON_APPROVALS_REQUIRED, diffSnapshots, readPersonProposal } from "@/lib/genealogy/proposal";
import { findOpenPersonRevision, getPersonById, listFamilyBranches, listVisiblePeople } from "@/lib/genealogy/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = {
  title: "Modifier une fiche",
};

export default async function EditPersonPage({
  params,
}: {
  params: Promise<{ personId: string }>;
}) {
  const actor = await getActor();
  if (!canRevisePerson(actor)) {
    return (
      <AccessDenied
        title="Modification réservée au comité"
        description="Seuls les membres habilités C3 peuvent proposer une modification de fiche."
      />
    );
  }

  const { personId } = await params;
  const { value, unavailable } = await loadGenealogy(async () => {
    const person = await getPersonById(actor, personId);
    if (!person) return { person: null, branches: [], people: [], revision: null };
    const [branches, people, revision] = await Promise.all([
      listFamilyBranches(actor),
      listVisiblePeople(actor),
      findOpenPersonRevision(person.id),
    ]);
    return { person, branches, people: people.filter((item) => item.id !== person.id), revision };
  }, { person: null, branches: [], people: [], revision: null });

  if (unavailable) {
    return <DatabaseUnavailable />;
  }
  if (!value.person) {
    notFound();
  }

  const person = value.person;
  const initial: PersonFormValues = {
    firstName: person.firstName,
    lastName: person.lastName,
    otherNames: person.otherNames ?? "",
    gender: person.gender,
    birthDateText: person.birthDateText ?? "",
    birthPlace: person.birthPlace ?? "",
    deathDateText: person.deathDateText ?? "",
    deathPlace: person.deathPlace ?? "",
    occupation: person.occupation ?? "",
    cityOfResidence: person.cityOfResidence ?? "",
    biography: person.biography ?? "",
    familyBranchId: person.familyBranchId ?? "",
    confidentialityLevel: person.confidentialityLevel,
    confidenceLevel: person.confidenceLevel,
    fatherId: person.parents.find((parent) => parent.parentRole === "FATHER")?.id ?? "",
    motherId: person.parents.find((parent) => parent.parentRole === "MOTHER")?.id ?? "",
  };
  const pending = value.revision ? readPersonProposal(value.revision.proposedChange) : null;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-3xl leading-tight sm:text-4xl">Modifier la fiche</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {personDisplayName(person)}. L&apos;envoi crée une demande. La fiche change seulement après deux approbations de membres C3 distincts de l&apos;auteur. Chaque étape reste dans la piste d&apos;audit.
        </p>
      </div>
      {value.revision && pending ? (
        <Card>
          <CardHeader>
            <CardTitle>Demande déjà en cours</CardTitle>
            <CardDescription>
              {value.revision.decisions.length} validation{value.revision.decisions.length > 1 ? "s" : ""} sur {PERSON_APPROVALS_REQUIRED}. Une nouvelle proposition pourra être envoyée lorsque celle-ci sera approuvée, rejetée ou renvoyée en révision.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <ChangeList changes={diffSnapshots(pending.previous, pending.next)} />
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={`/espace/personnes/${person.id}#piste-audit`}>Voir la piste d&apos;audit</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/espace/heritage/validation">Ouvrir la validation</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <PersonForm branches={value.branches} people={value.people} personId={person.id} initial={initial} />
      )}
    </div>
  );
}
