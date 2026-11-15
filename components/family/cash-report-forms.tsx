"use client";

import { useActionState } from "react";
import { AlertTriangle } from "lucide-react";
import { addCashLineAction, createCashReportAction, type FamilyFormState } from "@/lib/family/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function FormError({ state }: { state: FamilyFormState }) {
  if (!state?.error) return null;
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>Enregistrement impossible</AlertTitle>
      <AlertDescription>{state.error}</AlertDescription>
    </Alert>
  );
}

const selectClass = "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

export function OpenCashReportForm({
  meetingId,
  suggestedOpening,
}: {
  meetingId: string;
  suggestedOpening: number;
}) {
  const [state, action, pending] = useActionState<FamilyFormState, FormData>(createCashReportAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl">Ouvrir le rapport de cette réunion</h2>
      <p className="text-sm text-muted-foreground">
        Le solde de la veille, les entrées et les dépenses sont enregistrés en base. Seuls les membres C3 peuvent les consulter.
      </p>
      <FormError state={state} />
      <input type="hidden" name="meetingId" value={meetingId} />
      <div className="grid gap-2">
        <Label htmlFor="openingBalance">Solde de la veille (GNF)</Label>
        <Input
          id="openingBalance"
          name="openingBalance"
          inputMode="decimal"
          required
          defaultValue={String(suggestedOpening)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="notes">Observation</Label>
        <Textarea id="notes" name="notes" rows={3} />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le rapport"}</Button>
    </form>
  );
}

export function AddCashLineForm({ reportId }: { reportId: string }) {
  const [state, action, pending] = useActionState<FamilyFormState, FormData>(addCashLineAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl">Ajouter une écriture</h2>
      <FormError state={state} />
      <input type="hidden" name="reportId" value={reportId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="kind">Nature</Label>
          <select id="kind" name="kind" className={selectClass} defaultValue="INCOME">
            <option value="INCOME">Entrée</option>
            <option value="EXPENSE">Dépense</option>
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="occurredAt">Date</Label>
          <Input id="occurredAt" name="occurredAt" type="date" required />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="label">Libellé</Label>
        <Input id="label" name="label" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="amount">Montant (GNF)</Label>
        <Input id="amount" name="amount" inputMode="decimal" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="detail">Précision</Label>
        <Input id="detail" name="detail" />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Ajouter au rapport"}</Button>
    </form>
  );
}
