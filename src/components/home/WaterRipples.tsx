"use client";

import { useEffect, useRef } from "react";

const FRAME_MS = 1000 / 30;

export function WaterRipples() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const colorLayer = document.createElement("canvas");
    const colorContext = colorLayer.getContext("2d");
    if (!canvas || !ctx || !colorContext) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0, height = 0;
    let columns = 0;
    let rows = 0;
    let surface: Float32Array;
    let previous: Float32Array;
    let pixels: ImageData;
    let frame = 0;
    let lastDraw = 0;
    let lastDisturbance = -Infinity;
    const animatedEquations = new Set<HTMLElement>();
    let pointerX = 0, pointerY = 0, influence = 0;
    let pointerInside = false;
    let lastPoint: { x: number; y: number } | undefined;

    function draw(now: number) {
      const dark = document.documentElement.dataset.theme === "dark";
      const data = pixels.data;

      const radius = Math.max(7, Math.min(columns, rows) * .17);
      influence = reducedMotion.matches ? 0 : influence + ((pointerInside ? 1 : 0) - influence) * .19;
      if (influence < .002) influence = 0;

      for (let y = 0; y < rows; y++) {
        const dy = (y - pointerY) / radius;
        for (let x = 0; x < columns; x++) {
          const i = y * columns + x;
          const horizontal = surface[x ? i - 1 : i] - surface[x + 1 < columns ? i + 1 : i];
          const vertical = surface[y ? i - columns : i] - surface[y + 1 < rows ? i + columns : i];
          const dx = (x - pointerX) / radius;
          const falloff = Math.max(0, 1 - dx * dx - dy * dy);
          const bend = falloff * falloff * influence * radius;
          const u = (x + (dy * 1.32 - dx * .22) * bend + horizontal * 1.6) / (columns - 1);
          const v = (y - (dx * 1.32 + dy * .22) * bend + vertical * 1.6) / (rows - 1);

          const blue = Math.min(1, Math.max(0, 1 - Math.hypot((u - .16) * .83, (v - .14) * .89))) ** 1.65;
          const ripple = Math.max(-1, Math.min(1, horizontal * .75 + vertical * 1.15 + surface[i] * .26));
          const p = i * 4;
          data[p] = (dark ? 1 + 17 * blue : 230 - 103 * blue) + 22 * ripple;
          data[p + 1] = (dark ? 2 + 52 * blue : 244 - 35 * blue) + 45 * ripple;
          data[p + 2] = (dark ? 5 + 89 * blue : 250 - 13 * blue) + 48 * ripple;
          data[p + 3] = 255;
        }
      }

      colorContext!.putImageData(pixels, 0, 0);
      ctx!.drawImage(colorLayer, 0, 0, width, height);
      moveEquations(now);
      if (reducedMotion.matches) return;

      // Advance the damped wave equation on a low-resolution height field.
      for (let y = 1; y < rows - 1; y++) {
        for (let x = 1; x < columns - 1; x++) {
          const i = y * columns + x;
          const neighbors = surface[i - 1] + surface[i + 1]
            + surface[i - columns] + surface[i + columns];
          const edge = Math.min(x, y, columns - 1 - x, rows - 1 - y, 6);
          previous[i] = (surface[i] * .32 + neighbors * .42 - previous[i])
            * (.89 + edge * .015);
        }
      }
      [surface, previous] = [previous, surface];
    }

    function moveEquations(now: number) {
      if (reducedMotion.matches || now - lastDisturbance > 1800) {
        for (const ink of animatedEquations) ink.removeAttribute("style");
        animatedEquations.clear();
        return;
      }

      for (const label of document.querySelectorAll<HTMLElement>(".home-equation")) {
        const ink = label.firstElementChild as HTMLElement | null;
        if (!ink) continue;
        const rect = label.getBoundingClientRect();
        const x = Math.min(columns - 2, Math.max(1, Math.round((rect.left + rect.width / 2) / width * (columns - 1))));
        const y = Math.min(rows - 2, Math.max(1, Math.round((rect.top + rect.height / 2) / height * (rows - 1))));
        const i = y * columns + x;
        const dx = surface[i - 1] - surface[i + 1];
        const dy = surface[i - columns] - surface[i + columns];
        if (Math.abs(dx) + Math.abs(dy) < .012 && !animatedEquations.has(ink)) continue;
        ink.style.setProperty("--wave-x", (Math.max(-3, Math.min(3, dx * 3.5))).toFixed(2) + "px");
        ink.style.setProperty("--wave-y", (Math.max(-3, Math.min(3, dy * 3.5))).toFixed(2) + "px");
        ink.style.setProperty("--wave-angle", (Math.max(-2, Math.min(2, dx * 2))).toFixed(2) + "deg");
        animatedEquations.add(ink);
      }
    }

    function tick(now: number) {
      if (now - lastDraw >= FRAME_MS - 2) {
        draw(now);
        lastDraw = now;
      }
      frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
      cancelAnimationFrame(frame);
      frame = 0;
      resetPointer();
      if (document.hidden) return;
      if (reducedMotion.matches) {
        surface.fill(0);
        previous.fill(0);
        draw(0);
      }
      else frame = requestAnimationFrame(tick);
    }

    function resize() {
      const bounds = canvas!.getBoundingClientRect();
      const cell = Math.max(5, Math.max(bounds.width, bounds.height) / 300);
      columns = Math.max(3, Math.round(bounds.width / cell));
      rows = Math.max(3, Math.round(bounds.height / cell));
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      colorLayer.width = columns;
      colorLayer.height = rows;
      surface = new Float32Array(columns * rows);
      previous = new Float32Array(columns * rows);
      pixels = ctx!.createImageData(columns, rows);
      influence = 0;
      resetPointer();
      draw(performance.now());
    }

    function disturb(x: number, y: number, strength: number) {
      const centerX = Math.round(x);
      const centerY = Math.round(y);
      for (let row = Math.max(1, centerY - 3); row <= Math.min(rows - 2, centerY + 3); row++) {
        for (let col = Math.max(1, centerX - 3); col <= Math.min(columns - 2, centerX + 3); col++) {
          const distance = Math.hypot(col - x, row - y);
          const i = row * columns + col;
          surface[i] = Math.min(1.1, surface[i] + strength * Math.max(0, 1 - distance / 3));
        }
      }
    }

    function move(event: PointerEvent) {
      if (reducedMotion.matches || event.pointerType === "touch") return;
      const x = event.clientX / window.innerWidth * (columns - 1);
      const y = event.clientY / window.innerHeight * (rows - 1);
      pointerX = x;
      pointerY = y;
      pointerInside = true;
      const from = lastPoint ?? { x, y };
      const distance = Math.hypot(x - from.x, y - from.y);
      if (lastPoint && distance < 1.5) return;
      const steps = distance > 25 ? 1 : Math.max(1, Math.ceil(distance / 3));
      const strength = Math.min(.56, .19 + distance * .032);
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        disturb(from.x + (x - from.x) * t, from.y + (y - from.y) * t, strength);
      }
      lastPoint = { x, y };
      lastDisturbance = performance.now();
    }

    function resetPointer() {
      pointerInside = false;
      lastPoint = undefined;
    }

    const resizeObserver = new ResizeObserver(resize);
    const themeObserver = new MutationObserver(() => {
      if (reducedMotion.matches) draw(0);
    });
    resize();
    resizeObserver.observe(canvas);
    themeObserver.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    syncAnimation();
    reducedMotion.addEventListener("change", resize);
    reducedMotion.addEventListener("change", syncAnimation);
    document.addEventListener("visibilitychange", syncAnimation);
    document.addEventListener("pointerleave", resetPointer);
    window.addEventListener("pointermove", move, { passive: true, capture: true });

    return () => {
      cancelAnimationFrame(frame);
      for (const ink of animatedEquations) ink.removeAttribute("style");
      resizeObserver.disconnect();
      themeObserver.disconnect();
      reducedMotion.removeEventListener("change", resize);
      reducedMotion.removeEventListener("change", syncAnimation);
      document.removeEventListener("visibilitychange", syncAnimation);
      document.removeEventListener("pointerleave", resetPointer);
      window.removeEventListener("pointermove", move, true);
    };
  }, []);

  return <canvas ref={ref} className="water-surface" aria-hidden="true" />;
}
