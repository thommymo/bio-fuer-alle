import { redirect } from "next/navigation";
import { ALLOWED_DOMAIN, devLoginEnabled, getCurrentUser } from "@/auth";
import { devSignInAction, googleSignInAction } from "@/app/actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const { error } = await searchParams;

  return (
    <div className="mx-auto mt-12 max-w-sm rounded-2xl border border-black/5 bg-white p-8 shadow-sm">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-leaf-600 text-2xl text-white">🌱</div>
        <h1 className="text-xl font-semibold">Tofu-Sammelbestellung</h1>
        <p className="mt-1 text-sm text-black/60">
          Jeden Freitag gemeinsam bei biofüralle.ch bestellen.
        </p>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Anmeldung nicht möglich. Nur Konten mit @{ALLOWED_DOMAIN} sind zugelassen.
        </p>
      )}

      <form action={googleSignInAction}>
        <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-black/10 bg-white px-4 py-2.5 font-medium shadow-sm transition hover:bg-black/[.03]">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
            <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.3-4.7 3.3-8z" />
            <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
            <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z" />
            <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
          </svg>
          Mit Google anmelden
        </button>
      </form>
      <p className="mt-3 text-center text-xs text-black/50">Nur für @{ALLOWED_DOMAIN}</p>

      {devLoginEnabled && (
        <form action={devSignInAction} className="mt-8 space-y-2 border-t border-dashed border-black/10 pt-6">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">Dev-Login (nur lokal)</p>
          <input
            name="name"
            placeholder="Name"
            className="w-full rounded-md border border-black/10 px-3 py-2 text-sm"
          />
          <input
            name="email"
            type="email"
            required
            placeholder={`vorname@${ALLOWED_DOMAIN}`}
            className="w-full rounded-md border border-black/10 px-3 py-2 text-sm"
          />
          <button className="w-full rounded-md bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-200">
            Als Testperson anmelden
          </button>
        </form>
      )}
    </div>
  );
}
