"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { markSiteReady, markSiteRevealing } from "@/lib/site-ready";

const MIN_MS = 400;
const MAX_MS = 8000;  // never hold a visitor on the loader, whatever stalls

const once = (target: EventTarget, type: string) =>
  new Promise<void>(resolve => target.addEventListener(type, () => resolve(), { once: true }));

export function Preloader() {
  const [show, setShow] = useState(true);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
    const loaded = document.readyState === "complete" ? Promise.resolve() : once(window, "load");
    const fonts = document.fonts?.ready.then(() => undefined) ?? Promise.resolve();
    const scene = document.querySelector(".planet-canvas") && !document.querySelector('[data-planets3d="true"]')
      ? once(window, "planets:settled")
      : Promise.resolve();
    Promise.race([Promise.all([wait(MIN_MS), loaded, fonts, scene]), wait(MAX_MS)]).then(() => {
      if (cancelled) return;
      markSiteRevealing();
      setShow(false);
    });
    return () => { cancelled = true; };
  }, []);

  return <AnimatePresence onExitComplete={markSiteReady}>
    {show && <motion.div className="preloader" role="status" aria-label="Loading website"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}>
      <div className="preloader-monogram" aria-hidden>GK</div>
    </motion.div>}
  </AnimatePresence>;
}
