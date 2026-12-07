"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { markSiteReady } from "@/lib/site-ready";

// a scattered star field (seeded, so the server and the browser draw the same sky)
const STARS = (() => {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => ({
    x: (rand() * 100).toFixed(2), y: (rand() * 100).toFixed(2),
    r: (.35 + rand() * rand() * 1.15).toFixed(2), o: (.2 + rand() * .7).toFixed(2),
  }));
})();

export function Preloader() {
  const [show, setShow] = useState(true);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const timer = setTimeout(() => setShow(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  return <AnimatePresence onExitComplete={markSiteReady}>
    {show && <motion.div className="preloader" role="status" aria-label="Loading website"
      initial={{ opacity: 1 }} exit={{ opacity: 0, scale: reduceMotion ? 1 : 1.03 }}
      transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}>
      {/* the home page's night sky, a monogram, and one moon in orbit around it */}
      <svg className="preloader-stars" aria-hidden>
        {STARS.map((s, i) => <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} opacity={s.o} />)}
      </svg>
      <div className="preloader-stage" aria-hidden>
        <span className="preloader-orbit" />
        <span className="preloader-monogram">GK</span>
      </div>
    </motion.div>}
  </AnimatePresence>;
}
