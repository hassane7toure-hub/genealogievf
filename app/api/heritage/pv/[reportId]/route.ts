import { get } from "@vercel/blob";
import { getActor } from "@/lib/auth";
import { canAccessLevel } from "@/lib/authorization";
import { requirePrisma } from "@/lib/db";
import { isBlobConfigured } from "@/lib/env";
import { isStoredFile } from "@/lib/heritage/files";

export async function GET(
  _request: Request,
  context: { params: Promise<{ reportId: string }> },
) {
  const { reportId } = await context.params;
  const actor = await getActor();
  const report = await requirePrisma().meetingReport.findUnique({ where: { id: reportId } });
  if (!report?.fileUrl || !canAccessLevel(actor, report.confidentialityLevel) || !isStoredFile(report.fileUrl)) {
    return new Response("Introuvable", { status: 404 });
  }
  if (!isBlobConfigured()) {
    return new Response("Dépôt indisponible", { status: 503 });
  }

  const file = await get(report.fileUrl, { access: "private" });
  if (!file || file.statusCode !== 200 || !file.stream) {
    return new Response("Introuvable", { status: 404 });
  }

  const filename = report.title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "proces-verbal";
  return new Response(file.stream, {
    headers: {
      "Content-Type": report.mimeType || file.blob.contentType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
