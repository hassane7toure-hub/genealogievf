import type { Actor } from "@/lib/authorization";
import { canAdminister } from "@/lib/authorization";
import { requirePrisma } from "@/lib/db";

export async function listAccounts(actor: Actor) {
  if (!canAdminister(actor)) return [];
  const prisma = requirePrisma();
  return prisma.user.findMany({
    orderBy: [{ email: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      genealogicalStatus: true,
      personId: true,
    },
  });
}
