"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { prefersReducedMotion } from "@/lib/theme";

/* Rubber-band overscroll on every page except home.
   Scrolling past the top or bottom stretches the page with Apple's resistance curve
   (offset = (1 - 1 / (x·c/d + 1))·d: easy at first, ever stiffer, never past the screen),
   then it springs back once the wheel or finger lets go. Only <main> and the footer move;
   the fixed nav stays put. */

const C = .55;                 // Apple's rubber-band constant
const FOLLOW = .32;            // how tightly the page follows the pull
const RETURN = .16;            // spring-back speed
const RELEASE_MS = 110;        // a pause this long in wheel input counts as letting go
const WHEEL = .6;              // wheel input is damped so a quick flick doesn't over-stretch

export function RubberBand() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/" || prefersReducedMotion()) return;
    const root = document.documentElement;
    const targets = () =>
      [document.getElementById("main"), document.querySelector<HTMLElement>(".footer")].filter(Boolean) as HTMLElement[];

    let pull = 0;   // raw overscroll input, px: + pulled down past the top, - pulled up past the bottom
    let shown = 0;  // offset currently drawn
    let held = false;
    let frame = 0;
    let release = 0;
    let touchY: number | null = null;

    const band = (x: number) => {
      const d = window.innerHeight;
      return Math.sign(x) * (1 - 1 / ((Math.abs(x) * C) / d + 1)) * d;
    };
    const atTop = () => window.scrollY <= 0;
    const atBottom = () => window.scrollY + window.innerHeight >= root.scrollHeight - 1;
    const paint = (y: number) => {
      const t = Math.abs(y) < .1 ? "" : `translate3d(0,${y.toFixed(2)}px,0)`;
      targets().forEach(el => (el.style.transform = t));
    };
    const loop = () => {
      const target = held ? band(pull) : 0;
      shown += (target - shown) * (held ? FOLLOW : RETURN);
      if (!held && Math.abs(shown) < .1) {
        shown = 0;
        pull = 0;
        paint(0);
        frame = 0;
        return;
      }
      paint(shown);
      frame = requestAnimationFrame(loop);
    };
    const run = () => { if (!frame) frame = requestAnimationFrame(loop); };
    const letGo = () => { held = false; run(); };

    // feed a movement (+ = content moves down); returns true when the band owns it
    const feed = (delta: number) => {
      if (root.classList.contains("is-reading")) return false; // a reading view is open over the page
      const intoTop = atTop() && delta > 0;
      const intoBottom = atBottom() && delta < 0;
      if (pull === 0 && !intoTop && !intoBottom) return false;
      const next = pull + delta;
      // reversing out of a stretch stops at rest instead of crossing to the other edge
      pull = pull !== 0 && Math.sign(next) !== Math.sign(pull) ? 0 : next;
      held = pull !== 0;
      run();
      return true;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || (e.target as Element | null)?.closest?.("[data-lenis-prevent]")) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
      if (!feed(-dy * WHEEL)) return;
      // while stretched, keep the wheel from Lenis so the page doesn't scroll underneath
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(release);
      release = window.setTimeout(letGo, RELEASE_MS);
    };
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0]?.clientY ?? null; };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (touchY === null || y === undefined) return;
      const delta = y - touchY;
      touchY = y;
      if (feed(delta)) e.preventDefault(); // replaces the browser's own bounce / pull-to-refresh
    };
    const onTouchEnd = () => { touchY = null; if (pull !== 0) letGo(); };

    // capture on window so the band sees the wheel before Lenis does
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    root.style.overscrollBehaviorY = "none";
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(release);
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      root.style.overscrollBehaviorY = "";
      paint(0);
    };
  }, [pathname]);

  return null;
}
