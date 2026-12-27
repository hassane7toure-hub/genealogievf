"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor } from "@/lib/auth";
import { canAdminister } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { requirePrisma } from "@/lib/db";

export type AccountFormState = { error?: string; saved?: boolean } | null;

const accountSchema = z.object({
  userId: z.string().min(1, "Choisissez un compte."),
  role: z.enum(["GUEST", "EDITOR", "FAMILY_MEMBER", "COMMITTEE_MEMBER", "ADMIN"]),
  genealogicalStatus: z.enum(["UNLINKED", "FAMILY_MEMBER", "DIRECT_DESCENDANT"]),
  personId: z.string().optional(),
});

export async function updateAccountAction(
  _previous: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const actor = await requireActor();
  if (!canAdminister(actor) || !actor.user) {
    return { error: "Seule l'administration peut modifier un compte." };
  }

  const personIdRaw = String(formData.get("personId") ?? "").trim();
  const parsed = accountSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
    genealogicalStatus: formData.get("genealogicalStatus"),
    personId: personIdRaw || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }

  const data = parsed.data;
  if (data.userId === actor.user.id && data.role !== "ADMIN") {
    return { error: "Vous ne pouvez pas retirer votre propre rôle d'administration." };
  }

  const prisma = requirePrisma();
  const existing = await prisma.user.findUnique({ where: { id: data.userId } });
  if (!existing) {
    return { error: "Ce compte est introuvable." };
  }

  if (data.personId) {
    const person = await prisma.person.findUnique({ where: { id: data.personId }, select: { id: true } });
    if (!person) {
      return { error: "La fiche à lier est introuvable." };
    }
    const taken = await prisma.user.findFirst({
      where: { personId: data.personId, id: { not: data.userId } },
      select: { id: true },
    });
    if (taken) {
      return { error: "Cette fiche est déjà liée à un autre compte." };
    }
  }

  try {
    await prisma.user.update({
      where: { id: data.userId },
      data: {
        role: data.role,
        genealogicalStatus: data.genealogicalStatus,
        personId: data.personId ?? null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Cette fiche est déjà liée à un autre compte." };
    }
    throw error;
  }

  await writeAuditLog({
    actorUserId: actor.user.id,
    action: "USER_UPDATED",
    entityType: "User",
    entityId: data.userId,
    previousValue: {
      role: existing.role,
      genealogicalStatus: existing.genealogicalStatus,
      personId: existing.personId,
    },
    newValue: {
      role: data.role,
      genealogicalStatus: data.genealogicalStatus,
      personId: data.personId ?? null,
    },
  });

  revalidatePath("/espace");
  revalidatePath("/espace/administration");
  return { saved: true };
}
