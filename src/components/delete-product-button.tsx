"use client";

import { useTransition } from "react";
import { deleteProductAction } from "@/app/actions";

export function DeleteProductButton({
  productId,
  name,
  orderedQty,
}: {
  productId: number;
  name: string;
  /** Bestellte Stück in der aktuellen Runde – dann nicht löschbar */
  orderedQty: number;
}) {
  const [pending, startTransition] = useTransition();
  const blocked = orderedQty > 0;

  return (
    <button
      type="button"
      disabled={blocked || pending}
      title={
        blocked
          ? `In der aktuellen Runde sind schon ${orderedQty} Stk bestellt – Löschen erst möglich, wenn niemand mehr davon bestellt hat.`
          : `${name} löschen`
      }
      onClick={() => {
        if (!confirm(`${name} wirklich löschen? Es verschwindet von der Bestellseite.`)) return;
        startTransition(async () => {
          const res = await deleteProductAction(productId);
          if (!res.ok) alert(res.error);
        });
      }}
      className="rounded-md px-2.5 py-1 text-xs text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-black/30 disabled:ring-black/10 disabled:hover:bg-transparent"
    >
      {pending ? "Lösche …" : "Löschen"}
    </button>
  );
}
