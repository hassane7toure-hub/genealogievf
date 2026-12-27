"use client";

import { useActionState, useState } from "react";
import type { AppRole, GenealogicalStatus } from "@prisma/client";
import { AlertTriangle } from "lucide-react";
import { updateAccountAction, type AccountFormState } from "@/lib/admin/actions";
import { genealogicalStatusLabel, roleLabel } from "@/lib/authorization";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type AccountOption = {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  role: AppRole;
  genealogicalStatus: GenealogicalStatus;
  personId: string | null;
};

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function accountLabel(account: AccountOption) {
  const name = [account.firstName, account.lastName].filter(Boolean).join(" ");
  return name ? `${name} · ${account.email ?? "sans e-mail"}` : (account.email ?? "Compte sans e-mail");
}

export function AccountForm({
  accounts,
  people,
}: {
  accounts: AccountOption[];
  people: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState<AccountFormState, FormData>(updateAccountAction, null);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const account = accounts.find((item) => item.id === accountId) ?? accounts[0];

  if (!account) {
    return <p className="text-sm text-muted-foreground">Aucun compte n&apos;est encore synchronisé. Une personne doit se connecter une première fois.</p>;
  }

  return (
    <form action={formAction} className="grid gap-5">
      {state?.error ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Enregistrement impossible</AlertTitle>
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      {state?.saved ? (
        <Alert>
          <AlertTitle>Compte mis à jour</AlertTitle>
          <AlertDescription>Le rôle, le statut et le rattachement sont enregistrés. La personne doit recharger l&apos;espace famille pour voir le changement.</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor="userId">Compte</Label>
        <select
          id="userId"
          name="userId"
          className={selectClass}
          value={account.id}
          onChange={(event) => setAccountId(event.target.value)}
        >
          {accounts.map((item) => (
            <option key={item.id} value={item.id}>
              {accountLabel(item)}
            </option>
          ))}
        </select>
      </div>

      <div key={account.id} className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="role">Rôle</Label>
          <select id="role" name="role" className={selectClass} defaultValue={account.role}>
            {(["GUEST", "EDITOR", "FAMILY_MEMBER", "COMMITTEE_MEMBER", "ADMIN"] as const).map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="genealogicalStatus">Statut généalogique</Label>
          <select id="genealogicalStatus" name="genealogicalStatus" className={selectClass} defaultValue={account.genealogicalStatus}>
            {(["UNLINKED", "FAMILY_MEMBER", "DIRECT_DESCENDANT"] as const).map((status) => (
              <option key={status} value={status}>
                {genealogicalStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="personId">Fiche liée</Label>
          <select id="personId" name="personId" className={selectClass} defaultValue={account.personId ?? ""}>
            <option value="">Non rattachée</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Enregistrement..." : "Enregistrer le compte"}
      </Button>
    </form>
  );
}
