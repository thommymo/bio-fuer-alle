import { requireUser } from "@/auth";
import { RoundBanner } from "@/components/round-banner";
import { PeopleMatrix } from "@/components/round-tables";
import { getOpenRound, loadRound } from "@/lib/rounds";

export default async function OverviewPage() {
  const user = await requireUser();
  const open = await getOpenRound();
  const view = (await loadRound(open.id))!;
  const people = new Set(view.chunks.map((c) => c.userId)).size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Wer bestellt was?</h1>
        <p className="text-black/60">
          Aktuelle Runde. Gelbe Zahlen sind Stück, die noch keinen vollen Karton füllen – „fix“ zeigt, wie viele
          davon stand jetzt bestellt würden.
        </p>
      </div>
      <RoundBanner
        deadline={open.deadline}
        orderValueRappen={view.allocation.orderValueRappen}
        people={people}
      />
      <PeopleMatrix view={view} highlightUserId={user.id} />
    </div>
  );
}
