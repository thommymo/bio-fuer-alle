"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Aktiver Menüpunkt: fett mit Sesam-Strich darunter. */
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative px-2 py-1.5 text-sm font-bold transition sm:text-base ${
        active
          ? "after:absolute after:inset-x-2 after:-bottom-0.5 after:h-[3px] after:rounded-full after:bg-sesam"
          : "hover:opacity-75"
      }`}
    >
      {children}
    </Link>
  );
}
