import { del, head } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getActor } from "@/lib/auth";
import { canEditPublicContent, canManageCommittee, canWriteGenealogy } from "@/lib/authorization";
import { isBlobConfigured } from "@/lib/env";
import { FILE_RULES, IMAGE_MAX_BYTES, parseFileKind } from "@/lib/heritage/files";

export async function POST(request: Request) {
  if (!isBlobConfigured()) {
    return Response.json({ error: "Le dépôt de fichiers n'est pas configuré." }, { status: 503 });
  }

  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const actor = await getActor();
        const kind = parseFileKind(clientPayload);
        if (!kind || !actor.user) {
          throw new Error("Envoi refusé.");
        }
        const allowed =
          kind === "report"
            ? canManageCommittee(actor)
            : kind === "editorial"
              ? canEditPublicContent(actor)
              : canWriteGenealogy(actor);
        if (!allowed) throw new Error("Envoi refusé.");
        const prefix = `heritage/${actor.user.id}/${kind}/`;
        if (!pathname.startsWith(prefix) || pathname.includes("..")) {
          throw new Error("Chemin refusé.");
        }
        const rule = FILE_RULES[kind];
        return {
          allowedContentTypes: rule.types,
          maximumSizeInBytes: rule.max,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async ({ blob }) => {
        const meta = await head(blob.url);
        if (meta.contentType.startsWith("image/") && meta.size > IMAGE_MAX_BYTES) {
          await del(blob.url);
          throw new Error("La photo dépasse 10 Mo.");
        }
      },
    });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Envoi impossible.";
    return Response.json({ error: message }, { status: 400 });
  }
}
