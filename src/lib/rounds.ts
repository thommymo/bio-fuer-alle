import "server-only";
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db, } from "@/db";
import type { Db } from "@/db/client";
import { orderItems, products, rounds, users, type Round } from "@/db/schema";
import { allocate } from "./allocation";
import { nextDeadline } from "./deadline";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export const MAX_QTY_PER_PERSON = 96;

/** Fehler, deren Text der Person angezeigt werden darf. */
export class UserError extends Error {}

/**
 * Liefert die offene Runde. Ist ihre Deadline vorbei, wird sie zuerst
 * abgeschlossen und die nächste Runde gestartet (lazy – braucht keinen Cron,
 * der Cron unter /api/cron/close-round macht es nur pünktlich).
 */
export async function getOpenRound(now = new Date()): Promise<Round> {
  for (let i = 0; i < 5; i++) {
    const [r] = await db.select().from(rounds).where(eq(rounds.status, "open")).limit(1);
    if (!r) {
      await db.insert(rounds).values({ deadline: nextDeadline(now) }).onConflictDoNothing();
      continue;
    }
    if (r.deadline.getTime() > now.getTime()) return r;
    await db.transaction((tx) => closeRoundTx(tx, r.id, now, false));
  }
  throw new Error("Konnte keine offene Runde ermitteln");
}

export type CloseResult = {
  status: "closed" | "carried_over";
  orderValueRappen: number;
  nextRoundId: number;
};

async function closeRoundTx(
  tx: Tx,
  roundId: number,
  now: Date,
  force: boolean,
): Promise<CloseResult | null> {
  const [r] = await tx.select().from(rounds).where(eq(rounds.id, roundId)).for("update");
  if (!r || r.status !== "open") return null;
  if (!force && r.deadline.getTime() > now.getTime()) return null;

  const prods = await tx.select().from(products).where(eq(products.active, true));
  const chunks = await tx.select().from(orderItems).where(eq(orderItems.roundId, roundId));
  const a = allocate(prods, chunks);

  if (force && !a.reachesMinimum) {
    throw new UserError("Mindestbestellwert nicht erreicht – Runde kann nicht vorzeitig bestellt werden.");
  }

  const status = a.reachesMinimum ? "closed" : "carried_over";
  await tx
    .update(rounds)
    .set({ status, orderValueRappen: a.orderValueRappen, closedAt: now })
    .where(eq(rounds.id, roundId));

  const base = r.deadline.getTime() > now.getTime() ? r.deadline : now;
  const [next] = await tx
    .insert(rounds)
    .values({ deadline: nextDeadline(base) })
    .returning({ id: rounds.id });

  if (a.reachesMinimum) {
    // Zuteilung festschreiben; was nicht in einen vollen Karton passt, wandert
    // mit seinem ursprünglichen Zeitstempel (= Vorrang) in die nächste Runde.
    const price = new Map(prods.map((p) => [p.id, p.priceRappen]));
    for (const c of chunks) {
      const allocated = a.byChunk.get(c.id) ?? 0;
      await tx
        .update(orderItems)
        .set({ allocated, unitPriceRappen: price.get(c.productId) ?? null })
        .where(eq(orderItems.id, c.id));
      const rest = c.quantity - allocated;
      if (rest > 0) {
        await tx.insert(orderItems).values({
          roundId: next.id,
          userId: c.userId,
          productId: c.productId,
          quantity: rest,
          queuedAt: c.queuedAt,
          carriedOver: true,
        });
      }
    }
  } else {
    // 300 CHF nicht erreicht → alles eine Woche weiter.
    await tx
      .update(orderItems)
      .set({ roundId: next.id, carriedOver: true })
      .where(eq(orderItems.roundId, roundId));
  }

  return { status, orderValueRappen: a.orderValueRappen, nextRoundId: next.id };
}

/** Admin: offene Runde sofort abschliessen (nur wenn ≥ Mindestbestellwert). */
export async function closeOpenRoundNow() {
  const r = await getOpenRound();
  return db.transaction((tx) => closeRoundTx(tx, r.id, new Date(), true));
}

export async function markRoundOrdered(roundId: number, userId: string) {
  await db
    .update(rounds)
    .set({ status: "ordered", orderedAt: new Date(), orderedBy: userId })
    .where(and(eq(rounds.id, roundId), eq(rounds.status, "closed")));
}

export async function reopenOrderedRound(roundId: number) {
  await db
    .update(rounds)
    .set({ status: "closed", orderedAt: null, orderedBy: null })
    .where(and(eq(rounds.id, roundId), eq(rounds.status, "ordered")));
}

/** Menge einer Person für ein Produkt in der offenen Runde setzen. */
export async function setQuantity(userId: string, productId: number, qty: number) {
  const target = Math.max(0, Math.min(MAX_QTY_PER_PERSON, Math.floor(qty)));
  const open = await getOpenRound();

  await db.transaction(async (tx) => {
    const [r] = await tx.select().from(rounds).where(eq(rounds.id, open.id)).for("update");
    if (!r || r.status !== "open" || r.deadline.getTime() <= Date.now()) {
      throw new UserError("Die Runde ist inzwischen geschlossen. Bitte Seite neu laden.");
    }
    const [p] = await tx.select().from(products).where(eq(products.id, productId));
    if (!p || !p.active) throw new UserError("Produkt nicht gefunden.");

    const mine = await tx
      .select()
      .from(orderItems)
      .where(
        and(
          eq(orderItems.roundId, r.id),
          eq(orderItems.userId, userId),
          eq(orderItems.productId, productId),
        ),
      )
      .orderBy(desc(orderItems.queuedAt), desc(orderItems.id));
    const current = mine.reduce((s, c) => s + c.quantity, 0);

    if (target > current) {
      if (p.soldOut) throw new UserError(`${p.name} ist zurzeit vergriffen.`);
      await tx.insert(orderItems).values({
        roundId: r.id,
        userId,
        productId,
        quantity: target - current,
      });
    } else if (target < current) {
      // Zuerst die neuesten Stück entfernen – ältere behalten ihren Vorrang.
      let toRemove = current - target;
      const toDelete: number[] = [];
      for (const c of mine) {
        if (toRemove <= 0) break;
        if (c.quantity <= toRemove) {
          toDelete.push(c.id);
          toRemove -= c.quantity;
        } else {
          await tx
            .update(orderItems)
            .set({ quantity: c.quantity - toRemove })
            .where(eq(orderItems.id, c.id));
          toRemove = 0;
        }
      }
      if (toDelete.length) await tx.delete(orderItems).where(inArray(orderItems.id, toDelete));
    }
  });
}

/** Alles, was eine Seite zu einer Runde braucht. */
export async function loadRound(roundId: number) {
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId));
  if (!round) return null;
  const chunks = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.roundId, roundId))
    .orderBy(asc(orderItems.queuedAt), asc(orderItems.id));
  // Abgeschlossene Runden zeigen auch Produkte, die inzwischen ausgeblendet sind.
  const usedIds = round.status === "open" ? [] : [...new Set(chunks.map((c) => c.productId))];
  const current = await db
    .select()
    .from(products)
    .where(usedIds.length ? or(eq(products.active, true), inArray(products.id, usedIds)) : eq(products.active, true))
    .orderBy(asc(products.sortOrder));
  // Abgeschlossene Runden rechnen mit dem beim Abschluss festgehaltenen Preis.
  const frozen = new Map<number, number>();
  if (round.status !== "open") {
    for (const c of chunks) if (c.unitPriceRappen != null) frozen.set(c.productId, c.unitPriceRappen);
  }
  const prods = current.map((p) => (frozen.has(p.id) ? { ...p, priceRappen: frozen.get(p.id)! } : p));
  const userIds = [...new Set(chunks.map((c) => c.userId))];
  const people = userIds.length
    ? await db.select().from(users).where(inArray(users.id, userIds))
    : [];

  // Offene Runde: Live-Prognose. Abgeschlossene Runde: festgeschriebene Zuteilung.
  const live = allocate(prods, chunks);
  const byChunk =
    round.status === "open"
      ? live.byChunk
      : new Map(chunks.map((c) => [c.id, c.allocated ?? 0] as const));

  return {
    round,
    products: prods,
    chunks,
    people: new Map(people.map((u) => [u.id, u])),
    allocation: { ...live, byChunk },
  };
}

export type RoundView = NonNullable<Awaited<ReturnType<typeof loadRound>>>;

export async function listRounds(limit = 20) {
  return db
    .select()
    .from(rounds)
    .orderBy(desc(rounds.deadline))
    .limit(limit);
}

/** Letzte abgeschlossene Runde, in der die Person etwas bekommt. */
export async function lastRoundForUser(userId: string) {
  const [row] = await db
    .select({ round: rounds })
    .from(rounds)
    .innerJoin(orderItems, eq(orderItems.roundId, rounds.id))
    .where(and(eq(orderItems.userId, userId), ne(rounds.status, "open"), ne(rounds.status, "carried_over")))
    .orderBy(desc(rounds.deadline))
    .limit(1);
  return row?.round ?? null;
}

/** Wurde die letzte Runde wegen < 300 CHF übertragen? */
export async function previousRound(currentId: number) {
  const [r] = await db
    .select()
    .from(rounds)
    .where(ne(rounds.id, currentId))
    .orderBy(desc(rounds.deadline))
    .limit(1);
  return r ?? null;
}
