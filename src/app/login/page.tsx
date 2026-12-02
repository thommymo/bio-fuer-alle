import { redirect } from "next/navigation";
import { ALLOWED_DOMAIN, devLoginEnabled, getCurrentUser } from "@/auth";
import { devSignInAction, googleSignInAction } from "@/app/actions";
import { Scribble } from "@/components/scribble";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const { error } = await searchParams;

  return (
    <div className="grid gap-12 pt-8 md:grid-cols-[1.2fr_1fr] md:items-center md:pt-16">
      <section className="space-y-6">
        <h1 className="title text-[40px] sm:text-[56px]">
          Sammelbestellung bei <Scribble>biofüralle.ch</Scribble>
        </h1>
        <p className="max-w-xl text-[22px]">
          Jede Woche füllen wir zusammen Kartons bei biofüralle.ch. Ab CHF 300.– ist der Versand gratis.
        </p>
      </section>

      <section className="card space-y-6 p-8">
        <div>
          <h2 className="title text-[22px]">Anmelden</h2>
          <p className="mt-1">Mit deinem Google-Konto von @{ALLOWED_DOMAIN}.</p>
        </div>

        {error && (
          <p className="notice tone-rueebli" role="alert">
            Anmeldung nicht möglich. Nur Konten mit @{ALLOWED_DOMAIN} sind zugelassen.
          </p>
        )}

        <form action={googleSignInAction}>
          <button className="btn-3d">Mit Google anmelden</button>
        </form>

        {devLoginEnabled && (
          <form action={devSignInAction} className="space-y-3 border-t border-line pt-6">
            <p className="font-bold">
              Test-Login <span className="status tone-sesam ml-1">nur lokal</span>
            </p>
            <div className="space-y-1">
              <label htmlFor="dev-name" className="block text-sm font-bold">
                Name
              </label>
              <input id="dev-name" name="name" placeholder="Anna Muster" className="input" />
            </div>
            <div className="space-y-1">
              <label htmlFor="dev-email" className="block text-sm font-bold">
                E-Mail
              </label>
              <input
                id="dev-email"
                name="email"
                type="email"
                required
                placeholder={`vorname@${ALLOWED_DOMAIN}`}
                className="input"
              />
            </div>
            <button className="btn">Als Testperson anmelden</button>
          </form>
        )}
      </section>
    </div>
  );
}
