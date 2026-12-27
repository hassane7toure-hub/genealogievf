import { canEditPublicContent, type Actor } from "@/lib/authorization";
import { requirePrisma } from "@/lib/db";

export async function listPublishedNews() {
  const prisma = requirePrisma();
  return prisma.newsArticle.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getPublishedNews(id: string) {
  const prisma = requirePrisma();
  const article = await prisma.newsArticle.findUnique({ where: { id } });
  if (!article || article.status !== "PUBLISHED") return null;
  return article;
}

export async function listPublishedPublicEvents() {
  const prisma = requirePrisma();
  return prisma.publicEvent.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { startsAt: "asc" },
  });
}

export async function listActiveAds(now = new Date()) {
  const prisma = requirePrisma();
  return prisma.advertisement.findMany({
    where: {
      status: "APPROVED",
      startsAt: { lte: now },
      endsAt: { gte: now },
    },
    orderBy: { startsAt: "desc" },
  });
}

export async function listEditorialDesk(actor: Actor) {
  if (!canEditPublicContent(actor)) {
    return { news: [], events: [], ads: [], history: [] };
  }
  const prisma = requirePrisma();
  const [news, events, ads, history] = await Promise.all([
    prisma.newsArticle.findMany({ orderBy: { updatedAt: "desc" } }),
    prisma.publicEvent.findMany({ orderBy: { updatedAt: "desc" } }),
    prisma.advertisement.findMany({ orderBy: { updatedAt: "desc" } }),
    prisma.auditLog.findMany({
      where: { entityType: { in: ["NewsArticle", "PublicEvent", "Advertisement"] } },
      include: { actor: { select: { email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);
  return { news, events, ads, history };
}

export async function getNewsForEditor(actor: Actor, id: string) {
  if (!canEditPublicContent(actor)) return null;
  return requirePrisma().newsArticle.findUnique({ where: { id } });
}

export async function getPublicEventForEditor(actor: Actor, id: string) {
  if (!canEditPublicContent(actor)) return null;
  return requirePrisma().publicEvent.findUnique({ where: { id } });
}

export async function getAdForEditor(actor: Actor, id: string) {
  if (!canEditPublicContent(actor)) return null;
  return requirePrisma().advertisement.findUnique({ where: { id } });
}
