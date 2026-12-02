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
    status = <span className="status tone-rueebli">Vergriffen bei biofüralle</span>;
  } else if (previewTotal === 0) {
    status = <span>Noch niemand dabei. Ab {p.minQty} Stk wird bestellt.</span>;
  } else if (previewCartons === 0) {
    status = <span className="status tone-sesam">Noch {previewMissing} Stk bis zum ersten Karton</span>;
  } else if (previewLeftover === 0) {
    status = (
      <span className="status tone-minze">
        ✓ {previewCartons} {previewCartons === 1 ? "Karton wird" : "Kartons werden"} bestellt
      </span>
    );
  } else {
    status = (
      <span className="flex flex-wrap gap-1.5">
        <span className="status tone-minze">
          ✓ {previewCartons} {previewCartons === 1 ? "Karton" : "Kartons"} sicher
        </span>
        <span className="status tone-sesam">noch {previewMissing} Stk für den nächsten</span>
      </span>
    );
  }

  return (
    <article className={`card flex flex-col p-5 ${p.soldOut ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-4">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-[16px] bg-light">
          <Image src={p.imageUrl} alt="" fill sizes="80px" className="object-contain p-1.5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] font-bold leading-snug">{p.name}</h3>
          <p>
            {p.unit} · <span className="tabular">{chf(p.priceRappen)}</span>/Stk
          </p>
          <p className="mt-1 text-sm">
            <b>{p.packSize}er-Karton</b> · {chf(p.priceRappen * p.packSize)}
            {p.minQty > p.packSize && <> · mind. {p.minQty} Stk</>}
            {" · "}
            <a href={p.url} target="_blank" rel="noreferrer" className="link whitespace-nowrap">
              Shop ↗
            </a>
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <CartonMeter total={previewTotal} packSize={p.packSize} soldOut={p.soldOut} />
          <span className="tabular shrink-0 text-sm">
            Alle: <b>{previewTotal}</b> Stk
          </span>
        </div>
        <div className="min-h-7 text-sm">{status}</div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-3 pt-4">
        <div className="flex items-center rounded-[16px] border border-line-strong">
          <button
            type="button"
            onClick={() => change(qty - 1)}
            disabled={!open || qty === 0}
            className="grid size-11 place-items-center rounded-l-[15px] text-xl hover:bg-hover disabled:text-disabled disabled:hover:bg-transparent"
            aria-label="Weniger"
          >
            −
          </button>
          <input
            inputMode="numeric"
            value={qty}
            onChange={(e) => change(Number(e.target.value.replace(/\D/g, "")) || 0)}
            disabled={!open || (p.soldOut && qty === 0)}
            className="tabular w-10 bg-transparent text-center text-lg font-bold outline-none"
            aria-label={`Deine Anzahl ${p.name}`}
          />
          <button
            type="button"
            onClick={() => change(qty + 1)}
            disabled={!open || p.soldOut}
            className="grid size-11 place-items-center rounded-r-[15px] text-xl hover:bg-hover disabled:text-disabled disabled:hover:bg-transparent"
            aria-label="Mehr"
          >
            +
          </button>
        </div>

        {open && !p.soldOut && previewMissing > 0 && (
          <button
            type="button"
            onClick={() => change(qty + previewMissing)}
            className="action-link text-sm"
            title="Den angefangenen Karton selbst auffüllen"
          >
            +{previewMissing} auffüllen
          </button>
        )}

        <span className="ml-auto text-right text-sm" aria-live="polite">
          {pending || !synced ? (
            "speichert …"
          ) : myQty > 0 ? (
            myAllocated === myQty ? (
              <>✓ Deine {myQty} sind dabei</>
            ) : (
              <>
                {myAllocated} von {myQty} dabei
              </>
            )
          ) : null}
        </span>
      </div>
      {error && <p className="notice tone-rueebli mt-4 text-sm">{error}</p>}
    </article>
  );
}
