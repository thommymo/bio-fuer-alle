"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function remaining(ms: number) {
  if (ms <= 0) return "abgelaufen";
  const min = Math.floor(ms / 60000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d > 0) return `noch ${d} ${d === 1 ? "Tag" : "Tage"} ${h} Std`;
  if (h > 0) return `noch ${h} Std ${m} Min`;
  return `noch ${m} Min`;
}

export function Countdown({ deadline }: { deadline: string }) {
  const target = new Date(deadline).getTime();
  const [now, setNow] = useState(() => Date.now());
  const router = useRouter();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (now >= target) router.refresh();
  }, [now, target, router]);

  const urgent = target - now < 1000 * 60 * 60 * 24;
  return (
    <span suppressHydrationWarning className={urgent ? "font-semibold text-amber-700" : ""}>
      {remaining(target - now)}
    </span>
  );
}
