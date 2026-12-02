/**
 * Führt die SQL-Migrationen aus ./drizzle aus. Legt keine Produkte an –
 * Testprodukte gibt es mit `npm run db:seed`.
 *
 *   npm run db:migrate
 */
import "dotenv/config";
import { config } from "dotenv";

config({ path: ".env.local", override: true });

async function main() {
  const { createDb } = await import("../src/db/client");

  const url = process.env.DATABASE_URL;
  const db = createDb(url);
  const isNeon = !!url && /^postgres(ql)?:\/\//.test(url);

  const migrationsFolder = "./drizzle";
  if (isNeon) {
    const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder });
  }
  console.log("✓ Migrationen ausgeführt");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
