import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddCashLineForm, OpenCashReportForm } from "@/components/family/cash-report-forms";
import { CashStatement } from "@/components/family/cash-statement";
import { AccessDenied } from "@/components/family/access-denied";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth";
import { canManageFinance } from "@/lib/authorization";
import { previousClosingBalance } from "@/lib/family/cash";
import { getMeetingForCash } from "@/lib/family/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Rapport de caisse" };

export default async function MeetingCashPage({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const actor = await getActor();
  if (!canManageFinance(actor)) {
    return (
      <AccessDenied
        title="Rapport de caisse"
        description="Le détail de la caisse d'une réunion est réservé aux membres C3."
      />
    );
  }

  const { meetingId } = await params;
  const { value: meeting, unavailable } = await loadGenealogy(() => getMeetingForCash(actor, meetingId), null);
  if (unavailable) return <DatabaseUnavailable />;
  if (!meeting) notFound();

  const suggestedOpening = meeting.cashReport
    ? 0
    : await previousClosingBalance(meeting.startsAt, meeting.id);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline">
          <Link href="/espace/reunions">Retour aux réunions</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/espace/caisse">Caisse</Link>
        </Button>
      </div>
      {meeting.cashReport ? (
        <>
          <CashStatement
            reference={meeting.cashReport.reference}
            meetingTitle={meeting.title}
            meetingDate={meeting.startsAt}
            openingBalance={meeting.cashReport.openingBalance}
            currency={meeting.cashReport.currency}
            notes={meeting.cashReport.notes}
            lines={meeting.cashReport.lines}
          />
          <AddCashLineForm reportId={meeting.cashReport.id} />
        </>
      ) : (
        <OpenCashReportForm meetingId={meeting.id} suggestedOpening={suggestedOpening} />
      )}
    </div>
  );
}
