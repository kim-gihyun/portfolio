"use client";

import { useEffect, useRef } from "react";

export function Cursor() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cursor = ref.current;
    if (!cursor) return;
    const root = document.documentElement;
    const enabled = window.matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)");

    function hide() {
      root.classList.remove("circle-cursor-active");
    }

    function move(event: PointerEvent) {
      if (!enabled.matches || event.pointerType !== "mouse" || event.target instanceof HTMLIFrameElement) {
        hide();
        return;
      }
      const { clientX: x, clientY: y } = event;
      cursor!.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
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
