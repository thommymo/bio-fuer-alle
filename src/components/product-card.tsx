"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { setQuantityAction } from "@/app/actions";
import { missingForNext, orderableQty } from "@/lib/allocation";
import { chf } from "@/lib/money";
import { CartonMeter } from "./carton-meter";

type Props = {
  product: {
    id: number;
    name: string;
    unit: string;
    priceRappen: number;
    packSize: number;
    minQty: number;
    imageUrl: string;
    url: string;
    soldOut: boolean;
  };
  total: number;
  myQty: number;
  myAllocated: number;
  open: boolean;
};

export function ProductCard({ product: p, total, myQty, myAllocated, open }: Props) {
  const [qty, setQty] = useState(myQty);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  // Serverwert übernehmen, wenn wir gerade nichts ändern.
  useEffect(() => {
    if (!dirty.current) setQty(myQty);
  }, [myQty]);

  function change(next: number) {
    const v = Math.max(0, Math.min(96, next));
    setQty(v);
    setError(null);
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      startTransition(async () => {
        const res = await setQuantityAction(p.id, v);
        dirty.current = false;
        if (!res.ok) {
          setError(res.error);
          setQty(myQty);
        }
      });
    }, 350);
  }

  // Live-Vorschau mit der eigenen (noch nicht gespeicherten) Änderung.
  const previewTotal = total - myQty + qty;
  const previewCartons = orderableQty(previewTotal, p) / p.packSize;
  const previewLeftover = previewTotal - previewCartons * p.packSize;
  const previewMissing = missingForNext(previewTotal, p);
  const synced = qty === myQty && !pending;

  let status: React.ReactNode;
  if (p.soldOut) {
    status = <span className="text-black/50">Zurzeit vergriffen bei biofüralle</span>;
  } else if (previewTotal === 0) {
    status = (
      <span className="text-black/60">
        Noch niemand dabei · ab <b>{p.minQty} Stk</b> wird bestellt
      </span>
    );
  } else if (previewCartons === 0) {
    status = (
      <span className="text-amber-800">
        Noch <b>{previewMissing} Stk</b> bis zum ersten Karton
      </span>
    );
  } else if (previewLeftover === 0) {
    status = (
      <span className="text-leaf-700">
        ✓ {previewCartons} {previewCartons === 1 ? "Karton wird" : "Kartons werden"} bestellt
      </span>
    );
  } else {
    status = (
      <span>
        <span className="text-leaf-700">
          ✓ {previewCartons} {previewCartons === 1 ? "Karton" : "Kartons"} sicher
        </span>
        <span className="text-amber-800">
          {" "}· noch {previewMissing} Stk für den nächsten
        </span>
      </span>
    );
  }

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm ${
        p.soldOut ? "opacity-70" : ""
      }`}
    >
      <div className="flex items-start gap-4 p-4">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-leaf-50">
          <Image src={p.imageUrl} alt="" fill sizes="64px" className="object-contain p-1" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{p.name}</h3>
          <p className="text-sm text-black/60">
            {p.unit} · <span className="tabular">{chf(p.priceRappen)}</span>/Stk ·{" "}
            <a href={p.url} target="_blank" rel="noreferrer" className="hover:text-black hover:underline">
              Shop ↗
            </a>
          </p>
          <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-leaf-50 px-2 py-0.5 font-medium text-leaf-800 ring-1 ring-leaf-200">
              {p.packSize}er-Karton · {chf(p.priceRappen * p.packSize)}
            </span>
            {p.minQty > p.packSize && (
              <span className="rounded-full bg-black/[.04] px-2 py-0.5 text-black/60">mind. {p.minQty} Stk</span>
            )}
            {p.soldOut && (
              <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">vergriffen</span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-auto space-y-3 border-t border-black/5 bg-black/[.015] px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <CartonMeter total={previewTotal} packSize={p.packSize} soldOut={p.soldOut} />
          <span className="tabular shrink-0 text-sm text-black/60">
            Alle: <b className="text-black">{previewTotal}</b> Stk
          </span>
        </div>
        <p className="text-sm">{status}</p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex items-center rounded-lg bg-white ring-1 ring-black/10">
            <button
              type="button"
              onClick={() => change(qty - 1)}
              disabled={!open || qty === 0}
              className="grid size-9 place-items-center rounded-l-lg text-lg hover:bg-black/5 disabled:opacity-30"
              aria-label="Weniger"
            >
              −
            </button>
            <input
              inputMode="numeric"
              value={qty}
              onChange={(e) => change(Number(e.target.value.replace(/\D/g, "")) || 0)}
              disabled={!open || (p.soldOut && qty === 0)}
              className="tabular w-10 bg-transparent text-center font-semibold outline-none"
              aria-label={`Deine Anzahl ${p.name}`}
            />
            <button
              type="button"
              onClick={() => change(qty + 1)}
              disabled={!open || p.soldOut}
              className="grid size-9 place-items-center rounded-r-lg text-lg hover:bg-black/5 disabled:opacity-30"
              aria-label="Mehr"
            >
              +
            </button>
          </div>

          {open && !p.soldOut && previewMissing > 0 && (
            <button
              type="button"
              onClick={() => change(qty + previewMissing)}
              className="whitespace-nowrap rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-200"
              title="Den angefangenen Karton selbst auffüllen"
            >
              +{previewMissing} auffüllen
            </button>
          )}

          <span className="ml-auto whitespace-nowrap text-right text-xs text-black/50">
            {pending || !synced ? (
              "speichert …"
            ) : myQty > 0 ? (
              myAllocated === myQty ? (
                <span className="text-leaf-700">✓ deine {myQty} sind dabei</span>
              ) : (
                <span className="text-amber-800">
                  {myAllocated} von {myQty} dabei
                </span>
              )
            ) : null}
          </span>
        </div>
      </div>
      {error && <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
    </article>
  );
}
