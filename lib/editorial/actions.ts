"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor } from "@/lib/auth";
import { canEditPublicContent, canValidateAds } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { requirePrisma } from "@/lib/db";
import { resolveSubmittedFile } from "@/lib/heritage/files";

export type EditorialFormState = { error?: string; saved?: boolean } | null;

function optionalText(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text || undefined;
}

function readDate(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readImage(userId: string, formData: FormData) {
  return resolveSubmittedFile({
    userId,
    path: String(formData.get("imagePath") ?? ""),
    mime: String(formData.get("imagePathMime") ?? ""),
    size: Number(formData.get("imagePathSize") ?? 0),
    external: String(formData.get("imageUrl") ?? "").trim(),
  });
}

function refreshPublicSite() {
  revalidatePath("/");
  revalidatePath("/actualites");
  revalidatePath("/evenements-publics");
  revalidatePath("/annonces");
  revalidatePath("/espace/redaction");
}

async function requireEditor() {
  const actor = await requireActor();
  if (!canEditPublicContent(actor) || !actor.user) {
    return { error: "Seuls un éditeur ou l'administration peuvent modifier le site public." };
  }
  return { actor, user: actor.user };
}

const newsSchema = z.object({
  title: z.string().trim().min(2, "Le titre est trop court.").max(180),
  body: z.string().trim().min(4, "Le texte est trop court.").max(12000),
});

export async function saveNewsAction(_previous: EditorialFormState, formData: FormData): Promise<EditorialFormState> {
  const gate = await requireEditor();
  if ("error" in gate) return { error: gate.error };

  const parsed = newsSchema.safeParse({ title: formData.get("title"), body: formData.get("body") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };

  const image = readImage(gate.user.id, formData);
  if ("error" in image) return { error: image.error };
  if (image.mimeType && !image.mimeType.startsWith("image/")) return { error: "L'actualité accepte une image." };

  const publishedAt = readDate(formData.get("publishedAt")) ?? new Date();
  const id = String(formData.get("id") ?? "").trim();
  const prisma = requirePrisma();

  if (id) {
    const existing = await prisma.newsArticle.findUnique({ where: { id } });
    if (!existing) return { error: "Cette actualité est introuvable." };
    const updated = await prisma.newsArticle.update({
      where: { id },
      data: {
        title: parsed.data.title,
        body: parsed.data.body,
        publishedAt,
        imageUrl: image.url ?? existing.imageUrl,
        imageMime: image.url ? image.mimeType ?? existing.imageMime : existing.imageMime,
      },
    });
    await writeAuditLog({
      actorUserId: gate.user.id,
      action: "UPDATE",
      entityType: "NewsArticle",
      entityId: id,
      previousValue: { title: existing.title, status: existing.status, publishedAt: existing.publishedAt?.toISOString() ?? null },
      newValue: { title: updated.title, status: updated.status, publishedAt: updated.publishedAt?.toISOString() ?? null },
    });
  } else {
    const created = await prisma.newsArticle.create({
      data: {
        title: parsed.data.title,
        body: parsed.data.body,
        publishedAt,
        imageUrl: image.url,
        imageMime: image.mimeType,
        status: "DRAFT",
        authorUserId: gate.user.id,
      },
    });
    await writeAuditLog({
      actorUserId: gate.user.id,
      action: "CREATE",
      entityType: "NewsArticle",
      entityId: created.id,
      newValue: { title: created.title, status: created.status },
    });
  }

  refreshPublicSite();
  return { saved: true };
}

export async function publishNewsAction(formData: FormData) {
  const gate = await requireEditor();
  if ("error" in gate) return;
  const id = String(formData.get("id") ?? "");
  const prisma = requirePrisma();
  const existing = await prisma.newsArticle.findUnique({ where: { id } });
  if (!existing) return;
  const publishedAt = existing.publishedAt ?? new Date();
  await prisma.newsArticle.update({ where: { id }, data: { status: "PUBLISHED", publishedAt } });
  await writeAuditLog({
    actorUserId: gate.user.id,
    action: "PUBLISH",
    entityType: "NewsArticle",
    entityId: id,
    previousValue: { status: existing.status },
    newValue: { status: "PUBLISHED", publishedAt: publishedAt.toISOString() },
  });
  refreshPublicSite();
  revalidatePath(`/actualites/${id}`);
}

export async function withdrawNewsAction(formData: FormData) {
  const gate = await requireEditor();
  if ("error" in gate) return;
  const id = String(formData.get("id") ?? "");
  const prisma = requirePrisma();
  const existing = await prisma.newsArticle.findUnique({ where: { id } });
  if (!existing || existing.status === "WITHDRAWN") return;
  await prisma.newsArticle.update({ where: { id }, data: { status: "WITHDRAWN" } });
  await writeAuditLog({
    actorUserId: gate.user.id,
    action: "WITHDRAW",
    entityType: "NewsArticle",
    entityId: id,
    previousValue: { status: existing.status, title: existing.title },
    newValue: { status: "WITHDRAWN" },
  });
  refreshPublicSite();
  revalidatePath(`/actualites/${id}`);
}

const eventSchema = z.object({
  title: z.string().trim().min(2, "Le titre est trop court.").max(180),
  description: z.string().trim().max(4000).optional(),
  location: z.string().trim().max(180).optional(),
});

export async function savePublicEventAction(_previous: EditorialFormState, formData: FormData): Promise<EditorialFormState> {
  const gate = await requireEditor();
  if ("error" in gate) return { error: gate.error };

  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: optionalText(formData.get("description")),
    location: optionalText(formData.get("location")),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };

  const startsAt = readDate(formData.get("startsAt"));
  if (!startsAt) return { error: "La date de début est invalide." };
  const endsAt = readDate(formData.get("endsAt"));
  if (endsAt && endsAt < startsAt) return { error: "La date de fin précède la date de début." };

  const image = readImage(gate.user.id, formData);
  if ("error" in image) return { error: image.error };

  const id = String(formData.get("id") ?? "").trim();
  const prisma = requirePrisma();
  const data = {
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    location: parsed.data.location ?? null,
    startsAt,
    endsAt,
  };

  if (id) {
    const existing = await prisma.publicEvent.findUnique({ where: { id } });
    if (!existing) return { error: "Cet événement est introuvable." };
    await prisma.publicEvent.update({
      where: { id },
      data: {
        ...data,
        imageUrl: image.url ?? existing.imageUrl,
        imageMime: image.url ? image.mimeType ?? existing.imageMime : existing.imageMime,
      },
    });
    await writeAuditLog({
      actorUserId: gate.user.id,
      action: "UPDATE",
      entityType: "PublicEvent",
      entityId: id,
      previousValue: { title: existing.title, status: existing.status },
      newValue: { title: data.title, status: existing.status },
    });
  } else {
    const created = await prisma.publicEvent.create({
      data: { ...data, imageUrl: image.url, imageMime: image.mimeType, status: "DRAFT", authorUserId: gate.user.id },
    });
    await writeAuditLog({
      actorUserId: gate.user.id,
      action: "CREATE",
      entityType: "PublicEvent",
      entityId: created.id,
      newValue: { title: created.title, status: created.status },
    });
  }

  refreshPublicSite();
  return { saved: true };
}

export async function publishPublicEventAction(formData: FormData) {
  const gate = await requireEditor();
  if ("error" in gate) return;
  const id = String(formData.get("id") ?? "");
  const prisma = requirePrisma();
  const existing = await prisma.publicEvent.findUnique({ where: { id } });
  if (!existing) return;
  await prisma.publicEvent.update({
    where: { id },
    data: { status: "PUBLISHED", publishedAt: existing.publishedAt ?? new Date() },
  });
  await writeAuditLog({
    actorUserId: gate.user.id,
    action: "PUBLISH",
    entityType: "PublicEvent",
    entityId: id,
    previousValue: { status: existing.status },
    newValue: { status: "PUBLISHED" },
  });
  refreshPublicSite();
}

export async function withdrawPublicEventAction(formData: FormData) {
  const gate = await requireEditor();
  if ("error" in gate) return;
  const id = String(formData.get("id") ?? "");
  const prisma = requirePrisma();
  const existing = await prisma.publicEvent.findUnique({ where: { id } });
  if (!existing || existing.status === "WITHDRAWN") return;
  await prisma.publicEvent.update({ where: { id }, data: { status: "WITHDRAWN" } });
  await writeAuditLog({
    actorUserId: gate.user.id,
    action: "WITHDRAW",
    entityType: "PublicEvent",
    entityId: id,
    previousValue: { status: existing.status, title: existing.title },
    newValue: { status: "WITHDRAWN" },
  });
  refreshPublicSite();
}

const adSchema = z.object({
  advertiserName: z.string().trim().min(2, "Le nom de l'annonceur est trop court.").max(160),
  linkUrl: z.string().trim().url("Le lien doit être une adresse complète."),
});

export async function saveAdAction(_previous: EditorialFormState, formData: FormData): Promise<EditorialFormState> {
  const gate = await requireEditor();
  if ("error" in gate) return { error: gate.error };

  const parsed = adSchema.safeParse({
    advertiserName: formData.get("advertiserName"),
    linkUrl: formData.get("linkUrl"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  if (!parsed.data.linkUrl.startsWith("https://")) return { error: "Le lien doit commencer par https://." };

  const startsAt = readDate(formData.get("startsAt"));
  const endsAt = readDate(formData.get("endsAt"));
  if (!startsAt || !endsAt) return { error: "Les dates de début et de fin sont obligatoires." };
  if (endsAt < startsAt) return { error: "La date de fin précède la date de début." };

  const image = readImage(gate.user.id, formData);
  if ("error" in image) return { error: image.error };

  const id = String(formData.get("id") ?? "").trim();
  const prisma = requirePrisma();

  if (id) {
    const existing = await prisma.advertisement.findUnique({ where: { id } });
    if (!existing) return { error: "Cette annonce est introuvable." };
    if (existing.status === "APPROVED" && !canValidateAds(gate.actor)) {
      return { error: "Une annonce validée ne peut être modifiée que par l'administration." };
    }
    await prisma.advertisement.update({
      where: { id },
      data: {
        advertiserName: parsed.data.advertiserName,
        linkUrl: parsed.data.linkUrl,
        startsAt,
        endsAt,
        imageUrl: image.url ?? existing.imageUrl,
        imageMime: image.url ? image.mimeType ?? existing.imageMime : existing.imageMime,
        status: existing.status === "APPROVED" ? "PENDING" : existing.status === "REJECTED" || existing.status === "WITHDRAWN" ? "DRAFT" : existing.status,
        reviewedByUserId: existing.status === "APPROVED" ? null : existing.reviewedByUserId,
        reviewedAt: existing.status === "APPROVED" ? null : existing.reviewedAt,
      },
    });
    await writeAuditLog({
      actorUserId: gate.user.id,
      action: "UPDATE",
      entityType: "Advertisement",
      entityId: id,
      previousValue: { advertiserName: existing.advertiserName, status: existing.status },
      newValue: { advertiserName: parsed.data.advertiserName },
    });
  } else {
    if (!image.url) return { error: "Ajoutez le visuel de l'annonce." };
    const created = await prisma.advertisement.create({
      data: {
        advertiserName: parsed.data.advertiserName,
        linkUrl: parsed.data.linkUrl,
        startsAt,
        endsAt,
        imageUrl: image.url,
        imageMime: image.mimeType,
        status: "DRAFT",
        authorUserId: gate.user.id,
      },
    });
    await writeAuditLog({
      actorUserId: gate.user.id,
      action: "CREATE",
      entityType: "Advertisement",
      entityId: created.id,
      newValue: { advertiserName: created.advertiserName, status: created.status },
    });
  }

  refreshPublicSite();
  return { saved: true };
}

export async function submitAdAction(formData: FormData) {
  const gate = await requireEditor();
  if ("error" in gate) return;
  const id = String(formData.get("id") ?? "");
  const prisma = requirePrisma();
  const existing = await prisma.advertisement.findUnique({ where: { id } });
  if (!existing || (existing.status !== "DRAFT" && existing.status !== "REJECTED")) return;
  await prisma.advertisement.update({ where: { id }, data: { status: "PENDING" } });
  await writeAuditLog({
    actorUserId: gate.user.id,
    action: "SUBMIT",
    entityType: "Advertisement",
    entityId: id,
    previousValue: { status: existing.status },
    newValue: { status: "PENDING" },
  });
  refreshPublicSite();
}

export async function decideAdAction(formData: FormData) {
  const actor = await requireActor();
  if (!canValidateAds(actor) || !actor.user) return;
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (decision !== "APPROVED" && decision !== "REJECTED") return;
  const prisma = requirePrisma();
  const existing = await prisma.advertisement.findUnique({ where: { id } });
  if (!existing || existing.status !== "PENDING") return;
  await prisma.advertisement.update({
    where: { id },
    data: { status: decision, reviewedByUserId: actor.user.id, reviewedAt: new Date() },
  });
  await writeAuditLog({
    actorUserId: actor.user.id,
    action: decision === "APPROVED" ? "APPROVED" : "REJECTED",
    entityType: "Advertisement",
    entityId: id,
    previousValue: { status: existing.status },
    newValue: { status: decision },
  });
  refreshPublicSite();
}

export async function withdrawAdAction(formData: FormData) {
  const gate = await requireEditor();
  if ("error" in gate) return;
  const id = String(formData.get("id") ?? "");
  const prisma = requirePrisma();
  const existing = await prisma.advertisement.findUnique({ where: { id } });
  if (!existing || existing.status === "WITHDRAWN") return;
  await prisma.advertisement.update({ where: { id }, data: { status: "WITHDRAWN" } });
  await writeAuditLog({
    actorUserId: gate.user.id,
    action: "WITHDRAW",
    entityType: "Advertisement",
    entityId: id,
    previousValue: { status: existing.status, advertiserName: existing.advertiserName },
    newValue: { status: "WITHDRAWN" },
  });
  refreshPublicSite();
}
