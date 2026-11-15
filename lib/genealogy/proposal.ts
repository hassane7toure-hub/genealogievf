import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { confidentialityLabel } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { requirePrisma } from "@/lib/db";
import { confidenceLabel, genderLabel } from "@/lib/labels";

export const PERSON_APPROVALS_REQUIRED = 2;

const snapshotSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  otherNames: z.string().nullable(),
  gender: z.enum(["FEMALE", "MALE", "UNKNOWN"]),
  birthDateText: z.string().nullable(),
  birthPlace: z.string().nullable(),
  deathDateText: z.string().nullable(),
  deathPlace: z.string().nullable(),
  occupation: z.string().nullable(),
  cityOfResidence: z.string().nullable(),
  biography: z.string().nullable(),
  familyBranchId: z.string().nullable(),
  familyBranchName: z.string().nullable(),
  confidentialityLevel: z.enum(["C0", "C1", "C2", "C3"]),
  confidenceLevel: z.enum(["LOW", "MEDIUM", "HIGH", "VERY_HIGH"]),
  fatherId: z.string().nullable(),
  fatherName: z.string().nullable(),
  motherId: z.string().nullable(),
  motherName: z.string().nullable(),
});

const proposalSchema = z.object({
  previous: snapshotSchema,
  next: snapshotSchema,
});

export type PersonSnapshot = z.infer<typeof snapshotSchema>;
export type PersonProposal = z.infer<typeof proposalSchema>;

export type ProposalChange = {
  label: string;
  before: string;
  after: string;
};

const COMPARED_KEYS = [
  "firstName",
  "lastName",
  "otherNames",
  "gender",
  "birthDateText",
  "birthPlace",
  "deathDateText",
  "deathPlace",
  "occupation",
  "cityOfResidence",
  "biography",
  "familyBranchId",
  "confidentialityLevel",
  "confidenceLevel",
  "fatherId",
  "motherId",
] as const satisfies readonly (keyof PersonSnapshot)[];

function shown(value: string | null | undefined) {
  const text = value?.trim();
  return text ? text : "Non documenté";
}

export function snapshotsEqual(left: PersonSnapshot, right: PersonSnapshot) {
  return COMPARED_KEYS.every((key) => left[key] === right[key]);
}

export function diffSnapshots(previous: PersonSnapshot, next: PersonSnapshot): ProposalChange[] {
  const changes: ProposalChange[] = [];
  const push = (label: string, before: string, after: string) => {
    if (before !== after) changes.push({ label, before, after });
  };

  push("Prénom", previous.firstName, next.firstName);
  push("Nom", previous.lastName, next.lastName);
  push("Autres noms", shown(previous.otherNames), shown(next.otherNames));
  push("Genre", genderLabel(previous.gender), genderLabel(next.gender));
  push("Naissance", shown(previous.birthDateText), shown(next.birthDateText));
  push("Lieu de naissance", shown(previous.birthPlace), shown(next.birthPlace));
  push("Décès", shown(previous.deathDateText), shown(next.deathDateText));
  push("Lieu de décès", shown(previous.deathPlace), shown(next.deathPlace));
  push("Occupation", shown(previous.occupation), shown(next.occupation));
  push("Résidence", shown(previous.cityOfResidence), shown(next.cityOfResidence));
  push("Biographie", shown(previous.biography), shown(next.biography));
  push("Branche", shown(previous.familyBranchName), shown(next.familyBranchName));
  push(
    "Confidentialité",
    confidentialityLabel(previous.confidentialityLevel),
    confidentialityLabel(next.confidentialityLevel),
  );
  push("Confiance", confidenceLabel(previous.confidenceLevel), confidenceLabel(next.confidenceLevel));
  if (previous.fatherId !== next.fatherId) {
    changes.push({ label: "Père", before: shown(previous.fatherName), after: shown(next.fatherName) });
  }
  if (previous.motherId !== next.motherId) {
    changes.push({ label: "Mère", before: shown(previous.motherName), after: shown(next.motherName) });
  }
  return changes;
}

export function readPersonProposal(value: Prisma.JsonValue | null | undefined): PersonProposal | null {
  const parsed = proposalSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function proposalPayload(previous: PersonSnapshot, next: PersonSnapshot): Prisma.InputJsonValue {
  return { previous, next };
}

const ACTION_LABELS: Record<string, string> = {
  PERSON_CREATED: "Fiche créée",
  PERSON_UPDATED: "Modification appliquée",
  PERSON_CHANGE_SUBMITTED: "Modification soumise à la double validation",
  PERSON_VALIDATED_ONCE: "Première validation enregistrée",
  PERSON_CHANGE_REJECTED: "Modification rejetée",
  PERSON_CHANGE_REVISION: "Révision demandée",
};

export function auditActionLabel(action: string) {
  return ACTION_LABELS[action] ?? action;
}

export function auditChanges(
  previousValue: Prisma.JsonValue | null,
  newValue: Prisma.JsonValue | null,
): ProposalChange[] {
  const previous = snapshotSchema.safeParse(previousValue);
  const next = snapshotSchema.safeParse(newValue);
  if (!previous.success || !next.success) return [];
  return diffSnapshots(previous.data, next.data);
}

class RevisionError extends Error {}

async function parentCreatesCycle(
  prisma: Prisma.TransactionClient,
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

async function replaceParent(
  prisma: Prisma.TransactionClient,
  childId: string,
  parentRole: "FATHER" | "MOTHER",
  parentId: string | null,
) {
  const existing = await prisma.parentChild.findMany({
    where: { childId, parentRole },
    select: { parentId: true },
  });
  if (!parentId && existing.length === 0) return;
  if (parentId && existing.length === 1 && existing[0]?.parentId === parentId) return;
  await prisma.parentChild.deleteMany({ where: { childId, parentRole } });
  if (parentId) {
    await prisma.parentChild.create({
      data: { parentId, childId, parentRole },
    });
  }
}

async function applyPersonSnapshot(
  prisma: Prisma.TransactionClient,
  personId: string,
  next: PersonSnapshot,
) {
  if (next.familyBranchId) {
    const branch = await prisma.familyBranch.findUnique({ where: { id: next.familyBranchId }, select: { id: true } });
    if (!branch) throw new RevisionError("La branche proposée n'existe plus.");
  }
  for (const parentId of [next.fatherId, next.motherId]) {
    if (!parentId) continue;
    const parent = await prisma.person.findUnique({ where: { id: parentId }, select: { id: true } });
    if (!parent) throw new RevisionError("Un parent proposé n'existe plus.");
    if (await parentCreatesCycle(prisma, personId, parentId)) {
      throw new RevisionError("Ce lien créerait une boucle dans la filiation.");
    }
  }

  await prisma.person.update({
    where: { id: personId },
    data: {
      firstName: next.firstName,
      lastName: next.lastName,
      otherNames: next.otherNames,
      gender: next.gender,
      birthDateText: next.birthDateText,
      birthPlace: next.birthPlace,
      deathDateText: next.deathDateText,
      deathPlace: next.deathPlace,
      occupation: next.occupation,
      cityOfResidence: next.cityOfResidence,
      biography: next.biography,
      familyBranchId: next.familyBranchId,
      confidentialityLevel: next.confidentialityLevel,
      confidenceLevel: next.confidenceLevel,
    },
  });
  await replaceParent(prisma, personId, "FATHER", next.fatherId);
  await replaceParent(prisma, personId, "MOTHER", next.motherId);
}

export async function decidePersonRevision(input: {
  actorUserId: string;
  requestId: string;
  kind: "APPROVED" | "REJECTED" | "REVISION";
  notes?: string;
  meetingReportId?: string;
}): Promise<{ error?: string }> {
  const prisma = requirePrisma();
  const request = await prisma.validationRequest.findUnique({ where: { id: input.requestId } });
  if (!request || request.target !== "PERSON") return { error: "Cette demande n'existe pas." };
  if (request.status !== "SUBMITTED" && request.status !== "UNDER_REVIEW") {
    return { error: "Cette demande est déjà close." };
  }
  if (request.submittedByUserId === input.actorUserId) {
    return { error: "L'auteur de la modification ne peut pas la valider." };
  }

  const proposal = readPersonProposal(request.proposedChange);
  if (!proposal) return { error: "La proposition enregistrée est illisible." };

  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        const current = await tx.validationRequest.findUnique({ where: { id: request.id } });
        if (!current || (current.status !== "SUBMITTED" && current.status !== "UNDER_REVIEW")) {
          throw new RevisionError("Cette demande est déjà close.");
        }
        const prior = await tx.validationDecision.findMany({ where: { requestId: request.id } });
        if (prior.some((decision) => decision.decidedByUserId === input.actorUserId)) {
          throw new RevisionError("Vous avez déjà statué sur cette demande.");
        }

        await tx.validationDecision.create({
          data: {
            requestId: request.id,
            kind: input.kind,
            notes: input.notes,
            meetingReportId: input.kind === "APPROVED" ? input.meetingReportId : null,
            decidedByUserId: input.actorUserId,
          },
        });
        if (input.notes) {
          await tx.validationComment.create({
            data: { requestId: request.id, authorUserId: input.actorUserId, body: input.notes },
          });
        }

        if (input.kind === "REJECTED" || input.kind === "REVISION") {
          await tx.validationRequest.update({
            where: { id: request.id },
            data: { status: input.kind === "REJECTED" ? "REJECTED" : "DRAFT" },
          });
          return input.kind === "REJECTED" ? "rejected" : "revision";
        }

        const approvals = prior.filter((decision) => decision.kind === "APPROVED").length;
        if (approvals + 1 < PERSON_APPROVALS_REQUIRED) {
          await tx.validationRequest.update({
            where: { id: request.id },
            data: { status: "UNDER_REVIEW" },
          });
          return "first";
        }

        await applyPersonSnapshot(tx, request.targetId, proposal.next);
        await tx.validationRequest.update({
          where: { id: request.id },
          data: { status: "APPROVED" },
        });
        return "applied";
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (outcome === "first") {
      await writeAuditLog({
        actorUserId: input.actorUserId,
        action: "PERSON_VALIDATED_ONCE",
        entityType: "Person",
        entityId: request.targetId,
        newValue: { requestId: request.id, notes: input.notes ?? null },
      });
    } else if (outcome === "applied") {
      await writeAuditLog({
        actorUserId: input.actorUserId,
        action: "PERSON_UPDATED",
        entityType: "Person",
        entityId: request.targetId,
        previousValue: proposal.previous,
        newValue: proposal.next,
      });
    } else if (outcome === "rejected") {
      await writeAuditLog({
        actorUserId: input.actorUserId,
        action: "PERSON_CHANGE_REJECTED",
        entityType: "Person",
        entityId: request.targetId,
        newValue: { requestId: request.id, notes: input.notes ?? null },
      });
    } else {
      await writeAuditLog({
        actorUserId: input.actorUserId,
        action: "PERSON_CHANGE_REVISION",
        entityType: "Person",
        entityId: request.targetId,
        newValue: { requestId: request.id, notes: input.notes ?? null },
      });
    }
    revalidatePath(`/espace/personnes/${request.targetId}`);
    revalidatePath("/espace/personnes");
    revalidatePath("/espace/heritage/validation");
    revalidatePath("/espace/arbre");
    revalidatePath("/arbre");
    revalidatePath(`/genealogie/${request.targetId}`);
    revalidatePath("/genealogie");
    revalidatePath("/recherche");
    revalidatePath("/espace/recherche");
    return {};
  } catch (error) {
    if (error instanceof RevisionError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { error: "Une autre validation vient d'être enregistrée. Rechargez la page." };
    }
    throw error;
  }
}
