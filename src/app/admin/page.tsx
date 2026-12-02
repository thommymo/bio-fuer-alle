import Link from "next/link";
import { asc, eq, isNull } from "drizzle-orm";
import { requireAdmin } from "@/auth";
import {
  closeNowAction,
  markOrderedAction,
  refreshProductsAction,
  reopenOrderedAction,
  updateProductAction,
} from "@/app/actions";
import { DeleteProductButton } from "@/components/delete-product-button";
import { PeopleMatrix, ShopOrderList, SplitList } from "@/components/round-tables";
import { db } from "@/db";
import { products as productsTable, users, type RoundStatus } from "@/db/schema";
import { formatDate, formatDeadline } from "@/lib/deadline";
import { chf } from "@/lib/money";
import { openRoundQtyByProduct } from "@/lib/products";
import { getOpenRound, listRounds, loadRound } from "@/lib/rounds";

const STATUS: Record<RoundStatus, { label: string; cls: string }> = {
  open: { label: "offen", cls: "bg-sky-100 text-sky-900" },
  closed: { label: "zu bestellen", cls: "bg-amber-100 text-amber-900" },
  ordered: { label: "bestellt", cls: "bg-leaf-100 text-leaf-900" },
  carried_over: { label: "übertragen (< 300)", cls: "bg-black/5 text-black/60" },
};

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const open = await getOpenRound();
  const rounds = await listRounds(30);
  const { round: roundParam, refreshed, failed } = await searchParams;

  // Standard: älteste Runde, die noch bestellt werden muss – sonst die offene.
  const toOrder = rounds.filter((r) => r.status === "closed").at(-1);
  const selectedId = Number(roundParam) || toOrder?.id || open.id;
  const view = (await loadRound(selectedId))!;
  const r = view.round;
  const allProducts = await db
    .select({ p: productsTable, addedBy: users.name })
    .from(productsTable)
    .leftJoin(users, eq(users.id, productsTable.addedBy))
    .where(isNull(productsTable.deletedAt))
    .orderBy(asc(productsTable.sortOrder));
  const openQty = await openRoundQtyByProduct(open.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="text-black/60">Bestellliste für biofüralle, Aufteilung und Produkte.</p>
        </div>
        <nav className="flex flex-wrap gap-1.5">
          {rounds.map((x) => (
            <Link
              key={x.id}
              href={`/admin?round=${x.id}`}
              className={`rounded-lg px-2.5 py-1.5 text-xs ring-1 transition ${
                x.id === r.id ? "bg-foreground text-white ring-foreground" : "bg-white ring-black/10 hover:ring-black/30"
              }`}
            >
              {formatDate(x.deadline)}
              <span className={`ml-1.5 rounded px-1 py-px ${x.id === r.id ? "bg-white/20" : STATUS[x.status].cls}`}>
                {STATUS[x.status].label}
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
        <div>
          <p className="text-xs uppercase tracking-wide text-black/50">Runde</p>
          <p className="text-lg font-semibold">
            Deadline {formatDeadline(r.deadline)}{" "}
            <span className={`ml-1 rounded-md px-2 py-0.5 text-sm ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
          </p>
          <p className="text-sm text-black/60">
            Bestellwert {chf(r.status === "open" ? view.allocation.orderValueRappen : (r.orderValueRappen ?? 0))}
            {r.orderedAt && ` · bestellt am ${formatDate(r.orderedAt)}`}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          {r.status === "open" && view.allocation.reachesMinimum && (
            <form action={closeNowAction}>
              <button className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-200">
                Jetzt abschliessen (vor Freitag)
              </button>
            </form>
          )}
          {r.status === "closed" && (
            <form action={markOrderedAction}>
              <input type="hidden" name="roundId" value={r.id} />
              <button className="rounded-lg bg-leaf-600 px-4 py-2 text-sm font-medium text-white hover:bg-leaf-700">
                ✓ Bei biofüralle bestellt
              </button>
            </form>
          )}
          {r.status === "ordered" && (
            <form action={reopenOrderedAction}>
              <input type="hidden" name="roundId" value={r.id} />
              <button className="rounded-lg px-3 py-2 text-sm text-black/60 ring-1 ring-black/10 hover:bg-black/5">
                Doch nicht bestellt
              </button>
            </form>
          )}
        </div>
      </section>

      {r.status === "carried_over" ? (
        <p className="rounded-xl bg-black/[.03] p-4 text-sm text-black/60">
          Diese Runde hat den Mindestbestellwert nicht erreicht. Alle Bestellungen wurden in die nächste Runde
          übernommen.
        </p>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">
              Bestellliste für biofüralle.ch
              {r.status === "open" && <span className="ml-2 text-sm font-normal text-black/50">(Prognose)</span>}
            </h2>
            <ShopOrderList view={view} />
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Aufteilung</h2>
            <SplitList view={view} />
          </section>
          {r.status === "open" && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Alle Wünsche</h2>
              <PeopleMatrix view={view} />
            </section>
          )}
        </>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Produkte</h2>
          <form action={refreshProductsAction}>
            <button className="rounded-lg px-3 py-1.5 text-sm ring-1 ring-black/10 hover:bg-black/5">
              ↻ Alle von biofüralle aktualisieren
            </button>
          </form>
        </div>
        {refreshed !== undefined && (
          <div
            className={`rounded-xl px-4 py-3 text-sm ring-1 ${
              failed ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-leaf-50 text-leaf-900 ring-leaf-200"
            }`}
          >
            {refreshed} Produkte aktualisiert.
            {failed && <span className="mt-1 block whitespace-pre-line">Nicht möglich: {String(failed)}</span>}
          </div>
        )}
        <div className="overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
          <table className="w-full min-w-[840px] text-sm">
            <thead className="border-b border-black/5 bg-black/[.02] text-left text-xs uppercase tracking-wide text-black/50">
              <tr>
                <th className="px-3 py-2">Produkt</th>
                <th className="px-3 py-2">Preis/Stk (CHF)</th>
                <th className="px-3 py-2">Mindestmenge</th>
                <th className="px-3 py-2">Karton</th>
                <th className="px-3 py-2">Vergriffen</th>
                <th className="px-3 py-2">Aktiv</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {allProducts.map(({ p, addedBy }) => (
                <tr key={p.id} className="border-b border-black/5 last:border-0">
                  <td className="px-3 py-2">
                    {p.name} <span className="text-black/50">{p.unit}</span>
                    <span className="block text-xs text-black/40">
                      <a href={p.url} target="_blank" rel="noreferrer" className="font-mono hover:underline">
                        {p.articleNo}
                      </a>
                      {addedBy ? ` · von ${addedBy}` : " · Testdaten"}
                      {p.checkedAt && ` · geprüft ${formatDate(p.checkedAt)}`}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <form id={`product-${p.id}`} action={updateProductAction}>
                      <input type="hidden" name="id" value={p.id} />
                    </form>
                    <input
                      form={`product-${p.id}`}
                      name="price"
                      defaultValue={(p.priceRappen / 100).toFixed(2)}
                      className="tabular w-20 rounded-md border border-black/10 px-2 py-1"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      form={`product-${p.id}`}
                      name="minQty"
                      type="number"
                      min={1}
                      defaultValue={p.minQty}
                      className="tabular w-16 rounded-md border border-black/10 px-2 py-1"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      form={`product-${p.id}`}
                      name="packSize"
                      type="number"
                      min={1}
                      defaultValue={p.packSize}
                      className="tabular w-16 rounded-md border border-black/10 px-2 py-1"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input form={`product-${p.id}`} type="checkbox" name="soldOut" defaultChecked={p.soldOut} className="size-4" />
                  </td>
                  <td className="px-3 py-2">
                    <input form={`product-${p.id}`} type="checkbox" name="active" defaultChecked={p.active} className="size-4" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1.5">
                      <button
                        form={`product-${p.id}`}
                        className="rounded-md px-2.5 py-1 text-xs ring-1 ring-black/10 hover:bg-black/5"
                      >
                        Speichern
                      </button>
                      <DeleteProductButton productId={p.id} name={p.name} orderedQty={openQty.get(p.id) ?? 0} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-black/50">
          Neue Produkte fügen alle auf der Bestellseite per Link hinzu. „Aktualisieren“ holt Preise,
          Mindestmengen, Kartongrössen und Verfügbarkeit neu vom Shop. „Aktiv“ abwählen blendet ein Produkt vorübergehend aus. Löschen geht nur, solange in der aktuellen Runde niemand davon bestellt hat.
        </p>
      </section>
    </div>
  );
}
