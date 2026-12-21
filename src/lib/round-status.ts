import type { RoundStatus } from "@/db/schema";

export const ROUND_STATUS: Record<RoundStatus, { label: string; cls: string }> = {
  open: { label: "offen", cls: "tone-lavendel" },
  closed: { label: "zu bestellen", cls: "tone-sesam" },
  ordered: { label: "bestellt", cls: "tone-minze" },
  carried_over: { label: "übertragen (< 300)", cls: "tone-rueebli" },
};
