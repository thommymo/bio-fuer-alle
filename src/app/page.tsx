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
    <div className="space-y-6 pb-16 lg:pb-0">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hallo {user.name?.split(" ")[0]} 👋</h1>
        <p className="text-black/60">Wähle, was du möchtest. Nach Bestellschluss bestellen wir gemeinsam.</p>
        <details className="group mt-2 text-sm">
          <summary className="cursor-pointer list-none text-leaf-700 hover:underline">
            <span className="inline-block transition group-open:rotate-90">›</span> So funktioniert&apos;s
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-black/70">
            <li>Bestellt wird nur in ganzen Kartons, so wie biofüralle es verlangt.</li>
            <li>
              Was nicht in einen vollen Karton passt, fällt raus – <b>wer zuletzt bestellt hat, zuerst</b>. Diese
              Stück kommen automatisch mit Vorrang in die nächste Woche.
            </li>
            <li>
              Bestellt wird erst ab {chf(MIN_ORDER_RAPPEN)} (gratis Versand). Sonst geht alles in die nächste
              Woche.
            </li>
          </ul>
        </details>
      </div>

      {prev?.status === "carried_over" && (
        <Notice tone="amber">
          Letzte Woche wurde der Mindestbestellwert nicht erreicht ({chf(prev.orderValueRappen ?? 0)}). Alle
          Bestellungen wurden in diese Runde übernommen.
        </Notice>
      )}

      {lastView && lastTotal > 0 && (
        <Notice tone={last!.status === "ordered" ? "green" : "blue"}>
          Runde vom {formatDate(last!.deadline)}:{" "}
          {last!.status === "ordered" ? "bei biofüralle bestellt" : "wird demnächst bestellt"}. Du bekommst{" "}
          {lastView.products
            .filter((p) => (lastMine?.get(p.id)?.allocated ?? 0) > 0)
            .map((p) => `${lastMine!.get(p.id)!.allocated}× ${p.name}`)
            .join(", ")}{" "}
          für <b>{chf(lastTotal)}</b>.
        </Notice>
      )}

      <RoundBanner
        deadline={open.deadline}
        orderValueRappen={allocation.orderValueRappen}
        people={lines.size}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="grid h-fit gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <AddProductForm startOpen={products.length === 0} />
          </div>
          {products.length === 0 && (
            <p className="rounded-2xl bg-white p-5 text-sm text-black/60 shadow-sm sm:col-span-2 lg:col-span-1 xl:col-span-2">
              Noch keine Produkte. Füge das erste mit einem Link von biofüralle hinzu.
            </p>
          )}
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

        <aside id="deine-bestellung" className="h-fit scroll-mt-20 space-y-3 rounded-2xl border border-black/5 bg-white p-5 shadow-sm lg:sticky lg:top-20">
          <h2 className="font-semibold">Deine Bestellung</h2>
          {myLines.length === 0 ? (
            <p className="text-sm text-black/50">Noch nichts ausgewählt.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {myLines.map(({ p, l }) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <span>
                    <span className="tabular font-medium">{l!.requested}×</span> {p.name}
                    {l!.allocated < l!.requested && (
                      <span className="block text-xs text-amber-800">
                        {l!.requested - l!.allocated} Stk noch nicht in vollem Karton
                      </span>
                    )}
                  </span>
                  <span className="tabular text-black/70">{chf(l!.requested * p.priceRappen)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="space-y-1 border-t border-black/5 pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-black/60">Gewünscht</span>
              <span className="tabular">{chf(myRequested)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Sicher dabei</span>
              <span className="tabular">{chf(myAllocated)}</span>
            </div>
          </div>
          {hasCarried && (
            <p className="rounded-lg bg-leaf-50 px-3 py-2 text-xs text-leaf-900">
              Ein Teil deiner Bestellung stammt aus einer früheren Runde und hat Vorrang.
            </p>
          )}
          <Link href="/uebersicht" className="block text-sm text-leaf-700 hover:underline">
            Wer bestellt was? →
          </Link>
        </aside>
      </div>

      {myLines.length > 0 && (
        <a
          href="#deine-bestellung"
          className="fixed inset-x-3 bottom-3 z-10 flex items-center justify-between rounded-2xl bg-foreground px-4 py-3 text-sm text-white shadow-lg lg:hidden"
        >
          <span>
            Deine Bestellung · {myLines.length} {myLines.length === 1 ? "Produkt" : "Produkte"}
          </span>
          <span className="tabular font-semibold">{chf(myRequested)} ↓</span>
        </a>
      )}
    </div>
  );
}

function Notice({ tone, children }: { tone: "amber" | "green" | "blue"; children: React.ReactNode }) {
  const cls = {
    amber: "bg-amber-50 text-amber-900 ring-amber-200",
    green: "bg-leaf-50 text-leaf-900 ring-leaf-200",
    blue: "bg-sky-50 text-sky-900 ring-sky-200",
  }[tone];
  return <div className={`rounded-xl px-4 py-3 text-sm ring-1 ${cls}`}>{children}</div>;
}
