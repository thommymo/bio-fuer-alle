"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      className={`rounded-md px-2 py-1.5 transition sm:px-3 ${
        active ? "bg-leaf-100 font-medium text-leaf-900" : "text-black/60 hover:bg-black/5 hover:text-black"
      }`}
    >
      {children}
    </Link>
  );
}
