"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addProductAction, type AddProductState } from "@/app/actions";

/** Eingeklappt ein Action Link; aufgeklappt Link-Feld. Ohne Produkte von Anfang an offen. */
export function AddProductForm({ startOpen = false }: { startOpen?: boolean }) {
  const [state, action, pending] = useActionState<AddProductState, FormData>(addProductAction, null);
  const [open, setOpen] = useState(startOpen);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.ok && input.current) input.current.value = "";
  }, [state]);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            requestAnimationFrame(() => input.current?.focus());
          }}
          className="action-link tone-lavendel"
        >
          + Produkt von biofüralle hinzufügen
        </button>
        {state?.ok && <span role="status">✓ {state.message}</span>}
      </div>
    );
  }

  return (
    <section className="card space-y-4 p-6" aria-labelledby="add-product-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="add-product-title" className="title text-[22px]">
            Produkt hinzufügen
          </h3>
          <p className="mt-1">
            Link von{" "}
            <a href="https://biofueralle.ch" target="_blank" rel="noreferrer" className="link">
              biofueralle.ch
            </a>{" "}
            einfügen. Preis und Kartongrösse kommen automatisch.
          </p>
        </div>
        {!startOpen && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-hover"
            aria-label="Schliessen"
          >
            ✕
          </button>
        )}
      </div>
      <form action={action} className="space-y-3">
        <label htmlFor="product-url" className="block text-sm font-bold">
          Link zum Produkt
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <input
            ref={input}
            id="product-url"
            name="url"
            type="text"
            inputMode="url"
            autoComplete="off"
            required
            placeholder="https://biofueralle.ch/Tofu-Rosso-200g"
            aria-invalid={state && !state.ok ? true : undefined}
            aria-describedby="product-url-status"
            className="input min-w-0 flex-1"
          />
          <button disabled={pending} className="btn-3d self-start">
            {pending ? "Prüfe …" : "Hinzufügen"}
          </button>
        </div>
        <div id="product-url-status" role="status">
          {state &&
            (state.ok ? (
              <span className="status tone-minze">✓ {state.message}</span>
            ) : (
              <span className="status tone-rueebli">{state.error}</span>
            ))}
        </div>
      </form>
    </section>
  );
}
