import type { Metadata } from "next";
import { AccountForm } from "@/components/admin/account-form";
import { AccessDenied } from "@/components/family/access-denied";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { listAccounts } from "@/lib/admin/queries";
import { getActor } from "@/lib/auth";
import { canAdminister } from "@/lib/authorization";
import { personDisplayName } from "@/lib/genealogy/format";
import { listVisiblePeople } from "@/lib/genealogy/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = {
  title: "Administration",
};

export default async function AdministrationPage() {
  const actor = await getActor();
  if (!canAdminister(actor)) {
    return (
      <AccessDenied
        title="Administration réservée"
        description="Seule l'administration peut modifier un rôle, un statut généalogique ou le lien entre un compte et une fiche."
      />
    );
  }

  const { value, unavailable } = await loadGenealogy(async () => {
    const [accounts, people] = await Promise.all([
      listAccounts(actor),
      listVisiblePeople(actor),
    ]);
    return { accounts, people };
  }, { accounts: [], people: [] });

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">MVP 4</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Administration</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Promouvoir un profil, ou rattacher un compte à une fiche. La correction d&apos;une personne se fait depuis sa fiche, avec « Modifier la fiche ».
        </p>
      </div>
      {unavailable ? (
        <DatabaseUnavailable />
      ) : (
        <AccountForm
          accounts={value.accounts}
          people={value.people.map((person) => ({ id: person.id, name: personDisplayName(person) }))}
        />
      )}
    </div>
  );
}
