import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PersonProfile } from "@/components/genealogy/person-profile";
import { ChangeList, PersonAuditTrail } from "@/components/genealogy/person-revision";
import { SpouseForm } from "@/components/genealogy/spouse-form";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canRevisePerson, canWriteGenealogy } from "@/lib/authorization";
import { personDisplayName } from "@/lib/genealogy/format";
import { PERSON_APPROVALS_REQUIRED, auditActionLabel, auditChanges, diffSnapshots, readPersonProposal } from "@/lib/genealogy/proposal";
import { findOpenPersonRevision, getPersonById, listPersonAudit, listVisiblePeople } from "@/lib/genealogy/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ personId: string }>;
}): Promise<Metadata> {
  const { personId } = await params;
  const actor = await getActor();
  const { value: person } = await loadGenealogy(() => getPersonById(actor, personId), null);
  return { title: person ? personDisplayName(person) : "Personne" };
}

export default async function FamilyPersonPage({
  params,
}: {
  params: Promise<{ personId: string }>;
}) {
  const { personId } = await params;
  const actor = await getActor();
  const committee = canRevisePerson(actor);
  const { value, unavailable } = await loadGenealogy(async () => {
    const person = await getPersonById(actor, personId);
    if (!person) return { person: null, candidates: [], revision: null, audit: [] };
    const people = canWriteGenealogy(actor) ? await listVisiblePeople(actor) : [];
    const spouseIds = new Set(person.spouses.map((spouse) => spouse.id));
    const [revision, audit] = committee
      ? await Promise.all([findOpenPersonRevision(person.id), listPersonAudit(person.id)])
      : [null, []];
    return {
      person,
      candidates: people.filter((item) => item.id !== person.id && !spouseIds.has(item.id)),
      revision,
      audit,
    };
  }, { person: null, candidates: [], revision: null, audit: [] });

  if (unavailable) {
    return <DatabaseUnavailable />;
  }

  if (!value.person) {
    notFound();
  }

  const proposal = value.revision ? readPersonProposal(value.revision.proposedChange) : null;
  const approvals = value.revision?.decisions.length ?? 0;
  const auditEntries = value.audit.map((entry) => ({
    id: entry.id,
    when: new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(entry.createdAt),
    actor: [entry.actor?.firstName, entry.actor?.lastName].filter(Boolean).join(" ") || "Système",
    action: auditActionLabel(entry.action),
    changes: auditChanges(entry.previousValue, entry.newValue),
  }));

  return (
    <div className="grid gap-6">
      {proposal && value.revision ? (
        <Card>
          <CardHeader>
            <CardTitle>Modification en attente</CardTitle>
            <CardDescription>
              {approvals} validation{approvals > 1 ? "s" : ""} sur {PERSON_APPROVALS_REQUIRED}. La fiche actuelle reste inchangée tant que deux membres C3, autres que l&apos;auteur, n&apos;ont pas approuvé.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChangeList changes={diffSnapshots(proposal.previous, proposal.next)} />
          </CardContent>
        </Card>
      ) : null}
      <PersonProfile
        person={value.person}
        profileHref={(id) => `/espace/personnes/${id}`}
        treeHref={`/espace/arbre?personne=${value.person.id}`}
        editHref={committee ? `/espace/personnes/${value.person.id}/modifier` : undefined}
        auditHref={committee ? "#piste-audit" : undefined}
      />
      {canWriteGenealogy(actor) ? (
        <SpouseForm
          personId={value.person.id}
          personName={personDisplayName(value.person)}
          people={value.candidates}
        />
      ) : null}
      {committee ? <PersonAuditTrail entries={auditEntries} /> : null}
    </div>
  );
}
