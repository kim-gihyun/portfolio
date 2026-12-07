"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navItems, profile } from "@/lib/data/profile";
import { LiquidGlass } from "./LiquidGlass";

export function Nav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- Close the menu when the external router changes pages.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) return;

    const burger = burgerRef.current;
    const focusables = () =>
      Array.from(overlayRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []);
    const id = requestAnimationFrame(() => focusables()[0]?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      if (e.key !== "Tab") return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      burger?.focus();
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <header className={`nav ${scrolled ? "is-scrolled" : ""}`}>
        <div className="nav-inner shell nav-inner-centered">
          <LiquidGlass className="nav-links" label="Primary">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${isActive(item.href) ? "is-active" : ""}`}
                data-cursor="link"
              >

                <span>{item.label}</span>
              </Link>
            ))}
          </LiquidGlass>

          <div className="nav-right">
            <button
              ref={burgerRef}
              type="button"
              className={`nav-burger glass ${open ? "is-open" : ""}`}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              data-cursor="link"
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>
        {open && (
          <div
            ref={overlayRef}
            className="nav-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
          >
            <div className="nav-overlay-inner shell">
              <ul>
                {navItems.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={isActive(item.href) ? "is-active" : ""}>

                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="nav-overlay-foot readout">
                <span>{profile.location}</span>
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
