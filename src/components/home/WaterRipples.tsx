"use client";

import { useEffect, useRef } from "react";

const FRAME_MS = 1000 / 30;

const RIBBONS = [
  { center: (x: number) => .46 - .22 * Math.sin(6.9 * x - .46), region: .22, spread: .36, label: "y = .46 − .22 sin(6.9x − .46)", labelX: .08, labelY: .21 },
  { center: (x: number) => .59 - .28 * Math.exp(-((x - .45) ** 2) / .043), region: .48, spread: .36, label: "y = .59 − .28 exp(−(x − .45)²/.043)", labelX: .38, labelY: .79 },
  { center: (x: number) => .54 + .18 * Math.sin(8.7 * x + .8) + .10 * (x - .5), region: .82, spread: .39, label: "y = .54 + .18 sin(8.7x + .8) + .10(x − .5)", labelX: .65, labelY: .27 },
];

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
    let pointerX = 0, pointerY = 0, influence = 0;
    let pointerInside = false;
    let lastPoint: { x: number; y: number } | undefined;

    function draw(now: number) {
      const time = reducedMotion.matches ? 0 : now / 1000;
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

          // One continuous color ramp, sampled along a curved, folded axis.
          const axis = v - .24 * u + .17 * Math.sin(5.8 * u + 1.1 * v - time * .18)
            + .072 * Math.sin(10 * u - 4 * v + time * .12);
          const fold = .5 + .5 * Math.cos((axis - .39) * 14.5 + .85 * Math.sin(u * 5 + v * 4));
          const veil = Math.max(0, 1 - ((axis - .36) / .66) ** 2);
          const blue = Math.min(1, (.14 + .86 * fold ** 1.9) * veil);
          const ripple = Math.max(-1, Math.min(1, horizontal * .75 + vertical * 1.15 + surface[i] * .26));
          const p = i * 4;
          data[p] = (dark ? 5 + 12 * blue : 230 - 103 * blue) + 22 * ripple;
          data[p + 1] = (dark ? 15 + 60 * blue : 244 - 35 * blue) + 45 * ripple;
          data[p + 2] = (dark ? 36 + 93 * blue : 250 - 13 * blue) + 48 * ripple;
          data[p + 3] = 255;
        }
      }

      colorContext!.putImageData(pixels, 0, 0);
      ctx!.drawImage(colorLayer, 0, 0, width, height);
      drawRibbons(radius, dark);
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

    function drawRibbons(radius: number, dark: boolean) {
      const context = ctx!;
      const steps = Math.max(100, Math.ceil(width / 5));
      const rgb = dark ? "114,209,246" : "5,88,133";
      for (const ribbon of RIBBONS) {
        const envelope = (x: number) => Math.exp(-(((x - ribbon.region) / ribbon.spread) ** 2));
        const tint = context.createLinearGradient(0, 0, width, 0);
        for (let stop = 0; stop <= 12; stop++) {
          const x = stop / 12;
          tint.addColorStop(x, "rgba(" + rgb + "," + (.33 * envelope(x)).toFixed(3) + ")");
        }
        context.strokeStyle = tint;

        for (let line = 0; line <= 24; line++) {
          const offset = line / 24;
          context.lineWidth = line === 0 ? 1.55 : .65;
          context.globalAlpha = line === 0 ? .95 : .35 + .43 * (1 - offset);
          context.beginPath();
          for (let step = 0; step <= steps; step++) {
            const x = step / steps;
            const y = ribbon.center(x) + offset * (.022 + .23 * envelope(x)
              * (.55 + .45 * Math.cos(6 * x + ribbon.region * 3) ** 2));
            const gx = x * (columns - 1), gy = y * (rows - 1);
            const dx = (gx - pointerX) / radius, dy = (gy - pointerY) / radius;
            const weight = Math.max(0, 1 - dx * dx - dy * dy);
            const bend = weight * weight * influence * radius;
            const column = Math.min(columns - 2, Math.max(0, Math.floor(gx)));
            const row = Math.min(rows - 2, Math.max(0, Math.floor(gy)));
            const i = row * columns + column;
            const tx = gx - column, ty = gy - row;
            const upper = surface[i] * (1 - tx) + surface[i + 1] * tx;
            const lower = surface[i + columns] * (1 - tx) + surface[i + columns + 1] * tx;
            const swell = upper * (1 - ty) + lower * ty;
            const px = (gx - (dy * 1.32 - dx * .22) * bend) / (columns - 1) * width;
            const py = (gy + (dx * 1.32 + dy * .22) * bend + swell * 1.65) / (rows - 1) * height;
            if (step === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          }
          context.stroke();
        }

        context.globalAlpha = 1;
        if (width >= 700) {
          context.font = "11px ui-monospace, monospace";
          context.fillStyle = dark ? "rgba(156,219,248,.53)" : "rgba(6,63,103,.67)";
          const left = Math.min(ribbon.labelX * width, width - context.measureText(ribbon.label).width - 20);
          context.fillText(ribbon.label, left, ribbon.labelY * height);
        }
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
