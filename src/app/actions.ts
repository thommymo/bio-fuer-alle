"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { canMarkPaid, requireAdmin, requireUser, signIn, signOut } from "@/auth";
import { db } from "@/db";
import { products } from "@/db/schema";
import {
  closeOpenRoundNow,
  markRoundOrdered,
  reopenOrderedRound,
  setQuantity,
  UserError,
} from "@/lib/rounds";
import { setPaid } from "@/lib/payments";
import {
  addProductFromLink,
  deleteProduct,
  DeleteError,
  LinkError,
  refreshAllProducts,
} from "@/lib/products";

export type ActionResult = { ok: true } | { ok: false, error: string };

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function setQuantityAction(productId: number, qty: number): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await setQuantity(user.id, productId, qty);
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Speichern fehlgeschlagen. Bitte Seite neu laden." };
  }
  revalidateAll();
  return { ok: true };
}

export type AddProductState =
  | { ok: true; message: string; at: number }
  | { ok: false; error: string; at: number }
  | null;

export async function addProductAction(_prev: AddProductState, formData: FormData): Promise<AddProductState> {
  const user = await requireUser();
  const at = Date.now();
  try {
    const { product, status } = await addProductFromLink(String(formData.get("url") ?? ""), user.id);
    revalidateAll();
    const label = `${product.name} ${product.unit}`;
    const message = {
      added: `${label} ist jetzt bestellbar.`,
      reactivated: `${label} ist wieder bestellbar.`,
      exists: `${label} gibt es schon.`,
    }[status];
    return { ok: true, message, at };
  } catch (e) {
    if (e instanceof LinkError) return { ok: false, error: e.message, at };
    console.error(e);
    return { ok: false, error: "Hinzufügen fehlgeschlagen. Bitte nochmals versuchen.", at };
  }
}

export async function googleSignInAction() {
  await signIn("google", { redirectTo: "/" });
}

export async function devSignInAction(formData: FormData) {
  try {
    await signIn("dev", {
      name: formData.get("name"),
      email: formData.get("email"),
      redirectTo: "/",
    });
  } catch (e) {
    if (e instanceof AuthError) redirect("/login?error=AccessDenied");
    throw e;
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

/* ---------- Admin ---------- */

export async function markOrderedAction(formData: FormData) {
  const admin = await requireAdmin();
  await markRoundOrdered(Number(formData.get("roundId")), admin.id);
  revalidateAll();
}

export async function reopenOrderedAction(formData: FormData) {
  await requireAdmin();
  await reopenOrderedRound(Number(formData.get("roundId")));
  revalidateAll();
}

export async function closeNowAction() {
  await requireAdmin();
  await closeOpenRoundNow();
  revalidateAll();
  redirect("/admin");
}

export async function updateProductAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const price = Number(String(formData.get("price") ?? "").replace(",", "."));
  const packSize = Number(formData.get("packSize"));
  const minQty = Number(formData.get("minQty"));
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isInteger(packSize) ||
    packSize < 1 ||
    !Number.isInteger(minQty) ||
    minQty < 1
  ) {
    throw new Error("Ungültiger Preis, Mindestmenge oder Kartongrösse");
  }
  await db
    .update(products)
    .set({
      priceRappen: Math.round(price * 100),
      packSize,
      minQty,
      soldOut: formData.get("soldOut") === "on",
      active: formData.get("active") === "on",
    })
    .where(eq(products.id, id));
  revalidateAll();
}

export async function refreshProductsAction() {
  await requireAdmin();
  const { updated, failed } = await refreshAllProducts();
  revalidateAll();
  const q = new URLSearchParams({ refreshed: String(updated) });
  if (failed.length) q.set("failed", failed.join("\n"));
  redirect(`/admin?${q}`);
}

export async function deleteProductAction(productId: number): Promise<ActionResult> {
  await requireAdmin();
  try {
    await deleteProduct(productId);
  } catch (e) {
    if (e instanceof DeleteError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Löschen fehlgeschlagen. Bitte Seite neu laden." };
  }
  revalidateAll();
  return { ok: true };
}

export async function setPaidAction(roundId: number, userId: string, paid: boolean): Promise<ActionResult> {
  const user = await requireUser();
  if (!canMarkPaid(user.email)) return { ok: false, error: "Nur Thomas kann Zahlungen abhaken." };
  try {
    await setPaid(roundId, userId, paid, user.id);
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Speichern fehlgeschlagen. Bitte Seite neu laden." };
  }
  revalidatePath("/admin");
  revalidatePath("/bestellungen");
  return { ok: true };
}
