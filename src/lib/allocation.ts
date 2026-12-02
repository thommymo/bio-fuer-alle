/**
 * Reine Rechenlogik (ohne DB), damit sie für die Live-Anzeige und den
 * Abschluss am Freitag identisch ist.
 */

/** Gratis Versand ab diesem Bestellwert → erst dann wird bestellt. */
export const MIN_ORDER_RAPPEN = Number(process.env.NEXT_PUBLIC_MIN_ORDER_CHF ?? 300) * 100;

export type ProductLike = {
  id: number;
  priceRappen: number;
  /** Abnahmeintervall (Kartongrösse) */
  packSize: number;
  /** Mindestabnahme */
  minQty: number;
  soldOut: boolean;
};

/**
 * Regeln von biofüralle: bestellbar sind Vielfache des Abnahmeintervalls,
 * die mindestens der Mindestabnahme entsprechen.
 */
export function orderableQty(total: number, p: ProductLike) {
  if (p.soldOut) return 0;
  const q = Math.floor(total / p.packSize) * p.packSize;
  return q >= p.minQty ? q : 0;
}

/** Wie viele Stück fehlen bis zur nächsten bestellbaren Menge (0 = geht genau auf). */
export function missingForNext(total: number, p: ProductLike) {
  if (p.soldOut || total === orderableQty(total, p)) return 0;
  const minValid = Math.ceil(p.minQty / p.packSize) * p.packSize;
  const next = Math.max(minValid, Math.ceil(total / p.packSize) * p.packSize);
  return next - total;
}

export type ChunkLike = {
  id: number;
  userId: string;
  productId: number;
  quantity: number;
  queuedAt: Date;
};

export type ProductSummary = {
  productId: number;
  total: number;
  cartons: number;
  /** Stück, die bestellt werden (volle Kartons) */
  orderedQty: number;
  /** Stück im angefangenen Karton */
  leftover: number;
  /** Fehlende Stück bis zum nächsten vollen Karton (0 wenn genau aufgeht) */
  missingForNext: number;
  valueRappen: number;
};

export type Allocation = {
  /** chunkId → zugeteilte Stück */
  byChunk: Map<number, number>;
  products: Map<number, ProductSummary>;
  /** Wert aller vollen Kartons */
  orderValueRappen: number;
  reachesMinimum: boolean;
  missingRappen: number;
};

const byQueue = (a: ChunkLike, b: ChunkLike) =>
  a.queuedAt.getTime() - b.queuedAt.getTime() || a.id - b.id;

export function allocate(products: ProductLike[], chunks: ChunkLike[]): Allocation {
  const byChunk = new Map<number, number>();
  const summaries = new Map<number, ProductSummary>();
  let orderValueRappen = 0;

  for (const p of products) {
    const own = chunks.filter((c) => c.productId === p.id).sort(byQueue);
    const total = own.reduce((s, c) => s + c.quantity, 0);
    const orderedQty = orderableQty(total, p);
    const cartons = orderedQty / p.packSize;
    const leftover = total - orderedQty;

    // Wer zuerst kommt, wird zuerst bedient; die Letzten fallen raus.
    let remaining = orderedQty;
    for (const c of own) {
      const a = Math.min(c.quantity, remaining);
      byChunk.set(c.id, a);
      remaining -= a;
    }

    const valueRappen = orderedQty * p.priceRappen;
    orderValueRappen += valueRappen;
    summaries.set(p.id, {
      productId: p.id,
      total,
      cartons,
      orderedQty,
      leftover,
      missingForNext: missingForNext(total, p),
      valueRappen,
    });
  }

  return {
    byChunk,
    products: summaries,
    orderValueRappen,
    reachesMinimum: orderValueRappen >= MIN_ORDER_RAPPEN,
    missingRappen: Math.max(0, MIN_ORDER_RAPPEN - orderValueRappen),
  };
}

export type UserLine = { productId: number; requested: number; allocated: number };

/** Pro Person und Produkt zusammenfassen. */
export function linesByUser(chunks: ChunkLike[], alloc: Map<number, number>) {
  const out = new Map<string, Map<number, UserLine>>();
  for (const c of chunks) {
    const m = out.get(c.userId) ?? new Map<number, UserLine>();
    const l = m.get(c.productId) ?? { productId: c.productId, requested: 0, allocated: 0 };
    l.requested += c.quantity;
    l.allocated += alloc.get(c.id) ?? 0;
    m.set(c.productId, l);
    out.set(c.userId, m);
  }
  return out;
}
