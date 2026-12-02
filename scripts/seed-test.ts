/**
 * Legt die Testprodukte an (nur Test-/lokale Datenbank, nie Produktion).
 * Bestehende Produkte werden nicht überschrieben.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { config } from "dotenv";
import { sql } from "drizzle-orm";

config({ path: ".env.local", override: true });

async function main() {
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("Testprodukte werden nicht in die Produktionsdatenbank geschrieben.");
  }
  const { createDb } = await import("../src/db/client");
  const { products } = await import("../src/db/schema");
  const { testProducts } = await import("./test-products");

  const db = createDb(process.env.DATABASE_URL);
  for (const [i, p] of testProducts.entries()) {
    await db
      .insert(products)
      .values({ ...p, sortOrder: i })
      .onConflictDoNothing({ target: products.slug });
  }
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(products);
  console.log(`✓ ${count} Produkte in der Test-DB`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
