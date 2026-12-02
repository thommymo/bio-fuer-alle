"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addProductAction, type AddProductState } from "@/app/actions";

/** Eingeklappt nur eine Zeile; aufgeklappt Link-Feld. Ohne Produkte von Anfang an offen. */
export function AddProductForm({ startOpen = false }: { startOpen?: boolean }) {
  const [state, action, pending] = useActionState<AddProductState, FormData>(addProductAction, null);
  const [open, setOpen] = useState(startOpen);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.ok && input.current) input.current.value = "";
  }, [state]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
        className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-black/15 px-4 py-3 text-left text-sm text-black/60 transition hover:border-leaf-400 hover:bg-leaf-50 hover:text-leaf-800"
      >
        <span className="grid size-6 place-items-center rounded-full bg-leaf-100 text-leaf-700">+</span>
        Produkt von biofüralle hinzufügen
      </button>
    );
  }

  return (
    <section className="rounded-2xl border border-dashed border-leaf-300 bg-leaf-50 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Produkt hinzufügen</h2>
        {!startOpen && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-sm text-black/40 hover:text-black"
            aria-label="Schliessen"
          >
            ✕
          </button>
        )}
      </div>
      <p className="text-sm text-black/60">
        Link von{" "}
        <a href="https://biofueralle.ch" target="_blank" rel="noreferrer" className="text-leaf-700 hover:underline">
          biofueralle.ch
        </a>{" "}
        einfügen – Preis und Kartongrösse kommen automatisch.
      </p>
      <form action={action} className="mt-3 flex gap-2">
        <input
          ref={input}
          name="url"
          type="text"
          inputMode="url"
          autoComplete="off"
          required
          placeholder="https://biofueralle.ch/…"
          className="min-w-0 flex-1 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200"
          aria-label="Link zum Produkt auf biofueralle.ch"
        />
        <button
          disabled={pending}
          className="whitespace-nowrap rounded-lg bg-leaf-600 px-4 py-2 text-sm font-medium text-white hover:bg-leaf-700 disabled:opacity-60"
        >
          {pending ? "Prüfe …" : "Hinzufügen"}
        </button>
      </form>
      {state && (
        <p key={state.at} role="status" className={`mt-2 text-sm ${state.ok ? "text-leaf-700" : "text-red-700"}`}>
          {state.ok ? `✓ ${state.message}` : state.error}
        </p>
      )}
    </section>
  );
}
