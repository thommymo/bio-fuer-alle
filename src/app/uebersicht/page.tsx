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
    <div className="space-y-12">
      <RoundBanner
        deadline={open.deadline}
        orderValueRappen={view.allocation.orderValueRappen}
        people={people}
        title="Wer bestellt was?"
      />
      <section className="space-y-4">
        <p className="max-w-3xl">
          Stand jetzt in der laufenden Runde. Steht hinter einer Zahl «davon X sicher», passt der Rest noch in
          keinen vollen Karton.
        </p>
        <PeopleMatrix view={view} highlightUserId={user.id} />
      </section>
    </div>
  );
}
