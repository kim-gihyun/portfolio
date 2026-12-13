"use client";

import { useEffect, useRef } from "react";

const BACKGROUND = "html, body, main, section, .shell, .name-scene, .hero-grid, .page-head";
const NATIVE_CURSOR = "iframe, input, textarea, select, [contenteditable]:not([contenteditable='false'])";

export function Cursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!root || !dot || !ring) return;

    const enabled = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    const documentRoot = document.documentElement;
    let frame = 0;
    let x = 0, y = 0, ringX = 0, ringY = 0;
    let visible = false;

    const position = (element: HTMLElement, left: number, top: number) => {
      element.style.transform = "translate(" + left + "px," + top + "px)";
    };

    const tick = () => {
      ringX += (x - ringX) * .76;
      ringY += (y - ringY) * .76;
      if (Math.hypot(x - ringX, y - ringY) < .2) {
        ringX = x;
        ringY = y;
        frame = 0;
      } else {
        frame = requestAnimationFrame(tick);
      }
      position(ring, ringX, ringY);
    };

    const hide = () => {
      if (!visible) return;
      visible = false;
      documentRoot.classList.remove("has-glass-cursor");
      root.classList.remove("is-bare", "is-interactive");
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const move = (event: PointerEvent) => {
      const target = event.target;
      if (!enabled.matches || event.pointerType !== "mouse" || !(target instanceof Element) || target.closest(NATIVE_CURSOR)) {
        hide();
        return;
      }

      x = event.clientX;
      y = event.clientY;
      position(dot, x, y);
      if (!visible) {
        visible = true;
        ringX = x;
        ringY = y;
        position(ring, x, y);
        documentRoot.classList.add("has-glass-cursor");
      }

      root.classList.toggle("is-bare", target.matches(BACKGROUND));
      root.classList.toggle("is-interactive", Boolean(target.closest("a, button")));
      if (!frame) frame = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", move, { passive: true, capture: true });
    documentRoot.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    enabled.addEventListener("change", hide);
    return () => {
      hide();
      window.removeEventListener("pointermove", move, true);
      documentRoot.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      enabled.removeEventListener("change", hide);
    };
  }, []);

  return (
    <div ref={rootRef} className="glass-cursor" aria-hidden="true">
      <span ref={ringRef} className="glass-cursor-ring" />
      <span ref={dotRef} className="glass-cursor-dot" />
    </div>
  );
}
