import { getActor } from "@/lib/auth";
import { canAccessFamilyLife, canManageCommittee } from "@/lib/authorization";
import { isDatabaseConfigured } from "@/lib/env";
import { toCsv } from "@/lib/v3/csv";
import { exportAuditRows, exportHeritageRows, exportPeopleRows } from "@/lib/v3/queries";

export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor.isAuthenticated || !actor.user) {
    return new Response("Connexion requise", { status: 401 });
  }
  if (!canAccessFamilyLife(actor)) {
    return new Response("Introuvable", { status: 404 });
  }
  if (!isDatabaseConfigured()) {
    return new Response("Base indisponible", { status: 503 });
  }

  const jeu = new URL(request.url).searchParams.get("jeu") ?? "personnes";
  let filename = "toure-personnes.csv";
  let body = "";

  if (jeu === "heritage") {
    filename = "toure-heritage.csv";
    body = toCsv(
      ["Type", "Identifiant", "Titre", "Confidentialité", "Validation", "Confiance", "Auteur ou témoin"],
      await exportHeritageRows(actor),
    );
  } else if (jeu === "audit") {
    if (!canManageCommittee(actor)) {
      return new Response("Introuvable", { status: 404 });
    }
    filename = "toure-audit.csv";
    body = toCsv(["Date", "Compte", "Action", "Entité", "Identifiant"], await exportAuditRows(actor));
  } else if (jeu === "personnes") {
    body = toCsv(
      [
        "Identifiant",
        "Prénom",
        "Nom",
        "Autres noms",
        "Sexe",
        "Naissance",
        "Lieu de naissance",
        "Décès",
        "Lieu de décès",
        "Résidence",
        "Profession",
        "Branche",
        "Confidentialité",
        "Validation",
        "Confiance",
      ],
      await exportPeopleRows(actor),
    );
  } else {
    return new Response("Jeu inconnu", { status: 400 });
  }

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
