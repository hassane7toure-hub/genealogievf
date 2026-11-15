import type { Metadata } from "next";
import Link from "next/link";
import { AccessDenied } from "@/components/family/access-denied";
import { MeetingForm } from "@/components/family/family-forms";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canAccessFamilyLife, canManageFinance, canWriteFamilyLife } from "@/lib/authorization";
import { listCashReports, listMeetings } from "@/lib/family/queries";
import { formatFamilyDate, meetingStatusLabel } from "@/lib/family/labels";
import { StoredFile } from "@/components/heritage/stored-file";
import { fileHref } from "@/lib/heritage/files";
import { listMeetingReports } from "@/lib/heritage/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Réunions" };

export default async function MeetingsPage() {
  const actor = await getActor();
  if (!canAccessFamilyLife(actor)) {
    return <AccessDenied title="Réunions" description="Réservées aux membres reconnus de la Grande Famille (C1)." />;
  }

  const committee = canManageFinance(actor);
  const { value, unavailable } = await loadGenealogy(async () => {
    const [meetings, reports, cashReports] = await Promise.all([
      listMeetings(actor),
      listMeetingReports(actor),
      committee ? listCashReports(actor) : Promise.resolve([]),
    ]);
    return { meetings, reports, cashReports };
  }, { meetings: [], reports: [], cashReports: [] });
  const meetings = value.meetings;
  const reportedMeetings = new Set(value.cashReports.map((report) => report.meetingId));

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-3xl leading-tight sm:text-4xl">Réunions</h1>
        <p className="mt-2 text-muted-foreground">
          Convocations de la Grande Famille. Les procès-verbaux sont enregistrés en base, référencés et lisibles avec l&apos;accès C1.
        </p>
      </div>
      {unavailable ? <DatabaseUnavailable /> : null}
      {canWriteFamilyLife(actor) ? <MeetingForm /> : null}
      {!unavailable && meetings.length === 0 ? (
        <EmptyState title="Aucune réunion" description="La prochaine assemblée sera publiée ici." />
      ) : (
        <div className="grid gap-4">
          {meetings.map((meeting) => (
            <Card key={meeting.id}>
              <CardHeader>
                <CardTitle>{meeting.title}</CardTitle>
                <CardDescription>
                  {formatFamilyDate(meeting.startsAt)} · {meetingStatusLabel(meeting.status)}
                  {meeting.location ? ` · ${meeting.location}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {meeting.agenda ? <p className="whitespace-pre-wrap text-sm">{meeting.agenda}</p> : null}
                {committee ? (
                  <Button asChild variant="outline" className="w-fit">
                    <Link href={`/espace/caisse/${meeting.id}`}>
                      {reportedMeetings.has(meeting.id) ? "Consulter le rapport de caisse" : "Établir le rapport de caisse"}
                    </Link>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <section className="grid gap-4">
        <h2 className="font-heading text-2xl">Procès-verbaux</h2>
        {!unavailable && value.reports.length === 0 ? (
          <EmptyState title="Aucun procès-verbal" description="Le texte d'un procès-verbal publié ici est conservé en base et réservé aux membres C1." />
        ) : (
          value.reports.map((report) => (
            <Card key={report.id}>
              <CardHeader>
                <CardTitle>{report.title}</CardTitle>
                <CardDescription>
                  {report.reference ?? "Référence en cours"} · {formatFamilyDate(report.meetingDate)} · Accès C1
                  {report.meeting ? ` · ${report.meeting.title}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <p className="whitespace-pre-wrap">{report.decision}</p>
                <p className="text-muted-foreground">Présents : {report.membersText}</p>
                {report.signatureNote ? <p className="text-muted-foreground">{report.signatureNote}</p> : null}
                <StoredFile href={fileHref(report.fileUrl, { reportId: report.id })} mime={report.mimeType} label="Ouvrir le fichier joint" />
              </CardContent>
            </Card>
          ))
        )}
      </section>
    </div>
  );
}
