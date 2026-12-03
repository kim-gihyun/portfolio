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
    let lastPoint: { x: number; y: number } | undefined;

    function draw(now: number) {
      const time = reducedMotion.matches ? 0 : now / 1000;
      const dark = document.documentElement.dataset.theme === "dark";
      const data = pixels.data;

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
          const u = x / (columns - 1);
          const v = y / (rows - 1);
          // Warp the band axis so the blue ribbons curve and overlap.
          const flow = v - .45 * u + .12 * Math.sin(u * 5.8 + v * 1.8 - time * .18)
            + .05 * Math.sin(u * 9 - v * 4 + time * .12);
          const bandPhase = flow * 15 + u * 2;
          const broad = .5 + .5 * Math.cos(bandPhase);
          const wave = Math.min(.72, Math.abs(surface[i]) * .65 + Math.abs(slope) * .85);
          // Average adjacent colors along the gradient as the ripple passes.
          const left = .5 + .5 * Math.cos(bandPhase - 1.15);
          const right = .5 + .5 * Math.cos(bandPhase + 1.15);
          const ribbon = broad * broad * (1 - wave) + (left * left + right * right) * .5 * wave;
          const seam = .5 + .5 * Math.sin(flow * 24 - u * 3.2 + .55);
          const glint = seam * seam * seam * ribbon * (1 - wave * .65);
          const shade = .62 + .38 * Math.min(1, Math.abs(v - .36) * 2);
          const light = Math.max(-1, Math.min(1, swell * .055 + slope * .58));
          const p = i * 4;
          data[p] = dark ? 5 + shade * (14 * ribbon + 17 * glint) + 10 * light : 226 - 30 * ribbon + 13 * glint + 10 * light;
          data[p + 1] = dark ? 15 + shade * (53 * ribbon + 32 * glint) + 16 * light : 239 - 18 * ribbon + 11 * glint + 12 * light;
          data[p + 2] = dark ? 36 + shade * (88 * ribbon + 24 * glint) + 23 * light : 251 - 2 * ribbon + 3 * glint + 5 * light;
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
      const x = event.clientX / window.innerWidth * (columns - 1);
      const y = event.clientY / window.innerHeight * (rows - 1);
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
