import { MIN_ORDER_RAPPEN } from "@/lib/allocation";
import { formatDeadline } from "@/lib/deadline";
import { chf } from "@/lib/money";
import { Countdown } from "./countdown";
import { Scribble } from "./scribble";

/**
 * Kopf jeder Runde: eine klare Aussage (wie viel fehlt noch), darunter
 * Fortschritt und Bestellschluss. Kein Kasten – Typografie und Weissraum tragen.
 */
export function RoundBanner({
  deadline,
  orderValueRappen,
  people,
  title,
}: {
  deadline: Date;
  orderValueRappen: number;
  people: number;
  /** Optional eigener Titel statt der Aussage zum Bestellwert */
  title?: React.ReactNode;
}) {
  const reached = orderValueRappen >= MIN_ORDER_RAPPEN;
  const pct = Math.min(100, (orderValueRappen / MIN_ORDER_RAPPEN) * 100);
  const missing = MIN_ORDER_RAPPEN - orderValueRappen;

  return (
    <section className="space-y-6">
      <h1 className="title max-w-4xl pb-2 text-[40px] sm:text-[56px]">
        {title ??
          (reached ? (
            <>
              Gratisversand erreicht, wir bestellen am <Scribble tone="minze">Freitag</Scribble>
            </>
          ) : (
            <>
              Bis zum Gratisversand fehlen noch <Scribble>{chf(missing)}</Scribble>
            </>
          ))}
      </h1>

      <div className="max-w-3xl space-y-2">
        <div
          className="h-3 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={MIN_ORDER_RAPPEN / 100}
          aria-valuenow={orderValueRappen / 100}
          aria-label="Bestellwert in vollen Kartons"
        >
          <div
            className={`h-full rounded-full transition-all ${reached ? "bg-minze" : "bg-sesam"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <span>
            <b className="tabular">{chf(orderValueRappen)}</b> von {chf(MIN_ORDER_RAPPEN)} in vollen Kartons
          </span>
          <span>
            Bestellschluss <b>{formatDeadline(deadline)}</b> · <Countdown deadline={deadline.toISOString()} />
          </span>
          <span>
            {people} {people === 1 ? "Person" : "Personen"} dabei
          </span>
        </p>
      </div>
    </section>
  );
}
