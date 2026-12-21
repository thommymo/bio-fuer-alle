import Link from "next/link";
import { getCurrentUser } from "@/auth";
import { signOutAction } from "@/app/actions";
import { NavLink } from "./nav-link";
import { SmartiveLogo } from "./smartive-logo";

export async function Header() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-20 bg-canvas">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 sm:flex-nowrap sm:px-6 sm:py-6">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Sammelbestellung bei biofüralle.ch, Startseite">
          <SmartiveLogo height={22} />
          <span className="hidden border-l border-line-strong pl-3 font-bold md:inline">Sammelbestellung bei biofüralle.ch</span>
        </Link>
        {user && (
          <nav
            aria-label="Hauptnavigation"
            className="order-last -mx-2 flex w-full items-center gap-2 sm:order-none sm:mx-0 sm:ml-auto sm:w-auto sm:gap-4"
          >
            <NavLink href="/">Bestellen</NavLink>
            <NavLink href="/uebersicht">Übersicht</NavLink>
            <NavLink href="/bestellungen">Bestellungen</NavLink>
            {user.isAdmin && <NavLink href="/admin">Admin</NavLink>}
          </nav>
        )}
        {user && (
          <form action={signOutAction} className="ml-auto shrink-0 sm:ml-0">
            <button
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-hover"
              title={`Abmelden (${user.email})`}
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" className="hidden size-7 rounded-full sm:block" referrerPolicy="no-referrer" />
              ) : null}
              Abmelden
            </button>
          </form>
        )}
      </div>
    </header>
  );
}
