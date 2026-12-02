import Link from "next/link";
import { requireUser } from "@/auth";
import { AddProductForm } from "@/components/add-product-form";
import { ProductCard } from "@/components/product-card";
import { RoundBanner } from "@/components/round-banner";
import { linesByUser, MIN_ORDER_RAPPEN } from "@/lib/allocation";
import { formatDate } from "@/lib/deadline";
import { chf } from "@/lib/money";
import { getOpenRound, lastRoundForUser, loadRound, previousRound } from "@/lib/rounds";

export default async function OrderPage() {
  const user = await requireUser();
  const open = await getOpenRound();
  const view = (await loadRound(open.id))!;
  const { products, chunks, allocation } = view;

  const lines = linesByUser(chunks, allocation.byChunk);
  const mine = lines.get(user.id) ?? new Map();
  const myLines = products
    .map((p) => ({ p, l: mine.get(p.id) }))
    .filter((x) => x.l && x.l.requested > 0);
  const myRequested = myLines.reduce((s, { p, l }) => s + l!.requested * p.priceRappen, 0);
  const myAllocated = myLines.reduce((s, { p, l }) => s + l!.allocated * p.priceRappen, 0);
  const hasCarried = chunks.some((c) => c.userId === user.id && c.carriedOver);

  const [prev, last] = await Promise.all([previousRound(open.id), lastRoundForUser(user.id)]);
  const lastView = last && last.status !== "open" ? await loadRound(last.id) : null;
  const lastMine = lastView
    ? linesByUser(lastView.chunks, lastView.allocation.byChunk).get(user.id)
    : undefined;
  const lastTotal = lastView
    ? lastView.products.reduce((s, p) => s + (lastMine?.get(p.id)?.allocated ?? 0) * p.priceRappen, 0)
    : 0;

  return (
    <div className="space-y-12 pb-20 lg:pb-0">
      <div className="space-y-4">
        <p className="font-bold">Hallo {user.name?.split(" ")[0]}</p>
        <RoundBanner
          deadline={open.deadline}
          orderValueRappen={allocation.orderValueRappen}
          people={lines.size}
        />
        <details className="group max-w-3xl">
          <summary className="action-link list-none">So funktioniert&apos;s</summary>
          <ul className="mt-4 list-disc space-y-1.5 pl-5">
            <li>
              Bestellen bis <b>Freitag, 17:00</b>. Die Lieferung ist am <b>Donnerstag darauf</b> bei smartive.
            </li>
            <li>Bestellt wird nur in ganzen Kartons, so wie biofüralle es verlangt.</li>
            <li>
              Was nicht in einen vollen Karton passt, fällt raus: <b>Wer zuletzt bestellt hat, zuerst.</b> Diese
              Stück kommen automatisch mit Vorrang in die nächste Woche.
            </li>
            <li>
              Bestellt wird erst ab {chf(MIN_ORDER_RAPPEN)} (gratis Versand). Sonst geht alles in die nächste
              Woche.
            </li>
          </ul>
        </details>
      </div>

      {(prev?.status === "carried_over" || (lastView && lastTotal > 0)) && (
        <div className="space-y-3">
          {prev?.status === "carried_over" && (
            <p className="notice tone-sesam">
              Letzte Woche kam der Gratisversand nicht zustande ({chf(prev.orderValueRappen ?? 0)}). Alle
              Bestellungen sind in diese Runde übernommen.
            </p>
          )}
          {lastView && lastTotal > 0 && (
            <p className={`notice ${last!.status === "ordered" ? "tone-minze" : "tone-lavendel"}`}>
              Runde vom {formatDate(last!.deadline)}:{" "}
              {last!.status === "ordered" ? "bei biofüralle bestellt" : "wird demnächst bestellt"}. Du bekommst{" "}
              {lastView.products
                .filter((p) => (lastMine?.get(p.id)?.allocated ?? 0) > 0)
                .map((p) => `${lastMine!.get(p.id)!.allocated}× ${p.name}`)
                .join(", ")}{" "}
              für <b>{chf(lastTotal)}</b>.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section className="min-w-0 space-y-5" aria-labelledby="produkte">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="produkte" className="title text-[32px]">
              Produkte
            </h2>
          </div>
          <AddProductForm startOpen={products.length === 0} />
          {products.length === 0 ? (
            <p>Noch keine Produkte. Füge das erste mit einem Link von biofüralle hinzu.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {products.map((p) => {
                const s = allocation.products.get(p.id)!;
                const l = mine.get(p.id);
                return (
                  <ProductCard
                    key={p.id}
                    product={p}
                    total={s.total}
                    myQty={l?.requested ?? 0}
                    myAllocated={l?.allocated ?? 0}
                    open
                  />
                );
              })}
            </div>
          )}
        </section>

        <aside
          id="deine-bestellung"
          aria-labelledby="deine-bestellung-titel"
          className="card h-fit scroll-mt-28 space-y-4 p-6 lg:sticky lg:top-28"
        >
          <h2 id="deine-bestellung-titel" className="title text-[22px]">
            Deine Bestellung
          </h2>
          {myLines.length === 0 ? (
            <p>Noch nichts ausgewählt.</p>
          ) : (
            <ul className="space-y-3">
              {myLines.map(({ p, l }) => (
                <li key={p.id} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <span className="tabular font-bold">{l!.requested}×</span> {p.name}
                    {l!.allocated < l!.requested && (
                      <span className="mt-1 block">
                        <span className="status tone-sesam">
                          {l!.requested - l!.allocated} Stk noch ohne vollen Karton
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="tabular shrink-0">{chf(l!.requested * p.priceRappen)}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="space-y-1 border-t border-line pt-4">
            <div className="flex justify-between">
              <dt>Gewünscht</dt>
              <dd className="tabular">{chf(myRequested)}</dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="font-bold">Sicher dabei</dt>
              <dd className="title tabular text-[22px]">{chf(myAllocated)}</dd>
            </div>
          </dl>
          {hasCarried && (
            <p className="text-sm">Ein Teil deiner Bestellung stammt aus einer früheren Runde und hat Vorrang.</p>
          )}
          <Link href="/uebersicht" className="action-link tone-minze">
            Wer bestellt was?
          </Link>
        </aside>
      </div>

      {myLines.length > 0 && (
        <a
          href="#deine-bestellung"
          className="fixed inset-x-3 bottom-3 z-10 flex items-center justify-between rounded-[16px] border border-line-strong bg-raised px-4 py-3 lg:hidden"
        >
          <span className="truncate">
            Deine Bestellung · {myLines.length} {myLines.length === 1 ? "Produkt" : "Produkte"}
          </span>
          <span className="tabular shrink-0 pl-3 font-bold whitespace-nowrap">{chf(myRequested)} ↓</span>
        </a>
      )}
    </div>
  );
}
