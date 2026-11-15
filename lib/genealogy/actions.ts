"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ConfidentialityLevel, ConfidenceLevel, Gender, Prisma, SpouseKind } from "@prisma/client";
import { requireActor } from "@/lib/auth";
import { canAccessLevel, canRevisePerson, canWriteGenealogy } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { requirePrisma } from "@/lib/db";
import { personDisplayName } from "@/lib/genealogy/format";
import { proposalPayload, snapshotsEqual, type PersonSnapshot } from "@/lib/genealogy/proposal";
import { findHomonyms } from "@/lib/genealogy/queries";

export type PersonFormState = {
  error?: string;
  values?: Record<string, string>;
  homonyms?: { id: string; name: string; cityOfResidence: string | null }[];
} | null;

const personSchema = z.object({
  firstName: z.string().trim().min(1, "Le prénom est obligatoire.").max(80),
  lastName: z.string().trim().min(1, "Le nom est obligatoire.").max(80),
  otherNames: z.string().trim().max(120).optional(),
  gender: z.enum(["FEMALE", "MALE", "UNKNOWN"]),
  birthDateText: z.string().trim().max(80).optional(),
  birthPlace: z.string().trim().max(120).optional(),
  deathDateText: z.string().trim().max(80).optional(),
  deathPlace: z.string().trim().max(120).optional(),
  occupation: z.string().trim().max(120).optional(),
  cityOfResidence: z.string().trim().max(120).optional(),
  biography: z.string().trim().max(8000).optional(),
  familyBranchId: z.string().optional(),
  confidentialityLevel: z.enum(["C0", "C1", "C2", "C3"]),
  confidenceLevel: z.enum(["LOW", "MEDIUM", "HIGH", "VERY_HIGH"]),
  fatherId: z.string().optional(),
  motherId: z.string().optional(),
  spouseOf: z.string().optional(),
  confirmHomonyms: z.string().optional(),
});

function emptyToUndefined(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export async function createPersonAction(
  _previous: PersonFormState,
  formData: FormData,
): Promise<PersonFormState> {
  const actor = await requireActor();
  if (!canWriteGenealogy(actor) || !actor.user) {
    return { error: "Vous n'avez pas l'autorisation d'ajouter une personne." };
  }

  const parsed = personSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    otherNames: emptyToUndefined(String(formData.get("otherNames") ?? "")),
    gender: formData.get("gender") || "UNKNOWN",
    birthDateText: emptyToUndefined(String(formData.get("birthDateText") ?? "")),
    birthPlace: emptyToUndefined(String(formData.get("birthPlace") ?? "")),
    deathDateText: emptyToUndefined(String(formData.get("deathDateText") ?? "")),
    deathPlace: emptyToUndefined(String(formData.get("deathPlace") ?? "")),
    occupation: emptyToUndefined(String(formData.get("occupation") ?? "")),
    cityOfResidence: emptyToUndefined(String(formData.get("cityOfResidence") ?? "")),
    biography: emptyToUndefined(String(formData.get("biography") ?? "")),
    familyBranchId: emptyToUndefined(String(formData.get("familyBranchId") ?? "")),
    confidentialityLevel: formData.get("confidentialityLevel") || "C1",
    confidenceLevel: formData.get("confidenceLevel") || "MEDIUM",
    fatherId: emptyToUndefined(String(formData.get("fatherId") ?? "")),
    motherId: emptyToUndefined(String(formData.get("motherId") ?? "")),
    spouseOf: emptyToUndefined(String(formData.get("spouseOf") ?? "")),
    confirmHomonyms: emptyToUndefined(String(formData.get("confirmHomonyms") ?? "")),
  });

  const submittedValues = Object.fromEntries(
    [...formData.entries()].map(([key, value]) => [key, String(value)]),
  );

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
      values: submittedValues,
    };
  }

  const data = parsed.data;
  const confidentialityLevel = data.confidentialityLevel as ConfidentialityLevel;

  if (!canAccessLevel(actor, confidentialityLevel)) {
    return {
      error: "Vous ne pouvez pas créer une fiche à ce niveau de confidentialité.",
      values: submittedValues,
    };
  }

  const homonyms = await findHomonyms({
    firstName: data.firstName,
    lastName: data.lastName,
  });

  if (homonyms.length > 0 && data.confirmHomonyms !== "1") {
    return {
      values: submittedValues,
      homonyms: homonyms.map((person) => ({
        id: person.id,
        name: personDisplayName(person),
        cityOfResidence: person.cityOfResidence,
      })),
    };
  }

  const prisma = requirePrisma();
  if (data.spouseOf) {
    const spouse = await prisma.person.findUnique({ where: { id: data.spouseOf } });
    if (!spouse) {
      return { error: "Le conjoint à lier est introuvable.", values: submittedValues };
    }
  }

  const created = await prisma.person.create({
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      otherNames: data.otherNames,
      gender: data.gender as Gender,
      birthDateText: data.birthDateText,
      birthPlace: data.birthPlace,
      deathDateText: data.deathDateText,
      deathPlace: data.deathPlace,
      occupation: data.occupation,
      cityOfResidence: data.cityOfResidence,
      biography: data.biography,
      familyBranchId: data.familyBranchId,
      confidentialityLevel,
      confidenceLevel: data.confidenceLevel as ConfidenceLevel,
      validationStatus: "DRAFT",
    },
  });

  const parentLinks: Prisma.ParentChildCreateManyInput[] = [];
  if (data.fatherId) {
    parentLinks.push({ parentId: data.fatherId, childId: created.id, parentRole: "FATHER" });
  }
  if (data.motherId) {
    parentLinks.push({ parentId: data.motherId, childId: created.id, parentRole: "MOTHER" });
  }
  if (parentLinks.length > 0) {
    await prisma.parentChild.createMany({ data: parentLinks });
  }

  if (data.spouseOf) {
    const linked = await linkSpouses(prisma, created.id, data.spouseOf);
    if ("error" in linked) {
      return { error: linked.error, values: submittedValues };
    }
  }

  await writeAuditLog({
    actorUserId: actor.user.id,
    action: "PERSON_CREATED",
    entityType: "Person",
    entityId: created.id,
    newValue: {
      firstName: created.firstName,
      lastName: created.lastName,
      confidentialityLevel: created.confidentialityLevel,
    },
  });

  redirect(`/espace/personnes/${created.id}`);
}

export type SpouseFormState = { error?: string } | null;

function orderedSpouseIds(leftId: string, rightId: string) {
  return leftId < rightId
    ? { personIdA: leftId, personIdB: rightId }
    : { personIdA: rightId, personIdB: leftId };
}

async function linkSpouses(
  prisma: ReturnType<typeof requirePrisma>,
  leftId: string,
  rightId: string,
  extra?: { kind?: SpouseKind; startDate?: Date; place?: string; notes?: string },
) {
  if (leftId === rightId) {
    return { error: "Une personne ne peut pas être son propre conjoint." };
  }

  const [left, right] = await prisma.person.findMany({
    where: { id: { in: [leftId, rightId] } },
    select: { id: true },
  });
  if (!left || !right) {
    return { error: "L'une des deux fiches est introuvable." };
  }

  const pair = orderedSpouseIds(leftId, rightId);
  const existing = await prisma.spouseRelationship.findUnique({
    where: { personIdA_personIdB: { personIdA: pair.personIdA, personIdB: pair.personIdB } },
  });
  if (existing) {
    return { error: "Ce lien conjugal est déjà enregistré." };
  }

  await prisma.spouseRelationship.create({
    data: {
      ...pair,
      kind: extra?.kind ?? "MARRIAGE",
      startDate: extra?.startDate,
      place: extra?.place,
      notes: extra?.notes,
    },
  });

  revalidatePath(`/espace/personnes/${leftId}`);
  revalidatePath(`/espace/personnes/${rightId}`);
  revalidatePath("/espace/arbre");
  revalidatePath("/arbre");
  return { ok: true as const };
}

const spouseSchema = z.object({
  personId: z.string().min(1),
  spouseId: z.string().min(1, "Choisissez un conjoint."),
  kind: z.enum(["MARRIAGE", "UNION", "OTHER"]),
  startDate: z.string().optional(),
  place: z.string().trim().max(160).optional(),
});

export async function createSpouseAction(
  _previous: SpouseFormState,
  formData: FormData,
): Promise<SpouseFormState> {
  const actor = await requireActor();
  if (!canWriteGenealogy(actor) || !actor.user) {
    return { error: "Vous n'avez pas l'autorisation d'ajouter un conjoint." };
  }

  const parsed = spouseSchema.safeParse({
    personId: formData.get("personId"),
    spouseId: formData.get("spouseId"),
    kind: formData.get("kind") || "MARRIAGE",
    startDate: emptyToUndefined(String(formData.get("startDate") ?? "")),
    place: emptyToUndefined(String(formData.get("place") ?? "")),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }

  let startDate: Date | undefined;
  if (parsed.data.startDate) {
    startDate = new Date(parsed.data.startDate);
    if (Number.isNaN(startDate.getTime())) {
      return { error: "La date de mariage est invalide." };
    }
  }

  const prisma = requirePrisma();
  const linked = await linkSpouses(prisma, parsed.data.personId, parsed.data.spouseId, {
    kind: parsed.data.kind,
    startDate,
    place: parsed.data.place,
  });
  if ("error" in linked) {
    return { error: linked.error };
  }

  await writeAuditLog({
    actorUserId: actor.user.id,
    action: "SPOUSE_LINKED",
    entityType: "SpouseRelationship",
    entityId: parsed.data.personId,
    newValue: {
      spouseId: parsed.data.spouseId,
      kind: parsed.data.kind,
    },
  });

  return null;
}

function emptyToNull(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function sameName(left: string, right: string) {
  return left.localeCompare(right, "fr", { sensitivity: "accent" }) === 0;
}

async function parentCreatesCycle(
  prisma: ReturnType<typeof requirePrisma>,
  personId: string,
  parentId: string,
) {
  if (parentId === personId) return true;
  const seen = new Set<string>();
  const queue = [personId];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || seen.has(current)) continue;
    seen.add(current);
    const children = await prisma.parentChild.findMany({
      where: { parentId: current },
      select: { childId: true },
    });
    for (const child of children) {
      if (child.childId === parentId) return true;
      queue.push(child.childId);
    }
  }
  return false;
}

async function personSnapshot(
  prisma: ReturnType<typeof requirePrisma>,
  person: {
    firstName: string;
    lastName: string;
    otherNames: string | null;
    gender: string;
    birthDateText: string | null;
    birthPlace: string | null;
    deathDateText: string | null;
    deathPlace: string | null;
    occupation: string | null;
    cityOfResidence: string | null;
    biography: string | null;
    familyBranchId: string | null;
    confidentialityLevel: string;
    confidenceLevel: string;
  },
  fatherId: string | null,
  motherId: string | null,
): Promise<PersonSnapshot> {
  const [branch, father, mother] = await Promise.all([
    person.familyBranchId
      ? prisma.familyBranch.findUnique({ where: { id: person.familyBranchId }, select: { name: true } })
      : null,
    fatherId
      ? prisma.person.findUnique({
          where: { id: fatherId },
          select: { firstName: true, lastName: true, otherNames: true },
        })
      : null,
    motherId
      ? prisma.person.findUnique({
          where: { id: motherId },
          select: { firstName: true, lastName: true, otherNames: true },
        })
      : null,
  ]);

  return {
    firstName: person.firstName,
    lastName: person.lastName,
    otherNames: person.otherNames,
    gender: person.gender === "FEMALE" || person.gender === "MALE" ? person.gender : "UNKNOWN",
    birthDateText: person.birthDateText,
    birthPlace: person.birthPlace,
    deathDateText: person.deathDateText,
    deathPlace: person.deathPlace,
    occupation: person.occupation,
    cityOfResidence: person.cityOfResidence,
    biography: person.biography,
    familyBranchId: person.familyBranchId,
    familyBranchName: branch?.name ?? null,
    confidentialityLevel:
      person.confidentialityLevel === "C0" ||
      person.confidentialityLevel === "C1" ||
      person.confidentialityLevel === "C2" ||
      person.confidentialityLevel === "C3"
        ? person.confidentialityLevel
        : "C1",
    confidenceLevel:
      person.confidenceLevel === "LOW" ||
      person.confidenceLevel === "MEDIUM" ||
      person.confidenceLevel === "HIGH" ||
      person.confidenceLevel === "VERY_HIGH"
        ? person.confidenceLevel
        : "MEDIUM",
    fatherId,
    fatherName: father ? personDisplayName(father) : null,
    motherId,
    motherName: mother ? personDisplayName(mother) : null,
  };
}

export async function updatePersonAction(
  _previous: PersonFormState,
  formData: FormData,
): Promise<PersonFormState> {
  const actor = await requireActor();
  if (!canRevisePerson(actor) || !actor.user) {
    return { error: "Seuls les membres habilités C3 peuvent modifier une fiche." };
  }

  const personId = String(formData.get("personId") ?? "");
  const parsed = personSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    otherNames: emptyToUndefined(String(formData.get("otherNames") ?? "")),
    gender: formData.get("gender") || "UNKNOWN",
    birthDateText: emptyToUndefined(String(formData.get("birthDateText") ?? "")),
    birthPlace: emptyToUndefined(String(formData.get("birthPlace") ?? "")),
    deathDateText: emptyToUndefined(String(formData.get("deathDateText") ?? "")),
    deathPlace: emptyToUndefined(String(formData.get("deathPlace") ?? "")),
    occupation: emptyToUndefined(String(formData.get("occupation") ?? "")),
    cityOfResidence: emptyToUndefined(String(formData.get("cityOfResidence") ?? "")),
    biography: emptyToUndefined(String(formData.get("biography") ?? "")),
    familyBranchId: emptyToUndefined(String(formData.get("familyBranchId") ?? "")),
    confidentialityLevel: formData.get("confidentialityLevel") || "C1",
    confidenceLevel: formData.get("confidenceLevel") || "MEDIUM",
    fatherId: emptyToUndefined(String(formData.get("fatherId") ?? "")),
    motherId: emptyToUndefined(String(formData.get("motherId") ?? "")),
    confirmHomonyms: emptyToUndefined(String(formData.get("confirmHomonyms") ?? "")),
  });

  const submittedValues = Object.fromEntries(
    [...formData.entries()].map(([key, value]) => [key, String(value)]),
  );

  if (!parsed.success || !personId) {
    return {
      error: parsed.success ? "La fiche à modifier est introuvable." : parsed.error.issues[0]?.message ?? "Données invalides.",
      values: submittedValues,
    };
  }

  const data = parsed.data;
  const confidentialityLevel = data.confidentialityLevel as ConfidentialityLevel;
  if (!canAccessLevel(actor, confidentialityLevel)) {
    return {
      error: "Vous ne pouvez pas enregistrer une fiche à ce niveau de confidentialité.",
      values: submittedValues,
    };
  }
  if (data.fatherId && data.fatherId === data.motherId) {
    return { error: "Le père et la mère doivent être deux fiches distinctes.", values: submittedValues };
  }

  const prisma = requirePrisma();
  const existing = await prisma.person.findUnique({
    where: { id: personId },
    include: { childLinks: true },
  });
  if (!existing || !canAccessLevel(actor, existing.confidentialityLevel)) {
    return { error: "Cette fiche est introuvable.", values: submittedValues };
  }

  const nameChanged = !sameName(existing.firstName, data.firstName) || !sameName(existing.lastName, data.lastName);
  if (nameChanged) {
    const homonyms = await findHomonyms({
      firstName: data.firstName,
      lastName: data.lastName,
      excludeId: personId,
    });
    if (homonyms.length > 0 && data.confirmHomonyms !== "1") {
      return {
        values: submittedValues,
        homonyms: homonyms.map((person) => ({
          id: person.id,
          name: personDisplayName(person),
          cityOfResidence: person.cityOfResidence,
        })),
      };
    }
  }

  if (data.familyBranchId) {
    const branch = await prisma.familyBranch.findUnique({ where: { id: data.familyBranchId }, select: { id: true } });
    if (!branch) {
      return { error: "La branche choisie est introuvable.", values: submittedValues };
    }
  }

  for (const parentId of [data.fatherId, data.motherId]) {
    if (!parentId) continue;
    const parent = await prisma.person.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!parent) {
      return { error: "Le parent choisi est introuvable.", values: submittedValues };
    }
    if (await parentCreatesCycle(prisma, personId, parentId)) {
      return {
        error: "Ce lien créerait une boucle : un parent ne peut pas être cette personne ni l'un de ses descendants.",
        values: submittedValues,
      };
    }
  }

  const openRevision = await prisma.validationRequest.findFirst({
    where: { target: "PERSON", targetId: personId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    select: { id: true },
  });
  if (openRevision) {
    return {
      error: "Une modification de cette fiche est déjà en attente de double validation.",
      values: submittedValues,
    };
  }

  const previousFather = existing.childLinks.find((link) => link.parentRole === "FATHER")?.parentId ?? null;
  const previousMother = existing.childLinks.find((link) => link.parentRole === "MOTHER")?.parentId ?? null;
  const [previous, next] = await Promise.all([
    personSnapshot(prisma, existing, previousFather, previousMother),
    personSnapshot(prisma, {
      firstName: data.firstName,
      lastName: data.lastName,
      otherNames: emptyToNull(data.otherNames),
      gender: data.gender,
      birthDateText: emptyToNull(data.birthDateText),
      birthPlace: emptyToNull(data.birthPlace),
      deathDateText: emptyToNull(data.deathDateText),
      deathPlace: emptyToNull(data.deathPlace),
      occupation: emptyToNull(data.occupation),
      cityOfResidence: emptyToNull(data.cityOfResidence),
      biography: emptyToNull(data.biography),
      familyBranchId: emptyToNull(data.familyBranchId),
      confidentialityLevel,
      confidenceLevel: data.confidenceLevel,
    }, data.fatherId ?? null, data.motherId ?? null),
  ]);
  if (snapshotsEqual(previous, next)) {
    return { error: "Aucune modification à soumettre.", values: submittedValues };
  }

  await prisma.validationRequest.create({
    data: {
      target: "PERSON",
      targetId: personId,
      status: "SUBMITTED",
      submittedByUserId: actor.user.id,
      proposedChange: proposalPayload(previous, next),
    },
  });

  await writeAuditLog({
    actorUserId: actor.user.id,
    action: "PERSON_CHANGE_SUBMITTED",
    entityType: "Person",
    entityId: personId,
    previousValue: previous,
    newValue: next,
  });
  await prisma.notification.create({
    data: {
      title: "Fiche soumise à la double validation",
      body: personDisplayName(existing),
      href: "/espace/heritage/validation",
    },
  });

  revalidatePath("/espace/personnes");
  revalidatePath(`/espace/personnes/${personId}`);
  revalidatePath("/espace/heritage/validation");
  revalidatePath("/espace/notifications");
  redirect(`/espace/personnes/${personId}`);
}
