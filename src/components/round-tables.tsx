import { linesByUser } from "@/lib/allocation";
import { PaidToggle } from "./paid-toggle";
import { chf } from "@/lib/money";
import type { RoundView } from "@/lib/rounds";


/** Wer bestellt was – Personen × Produkte. */
export function PeopleMatrix({ view, highlightUserId }: { view: RoundView; highlightUserId?: string }) {
  const lines = linesByUser(view.chunks, view.allocation.byChunk);
  const people = [...lines.keys()]
    .map((id) => view.people.get(id)!)
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  if (people.length === 0) {
    return <p className="card p-6">Noch keine Bestellungen in dieser Runde.</p>;
  }

  return (
    <div className="table-wrap">
      <table className="min-w-[720px]">
        <caption className="sr-only">Bestellungen pro Person und Produkt</caption>
        <thead>
          <tr>
            <th >Person</th>
            {view.products.map((p) => (
              <th key={p.id} className="text-center">
                {p.name}
                <span className="block font-normal">{p.packSize}er</span>
              </th>
            ))}
            <th className="text-right">Betrag</th>
          </tr>
        </thead>
        <tbody>
          {people.map((u) => {
            const m = lines.get(u.id)!;
            const sum = view.products.reduce((s, p) => s + (m.get(p.id)?.allocated ?? 0) * p.priceRappen, 0);
            return (
              <tr
                key={u.id}
                className={u.id === highlightUserId ? "bg-hover" : ""}
              >
                <td className="font-bold">
                  {u.name}
                  {u.id === highlightUserId && <span className="font-normal"> (du)</span>}
                </td>
                {view.products.map((p) => {
                  const l = m.get(p.id);
                  if (!l?.requested)
                    return (
                      <td key={p.id} className="text-center" aria-label="nichts">
                        –
                      </td>
                    );
                  const cut = l.requested - l.allocated;
                  return (
                    <td key={p.id} className="tabular text-center">
                      <b>{l.requested}</b>
                      {cut > 0 && (
                        <span className="mt-1 block" title="Stück noch nicht in vollem Karton">
                          <span className="status tone-sesam">davon {l.allocated} sicher</span>
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="tabular text-right">{chf(sum)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td>
            {view.products.map((p) => {
              const s = view.allocation.products.get(p.id)!;
              return (
                <td key={p.id} className="tabular text-center">
                  {s.total}
                  <span className="block font-normal">
                    {s.cartons} Kt.{s.leftover ? ` +${s.leftover}` : ""}
                  </span>
                </td>
              );
            })}
            <td className="tabular text-right">{chf(view.allocation.orderValueRappen)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Was bei biofüralle in den Warenkorb muss. Basiert auf den zugeteilten Stück. */
export function ShopOrderList({ view }: { view: RoundView }) {
  const rows = view.products
    .map((p) => {
      const qty = view.chunks
        .filter((c) => c.productId === p.id)
        .reduce((s, c) => s + (view.allocation.byChunk.get(c.id) ?? 0), 0);
      return { p, qty, cartons: qty / p.packSize };
    })
    .filter((r) => r.qty > 0);
  const total = rows.reduce((s, r) => s + r.qty * r.p.priceRappen, 0);

  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">Bestellliste für biofüralle.ch</caption>
        <thead>
          <tr>
            <th >Art.-Nr.</th>
            <th >Produkt</th>
            <th className="text-right">Kartons</th>
            <th className="text-right">Stück</th>
            <th className="text-right">Betrag</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5}>
                Keine vollen Kartons.
              </td>
            </tr>
          )}
          {rows.map(({ p, qty, cartons }) => (
            <tr key={p.id}>
              <td className="font-mono">{p.articleNo}</td>
              <td>
                <a href={p.url} target="_blank" rel="noreferrer" className="link">
                  {p.name} {p.unit} ↗
                </a>
              </td>
              <td className="tabular text-right">
                {cartons} × {p.packSize}
              </td>
              <td className="tabular text-right font-bold">{qty}</td>
              <td className="tabular text-right">{chf(qty * p.priceRappen)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4}>
              Total
            </td>
            <td className="tabular text-right">{chf(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Aufteilung nach dem Liefern: wer bekommt was, schuldet wie viel und hat schon bezahlt. */
export function SplitList({
  view,
  paid,
  canMark = false,
  highlightUserId,
}: {
  view: RoundView;
  paid?: Set<string>;
  canMark?: boolean;
  highlightUserId?: string;
}) {
  const lines = linesByUser(view.chunks, view.allocation.byChunk);
  const rows = [...lines.entries()]
    .map(([uid, m]) => {
      const items = view.products
        .map((p) => ({ p, n: m.get(p.id)?.allocated ?? 0 }))
        .filter((x) => x.n > 0);
      return {
        user: view.people.get(uid)!,
        items,
        sum: items.reduce((s, x) => s + x.n * x.p.priceRappen, 0),
      };
    })
    .filter((r) => r.items.length > 0)
    .sort((a, b) => a.user.name.localeCompare(b.user.name, "de"));

  if (rows.length === 0) return <p>Niemand bekommt etwas aus dieser Runde.</p>;

  const paidRows = paid ? rows.filter((r) => paid.has(r.user.id)) : [];
  const openSum = rows.filter((r) => !paid?.has(r.user.id)).reduce((s, r) => s + r.sum, 0);

  return (
    <div className="space-y-4">
      {paid && (
        <p>
          <b>
            {paidRows.length} von {rows.length}
          </b>{" "}
          haben bezahlt{openSum > 0 && <> · noch offen {chf(openSum)}</>}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <div
            key={r.user.id}
            className={`card flex flex-col p-5 ${r.user.id === highlightUserId ? "ring-2 ring-sesam" : ""}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">{r.user.name}</span>
              <span className="title tabular text-[22px]">{chf(r.sum)}</span>
            </div>
            <p className="text-sm">{r.user.email}</p>
            <ul className="mt-3 space-y-1">
              {r.items.map(({ p, n }) => (
                <li key={p.id}>
                  <span className="tabular">{n}×</span> {p.name}
                </li>
              ))}
            </ul>
            {paid && (
              <div className="mt-auto pt-4">
                <PaidToggle
                  roundId={view.round.id}
                  userId={r.user.id}
                  name={r.user.name}
                  paid={paid.has(r.user.id)}
                  readOnly={!canMark}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
