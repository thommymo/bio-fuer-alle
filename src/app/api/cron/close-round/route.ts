import { getOpenRound } from "@/lib/rounds";

/**
 * Vercel Cron (siehe vercel.json): schliesst die Runde pünktlich am Freitag.
 * Ohne Cron passiert das beim nächsten Seitenaufruf ebenfalls.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const r = await getOpenRound();
  return Response.json({ openRoundId: r.id, deadline: r.deadline });
}
