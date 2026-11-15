import type { CashLineKind } from "@prisma/client";
import { requirePrisma } from "@/lib/db";

type Money = { toString(): string };
type Line = { kind: CashLineKind; amount: Money };

export function moneyNumber(amount: Money) {
  const value = Number(amount.toString());
  return Number.isFinite(value) ? value : 0;
}

export function cashStatement(openingBalance: Money, lines: Line[]) {
  const opening = moneyNumber(openingBalance);
  const income = lines
    .filter((line) => line.kind === "INCOME")
    .reduce((sum, line) => sum + moneyNumber(line.amount), 0);
  const expenses = lines
    .filter((line) => line.kind === "EXPENSE")
    .reduce((sum, line) => sum + moneyNumber(line.amount), 0);
  return {
    opening,
    income,
    expenses,
    closing: opening + income - expenses,
  };
}

export async function nextCashReportReference(meetingDate: Date) {
  const prisma = requirePrisma();
  const year = meetingDate.getFullYear();
  const prefix = `CR-${year}-`;
  const rows = await prisma.cashReport.findMany({
    where: { reference: { startsWith: prefix } },
    select: { reference: true },
  });
  const highest = rows.reduce((max, row) => {
    const match = row.reference?.match(/-(\d+)$/);
    return Math.max(max, match ? Number(match[1]) : 0);
  }, 0);
  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
}

export async function previousClosingBalance(meetingStartsAt: Date, excludeMeetingId?: string) {
  const prisma = requirePrisma();
  const reports = await prisma.cashReport.findMany({
    where: {
      meeting: { startsAt: { lt: meetingStartsAt } },
      ...(excludeMeetingId ? { meetingId: { not: excludeMeetingId } } : {}),
    },
    include: { meeting: true, lines: true },
    orderBy: { meeting: { startsAt: "desc" } },
    take: 1,
  });
  const previous = reports[0];
  if (!previous) return 0;
  return cashStatement(previous.openingBalance, previous.lines).closing;
}
