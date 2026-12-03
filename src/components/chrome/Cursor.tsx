"use client";

import { useEffect, useRef } from "react";

const BARE = "body,html,main,section,.container,.landing,.inner,.block,.entry," +
  ".roles,.about-grid,.about-body,.stats,.page-head,.shell,.name-scene";
const GROW = "a,button,.btn,.gallery img,.project,.fact,.tags span,.dock-link,.role-card";
const NATIVE = "iframe,input,textarea,select,[contenteditable]:not([contenteditable='false'])";

export function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    const docEl = document.documentElement;
    const enabled = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    let mx = window.innerWidth / 2, my = window.innerHeight / 2;
    let rx = mx, ry = my, shown = false, frame = 0;

    const loop = () => {
      rx += (mx - rx) * 0.35;
      ry += (my - ry) * 0.35;
      const moving = Math.abs(mx - rx) + Math.abs(my - ry) > .02;
      if (!moving) { rx = mx; ry = my; }
      ring.style.transform = "translate(" + rx + "px," + ry + "px)";
      frame = moving ? requestAnimationFrame(loop) : 0;
    };

    const hide = () => {
      docEl.classList.remove("has-cursor", "cursor-ready", "cursor-bare");
      ring.classList.remove("grow");
      shown = false;
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const move = (event: PointerEvent) => {
      const target = event.target;
      if (!enabled.matches || event.pointerType !== "mouse" || !(target instanceof Element) || target.closest(NATIVE)) {
        hide();
        return;
      }

      mx = event.clientX;
      my = event.clientY;
      dot.style.transform = "translate(" + mx + "px," + my + "px)";
      if (!shown) {
        docEl.classList.add("has-cursor", "cursor-ready");
        shown = true;
      }
      docEl.classList.toggle("cursor-bare", target.matches(BARE));
      ring.classList.toggle("grow", Boolean(target.closest(GROW)));
      if (!frame) frame = requestAnimationFrame(loop);
    };

    document.addEventListener("pointermove", move, { passive: true, capture: true });
    document.addEventListener("mouseleave", hide);
    window.addEventListener("blur", hide);
    enabled.addEventListener("change", hide);
    return () => {
      hide();
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("mouseleave", hide);
      window.removeEventListener("blur", hide);
      enabled.removeEventListener("change", hide);
    };
  }, []);

  return (
    <>
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
    </>
  );
}
