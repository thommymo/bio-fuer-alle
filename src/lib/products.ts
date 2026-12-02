import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, products, rounds, type Product } from "@/db/schema";
import { fetchShopProduct, LinkError, type ShopProduct } from "./biofueralle";

export { LinkError };

export type AddResult = { product: Product; status: "added" | "reactivated" | "exists" };

const shopFields = (s: ShopProduct) => ({
  name: s.name,
  unit: s.unit,
  articleNo: s.articleNo,
  priceRappen: s.priceRappen,
  minQty: s.minQty,
  packSize: s.packSize,
  imageUrl: s.imageUrl,
  url: s.url,
  soldOut: s.soldOut,
  checkedAt: new Date(),
});

/** Produkt per biofüralle-Link hinzufügen (oder ein ausgeblendetes wieder aktivieren). */
export async function addProductFromLink(link: string, userId: string): Promise<AddResult> {
  const shop = await fetchShopProduct(link);

  const [existing] = await db.select().from(products).where(eq(products.slug, shop.slug));
  if (existing?.active && !existing.deletedAt) return { product: existing, status: "exists" };
  if (existing) {
    const [product] = await db
      .update(products)
      .set({ ...shopFields(shop), active: true, deletedAt: null })
      .where(eq(products.id, existing.id))
      .returning();
    return { product, status: "reactivated" };
  }

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${products.sortOrder}), -1)::int` })
    .from(products);
  const [product] = await db
    .insert(products)
    .values({ ...shopFields(shop), slug: shop.slug, sortOrder: max + 1, addedBy: userId })
    .onConflictDoNothing({ target: products.slug })
    .returning();
  if (!product) {
    // Gleichzeitig von jemand anderem hinzugefügt.
    const [again] = await db.select().from(products).where(eq(products.slug, shop.slug));
    return { product: again, status: "exists" };
  }
  return { product, status: "added" };
}

/** Preise, Bestellregeln und Verfügbarkeit aller aktiven Produkte neu von biofüralle holen. */
export async function refreshAllProducts() {
  const list = await db
    .select()
    .from(products)
    .where(and(eq(products.active, true), sql`${products.deletedAt} is null`));
  const results = await Promise.allSettled(
    list.map(async (p) => {
      const shop = await fetchShopProduct(p.url, p);
      await db.update(products).set(shopFields(shop)).where(eq(products.id, p.id));
    }),
  );
  const failed = results
    .map((r, i) => (r.status === "rejected" ? `${list[i].name}: ${(r.reason as Error).message}` : null))
    .filter((x): x is string => !!x);
  return { updated: list.length - failed.length, failed };
}

export class DeleteError extends Error {}

/**
 * Produkt löschen – nur wenn in der offenen Runde niemand davon bestellt hat.
 * Wurde es in früheren Runden bestellt, bleibt es für die Historie als
 * "gelöscht" erhalten; sonst wird es ganz entfernt.
 */
export async function deleteProduct(productId: number) {
  await db.transaction(async (tx) => {
    // Offene Runde sperren, damit nicht gleichzeitig jemand bestellt.
    const [open] = await tx.select().from(rounds).where(eq(rounds.status, "open")).for("update");
    const [p] = await tx.select().from(products).where(eq(products.id, productId)).for("update");
    if (!p || p.deletedAt) throw new DeleteError("Produkt nicht gefunden.");

    if (open) {
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(orderItems)
        .where(and(eq(orderItems.roundId, open.id), eq(orderItems.productId, productId)));
      if (n > 0) {
        throw new DeleteError(`${p.name} ist in der aktuellen Runde schon bestellt und kann nicht gelöscht werden.`);
      }
    }

    const [{ n: history }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(orderItems)
      .where(eq(orderItems.productId, productId));
    if (history > 0) {
      await tx.update(products).set({ active: false, deletedAt: new Date() }).where(eq(products.id, productId));
    } else {
      await tx.delete(products).where(eq(products.id, productId));
    }
  });
}

/** Anzahl bestellter Stück pro Produkt in der offenen Runde. */
export async function openRoundQtyByProduct(roundId: number) {
  const rows = await db
    .select({ productId: orderItems.productId, qty: sql<number>`sum(${orderItems.quantity})::int` })
    .from(orderItems)
    .where(eq(orderItems.roundId, roundId))
    .groupBy(orderItems.productId);
  return new Map(rows.map((r) => [r.productId, r.qty]));
}
