export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const FILE_MAX_BYTES = 25 * 1024 * 1024;

export type HeritageFileKind = "document" | "audio" | "video" | "report" | "editorial";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DOCUMENT_TYPES = ["application/pdf", ...IMAGE_TYPES];
const AUDIO_TYPES = ["audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg", "audio/webm"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];

export const FILE_RULES: Record<
  HeritageFileKind,
  { max: number; types: string[]; accept: string; hint: string }
> = {
  document: {
    max: FILE_MAX_BYTES,
    types: DOCUMENT_TYPES,
    accept: ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp",
    hint: "PDF jusqu'à 25 Mo, ou photo JPEG, PNG ou WebP jusqu'à 10 Mo.",
  },
  report: {
    max: FILE_MAX_BYTES,
    types: DOCUMENT_TYPES,
    accept: ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp",
    hint: "PDF jusqu'à 25 Mo, ou photo JPEG, PNG ou WebP jusqu'à 10 Mo.",
  },
  audio: {
    max: FILE_MAX_BYTES,
    types: AUDIO_TYPES,
    accept: "audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,.mp3,.m4a,.wav,.ogg,.weba",
    hint: "Audio MP3, M4A, WAV, OGG ou WebM, jusqu'à 25 Mo.",
  },
  video: {
    max: FILE_MAX_BYTES,
    types: VIDEO_TYPES,
    accept: "video/mp4,video/webm,.mp4,.webm",
    hint: "Vidéo MP4 ou WebM, jusqu'à 25 Mo.",
  },
  editorial: {
    max: IMAGE_MAX_BYTES,
    types: IMAGE_TYPES,
    accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp",
    hint: "Photo JPEG, PNG ou WebP jusqu'à 10 Mo.",
  },
};

export function parseFileKind(value: string | null): HeritageFileKind | null {
  if (value === "document" || value === "audio" || value === "video" || value === "report" || value === "editorial") return value;
  return null;
}

export function safeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "fichier";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
  return cleaned.slice(0, 80) || "fichier";
}

export function isStoredFile(url: string | null | undefined): url is string {
  return Boolean(url?.startsWith("heritage/") && !url.includes(".."));
}

export function ownedStoredFile(userId: string, url: string): boolean {
  return url.startsWith(`heritage/${userId}/`) && !url.includes("..");
}

export function localFileError(file: File, kind: HeritageFileKind): string | null {
  const rule = FILE_RULES[kind];
  if (!rule.types.includes(file.type)) return "Ce type de fichier n'est pas accepté.";
  const max = file.type.startsWith("image/") ? IMAGE_MAX_BYTES : rule.max;
  if (file.size > max) {
    const mega = Math.round(max / (1024 * 1024));
    return `Ce fichier dépasse ${mega} Mo.`;
  }
  return null;
}

export function resolveSubmittedFile(input: {
  userId: string;
  path: string;
  mime: string;
  size: number;
  external: string;
}): { error: string } | { url: string | null; mimeType?: string; byteSize?: number } {
  if (input.path) {
    if (!ownedStoredFile(input.userId, input.path)) return { error: "Ce fichier ne vous appartient pas." };
    if (!input.mime || !Number.isInteger(input.size) || input.size < 1 || input.size > FILE_MAX_BYTES) {
      return { error: "Le fichier envoyé est incomplet." };
    }
    if (input.mime.startsWith("image/") && input.size > IMAGE_MAX_BYTES) return { error: "La photo dépasse 10 Mo." };
    return { url: input.path, mimeType: input.mime, byteSize: input.size };
  }
  if (!input.external) return { url: null };
  if (!input.external.startsWith("https://") || !URL.canParse(input.external)) {
    return { error: "L'adresse doit être une URL complète." };
  }
  return { url: input.external };
}

export function fileHref(url: string | null | undefined, target: { mediaId?: string; reportId?: string }): string | null {
  if (!url) return null;
  if (url.startsWith("https://")) return url;
  if (isStoredFile(url) && target.mediaId) return `/api/heritage/media/${target.mediaId}`;
  if (isStoredFile(url) && target.reportId) return `/api/heritage/pv/${target.reportId}`;
  return null;
}
