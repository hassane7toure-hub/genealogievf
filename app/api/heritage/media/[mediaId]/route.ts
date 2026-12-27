import { get } from "@vercel/blob";
import { getActor } from "@/lib/auth";
import { canAccessLevel } from "@/lib/authorization";
import { isBlobConfigured } from "@/lib/env";
import { isStoredFile } from "@/lib/heritage/files";
import { requirePrisma } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ mediaId: string }> },
) {
  const { mediaId } = await context.params;
  const actor = await getActor();
  const media = await requirePrisma().heritageMedia.findUnique({
    where: { id: mediaId },
    include: {
      person: { select: { confidentialityLevel: true } },
      testimony: { select: { confidentialityLevel: true } },
      document: { select: { confidentialityLevel: true } },
    },
  });
  if (
    !media ||
    !canAccessLevel(actor, media.confidentialityLevel) ||
    (media.person && !canAccessLevel(actor, media.person.confidentialityLevel)) ||
    (media.testimony && !canAccessLevel(actor, media.testimony.confidentialityLevel)) ||
    (media.document && !canAccessLevel(actor, media.document.confidentialityLevel)) ||
    !isStoredFile(media.url)
  ) {
    return new Response("Introuvable", { status: 404 });
  }
  if (!isBlobConfigured()) {
    return new Response("Dépôt indisponible", { status: 503 });
  }

  const file = await get(media.url, { access: "private" });
  if (!file || file.statusCode !== 200 || !file.stream) {
    return new Response("Introuvable", { status: 404 });
  }

  const filename = media.title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "fichier";
  return new Response(file.stream, {
    headers: {
      "Content-Type": media.mimeType || file.blob.contentType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
