import { Pool } from "@neondatabase/serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * DATABASE_URL=postgres://…  → Neon (Produktion / Vercel)
 * DATABASE_URL=pglite:./.pglite oder leer → lokale Postgres-Datei via PGlite
 */
export function createDb(url = process.env.DATABASE_URL): Db {
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const pool = new Pool({ connectionString: url });
    return drizzleNeon({ client: pool, schema }) as unknown as Db;
  }
  const dir = url?.startsWith("pglite:") ? url.slice("pglite:".length) : "./.pglite";
  return drizzlePglite({ client: new PGlite(dir), schema }) as unknown as Db;
}
