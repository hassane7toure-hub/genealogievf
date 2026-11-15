import type { Metadata } from "next";
import { AccessDenied } from "@/components/family/access-denied";
import {
  CommentForm,
  DecisionForm,
  MeetingReportForm,
  PublishHeritageButton,
} from "@/components/heritage/heritage-forms";
import { HeritageSubnav } from "@/components/heritage/heritage-subnav";
import { StoredFile } from "@/components/heritage/stored-file";
import { DatabaseUnavailable } from "@/components/heritage/database-unavailable";
import { EmptyState } from "@/components/heritage/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth";
import { canAccessFamilyLife, canManageCommittee, confidentialityLabel } from "@/lib/authorization";
import { formatFamilyDate } from "@/lib/family/labels";
import { listMeetings } from "@/lib/family/queries";
import { fileHref } from "@/lib/heritage/files";
import { ChangeList } from "@/components/genealogy/person-revision";
import { PERSON_APPROVALS_REQUIRED, diffSnapshots, readPersonProposal } from "@/lib/genealogy/proposal";
import { decisionKindLabel, heritageTargetLabel, validationStatusLabel } from "@/lib/heritage/labels";
import { listMeetingReports, listValidationRequests } from "@/lib/heritage/queries";
import { loadGenealogy } from "@/lib/genealogy/safe";

export const metadata: Metadata = { title: "Validation" };

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(date);
}

export default async function ValidationPage() {
  const actor = await getActor();
  if (!canAccessFamilyLife(actor)) {
    return <AccessDenied title="Validation" description="Le suivi des pièces soumises est réservé aux membres reconnus de la Grande Famille (C1)." />;
  }

  const committee = canManageCommittee(actor);
  const { value, unavailable } = await loadGenealogy(async () => {
    const [requests, reports, meetings] = await Promise.all([
      listValidationRequests(actor),
      listMeetingReports(actor),
      listMeetings(actor),
    ]);
    return { requests, reports, meetings };
  }, { requests: [], reports: [], meetings: [] });

  const openCount = value.requests.filter((request) => request.status === "SUBMITTED" || request.status === "UNDER_REVIEW").length;

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Comité de validation</p>
        <h1 className="mt-2 font-heading text-3xl leading-tight sm:text-4xl">Validation</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {openCount} demande{openCount > 1 ? "s" : ""} en attente. L&apos;approbation d&apos;une pièce exige un procès-verbal. Une fiche personne n&apos;est modifiée qu&apos;après deux validations de membres C3 distincts de l&apos;auteur. La publication publique n&apos;est possible qu&apos;au niveau C0, après approbation.
        </p>
      </div>
      <HeritageSubnav />
      {unavailable ? <DatabaseUnavailable /> : null}
      {committee && actor.user ? (
        <MeetingReportForm
          ownerId={actor.user.id}
          meetings={value.meetings.map((meeting) => ({
            id: meeting.id,
            label: `${meeting.title} · ${formatFamilyDate(meeting.startsAt)}`,
          }))}
        />
      ) : null}

      {value.reports.length > 0 ? (
        <div className="grid gap-4">
          <h2 className="font-heading text-2xl">Procès-verbaux</h2>
          {value.reports.map((report) => (
            <Card key={report.id}>
              <CardHeader>
                <CardTitle>{report.title}</CardTitle>
                <CardDescription>
                  {report.reference ?? "Référence en cours"} · {formatDate(report.meetingDate)} · {confidentialityLabel(report.confidentialityLevel)}
                  {report.meeting ? ` · ${report.meeting.title}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <p className="whitespace-pre-wrap">{report.decision}</p>
                <p className="text-muted-foreground">Présents : {report.membersText}</p>
                {report.signatureNote ? <p className="text-muted-foreground">{report.signatureNote}</p> : null}
                <StoredFile href={fileHref(report.fileUrl, { reportId: report.id })} mime={report.mimeType} label="Ouvrir le procès-verbal" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {!unavailable && value.requests.length === 0 ? (
        <EmptyState title="Aucune demande" description="Les brouillons soumis depuis les sources, témoignages, documents et fiches apparaissent ici." />
      ) : (
        <div className="grid gap-4">
          {value.requests.map((request) => {
            const pending = request.status === "SUBMITTED" || request.status === "UNDER_REVIEW";
            const personProposal = request.target === "PERSON" ? readPersonProposal(request.proposedChange) : null;
            const approvals = request.decisions.filter((decision) => decision.kind === "APPROVED").length;
            const authorId = request.submittedByUserId;
            const alreadyDecided = request.decisions.some((decision) => decision.decidedByUserId === actor.user?.id);
            const isAuthor = Boolean(actor.user && authorId === actor.user.id);
            return (
              <Card key={request.id}>
                <CardHeader>
                  <CardTitle>{request.targetTitle}</CardTitle>
                  <CardDescription>
                    {heritageTargetLabel(request.target)} · {validationStatusLabel(request.status)} · {confidentialityLabel(request.targetLevel)}
                    {request.submittedBy ? ` · ${[request.submittedBy.firstName, request.submittedBy.lastName].filter(Boolean).join(" ") || "Membre"}` : ""}
                    {request.target === "PERSON" ? ` · double validation ${approvals}/${PERSON_APPROVALS_REQUIRED}` : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 text-sm">
                  {personProposal ? <ChangeList changes={diffSnapshots(personProposal.previous, personProposal.next)} /> : null}
                  {request.comments.map((comment) => (
                    <p key={comment.id} className="whitespace-pre-wrap rounded-lg bg-muted px-3 py-2">
                      {comment.body}
                    </p>
                  ))}
                  {request.decisions.map((decision) => (
                    <p key={decision.id} className="text-muted-foreground">
                      {[decision.decidedBy?.firstName, decision.decidedBy?.lastName].filter(Boolean).join(" ") || "Membre"}
                      {" · "}
                      {decisionKindLabel(decision.kind)}
                      {decision.meetingReport
                        ? ` — PV : ${decision.meetingReport.reference ? `${decision.meetingReport.reference} — ` : ""}${decision.meetingReport.title}`
                        : ""}
                      {decision.notes ? ` — ${decision.notes}` : ""}
                    </p>
                  ))}
                  {committee && pending && request.target === "PERSON" && isAuthor ? (
                    <p className="text-muted-foreground">Vous avez soumis cette fiche. Un autre membre habilité C3 doit la valider.</p>
                  ) : null}
                  {committee && pending && request.target === "PERSON" && alreadyDecided && !isAuthor ? (
                    <p className="text-muted-foreground">Vous avez déjà statué. Une seconde validation, par un autre membre C3, est encore nécessaire.</p>
                  ) : null}
                  {committee && pending && !(request.target === "PERSON" && (isAuthor || alreadyDecided)) ? (
                    <>
                      <DecisionForm
                        requestId={request.id}
                        reports={value.reports.map((report) => ({
                          id: report.id,
                          title: report.reference ? `${report.reference} — ${report.title}` : report.title,
                        }))}
                      />
                      <CommentForm requestId={request.id} />
                    </>
                  ) : null}
                  {committee && request.status === "APPROVED" && request.targetLevel === "C0" && request.target !== "PERSON" ? (
                    <PublishHeritageButton target={request.target} targetId={request.targetId} />
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
