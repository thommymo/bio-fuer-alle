import "server-only";
import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, payments, products, rounds, users } from "@/db/schema";
import { UserError } from "./rounds";

/** Nur abgeschlossene Runden werden abgerechnet. */
const BILLED = ["closed", "ordered"] as const;

/** Admin hakt eine Person für eine Runde als bezahlt ab – oder wieder aus. */
export async function setPaid(roundId: number, userId: string, paid: boolean, adminId: string) {
  const [r] = await db.select().from(rounds).where(eq(rounds.id, roundId));
  if (!r || !BILLED.includes(r.status as (typeof BILLED)[number])) {
    throw new UserError("Bezahlt abhaken geht erst, wenn die Runde abgeschlossen ist.");
  }
  if (paid) {
    await db.insert(payments).values({ roundId, userId, markedBy: adminId }).onConflictDoNothing();
  } else {
    await db.delete(payments).where(and(eq(payments.roundId, roundId), eq(payments.userId, userId)));
  }
}

/** Wer in dieser Runde schon bezahlt hat. */
export async function paidUserIds(roundId: number) {
  const rows = await db.select({ userId: payments.userId }).from(payments).where(eq(payments.roundId, roundId));
  return new Set(rows.map((r) => r.userId));
}

export type OpenBalance = {
  userId: string;
  name: string;
  email: string;
  rounds: { roundId: number; deadline: Date; amountRappen: number }[];
  totalRappen: number;
};

/** Alle noch nicht bezahlten Anteile aus abgeschlossenen Runden, pro Person. */
export async function openBalances(): Promise<OpenBalance[]> {
  const rows = await db
    .select({
      roundId: orderItems.roundId,
      userId: orderItems.userId,
      name: users.name,
      email: users.email,
      deadline: rounds.deadline,
      amount: sql<number>`sum(${orderItems.allocated} * coalesce(${orderItems.unitPriceRappen}, ${products.priceRappen}))::int`,
    })
    .from(orderItems)
    .innerJoin(rounds, eq(rounds.id, orderItems.roundId))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .innerJoin(users, eq(users.id, orderItems.userId))
    .leftJoin(payments, and(eq(payments.roundId, orderItems.roundId), eq(payments.userId, orderItems.userId)))
    .where(and(inArray(rounds.status, [...BILLED]), gt(orderItems.allocated, 0), sql`${payments.id} is null`))
    .groupBy(orderItems.roundId, orderItems.userId, users.name, users.email, rounds.deadline)
    .orderBy(asc(users.name), asc(rounds.deadline));

  const byUser = new Map<string, OpenBalance>();
  for (const r of rows) {
    const b = byUser.get(r.userId) ?? { userId: r.userId, name: r.name, email: r.email, rounds: [], totalRappen: 0 };
    b.rounds.push({ roundId: r.roundId, deadline: r.deadline, amountRappen: r.amount });
    b.totalRappen += r.amount;
    byUser.set(r.userId, b);
  }
  return [...byUser.values()];
}
