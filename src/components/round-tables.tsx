import { linesByUser } from "@/lib/allocation";
import { chf } from "@/lib/money";
import type { RoundView } from "@/lib/rounds";

const th = "px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-black/50";
const td = "px-3 py-2";

/** Wer bestellt was – Personen × Produkte. */
export function PeopleMatrix({ view, highlightUserId }: { view: RoundView; highlightUserId?: string }) {
  const lines = linesByUser(view.chunks, view.allocation.byChunk);
  const people = [...lines.keys()]
    .map((id) => view.people.get(id)!)
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  if (people.length === 0) {
    return <p className="rounded-2xl bg-white p-6 text-sm text-black/50">Noch keine Bestellungen in dieser Runde.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-black/5 bg-black/[.02]">
          <tr>
            <th className={th}>Person</th>
            {view.products.map((p) => (
              <th key={p.id} className={`${th} text-center`}>
                {p.name}
                <span className="block font-normal normal-case text-black/40">{p.packSize}er</span>
              </th>
            ))}
            <th className={`${th} text-right`}>Betrag</th>
          </tr>
        </thead>
        <tbody>
          {people.map((u) => {
            const m = lines.get(u.id)!;
            const sum = view.products.reduce((s, p) => s + (m.get(p.id)?.allocated ?? 0) * p.priceRappen, 0);
            return (
              <tr
                key={u.id}
                className={`border-b border-black/5 last:border-0 ${u.id === highlightUserId ? "bg-leaf-50/60" : ""}`}
              >
                <td className={`${td} font-medium`}>{u.name}</td>
                {view.products.map((p) => {
                  const l = m.get(p.id);
                  if (!l?.requested) return <td key={p.id} className={`${td} text-center text-black/20`}>–</td>;
                  const cut = l.requested - l.allocated;
                  return (
                    <td key={p.id} className={`${td} tabular text-center`}>
                      <span className={cut ? "text-amber-800" : ""}>{l.requested}</span>
                      {cut > 0 && (
                        <span className="ml-1 text-xs text-amber-700" title="Stück noch nicht in vollem Karton">
                          ({l.allocated} fix)
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className={`${td} tabular text-right`}>{chf(sum)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t border-black/10 bg-black/[.02] font-medium">
          <tr>
            <td className={td}>Total</td>
            {view.products.map((p) => {
              const s = view.allocation.products.get(p.id)!;
              return (
                <td key={p.id} className={`${td} tabular text-center`}>
                  {s.total}
                  <span className="block text-xs font-normal text-black/50">
                    {s.cartons} Kt.{s.leftover ? ` +${s.leftover}` : ""}
                  </span>
                </td>
              );
            })}
            <td className={`${td} tabular text-right`}>{chf(view.allocation.orderValueRappen)}</td>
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
    <div className="overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="border-b border-black/5 bg-black/[.02]">
          <tr>
            <th className={th}>Art.-Nr.</th>
            <th className={th}>Produkt</th>
            <th className={`${th} text-right`}>Kartons</th>
            <th className={`${th} text-right`}>Stück</th>
            <th className={`${th} text-right`}>Betrag</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className={`${td} text-black/50`}>
                Keine vollen Kartons.
              </td>
            </tr>
          )}
          {rows.map(({ p, qty, cartons }) => (
            <tr key={p.id} className="border-b border-black/5 last:border-0">
              <td className={`${td} font-mono text-xs`}>{p.articleNo}</td>
              <td className={td}>
                <a href={p.url} target="_blank" rel="noreferrer" className="hover:underline">
                  {p.name} {p.unit} ↗
                </a>
              </td>
              <td className={`${td} tabular text-right`}>
                {cartons} × {p.packSize}
              </td>
              <td className={`${td} tabular text-right font-semibold`}>{qty}</td>
              <td className={`${td} tabular text-right`}>{chf(qty * p.priceRappen)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-black/10 bg-black/[.02] font-semibold">
          <tr>
            <td className={td} colSpan={4}>
              Total
            </td>
            <td className={`${td} tabular text-right`}>{chf(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Aufteilung nach dem Liefern: wer bekommt was und schuldet wie viel. */
export function SplitList({ view }: { view: RoundView }) {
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

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((r) => (
        <div key={r.user.id} className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{r.user.name}</span>
            <span className="tabular font-semibold">{chf(r.sum)}</span>
          </div>
          <p className="text-xs text-black/50">{r.user.email}</p>
          <ul className="mt-2 space-y-0.5 text-sm">
            {r.items.map(({ p, n }) => (
              <li key={p.id}>
                <span className="tabular">{n}×</span> {p.name}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {rows.length === 0 && <p className="text-sm text-black/50">Niemand bekommt etwas aus dieser Runde.</p>}
    </div>
  );
}
