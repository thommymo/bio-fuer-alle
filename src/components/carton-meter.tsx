const MAX_CARTONS_SHOWN = 4;

/**
 * Zeigt Kartons als Kästchen: volle Kartons grün, angefangener Karton gelb,
 * leere Plätze grau.
 */
export function CartonMeter({
  total,
  packSize,
  soldOut,
}: {
  total: number;
  packSize: number;
  soldOut?: boolean;
}) {
  const full = Math.floor(total / packSize);
  const partial = total % packSize;
  const slots = full + (partial > 0 || full === 0 ? 1 : 0);
  const shown = Math.min(slots, MAX_CARTONS_SHOWN);
  const hidden = slots - shown;

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`${total} Stück bestellt, Karton à ${packSize}`}>
      {Array.from({ length: shown }, (_, i) => {
        const isFull = i < full;
        const filled = isFull ? packSize : i === full ? partial : 0;
        return (
          <div
            key={i}
            className="flex gap-px rounded-[6px] border border-line-strong p-0.5"
            title={isFull ? `Karton ${i + 1}: voll` : `Karton ${i + 1}: ${filled}/${packSize}`}
          >
            {Array.from({ length: packSize }, (_, j) => (
              <span
                key={j}
                className={`h-4 w-2 rounded-[3px] ${
                  soldOut ? "bg-line" : j < filled ? (isFull ? "bg-minze" : "bg-sesam") : "bg-line"
                }`}
              />
            ))}
          </div>
        );
      })}
      {hidden > 0 && <span className="text-sm">+{hidden} Kartons</span>}
    </div>
  );
}
