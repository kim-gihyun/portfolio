"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "@/lib/data/profile";

export function Nav() {
  const pathname = usePathname();
  const items = pathname === "/" ? navItems.filter(item => item.href !== "/") : navItems;

  return (
    <nav className="site-menu" aria-label="Main navigation">
      {items.map(({ href, label }) => {
        const current = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} data-cursor="link">
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
