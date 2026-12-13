import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Alle Personen, die sich je angemeldet haben. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }).notNull().defaultNow(),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  articleNo: text("article_no").notNull(),
  /** z.B. "400g" */
  unit: text("unit").notNull(),
  /** Preis pro Stück in Rappen */
  priceRappen: integer("price_rappen").notNull(),
  /** Abnahmeintervall bei biofüralle = Kartongrösse = Bestellschritt */
  packSize: integer("pack_size").notNull(),
  /** Mindestabnahme bei biofüralle (meist = packSize) */
  minQty: integer("min_qty").notNull().default(1),
  imageUrl: text("image_url").notNull(),
  url: text("url").notNull(),
  soldOut: boolean("sold_out").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Wer das Produkt per Link hinzugefügt hat (null = Testdaten) */
  addedBy: uuid("added_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Letzter Abgleich mit der Shopseite */
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  /** Gelöscht, aber in früheren Runden noch bestellt → bleibt für die Historie erhalten */
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export type RoundStatus = "open" | "closed" | "ordered" | "carried_over";

/**
 * Eine Sammelbestellung pro Woche.
 * open          – man kann bestellen
 * closed        – Deadline vorbei, ≥ Mindestbestellwert → muss bei biofüralle bestellt werden
 * ordered       – bei biofüralle bestellt
 * carried_over  – Mindestbestellwert nicht erreicht, alles in die nächste Runde übernommen
 */
export const rounds = pgTable(
  "rounds",
  {
    id: serial("id").primaryKey(),
    deadline: timestamp("deadline", { withTimezone: true }).notNull(),
    status: text("status").$type<RoundStatus>().notNull().default("open"),
    orderValueRappen: integer("order_value_rappen"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    orderedAt: timestamp("ordered_at", { withTimezone: true }),
    orderedBy: uuid("ordered_by").references(() => users.id),
  },
  (t) => [
    // Es darf immer nur eine offene Runde geben.
    uniqueIndex("rounds_one_open").on(t.status).where(sql`${t.status} = 'open'`),
  ],
);

/**
 * Bestellpositionen als "Chunks": jede Erhöhung erzeugt einen neuen Eintrag mit
 * eigenem queuedAt. So gilt "wer zuletzt bestellt hat, fällt zuerst raus" fair –
 * auch wenn jemand später seine Menge erhöht.
 */
export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    quantity: integer("quantity").notNull(),
    /** Massgebend für die Reihenfolge beim Auffüllen der Kartons. */
    queuedAt: timestamp("queued_at", { withTimezone: true }).notNull().defaultNow(),
    /** Beim Abschluss gesetzt: so viele Stück werden effektiv bestellt. */
    allocated: integer("allocated"),
    /** true, wenn der Chunk aus einer früheren Runde übernommen wurde. */
    carriedOver: boolean("carried_over").notNull().default(false),
    /** Beim Abschluss festgehaltener Stückpreis – spätere Preisänderungen ändern die Abrechnung nicht. */
    unitPriceRappen: integer("unit_price_rappen"),
  },
  (t) => [
    index("order_items_round_idx").on(t.roundId),
    index("order_items_round_user_idx").on(t.roundId, t.userId),
  ],
);

/** Wer seinen Anteil einer Runde bezahlt hat (vom Admin manuell abgehakt). */
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
    markedBy: uuid("marked_by").references(() => users.id),
  },
  (t) => [uniqueIndex("payments_round_user").on(t.roundId, t.userId)],
);

export type User = typeof users.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Round = typeof rounds.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
