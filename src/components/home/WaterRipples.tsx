"use client";

import { useEffect, useRef } from "react";

const LIFETIME = 680;

export function WaterRipples() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const hero = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !hero || !ctx) return;
    const enabled = window.matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)");
    const rings: { x: number; y: number; start: number }[] = [];
    let width = 0, height = 0, frame = 0;
    let lastX = -1000, lastY = -1000, lastStart = -1000;
    let color = "28,76,101", alpha = .32;
    const clear = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      rings.length = 0;
      lastX = lastY = lastStart = -1000;
      ctx.clearRect(0, 0, width, height);
      delete canvas.dataset.active;
    };
    const size = () => {
      const rect = hero.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      clear();
    };
    const draw = (now: number) => {
      frame = 0;
      ctx.clearRect(0, 0, width, height);
      while (rings.length && now - rings[0].start >= LIFETIME) rings.shift();
      for (const { x, y, start } of rings) {
        const elapsed = now - start;
        for (let ring = 0; ring < 2; ring++) {
          const t = Math.max(0, (elapsed - ring * 72) / LIFETIME);
          if (t <= 0 || t >= 1) continue;
          const radius = 4 + 27 * (1 - (1 - t) ** 2);
          const opacity = alpha * (1 - t) ** 1.5 * (ring ? .55 : 1);
          ctx.beginPath();
          ctx.ellipse(x, y, radius, radius * .65, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${color},${opacity})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      if (rings.length) frame = requestAnimationFrame(draw);
      else delete canvas.dataset.active;
    };
    const move = (event: PointerEvent) => {
      if (!enabled.matches || event.pointerType !== "mouse") return;
      const now = performance.now();
      if (now - lastStart < 56) return;
      const rect = hero.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      if (Math.hypot(x - lastX, y - lastY) < 15) return;
      if (!rings.length) {
        const dark = document.documentElement.dataset.theme === "dark";
        color = dark ? "158,216,231" : "28,76,101";
        alpha = dark ? .46 : .32;
      }
      lastX = x; lastY = y; lastStart = now;
      if (rings.length >= 14) rings.shift();
      rings.push({ x, y, start: now });
      canvas.dataset.active = "true";
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const observe = new ResizeObserver(size);
    observe.observe(hero);
    size();
    enabled.addEventListener("change", clear);
    hero.addEventListener("pointermove", move, { passive: true });
    return () => {
      clear();
      observe.disconnect();
      enabled.removeEventListener("change", clear);
      hero.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} className="home-water-ripples" aria-hidden="true" />;
}
