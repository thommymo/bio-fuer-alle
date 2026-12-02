export const TIME_ZONE = "Europe/Zurich";
/** 5 = Freitag (Date#getDay) */
export const DEADLINE_WEEKDAY = 5;
export const DEADLINE_HOUR = 17;

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function zurichParts(d: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    min: Number(p.minute),
    s: Number(p.second),
  };
}

/** Offset von Zürich zu UTC in ms für einen Zeitpunkt. */
function offsetMs(d: Date) {
  const p = zurichParts(d);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - (d.getTime() - d.getMilliseconds());
}

/** Lokale Zürich-Zeit → UTC-Date (DST-sicher). */
function zurichToUtc(y: number, m: number, d: number, h: number, min: number) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  let t = guess - offsetMs(new Date(guess));
  t = guess - offsetMs(new Date(t));
  return new Date(t);
}

/** Nächster Freitag 17:00 (Zürich) strikt nach `after`. */
export function nextDeadline(after: Date = new Date()): Date {
  const p = zurichParts(after);
  for (let i = 0; i <= 7; i++) {
    const cal = new Date(Date.UTC(p.y, p.m - 1, p.d + i));
    if (cal.getUTCDay() !== DEADLINE_WEEKDAY) continue;
    const dl = zurichToUtc(
      cal.getUTCFullYear(),
      cal.getUTCMonth() + 1,
      cal.getUTCDate(),
      DEADLINE_HOUR,
      0,
    );
    if (dl.getTime() > after.getTime()) return dl;
  }
  throw new Error("unreachable");
}

export function formatDeadline(d: Date) {
  return new Intl.DateTimeFormat("de-CH", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDate(d: Date) {
  return new Intl.DateTimeFormat("de-CH", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}
