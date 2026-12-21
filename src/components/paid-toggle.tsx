"use client";

import { useOptimistic, useTransition } from "react";
import { setPaidAction } from "@/app/actions";

/** Admin: Zahlung einer Person für eine Runde abhaken. Speichert sofort. */
export function PaidToggle({
  roundId,
  userId,
  name,
  paid,
  compact = false,
  readOnly = false,
}: {
  roundId: number;
  userId: string;
  name: string;
  paid: boolean;
  /** Nur Checkbox ohne Status-Label */
  compact?: boolean;
  /** Nur Status anzeigen, nicht abhaken */
  readOnly?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(paid);

  if (readOnly) {
    return paid ? (
      <span className="status tone-minze">✓ bezahlt</span>
    ) : (
      <span className="status tone-sesam">offen</span>
    );
  }

  return (
    <label className="inline-flex cursor-pointer items-center gap-2 font-bold">
      <input
        type="checkbox"
        checked={optimistic}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          startTransition(async () => {
            setOptimistic(next);
            const res = await setPaidAction(roundId, userId, next);
            if (!res.ok) alert(res.error);
          });
        }}
        className="size-5"
        aria-label={`${name} hat bezahlt`}
      />
      {!compact &&
        (optimistic ? (
          <span className="status tone-minze">✓ bezahlt</span>
        ) : (
          <span className="status tone-sesam">offen</span>
        ))}
    </label>
  );
}
