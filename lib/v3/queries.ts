import type { ConfidentialityLevel, MediaKind, Prisma } from "@prisma/client";
import { canAccessFamilyLife, canAccessLevel, canManageCommittee, canManageFinance, type Actor } from "@/lib/authorization";
import { requirePrisma } from "@/lib/db";
import { formatFlexibleDate, personDisplayName } from "@/lib/genealogy/format";
import { fileHref } from "@/lib/heritage/files";
import { eventKindLabel } from "@/lib/family/labels";

function allowedLevels(actor: Actor): ConfidentialityLevel[] {
  const allowed: ConfidentialityLevel[] = ["C0"];
  if (canAccessLevel(actor, "C1")) allowed.push("C1");
  if (canAccessLevel(actor, "C2")) allowed.push("C2");
  if (canAccessLevel(actor, "C3")) allowed.push("C3");
  return allowed;
}

function visibleWhere(actor: Actor) {
  return { confidentialityLevel: { in: allowedLevels(actor) } };
}

function contains(query: string): Prisma.StringFilter {
  return { contains: query, mode: "insensitive" };
}

export type TimelineEntry = {
  id: string;
  sortAt: number | null;
  dateLabel: string;
  title: string;
  detail: string;
  href: string | null;
  kind: string;
};

export type PlaceGroup = {
  key: string;
  name: string;
  people: { id: string; label: string; role: string; href: string }[];
  notes: { label: string; href: string | null }[];
};

export type SearchHit = {
  kind: string;
  id: string;
  title: string;
  detail: string;
  href: string;
};

export type CountRow = { label: string; count: number };

export async function listTimeline(actor: Actor, scope: "public" | "family"): Promise<TimelineEntry[]> {
  const prisma = requirePrisma();
  const publicOnly = scope === "public";
  const personWhere = publicOnly ? { confidentialityLevel: "C0" as const } : visibleWhere(actor);
  const heritageWhere = publicOnly
    ? { confidentialityLevel: "C0" as const, validationStatus: "PUBLISHED" as const }
    : visibleWhere(actor);

  const [people, testimonies, documents, events, meetings] = await Promise.all([
    prisma.person.findMany({
      where: personWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        otherNames: true,
        birthDate: true,
        birthDateText: true,
        birthPlace: true,
        deathDate: true,
        deathDateText: true,
        deathPlace: true,
      },
    }),
    prisma.oralTestimony.findMany({
      where: heritageWhere,
      select: { id: true, title: true, speakerName: true, recordedAt: true, historicalPeriod: true, location: true },
    }),
    prisma.historicalDocument.findMany({
      where: heritageWhere,
      select: { id: true, title: true, dateText: true, historicalPeriod: true, archiveLocation: true },
    }),
    publicOnly
      ? prisma.familyEvent.findMany({
          where: { confidentialityLevel: "C0" },
          select: { id: true, title: true, startsAt: true, location: true, kind: true },
        })
      : canAccessFamilyLife(actor)
        ? prisma.familyEvent.findMany({
            where: visibleWhere(actor),
            select: { id: true, title: true, startsAt: true, location: true, kind: true },
          })
        : Promise.resolve([]),
    !publicOnly && canAccessFamilyLife(actor)
      ? prisma.meeting.findMany({
          where: visibleWhere(actor),
          select: { id: true, title: true, startsAt: true, location: true },
        })
      : Promise.resolve([]),
  ]);

  const personHref = (id: string) => (publicOnly ? `/genealogie/${id}` : `/espace/personnes/${id}`);
  const entries: TimelineEntry[] = [];

  for (const person of people) {
    const name = personDisplayName(person);
    const birth = formatFlexibleDate(person.birthDate, person.birthDateText);
    if (birth) {
      entries.push({
        id: `birth-${person.id}`,
        sortAt: person.birthDate?.getTime() ?? null,
        dateLabel: birth,
        title: `Naissance de ${name}`,
        detail: person.birthPlace?.trim() || "Lieu de naissance non documenté",
        href: personHref(person.id),
        kind: "Naissance",
      });
    }
    const death = formatFlexibleDate(person.deathDate, person.deathDateText);
    if (death) {
      entries.push({
        id: `death-${person.id}`,
        sortAt: person.deathDate?.getTime() ?? null,
        dateLabel: death,
        title: `Décès de ${name}`,
        detail: person.deathPlace?.trim() || "Lieu de décès non documenté",
        href: personHref(person.id),
        kind: "Décès",
      });
    }
  }

  for (const testimony of testimonies) {
    entries.push({
      id: `testimony-${testimony.id}`,
      sortAt: testimony.recordedAt?.getTime() ?? null,
      dateLabel: testimony.recordedAt
        ? formatFlexibleDate(testimony.recordedAt, null) ?? "Date non chiffrée"
        : testimony.historicalPeriod?.trim() || "Date non chiffrée",
      title: testimony.title,
      detail: `Témoignage de ${testimony.speakerName}${testimony.location ? ` · ${testimony.location}` : ""}. Ce récit reste un témoignage.`,
      href: publicOnly ? "/histoire" : "/espace/heritage/temoignages",
      kind: "Témoignage",
    });
  }

  for (const document of documents) {
    entries.push({
      id: `document-${document.id}`,
      sortAt: null,
      dateLabel: document.dateText?.trim() || document.historicalPeriod?.trim() || "Date non chiffrée",
      title: document.title,
      detail: document.archiveLocation?.trim() || "Document historique",
      href: publicOnly ? "/histoire" : "/espace/heritage/documents",
      kind: "Document",
    });
  }

  for (const event of events) {
    entries.push({
      id: `event-${event.id}`,
      sortAt: event.startsAt.getTime(),
      dateLabel: formatFlexibleDate(event.startsAt, null) ?? "",
      title: event.title,
      detail: `${eventKindLabel(event.kind)}${event.location ? ` · ${event.location}` : ""}`,
      href: publicOnly ? null : "/espace/evenements",
      kind: "Événement",
    });
  }

  for (const meeting of meetings) {
    entries.push({
      id: `meeting-${meeting.id}`,
      sortAt: meeting.startsAt.getTime(),
      dateLabel: formatFlexibleDate(meeting.startsAt, null) ?? "",
      title: meeting.title,
      detail: meeting.location?.trim() || "Réunion familiale",
      href: "/espace/reunions",
      kind: "Réunion",
    });
  }

  return entries.sort((left, right) => {
    if (left.sortAt == null && right.sortAt == null) return left.title.localeCompare(right.title, "fr");
    if (left.sortAt == null) return 1;
    if (right.sortAt == null) return -1;
    return left.sortAt - right.sortAt;
  });
}

function placeKey(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");
}

export async function listPlaces(actor: Actor, scope: "public" | "family"): Promise<PlaceGroup[]> {
  const prisma = requirePrisma();
  const publicOnly = scope === "public";
  const personWhere = publicOnly ? { confidentialityLevel: "C0" as const } : visibleWhere(actor);
  const heritageWhere = publicOnly
    ? { confidentialityLevel: "C0" as const, validationStatus: "PUBLISHED" as const }
    : visibleWhere(actor);

  const [people, testimonies, documents, events] = await Promise.all([
    prisma.person.findMany({
      where: personWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        otherNames: true,
        birthPlace: true,
        deathPlace: true,
        cityOfResidence: true,
      },
    }),
    prisma.oralTestimony.findMany({
      where: heritageWhere,
      select: { id: true, title: true, location: true },
    }),
    prisma.historicalDocument.findMany({
      where: heritageWhere,
      select: { id: true, title: true, archiveLocation: true },
    }),
    publicOnly
      ? prisma.familyEvent.findMany({ where: { confidentialityLevel: "C0" }, select: { title: true, location: true } })
      : canAccessFamilyLife(actor)
        ? prisma.familyEvent.findMany({ where: visibleWhere(actor), select: { title: true, location: true } })
        : Promise.resolve([]),
  ]);

  const groups = new Map<string, PlaceGroup>();

  function groupFor(raw: string | null | undefined) {
    const name = raw?.trim().replace(/\s+/g, " ");
    if (!name) return null;
    const key = placeKey(name);
    const existing = groups.get(key);
    if (existing) return existing;
    const created: PlaceGroup = { key, name, people: [], notes: [] };
    groups.set(key, created);
    return created;
  }

  const personHref = (id: string) => (publicOnly ? `/genealogie/${id}` : `/espace/personnes/${id}`);

  for (const person of people) {
    const label = personDisplayName(person);
    const roles: Array<[string | null, string]> = [
      [person.birthPlace, "Naissance"],
      [person.deathPlace, "Décès"],
      [person.cityOfResidence, "Résidence"],
    ];
    for (const [place, role] of roles) {
      const group = groupFor(place);
      if (!group) continue;
      if (!group.people.some((item) => item.id === person.id && item.role === role)) {
        group.people.push({ id: person.id, label, role, href: personHref(person.id) });
      }
    }
  }

  for (const testimony of testimonies) {
    const group = groupFor(testimony.location);
    if (group) {
      group.notes.push({
        label: `Témoignage : ${testimony.title}`,
        href: publicOnly ? "/histoire" : "/espace/heritage/temoignages",
      });
    }
  }

  for (const document of documents) {
    const group = groupFor(document.archiveLocation);
    if (group) {
      group.notes.push({
        label: `Document : ${document.title}`,
        href: publicOnly ? "/histoire" : "/espace/heritage/documents",
      });
    }
  }

  for (const event of events) {
    const group = groupFor(event.location);
    if (group) {
      group.notes.push({
        label: `Événement : ${event.title}`,
        href: publicOnly ? null : "/espace/evenements",
      });
    }
  }

  return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name, "fr"));
}

export async function searchHeritage(actor: Actor, query: string, scope: "public" | "family"): Promise<SearchHit[]> {
  const needle = query.trim();
  if (!needle) return [];

  const prisma = requirePrisma();
  const publicOnly = scope === "public";
  const personWhere = publicOnly ? { confidentialityLevel: "C0" as const } : visibleWhere(actor);
  const heritageWhere = publicOnly
    ? { confidentialityLevel: "C0" as const, validationStatus: "PUBLISHED" as const }
    : visibleWhere(actor);
  const text = contains(needle);

  const [people, branches, sources, testimonies, documents, events, meetings] = await Promise.all([
    prisma.person.findMany({
      where: {
        AND: [
          personWhere,
          {
            OR: [
              { firstName: text },
              { lastName: text },
              { otherNames: text },
              { cityOfResidence: text },
              { birthPlace: text },
              { occupation: text },
              { familyBranch: { name: text } },
            ],
          },
        ],
      },
      include: { familyBranch: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.familyBranch.findMany({
      where: { AND: [personWhere, { OR: [{ name: text }, { originPlace: text }, { description: text }] }] },
      take: 20,
      orderBy: { name: "asc" },
    }),
    prisma.source.findMany({
      where: { AND: [heritageWhere, { OR: [{ title: text }, { description: text }, { author: text }] }] },
      take: 20,
      orderBy: { title: "asc" },
    }),
    prisma.oralTestimony.findMany({
      where: {
        AND: [heritageWhere, { OR: [{ title: text }, { speakerName: text }, { summary: text }, { location: text }] }],
      },
      take: 20,
      orderBy: { title: "asc" },
    }),
    prisma.historicalDocument.findMany({
      where: {
        AND: [heritageWhere, { OR: [{ title: text }, { description: text }, { archiveLocation: text }, { authorName: text }] }],
      },
      take: 20,
      orderBy: { title: "asc" },
    }),
    publicOnly
      ? prisma.familyEvent.findMany({
          where: { confidentialityLevel: "C0", OR: [{ title: text }, { description: text }, { location: text }] },
          take: 20,
        })
      : canAccessFamilyLife(actor)
        ? prisma.familyEvent.findMany({
            where: { AND: [visibleWhere(actor), { OR: [{ title: text }, { description: text }, { location: text }] }] },
            take: 20,
          })
        : Promise.resolve([]),
    !publicOnly && canAccessFamilyLife(actor)
      ? prisma.meeting.findMany({
          where: { AND: [visibleWhere(actor), { OR: [{ title: text }, { agenda: text }, { location: text }] }] },
          take: 20,
        })
      : Promise.resolve([]),
  ]);

  const hits: SearchHit[] = [];

  const rankedPeople = [...people].sort((left, right) => {
    const rank = (person: (typeof people)[number]) => {
      const name = `${person.firstName} ${person.lastName} ${person.otherNames ?? ""}`.toLocaleLowerCase("fr");
      return name.includes(needle.toLocaleLowerCase("fr")) ? 0 : 1;
    };
    return rank(left) - rank(right) || left.lastName.localeCompare(right.lastName, "fr") || left.firstName.localeCompare(right.firstName, "fr");
  });

  for (const person of rankedPeople) {
    hits.push({
      kind: "personne",
      id: person.id,
      title: personDisplayName(person),
      detail: [person.familyBranch?.name, person.occupation, person.cityOfResidence].filter(Boolean).join(" · ") || "Fiche généalogique",
      href: publicOnly ? `/genealogie/${person.id}` : `/espace/personnes/${person.id}`,
    });
  }
  for (const branch of branches) {
    hits.push({
      kind: "branche",
      id: branch.id,
      title: branch.name,
      detail: branch.originPlace?.trim() || branch.description?.trim() || "Branche familiale",
      href: publicOnly ? `/recherche?q=${encodeURIComponent(branch.name)}` : `/espace/statistiques?branche=${branch.id}`,
    });
  }
  for (const source of sources) {
    hits.push({
      kind: "source",
      id: source.id,
      title: source.title,
      detail: source.author?.trim() || "Source",
      href: publicOnly ? "/histoire" : "/espace/heritage",
    });
  }
  for (const testimony of testimonies) {
    hits.push({
      kind: "temoignage",
      id: testimony.id,
      title: testimony.title,
      detail: `Témoignage de ${testimony.speakerName}`,
      href: publicOnly ? "/histoire" : "/espace/heritage/temoignages",
    });
  }
  for (const document of documents) {
    hits.push({
      kind: "document",
      id: document.id,
      title: document.title,
      detail: document.archiveLocation?.trim() || "Document",
      href: publicOnly ? "/histoire" : "/espace/heritage/documents",
    });
  }
  for (const event of events) {
    hits.push({
      kind: "evenement",
      id: event.id,
      title: event.title,
      detail: event.location?.trim() || eventKindLabel(event.kind),
      href: publicOnly ? "/chronologie" : "/espace/evenements",
    });
  }
  for (const meeting of meetings) {
    hits.push({
      kind: "reunion",
      id: meeting.id,
      title: meeting.title,
      detail: meeting.location?.trim() || "Réunion",
      href: "/espace/reunions",
    });
  }

  return hits;
}

function countBy(values: string[]): CountRow[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "fr"));
}

export async function loadStatistics(actor: Actor, branchId?: string) {
  const prisma = requirePrisma();
  const people = await prisma.person.findMany({
    where: {
      ...visibleWhere(actor),
      ...(branchId ? { familyBranchId: branchId } : {}),
    },
    include: { familyBranch: true },
  });

  const [sources, testimonies, documents, media, branches] = await Promise.all([
    canAccessFamilyLife(actor) ? prisma.source.findMany({ where: visibleWhere(actor), select: { validationStatus: true, confidenceLevel: true } }) : Promise.resolve([]),
    canAccessFamilyLife(actor) ? prisma.oralTestimony.findMany({ where: visibleWhere(actor), select: { validationStatus: true, confidenceLevel: true } }) : Promise.resolve([]),
    canAccessFamilyLife(actor) ? prisma.historicalDocument.findMany({ where: visibleWhere(actor), select: { validationStatus: true, confidenceLevel: true } }) : Promise.resolve([]),
    canAccessFamilyLife(actor) ? prisma.heritageMedia.count({ where: visibleWhere(actor) }) : Promise.resolve(0),
    prisma.familyBranch.findMany({ where: visibleWhere(actor), orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const familyLife = canAccessFamilyLife(actor)
    ? await Promise.all([
        prisma.meeting.count({ where: visibleWhere(actor) }),
        prisma.familyEvent.count({ where: visibleWhere(actor) }),
        prisma.discussion.count({ where: visibleWhere(actor) }),
      ])
    : [0, 0, 0];

  const finance = canManageFinance(actor)
    ? await Promise.all([
        prisma.contribution.count({ where: visibleWhere(actor) }),
        prisma.expense.count({ where: visibleWhere(actor) }),
      ])
    : null;

  return {
    peopleCount: people.length,
    livingCount: people.filter((person) => !person.deathDate && !person.deathDateText).length,
    deceasedCount: people.filter((person) => person.deathDate || person.deathDateText).length,
    byBranch: countBy(people.map((person) => person.familyBranch?.name ?? "Sans branche")),
    byGender: countBy(people.map((person) => (person.gender === "FEMALE" ? "Femmes" : person.gender === "MALE" ? "Hommes" : "Sexe non précisé"))),
    byConfidentiality: countBy(people.map((person) => person.confidentialityLevel)),
    byValidation: countBy(people.map((person) => person.validationStatus)),
    heritageByStatus: countBy([...sources, ...testimonies, ...documents].map((item) => item.validationStatus)),
    heritageByConfidence: countBy([...sources, ...testimonies, ...documents].map((item) => item.confidenceLevel)),
    sourceCount: sources.length,
    testimonyCount: testimonies.length,
    documentCount: documents.length,
    mediaCount: media,
    meetingCount: familyLife[0],
    eventCount: familyLife[1],
    discussionCount: familyLife[2],
    contributionCount: finance?.[0] ?? null,
    expenseCount: finance?.[1] ?? null,
    branches,
  };
}

export async function listVisibleMedia(actor: Actor, kind?: MediaKind) {
  const prisma = requirePrisma();
  const media = await prisma.heritageMedia.findMany({
    where: {
      ...visibleWhere(actor),
      ...(kind ? { kind } : {}),
    },
    include: {
      person: { select: { id: true, firstName: true, lastName: true, otherNames: true, confidentialityLevel: true } },
      testimony: { select: { id: true, title: true, confidentialityLevel: true } },
      document: { select: { id: true, title: true, confidentialityLevel: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return media.filter((item) => {
    if (item.person && !canAccessLevel(actor, item.person.confidentialityLevel)) return false;
    if (item.testimony && !canAccessLevel(actor, item.testimony.confidentialityLevel)) return false;
    if (item.document && !canAccessLevel(actor, item.document.confidentialityLevel)) return false;
    return true;
  }).map((item) => ({
    ...item,
    href: fileHref(item.url, { mediaId: item.id }),
  }));
}

export async function listPublicationQueue(actor: Actor) {
  const prisma = requirePrisma();
  const where = visibleWhere(actor);
  const [sources, testimonies, documents] = await Promise.all([
    prisma.source.findMany({ where, orderBy: { updatedAt: "desc" } }),
    prisma.oralTestimony.findMany({ where, orderBy: { updatedAt: "desc" } }),
    prisma.historicalDocument.findMany({ where, orderBy: { updatedAt: "desc" } }),
  ]);

  return {
    sources,
    testimonies,
    documents,
    ready: [
      ...sources.filter((item) => item.validationStatus === "APPROVED" && item.confidentialityLevel === "C0").map((item) => ({ target: "SOURCE" as const, id: item.id, title: item.title })),
      ...testimonies.filter((item) => item.validationStatus === "APPROVED" && item.confidentialityLevel === "C0").map((item) => ({ target: "TESTIMONY" as const, id: item.id, title: item.title })),
      ...documents.filter((item) => item.validationStatus === "APPROVED" && item.confidentialityLevel === "C0").map((item) => ({ target: "DOCUMENT" as const, id: item.id, title: item.title })),
    ],
    published: [
      ...sources.filter((item) => item.validationStatus === "PUBLISHED"),
      ...testimonies.filter((item) => item.validationStatus === "PUBLISHED"),
      ...documents.filter((item) => item.validationStatus === "PUBLISHED"),
    ],
  };
}

export async function listAuditTrail(actor: Actor, filters: { action?: string; entityType?: string }) {
  if (!canManageCommittee(actor)) return [];
  const prisma = requirePrisma();
  return prisma.auditLog.findMany({
    where: {
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
    },
    include: { actor: { select: { email: true, firstName: true, lastName: true } } },
    orderBy: { createdAt: "desc" },
    take: 120,
  });
}

export async function exportPeopleRows(actor: Actor) {
  const prisma = requirePrisma();
  const people = await prisma.person.findMany({
    where: visibleWhere(actor),
    include: { familyBranch: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
  return people.map((person) => [
    person.id,
    person.firstName,
    person.lastName,
    person.otherNames,
    person.gender,
    formatFlexibleDate(person.birthDate, person.birthDateText),
    person.birthPlace,
    formatFlexibleDate(person.deathDate, person.deathDateText),
    person.deathPlace,
    person.cityOfResidence,
    person.occupation,
    person.familyBranch?.name ?? "",
    person.confidentialityLevel,
    person.validationStatus,
    person.confidenceLevel,
  ]);
}

export async function exportHeritageRows(actor: Actor) {
  if (!canAccessFamilyLife(actor)) return [];
  const prisma = requirePrisma();
  const [sources, testimonies, documents] = await Promise.all([
    prisma.source.findMany({ where: visibleWhere(actor), orderBy: { title: "asc" } }),
    prisma.oralTestimony.findMany({ where: visibleWhere(actor), orderBy: { title: "asc" } }),
    prisma.historicalDocument.findMany({ where: visibleWhere(actor), orderBy: { title: "asc" } }),
  ]);

  return [
    ...sources.map((item) => ["Source", item.id, item.title, item.confidentialityLevel, item.validationStatus, item.confidenceLevel, item.author]),
    ...testimonies.map((item) => ["Témoignage", item.id, item.title, item.confidentialityLevel, item.validationStatus, item.confidenceLevel, item.speakerName]),
    ...documents.map((item) => ["Document", item.id, item.title, item.confidentialityLevel, item.validationStatus, item.confidenceLevel, item.authorName]),
  ];
}

export async function exportAuditRows(actor: Actor) {
  const logs = await listAuditTrail(actor, {});
  return logs.map((log) => [
    log.createdAt.toISOString(),
    log.actor?.email ?? "",
    log.action,
    log.entityType,
    log.entityId,
  ]);
}
