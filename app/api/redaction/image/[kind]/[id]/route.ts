import { get } from "@vercel/blob";
import { getActor } from "@/lib/auth";
import { canEditPublicContent } from "@/lib/authorization";
import { requirePrisma } from "@/lib/db";
import { isBlobConfigured } from "@/lib/env";
import { isStoredFile } from "@/lib/heritage/files";

export async function GET(
  _request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await context.params;
  const actor = await getActor();
  const prisma = requirePrisma();
  const now = new Date();

  let url: string | null = null;
  let mime: string | null = null;
  let publiclyVisible = false;

  if (kind === "actualite") {
    const item = await prisma.newsArticle.findUnique({ where: { id } });
    url = item?.imageUrl ?? null;
    mime = item?.imageMime ?? null;
    publiclyVisible = item?.status === "PUBLISHED";
  } else if (kind === "evenement") {
    const item = await prisma.publicEvent.findUnique({ where: { id } });
    url = item?.imageUrl ?? null;
    mime = item?.imageMime ?? null;
    publiclyVisible = item?.status === "PUBLISHED";
  } else if (kind === "annonce") {
    const item = await prisma.advertisement.findUnique({ where: { id } });
    url = item?.imageUrl ?? null;
    mime = item?.imageMime ?? null;
    publiclyVisible = Boolean(item && item.status === "APPROVED" && item.startsAt <= now && item.endsAt >= now);
  } else {
    return new Response("Introuvable", { status: 404 });
  }

  if (!url || !isStoredFile(url)) {
    return new Response("Introuvable", { status: 404 });
  }
  if (!publiclyVisible && !canEditPublicContent(actor)) {
    return new Response("Introuvable", { status: 404 });
  }
  if (!isBlobConfigured()) {
    return new Response("Dépôt indisponible", { status: 503 });
  }

  const file = await get(url, { access: "private" });
  if (!file || file.statusCode !== 200 || !file.stream) {
    return new Response("Introuvable", { status: 404 });
  }

  return new Response(file.stream, {
    headers: {
      "Content-Type": mime || file.blob.contentType || "application/octet-stream",
      "Cache-Control": publiclyVisible ? "public, max-age=60" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
