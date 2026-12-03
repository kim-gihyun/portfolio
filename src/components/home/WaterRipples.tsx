"use client";

import { useEffect, useRef } from "react";

const FRAME_MS = 1000 / 30;

export function WaterRipples() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let columns = 0;
    let rows = 0;
    let surface: Float32Array;
    let previous: Float32Array;
    let pixels: ImageData;
    let frame = 0;
    let lastDraw = 0;
    let focusX = .24, focusY = .36;
    let targetX = .24, targetY = .36;
    let lastPoint: { x: number; y: number } | undefined;

    function draw(now: number) {
      const time = reducedMotion.matches ? 0 : now / 1000;
      const dark = document.documentElement.dataset.theme === "dark";
      const data = pixels.data;
      const drift = reducedMotion.matches ? 0 : Math.sin(time * .28) * .024;
      const elapsed = Math.min(100, Math.max(0, now - lastDraw));
      const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 235);
      focusX += (targetX - focusX) * ease;
      focusY += (targetY - focusY) * ease;
      const centerX = focusX + drift;
      const centerY = focusY - drift * .6;

      for (let y = 0; y < rows; y++) {
        const phase = y * .19 - time * .9;
        for (let x = 0; x < columns; x++) {
          const i = y * columns + x;
          const horizontal = surface[x ? i - 1 : i] - surface[x + 1 < columns ? i + 1 : i];
          const vertical = surface[y ? i - columns : i] - surface[y + 1 < rows ? i + columns : i];
          const slope = horizontal + .65 * vertical;
          const offset = slope * .85 + surface[i] * .25;
          const swell = Math.sin(x * .14 + phase + offset)
            + .7 * Math.sin(x * .23 - phase * .72 - time * .35 - offset);
          const u = (x / (columns - 1) - centerX + horizontal * .043 + swell * .009) / 1.1;
          const v = (y / (rows - 1) - centerY + vertical * .043) / .9;
          const falloff = Math.max(0, 1 - u * u - v * v);
          const blue = falloff * falloff;
          const light = Math.max(-1, Math.min(1, swell * .16 + slope * .72));
          const p = i * 4;
          data[p] = dark ? 5 + 14 * blue + 9 * light : 225 - 31 * blue + 10 * light;
          data[p + 1] = dark ? 15 + 57 * blue + 16 * light : 238 - 20 * blue + 12 * light;
          data[p + 2] = dark ? 36 + 85 * blue + 21 * light : 251 - 3 * blue + 11 * light;
          data[p + 3] = 255;
        }
      }

      ctx!.putImageData(pixels, 0, 0);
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
      lastPoint = undefined;
      if (document.hidden) return;
      if (reducedMotion.matches) {
        resetPointer();
        draw(0);
      }
      else frame = requestAnimationFrame(tick);
    }

    function resize() {
      const bounds = canvas!.getBoundingClientRect();
      const cell = Math.max(5, Math.max(bounds.width, bounds.height) / 300);
      columns = Math.max(3, Math.round(bounds.width / cell));
      rows = Math.max(3, Math.round(bounds.height / cell));
      canvas!.width = columns;
      canvas!.height = rows;
      surface = new Float32Array(columns * rows);
      previous = new Float32Array(columns * rows);
      pixels = ctx!.createImageData(columns, rows);
      lastPoint = undefined;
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
      targetX = event.clientX / window.innerWidth;
      targetY = event.clientY / window.innerHeight;
      const x = targetX * (columns - 1);
      const y = targetY * (rows - 1);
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
    }

    function resetPointer() {
      lastPoint = undefined;
      targetX = .24;
      targetY = .36;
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
