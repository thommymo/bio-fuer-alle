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
import { PaidToggle } from "@/components/paid-toggle";
import { PeopleMatrix, ShopOrderList, SplitList } from "@/components/round-tables";
import { db } from "@/db";
import { products as productsTable, users, type RoundStatus } from "@/db/schema";
import { formatDate, formatDeadline } from "@/lib/deadline";
import { chf } from "@/lib/money";
import { openBalances, paidUserIds } from "@/lib/payments";
import { openRoundQtyByProduct } from "@/lib/products";
import { getOpenRound, listRounds, loadRound } from "@/lib/rounds";

const STATUS: Record<RoundStatus, { label: string; cls: string }> = {
  open: { label: "offen", cls: "tone-lavendel" },
  closed: { label: "zu bestellen", cls: "tone-sesam" },
  ordered: { label: "bestellt", cls: "tone-minze" },
  carried_over: { label: "übertragen (< 300)", cls: "tone-rueebli" },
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
  const billable = r.status === "closed" || r.status === "ordered";
  const [paid, balances] = await Promise.all([
    billable ? paidUserIds(r.id) : Promise.resolve(undefined),
    openBalances(),
  ]);
  const openTotal = balances.reduce((s, b) => s + b.totalRappen, 0);

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="title text-[40px]">Admin</h1>
          <p>Bestellliste für biofüralle, Aufteilung und Produkte.</p>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Runden">
          {rounds.map((x) => (
            <Link
              key={x.id}
              href={`/admin?round=${x.id}`}
              aria-current={x.id === r.id ? "page" : undefined}
              className={`flex items-center gap-2 rounded-[16px] border px-3 py-1.5 text-sm font-bold transition ${
                x.id === r.id ? "border-light bg-hover" : "border-line hover:border-line-strong"
              }`}
            >
              {formatDate(x.deadline)}
              <span className={`status ${STATUS[x.status].cls}`}>
                {STATUS[x.status].label}
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <section className="card flex flex-wrap items-center gap-6 p-6">
        <div>
          <p className="text-sm font-bold">Runde</p>
          <p className="title text-[22px]">
            Deadline {formatDeadline(r.deadline)}{" "}
            <span className={`status ml-2 align-middle ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
          </p>
          <p className="mt-1">
            Bestellwert {chf(r.status === "open" ? view.allocation.orderValueRappen : (r.orderValueRappen ?? 0))}
            {r.orderedAt && ` · bestellt am ${formatDate(r.orderedAt)}`}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-4">
          {r.status === "open" && view.allocation.reachesMinimum && (
            <form action={closeNowAction}>
              <button className="btn">
                Jetzt abschliessen (vor Freitag)
              </button>
            </form>
          )}
          {r.status === "closed" && (
            <form action={markOrderedAction}>
              <input type="hidden" name="roundId" value={r.id} />
              <button className="btn-3d">
                Als bestellt markieren
              </button>
            </form>
          )}
          {r.status === "ordered" && (
            <form action={reopenOrderedAction}>
              <input type="hidden" name="roundId" value={r.id} />
              <button className="btn">
                Doch nicht bestellt
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="zahlungen">
        <h2 id="zahlungen" className="title text-[22px]">
          {balances.length === 0 ? (
            "Alle haben bezahlt"
          ) : (
            <>
              Offene Zahlungen · {chf(openTotal)}
            </>
          )}
        </h2>
        {balances.length === 0 ? (
          <p>Aus abgeschlossenen Runden ist nichts mehr offen.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <caption className="sr-only">Offene Zahlungen pro Person</caption>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Runden (abhaken = bezahlt)</th>
                  <th className="text-right">Offen</th>
                </tr>
              </thead>
              <tbody>
                {balances.map((b) => (
                  <tr key={b.userId}>
                    <td>
                      <b>{b.name}</b>
                      <span className="block">{b.email}</span>
                    </td>
                    <td>
                      <ul className="flex flex-wrap gap-x-6 gap-y-2">
                        {b.rounds.map((x) => (
                          <li key={x.roundId} className="flex items-center gap-2">
                            <PaidToggle roundId={x.roundId} userId={b.userId} name={b.name} paid={false} compact />
                            <Link href={`/admin?round=${x.roundId}`} className="link">
                              {formatDate(x.deadline)}
                            </Link>
                            <span className="tabular">{chf(x.amountRappen)}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="tabular text-right font-bold">{chf(b.totalRappen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {r.status === "carried_over" ? (
        <p className="notice tone-sesam">
          Diese Runde hat den Mindestbestellwert nicht erreicht. Alle Bestellungen wurden in die nächste Runde
          übernommen.
        </p>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="title text-[22px]">
              Bestellliste für biofüralle.ch
              {r.status === "open" && <span className="status tone-lavendel ml-3 align-middle">Prognose</span>}
            </h2>
            <ShopOrderList view={view} />
          </section>
          <section className="space-y-4">
            <h2 className="title text-[22px]">
              Aufteilung
              {!billable && <span className="status tone-lavendel ml-3 align-middle">Prognose</span>}
            </h2>
            <SplitList view={view} paid={paid} />
          </section>
          {r.status === "open" && (
            <section className="space-y-4">
              <h2 className="title text-[22px]">Alle Wünsche</h2>
              <PeopleMatrix view={view} />
            </section>
          )}
        </>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="title text-[22px]">Produkte</h2>
          <form action={refreshProductsAction}>
            <button className="btn">
              ↻ Alle von biofüralle aktualisieren
            </button>
          </form>
        </div>
        {refreshed !== undefined && (
          <div
            className={`notice ${failed ? "tone-sesam" : "tone-minze"}`}
          >
            {refreshed} Produkte aktualisiert.
            {failed && <span className="mt-1 block whitespace-pre-line">Nicht möglich: {String(failed)}</span>}
          </div>
        )}
        <div className="table-wrap">
          <table className="min-w-[860px]">
            <caption className="sr-only">Produkte bearbeiten</caption>
            <thead>
              <tr>
                <th>Produkt</th>
                <th>Preis/Stk (CHF)</th>
                <th>Mindestmenge</th>
                <th>Karton</th>
                <th>Vergriffen</th>
                <th>Aktiv</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {allProducts.map(({ p, addedBy }) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.name}</b> {p.unit}
                    <span className="block">
                      <a href={p.url} target="_blank" rel="noreferrer" className="link font-mono">
                        {p.articleNo}
                      </a>
                      {addedBy ? ` · von ${addedBy}` : " · Testdaten"}
                      {p.checkedAt && ` · geprüft ${formatDate(p.checkedAt)}`}
                    </span>
                  </td>
                  <td>
                    <form id={`product-${p.id}`} action={updateProductAction}>
                      <input type="hidden" name="id" value={p.id} />
                    </form>
                    <input
                      form={`product-${p.id}`}
                      name="price"
                      defaultValue={(p.priceRappen / 100).toFixed(2)}
                      className="input input-sm tabular w-24"
                    />
                  </td>
                  <td>
                    <input
                      form={`product-${p.id}`}
                      name="minQty"
                      type="number"
                      min={1}
                      defaultValue={p.minQty}
                      className="input input-sm tabular w-20"
                    />
                  </td>
                  <td>
                    <input
                      form={`product-${p.id}`}
                      name="packSize"
                      type="number"
                      min={1}
                      defaultValue={p.packSize}
                      className="input input-sm tabular w-20"
                    />
                  </td>
                  <td>
                    <input form={`product-${p.id}`} type="checkbox" name="soldOut" defaultChecked={p.soldOut} className="size-5" />
                  </td>
                  <td>
                    <input form={`product-${p.id}`} type="checkbox" name="active" defaultChecked={p.active} className="size-5" />
                  </td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <button
                        form={`product-${p.id}`}
                        className="btn"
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
        <p className="max-w-3xl text-sm">
          Neue Produkte fügen alle auf der Bestellseite per Link hinzu. „Aktualisieren“ holt Preise,
          Mindestmengen, Kartongrössen und Verfügbarkeit neu vom Shop. „Aktiv“ abwählen blendet ein Produkt vorübergehend aus. Löschen geht nur, solange in der aktuellen Runde niemand davon bestellt hat.
        </p>
      </section>
    </div>
  );
}
