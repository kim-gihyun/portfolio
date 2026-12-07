"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/* Liquid glass: a pill that refracts what is behind it.
   A displacement map is drawn for the pill's exact shape — neutral grey across the flat
   middle, ramping along the rounded rim — and fed to an SVG filter used as the
   backdrop-filter, so stars and text behind the rim bend like light through a lens.
   Refraction needs Chromium (backdrop-filter: url()); other browsers get frosted glass. */

const BEZEL = 11;   // px of curved rim that bends the background
const SCALE = 22;   // strongest displacement, px — enough to bend, not to duplicate

function lensMap(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const r = h / 2; // a pill: the radius is half the height
  const hx = w / 2 - r;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + .5 - w / 2;
      const py = y + .5 - h / 2;
      // distance to the pill's edge and the outward normal there
      const qx = Math.max(Math.abs(px) - hx, 0);
      const len = Math.hypot(qx, py) || 1;
      const depth = r - len; // >0 inside
      const nx = (Math.sign(px) * qx) / len;
      const ny = py / len;
      const t = Math.max(0, Math.min(1, 1 - depth / BEZEL));
      const m = t * t * (3 - 2 * t); // smooth ramp: flat glass in the middle, curved at the rim
      const i = (y * w + x) * 4;
      img.data[i] = 128 - nx * m * 127;     // sample inward → the backdrop bends at the rim
      img.data[i + 1] = 128 - ny * m * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function LiquidGlass({ className, label, children }: { className?: string; label?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const id = `glass-${useId().replace(/:/g, "")}`;
  const [lens, setLens] = useState<{ w: number; h: number; map: string } | null>(null);

  useEffect(() => {
    const el = ref.current;
    // userAgentData exists only in Chromium, the one engine that renders url() backdrops
    const chromium = !!(navigator as Navigator & { userAgentData?: unknown }).userAgentData;
    if (!el || !chromium) return;
    const build = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w < 8 || h < 8) return setLens(null);
      setLens(prev => (prev && prev.w === w && prev.h === h ? prev : { w, h, map: lensMap(w, h) }));
    };
    build();
    const observer = new ResizeObserver(build);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      ref={ref}
      aria-label={label}
      className={`${className ?? ""} glass ${lens ? "glass--refract" : ""}`}
      style={lens ? ({ "--glass-filter": `url(#${id})` } as React.CSSProperties) : undefined}
    >
      {children}
      {lens && (
        <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
          <filter id={id} x="0" y="0" width={lens.w} height={lens.h} filterUnits="userSpaceOnUse"
            primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="soft" />
            <feImage href={lens.map} x="0" y="0" width={lens.w} height={lens.h} preserveAspectRatio="none" result="lens" />
            <feDisplacementMap in="soft" in2="lens" scale={SCALE} xChannelSelector="R" yChannelSelector="G" result="bent" />
            <feColorMatrix in="bent" type="saturate" values="1.45" />
          </filter>
        </svg>
      )}
    </nav>
  );
}
