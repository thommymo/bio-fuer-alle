import Link from "next/link";
import { canMarkPaid, requireUser } from "@/auth";
import { SplitList } from "@/components/round-tables";
import { formatDate, formatDeadline } from "@/lib/deadline";
import { chf } from "@/lib/money";
import { paidUserIds } from "@/lib/payments";
import { ROUND_STATUS } from "@/lib/round-status";
import { getOpenRound, listRounds, loadRound } from "@/lib/rounds";

export default async function OrdersPage({ searchParams }: PageProps<"/bestellungen">) {
  const user = await requireUser();
  const canMark = canMarkPaid(user.email);
  const open = await getOpenRound();
  const rounds = (await listRounds(30)).filter((x) => x.status !== "carried_over");
  const { round: roundParam } = await searchParams;

  // Standard: zuletzt abgeschlossene Runde – sonst die offene.
  const lastBilled = rounds.find((x) => x.status === "closed" || x.status === "ordered");
  const selectedId = Number(roundParam) || lastBilled?.id || open.id;
  const view = await loadRound(selectedId);

  if (!view) {
    return (
      <div className="space-y-6">
        <h1 className="title text-[40px]">Bestellungen</h1>
        <p>
          Diese Runde gibt es nicht.{" "}
          <Link href="/bestellungen" className="link">
            Zur letzten Runde
          </Link>
        </p>
      </div>
    );
  }

  const r = view.round;
  const billable = r.status === "closed" || r.status === "ordered";
  const paid = billable ? await paidUserIds(r.id) : undefined;
  const orderValue = r.status === "open" ? view.allocation.orderValueRappen : (r.orderValueRappen ?? 0);

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="title text-[40px]">Bestellungen</h1>
          <p>Wer was bekommt, was es kostet und wer schon bezahlt hat.</p>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Runden">
          {rounds.map((x) => (
            <Link
              key={x.id}
              href={`/bestellungen?round=${x.id}`}
              aria-current={x.id === r.id ? "page" : undefined}
              className={`flex items-center gap-2 rounded-[16px] border px-3 py-1.5 text-sm font-bold transition ${
                x.id === r.id ? "border-light bg-hover" : "border-line hover:border-line-strong"
              }`}
            >
              {formatDate(x.deadline)}
              <span className={`status ${ROUND_STATUS[x.status].cls}`}>{ROUND_STATUS[x.status].label}</span>
            </Link>
          ))}
        </nav>
      </div>

      <section className="space-y-4">
        <h2 className="title text-[22px]">
          Runde bis {formatDeadline(r.deadline)}
          <span className={`status ml-3 align-middle ${ROUND_STATUS[r.status].cls}`}>
            {ROUND_STATUS[r.status].label}
          </span>
        </h2>
        <p>
          Bestellwert {chf(orderValue)}
          {r.orderedAt && ` · bestellt am ${formatDate(r.orderedAt)}`}
        </p>
        {r.status === "open" && (
          <p className="notice tone-lavendel">
            Diese Runde läuft noch. Die Aufteilung ist eine Prognose und kann sich bis Freitag 17:00 ändern.
          </p>
        )}
        {r.status === "carried_over" ? (
          <p className="notice tone-sesam">
            Diese Runde hat den Mindestbestellwert nicht erreicht. Alle Bestellungen wurden in die nächste Runde
            übernommen.
          </p>
        ) : (
          <SplitList view={view} paid={paid} canMark={canMark} highlightUserId={user.id} />
        )}
      </section>
    </div>
  );
}
