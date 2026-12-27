import type { MediaKind } from "@prisma/client";

export function mediaKindLabel(kind: MediaKind): string {
  switch (kind) {
    case "PHOTO":
      return "Photographie";
    case "AUDIO":
      return "Audio";
    case "VIDEO":
      return "Vidéo";
    case "DOCUMENT":
      return "Document";
    default:
      return "Autre média";
  }
}

export function auditActionLabelV3(action: string): string {
  switch (action) {
    case "CREATE":
      return "Création";
    case "SUBMIT":
      return "Soumission";
    case "PUBLISH":
      return "Publication";
    case "VOTE":
      return "Vote";
    case "APPROVED":
      return "Approbation";
    case "REJECTED":
      return "Rejet";
    case "REVISION":
      return "Révision";
    case "PERSON_CREATED":
      return "Fiche créée";
    case "PERSON_UPDATED":
      return "Fiche modifiée";
    case "PERSON_CHANGE_SUBMITTED":
      return "Modification de fiche soumise";
    case "PERSON_VALIDATED_ONCE":
      return "Première validation de fiche";
    case "PERSON_CHANGE_REJECTED":
      return "Modification de fiche rejetée";
    case "PERSON_CHANGE_REVISION":
      return "Révision de fiche demandée";
    case "SPOUSE_LINKED":
      return "Conjoint rattaché";
    case "USER_UPDATED":
      return "Compte mis à jour";
    default:
      return action;
  }
}

export function searchKindLabel(kind: string): string {
  switch (kind) {
    case "personne":
      return "Personne";
    case "branche":
      return "Branche";
    case "source":
      return "Source";
    case "temoignage":
      return "Témoignage";
    case "document":
      return "Document";
    case "evenement":
      return "Événement";
    case "reunion":
      return "Réunion";
    default:
      return kind;
  }
}
