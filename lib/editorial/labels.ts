import type { AdvertisementStatus, PublicationStatus } from "@prisma/client";

export function publicationStatusLabel(status: PublicationStatus): string {
  switch (status) {
    case "DRAFT":
      return "Brouillon";
    case "PUBLISHED":
      return "Publié";
    case "WITHDRAWN":
      return "Retiré";
  }
}

export function advertisementStatusLabel(status: AdvertisementStatus): string {
  switch (status) {
    case "DRAFT":
      return "Brouillon";
    case "PENDING":
      return "En attente de validation";
    case "APPROVED":
      return "Validée";
    case "REJECTED":
      return "Refusée";
    case "WITHDRAWN":
      return "Retirée";
  }
}

export function editorialImageHref(kind: "actualite" | "evenement" | "annonce", id: string, url: string | null | undefined) {
  if (!url) return null;
  if (url.startsWith("https://")) return url;
  if (url.startsWith("heritage/") && !url.includes("..")) return `/api/redaction/image/${kind}/${id}`;
  return null;
}
