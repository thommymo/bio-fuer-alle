import "server-only";
import { createDb, type Db } from "./client";

const g = globalThis as unknown as { __db?: Db };

/**
 * Eine DB-Instanz pro Prozess (überlebt Hot Reload im Dev-Modus).
 * Wird erst beim ersten Zugriff verbunden – nicht schon beim Import (z.B. im Build).
 */
export const db: Db = new Proxy({} as Db, {
  get(_, prop) {
    const real = (g.__db ??= createDb());
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
