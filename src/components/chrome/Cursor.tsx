"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE = "a[href], button, [role='button'], input, textarea, select, summary";

function createRefractionMap() {
  const size = 96;
  const map = document.createElement("canvas");
  map.width = map.height = size;
  const ctx = map.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const dy = (y + .5) / size * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = (x + .5) / size * 2 - 1;
      const taper = Math.max(0, 1 - Math.hypot(dx, dy) ** 3);
      const offset = (y * size + x) * 4;
      image.data[offset] = 128 - dx * taper * 88;
      image.data[offset + 1] = 128 - dy * taper * 88;
      image.data[offset + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  return map.toDataURL();
}

export function Cursor() {
  const ref = useRef<HTMLSpanElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);

  useEffect(() => {
    const cursor = ref.current;
    if (!cursor) return;
    const root = document.documentElement;
    const enabled = window.matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)");

    const map = createRefractionMap();
    if (map) mapRef.current?.setAttribute("href", map);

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
      const interactive = event.target instanceof Element && event.target.closest(INTERACTIVE);
      const range = interactive ? null : document.caretRangeFromPoint?.(x, y);
      let overText = false;
      if (range?.startContainer.nodeType === Node.TEXT_NODE) {
        range.selectNodeContents(range.startContainer);
        overText = Array.from(range.getClientRects()).some(
          (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
        );
      }
      cursor!.classList.toggle("is-clear", Boolean(interactive) || overText);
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

  return (
    <>
      <svg width="0" height="0" className="cursor-optics" aria-hidden="true" focusable="false">
        <defs>
          <filter id="cursor-refraction" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage ref={mapRef} x="0" y="0" width="100%" height="100%" result="lens" />
            <feDisplacementMap in="SourceGraphic" in2="lens" scale="12" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <span ref={ref} className="circle-cursor" aria-hidden="true" />
    </>
  );
}
