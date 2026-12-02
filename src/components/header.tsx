import Link from "next/link";
import { getCurrentUser } from "@/auth";
import { signOutAction } from "@/app/actions";
import { NavLink } from "./nav-link";

export async function Header() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-lg bg-leaf-600 text-white">🌱</span>
          <span className="hidden sm:inline">Tofu-Sammelbestellung</span>
        </Link>
        {user && (
          <nav className="flex min-w-0 items-center gap-0.5 text-sm sm:gap-1">
            <NavLink href="/">Bestellen</NavLink>
            <NavLink href="/uebersicht">Übersicht</NavLink>
            {user.isAdmin && <NavLink href="/admin">Admin</NavLink>}
          </nav>
        )}
        {user && (
          <div className="ml-auto flex shrink-0 items-center gap-3 text-sm">
            <span className="hidden sm:contents">
            {user.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.image} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
            ) : (
              <span className="grid size-7 place-items-center rounded-full bg-leaf-100 text-xs font-semibold text-leaf-700">
                {user.name?.[0]?.toUpperCase()}
              </span>
            )}
            </span>
            <span className="hidden text-black/70 md:inline">{user.name}</span>
            <form action={signOutAction}>
              <button className="rounded-md px-2 py-1 text-black/50 hover:bg-black/5 hover:text-black">
                Abmelden
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
