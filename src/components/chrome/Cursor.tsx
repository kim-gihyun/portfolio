"use client";

import { useEffect, useRef } from "react";

export function Cursor() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cursor = ref.current;
    if (!cursor) return;
    const root = document.documentElement;
    const enabled = window.matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)");

    let last: { x: number; y: number; time: number } | undefined;
    let settle: number | undefined;

    function resetShape() {
      cursor!.style.removeProperty("--cursor-stretch");
      cursor!.style.removeProperty("--cursor-squash");
    }

    function hide() {
      last = undefined;
      window.clearTimeout(settle);
      resetShape();
      root.classList.remove("circle-cursor-active");
    }

    function move(event: PointerEvent) {
      if (!enabled.matches || event.pointerType !== "mouse" || event.target instanceof HTMLIFrameElement) {
        hide();
        return;
      }
      const { clientX: x, clientY: y, timeStamp: time } = event;
      cursor!.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
      if (last) {
        const dx = x - last.x;
        const dy = y - last.y;
        const speed = Math.hypot(dx, dy) / Math.max(8, time - last.time);
        const stretch = Math.min(.18, speed * .12);
        if (stretch > .005) {
          cursor!.style.setProperty("--cursor-angle", Math.atan2(dy, dx) + "rad");
          cursor!.style.setProperty("--cursor-stretch", String(1 + stretch));
          cursor!.style.setProperty("--cursor-squash", String(1 - stretch * .65));
        }
      }
      last = { x, y, time };
      window.clearTimeout(settle);
      settle = window.setTimeout(resetShape, 75);
      root.classList.add("circle-cursor-active");
    }

    window.addEventListener("pointermove", move, { passive: true, capture: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    enabled.addEventListener("change", hide);
    return () => {
      hide();
      window.removeEventListener("pointermove", move, true);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      enabled.removeEventListener("change", hide);
    };
  }, []);

  return <span ref={ref} className="circle-cursor" aria-hidden="true" />;
}
