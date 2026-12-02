import { MIN_ORDER_RAPPEN } from "@/lib/allocation";
import { formatDeadline } from "@/lib/deadline";
import { chf } from "@/lib/money";
import { Countdown } from "./countdown";

export function RoundBanner({
  deadline,
  orderValueRappen,
  people,
}: {
  deadline: Date;
  orderValueRappen: number;
  people: number;
}) {
  const reached = orderValueRappen >= MIN_ORDER_RAPPEN;
  const pct = Math.min(100, (orderValueRappen / MIN_ORDER_RAPPEN) * 100);

  return (
    <section className="grid gap-4 rounded-2xl border border-black/5 bg-white p-5 shadow-sm md:grid-cols-[auto_1fr] md:items-center md:gap-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-black/50">Bestellschluss</p>
        <p className="text-2xl font-semibold tabular">{formatDeadline(deadline)}</p>
        <p className="text-sm text-black/60">
          <Countdown deadline={deadline.toISOString()} /> · {people}{" "}
          {people === 1 ? "Person" : "Personen"} dabei
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">Bestellwert</span>
          <span className="tabular">
            <b>{chf(orderValueRappen)}</b>
            <span className="text-black/50"> / {chf(MIN_ORDER_RAPPEN)}</span>
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-black/[.06]">
          <div
            className={`h-full rounded-full transition-all ${reached ? "bg-leaf-500" : "bg-amber-400"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1.5 text-sm">
          {reached ? (
            <span className="text-leaf-700">
              ✓ Gratis Versand erreicht – wird am Freitag bestellt.
            </span>
          ) : (
            <span className="text-black/70">
              Noch <b className="text-amber-800">{chf(MIN_ORDER_RAPPEN - orderValueRappen)}</b> bis zum
              Gratisversand – erst dann wird bestellt.
            </span>
          )}
        </p>
      </div>
    </section>
  );
}
