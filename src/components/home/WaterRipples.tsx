"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// HYG v4.1 (Astronexus, CC BY-SA 4.0), projected to Seoul's visible hemisphere
// on 2006-11-06 at 22:00 KST. https://github.com/astronexus/HYG-Database
import seoulStars from "./seoul-stars.json";


export function WaterRipples() {
  const ref = useRef<HTMLCanvasElement>(null);
  const home = usePathname() === "/";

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
    let stars: { x: number; y: number; radius: number; brightness: number; phase?: number }[] = [];
    let branchMix = 0;
    let hoverMix = 0;
    let hoverX = 0;
    let hoverY = 0;
    let previousFrame: number | undefined;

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
      const frameTime = Math.min(50, now - (previousFrame ?? now));
      previousFrame = now;
      const branchNav = home ? document.getElementById("home-branches") : null;
      const expanded = branchNav?.closest(".classic-home.is-open") != null;
      branchMix += (Number(expanded) - branchMix) * (1 - Math.exp(-frameTime / 170));
      const targets = branchNav && !reducedMotion.matches && (expanded || branchMix > .005)
        ? Array.from(branchNav.children, link => {
            const rect = link.getBoundingClientRect();
            return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          })
        : [];
      const hovered = expanded
        ? branchNav?.querySelector("[data-departing]") ?? branchNav?.querySelector(".name-destination:hover")
        : null;
      const hoverEase = 1 - Math.exp(-frameTime / 90);
      if (hovered && targets.length) {
        const rect = hovered.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        hoverX += (x - hoverX) * (hoverMix < .01 ? 1 : hoverEase);
        hoverY += (y - hoverY) * (hoverMix < .01 ? 1 : hoverEase);
      }
      hoverMix += (Number(Boolean(hovered)) - hoverMix) * hoverEase;
      const { siteReveal, siteReady } = document.documentElement.dataset;
      const ready = siteReveal === "true" || siteReady === "true";
      if (ready && enteredAt === undefined) enteredAt = now;
      const elapsed = enteredAt === undefined ? 0 : now - enteredAt;
      const progress = reducedMotion.matches ? 1 : Math.min(1, elapsed / 1250);
      const arrival = 1 - (1 - progress) ** 3;
      const drift = reducedMotion.matches ? 0 : elapsed / 27000;
      const sweep = reducedMotion.matches ? 0 : -(1 - arrival) * .75;
      const reach = Math.min(140, width * .25);
      for (const star of stars) {
        if (home) {
          const phase = star.phase ?? 0;
          const clock = phase + (reducedMotion.matches ? 0 : elapsed / 23000);
          const cycle = Math.floor(clock);
          const phaseAge = clock - cycle;
          // Keep some stars on their original paths while a second stream responds to hover.
          const attraction = phase * 17 % 1 < .65 ? hoverMix : 0;
          const life = phaseAge + attraction * .65 * phaseAge * (1 - phaseAge);
          const swirl = Math.atan2(star.y, star.x) + cycle * 2.4 + life * 1.3 + life ** 3 * 1.35;
          // Linger in a broad outer band, then accelerate into the name.
          const launchRadius = .74 + Math.hypot(star.x, star.y) * .26;
          const radial = launchRadius * (1 - life ** 4);
          const target = targets[Math.floor(phase * targets.length)];
          const pull = branchMix * life ** 2;
          const targetX = target?.x ?? centerX;
          const targetY = target?.y ?? centerY;
          const orbitX = Math.cos(swirl) * skyX * radial;
          const orbitY = Math.sin(swirl) * skyY * radial;
          const baseX = centerX + orbitX + (targetX - centerX) * pull;
          const baseY = centerY + orbitY + (targetY - centerY) * pull;
          // Keep the broad orbit at launch, then draw a tight arc into the hovered branch.
          const approach = Math.min(1, Math.max(0, (life - .22) / .62));
          const focus = attraction * branchMix * approach ** 2 * (3 - 2 * approach);
          const x = baseX + (hoverX + orbitX * .24 - baseX) * focus;
          const y = baseY + (hoverY + orbitY * .24 - baseY) * focus;
          const fade = Math.min(1, life * 12, (1 - life) * 8);
          const edge = Math.min(1, Math.max(0, (radial - .56) / .24));
          // Grow the luminous area at the edge without clipping the white cores.
          const diameter = star.radius * 7.1 * Math.sqrt(1 + 2 * edge);
          ctx!.globalAlpha = Math.min(1, star.brightness * 1.9) * fade * arrival;
          ctx!.drawImage(starSprite, x - diameter / 2, y - diameter / 2, diameter, diameter);
          continue;
        }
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
      if (home) {
        skyX = Math.min(width * .54, height * .44);
        skyY = Math.min(height * .46, width * 1.36);
      }
      const glow = background.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width * .7, skyY));
      const theme = getComputedStyle(document.documentElement);
      glow.addColorStop(0, dark ? theme.getPropertyValue("--sky-core").trim() : "#ffffff");
      glow.addColorStop(.5, dark ? theme.getPropertyValue("--sky-mid").trim() : "#eef5ff");
      glow.addColorStop(1, dark ? theme.getPropertyValue("--bg").trim() : "#e1eaf7");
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
      // a second, fainter population (as many again) fills the sky between the catalogue stars
      let seed = 4242;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      function makeFaintStar() {
        const theta = rand() * Math.PI * 2;
        const radius = Math.sqrt(rand()); // uniform over the disc
        return {
          x: Math.cos(theta) * radius,
          y: Math.sin(theta) * radius,
          radius: .45 + rand() * .55,
          brightness: .16 + rand() * .3,
        };
      }
      const faint = seoulStars.map(makeFaintStar);
      stars = stars.concat(faint);
      if (home) {
        stars = stars.concat(seoulStars.map(makeFaintStar))
          .map(star => ({ ...star, phase: rand() }));
      }

      cancelAnimationFrame(frame);
      pointer = undefined;
      lensStrength = 0;
      render();
    }

    function move(event: PointerEvent) {
      if (home || reducedMotion.matches || event.pointerType === "touch") return;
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
  }, [home]);

  return <canvas ref={ref} className="water-surface" aria-hidden="true" />;
}
