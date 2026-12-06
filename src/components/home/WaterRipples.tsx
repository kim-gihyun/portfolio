"use client";

import { useEffect, useRef } from "react";

// HYG v4.1 (Astronexus, CC BY-SA 4.0), projected to Seoul's visible hemisphere
// on 2006-11-06 at 22:00 KST. https://github.com/astronexus/HYG-Database
import seoulStars from "./seoul-stars.json";


export function WaterRipples() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const scene = document.createElement("canvas");
    const background = scene.getContext("2d")!;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;
    let pointer: { x: number; y: number } | undefined;
    let lensStrength = 0;
    let lensX = 0;
    let lensY = 0;
    let dark = true;
    const starSprite = document.createElement("canvas");
    starSprite.width = starSprite.height = 32;
    const sprite = starSprite.getContext("2d")!;
    let enteredAt: number | undefined;
    let centerX = 0;
    let centerY = 0;
    let skyX = 0; // sky-dome radii (px); desktop unchanged, portrait stretched to the far corner
    let skyY = 0;
    let stars: { x: number; y: number; radius: number; brightness: number }[] = [];

    function render() {
      frame = 0;
      ctx!.drawImage(scene, 0, 0, width, height);
      lensStrength += ((pointer ? 1 : 0) - lensStrength) * .19;
      if (pointer) {
        lensX += (pointer.x - lensX) * .24;
        lensY += (pointer.y - lensY) * .24;
      }
      ctx!.save();
      ctx!.beginPath();
      ctx!.rect(0, 0, width, height);
      ctx!.clip();
      const now = performance.now();
      const ready = document.documentElement.dataset.siteReady === "true";
      if (ready && enteredAt === undefined) enteredAt = now;
      const elapsed = enteredAt === undefined ? 0 : now - enteredAt;
      const progress = reducedMotion.matches ? 1 : Math.min(1, elapsed / 1250);
      const arrival = 1 - (1 - progress) ** 3;
      const drift = reducedMotion.matches ? 0 : elapsed / 27000;
      const sweep = reducedMotion.matches ? 0 : -(1 - arrival) * .75;
      const reach = Math.min(140, width * .25);
      for (const star of stars) {
        const orbit = sweep + drift * (1.3 - .6 * Math.hypot(star.x, star.y));
        const cos = Math.cos(orbit);
        const sin = Math.sin(orbit);
        const depth = 1 + (star.x * sin + star.y * cos) * .19;
        const spread = .57 + arrival * .43;
        const baseX = centerX + (star.x * cos - star.y * sin) * skyX * spread;
        const baseY = centerY + (star.x * sin + star.y * cos) * skyY * spread;
        const dx = baseX - lensX;
        const dy = baseY - lensY;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / reach) ** 2 * lensStrength;
        const angle = falloff * 1.65;
        const bend = 1 + falloff * 1.25;
        const x = lensX + (dx * Math.cos(angle) - dy * Math.sin(angle)) * bend;
        const y = lensY + (dx * Math.sin(angle) + dy * Math.cos(angle)) * bend;
        const brightness = Math.min(1, star.brightness * depth) * arrival;
        const diameter = star.radius * depth * 5;
        ctx!.globalAlpha = brightness;
        ctx!.drawImage(starSprite, x - diameter / 2, y - diameter / 2, diameter, diameter);
      }
      ctx!.globalAlpha = 1;
      if (lensStrength > .01) {
        const shadow = ctx!.createRadialGradient(lensX, lensY, 0, lensX, lensY, 31);
        shadow.addColorStop(0, `rgba(0,0,0,${lensStrength})`);
        shadow.addColorStop(.37, `rgba(0,0,0,${lensStrength * .94})`);
        shadow.addColorStop(.58, `rgba(99,157,222,${lensStrength * .14})`);
        shadow.addColorStop(1, "rgba(0,0,0,0)");
        ctx!.fillStyle = shadow;
        ctx!.fillRect(lensX - 31, lensY - 31, 62, 62);
      }
      ctx!.restore();
      if (!reducedMotion.matches && !document.hidden) frame = requestAnimationFrame(render);
    }

    function resize() {
      const bounds = canvas!.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = scene.width = Math.round(width * dpr);
      canvas!.height = scene.height = Math.round(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      background.setTransform(dpr, 0, 0, dpr, 0, 0);

      dark = document.documentElement.dataset.theme === "dark";
      sprite.clearRect(0, 0, 32, 32);
      const starlight = sprite.createRadialGradient(16, 16, 0, 16, 16, 16);
      starlight.addColorStop(0, dark ? "#f3f9ff" : "#174b92");
      starlight.addColorStop(.24, dark ? "#d5ebff" : "#286dbc");
      starlight.addColorStop(.42, "rgba(91,175,255,.26)");
      starlight.addColorStop(1, "rgba(91,175,255,0)");
      sprite.fillStyle = starlight;
      sprite.fillRect(0, 0, 32, 32);
      const name = document.querySelector(".name-trigger")?.getBoundingClientRect();
      centerX = name ? name.left + name.width / 2 - bounds.left : width / 2;
      centerY = name ? name.top + name.height / 2 - bounds.top : height / 2;
      // On a portrait phone the dome was a ~200px disc floating in black: reach the farthest corner
      const portrait = height > width;
      skyX = portrait ? Math.max(width * .55, Math.max(centerX, width - centerX) * 1.42) : width * .55;
      skyY = portrait ? Math.max(centerY, height - centerY) * 1.42 : Math.min(height * .52, width * .51);
      const glow = background.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width * .56, skyY * .7));
      glow.addColorStop(0, dark ? "#0b1d38" : "#ffffff");
      glow.addColorStop(.5, dark ? "#040b17" : "#eef5ff");
      glow.addColorStop(1, dark ? "#000000" : "#e1eaf7");
      background.fillStyle = glow;
      background.fillRect(0, 0, width, height);

      stars = seoulStars.map(([azimuth, altitude, magnitude]) => {
        const theta = azimuth * Math.PI * 2;
        const radius = .23 + altitude * .77;
        return {
          x: Math.cos(theta) * radius,
          y: Math.sin(theta) * radius,
          radius: .72 + Math.max(0, 6 - magnitude) * .24,
          brightness: .42 + Math.max(0, 6 - magnitude) * .15,
        };
      });

      cancelAnimationFrame(frame);
      pointer = undefined;
      lensStrength = 0;
      render();
    }

    function move(event: PointerEvent) {
      if (reducedMotion.matches || event.pointerType === "touch") return;
      const bounds = canvas!.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      if (x >= 0 && x <= width && y >= 0 && y < height) {
        if (!pointer && lensStrength < .01) {
          lensX = x;
          lensY = y;
        }
        pointer = { x, y };
        if (!frame) frame = requestAnimationFrame(render);
        return;
      }
      pointer = undefined;
    }

    function leave() {
      pointer = undefined;
    }

    document.addEventListener("visibilitychange", resize);
    window.addEventListener("portfolio:ready", resize);
    const size = new ResizeObserver(resize);
    const theme = new MutationObserver(resize);
    resize();
    size.observe(canvas);
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    reducedMotion.addEventListener("change", resize);
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resize);
      window.removeEventListener("portfolio:ready", resize);
      size.disconnect();
      theme.disconnect();
      reducedMotion.removeEventListener("change", resize);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} className="water-surface" aria-hidden="true" />;
}
