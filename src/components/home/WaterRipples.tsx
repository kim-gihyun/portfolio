"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// HYG v4.1 (Astronexus, CC BY-SA 4.0), projected to Seoul's visible hemisphere
// on 2006-11-06 at 22:00 KST. https://github.com/astronexus/HYG-Database
import { createStarBatch } from "./starBatch";
import seoulStars from "./seoul-stars.json";

let burstSeed = 829;
function burstRandom() {
  burstSeed = (burstSeed * 16807) % 2147483647;
  return burstSeed / 2147483647;
}

const burstSparks = Array.from({ length: 680 }, (_, index) => {
  const angle = (index + burstRandom()) * Math.PI * 2 / 680;
  const size = burstRandom();
  return {
    dx: Math.cos(angle),
    dy: Math.sin(angle),
    delay: burstRandom() * .12,
    reach: .18 + burstRandom() * .88,
    size: 2.5 + size ** 2 * 7,
  };
});

export function WaterRipples() {
  const ref = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const burst = useRef<{ x: number; y: number; start: number } | null>(null);
  const home = usePathname() === "/";

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const field = layer.current;
    let batch = field ? createStarBatch(field) : null;
    let points = new Float32Array(0);
    let overlayDirty = true;
    const scene = document.createElement("canvas");
    const background = scene.getContext("2d")!;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;
    let pointer: { x: number; y: number } | undefined;
    const cursorTrail: { x: number; y: number; born: number }[] = [];
    let lastTrailPoint: { x: number; y: number } | undefined;
    const arrivalPage = home ? null : document.querySelector(".page-arrival");
    let lensStrength = 0;
    // Per-star displacement survives the pointer leaving, then relaxes back to orbit.
    let wake = new Float32Array(0);
    let wakeUntil = 0;
    let lensX = 0;
    let lensY = 0;
    let dark = true;
    const starSprite = document.createElement("canvas");
    starSprite.width = starSprite.height = 32;
    const sprite = starSprite.getContext("2d")!;
    let enteredAt: number | undefined;
    const entranceDuration = !home && burst.current ? 1600 : 1250;
    let centerX = 0;
    let centerY = 0;
    let skyX = 0; // sky-dome radii (px); desktop unchanged, portrait stretched to the far corner
    let skyY = 0;
    let stars: { x: number; y: number; radius: number; brightness: number; angle: number; distance: number; phase?: number }[] = [];
    let branchMix = 0;
    const hoverWeights = new WeakMap<Element, number>();
    let previousFrame: number | undefined;

    function render() {
      frame = 0;
      if (!batch) ctx!.drawImage(scene, 0, 0, width, height);
      else if (overlayDirty) ctx!.clearRect(0, 0, width, height);
      lensStrength += ((pointer ? 1 : 0) - lensStrength) * .19;
      if (pointer) {
        lensX += (pointer.x - lensX) * .6;
        lensY += (pointer.y - lensY) * .6;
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
      const targets = branchNav && !reducedMotion.matches && (expanded || branchMix > .005)
        ? Array.from(branchNav.children, link => {
            const rect = link.getBoundingClientRect();
            return { link, focus: 0, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, radius: rect.width * .68 };
          })
        : [];
      const departure = expanded && !reducedMotion.matches
        ? branchNav?.querySelector<HTMLElement>("[data-departing]")
        : null;
      if (!departure) branchMix += (Number(expanded) - branchMix) * (1 - Math.exp(-frameTime / 170));
      const rippleX = Number(departure?.dataset.rippleX ?? 0);
      const rippleY = Number(departure?.dataset.rippleY ?? 0);
      const rippleStart = Number(departure?.dataset.rippleStart ?? 0);
      if (departure && burst.current?.start !== rippleStart) {
        burst.current = { x: rippleX, y: rippleY, start: rippleStart };
      }
      const rippleAge = departure
        ? Math.min(1, Math.max(0, (now - rippleStart) / Number(departure.dataset.rippleDuration)))
        : 0;
      const radialReach = Math.hypot(Math.max(rippleX, width - rippleX), Math.max(rippleY, height - rippleY));
      const scatterDistance = radialReach * (1 - (1 - rippleAge) ** 2);
      const hovered = expanded && !departure ? branchNav?.querySelector(".name-destination:hover") : null;
      const hoverEase = 1 - Math.exp(-frameTime / 90);
      for (const target of targets) {
        const previous = hoverWeights.get(target.link) ?? 0;
        target.focus = departure ? previous : previous + (Number(target.link === hovered) - previous) * hoverEase;
        hoverWeights.set(target.link, target.focus);
      }
      const { siteReveal, siteReady } = document.documentElement.dataset;
      const ready = siteReveal === "true" || siteReady === "true";
      if (ready && enteredAt === undefined) enteredAt = now;
      const elapsed = enteredAt === undefined ? 0 : now - enteredAt;
      const orbitElapsed = departure && enteredAt !== undefined ? Math.max(0, rippleStart - enteredAt) : elapsed;
      const progress = reducedMotion.matches ? 1 : Math.min(1, elapsed / entranceDuration);
      const arrival = 1 - (1 - progress) ** 3;
      const drift = reducedMotion.matches ? 0 : elapsed / 27000;
      const sweep = reducedMotion.matches ? 0 : -(1 - arrival) * .75;
      const reach = Math.min(140, width * .25);
      const contact = home && !departure && pointer && !reducedMotion.matches;
      if (contact) wakeUntil = now + 700;
      const wakeActive = home && now < wakeUntil && !reducedMotion.matches;
      const reachPx = Math.min(94, skyX * .29);
      const follow = 1 - Math.exp(-frameTime / 35);
      const release = Math.exp(-frameTime / 115);
      const skyTime = reducedMotion.matches ? 0 : orbitElapsed * .001;
      const titleWidth = Math.min(210, Math.max(110, width * .155));
      let wakeIndex = 0;
      let starIndex = 0;
      let offset = 0;
      const skyFade = 1 - Math.min(1, rippleAge / .94) ** 2;
      for (const star of stars) {
        if (home) {
          const phase = star.phase ?? 0;
          const clock = phase + (reducedMotion.matches ? 0 : orbitElapsed / 23000);
          const cycle = Math.floor(clock);
          const phaseAge = clock - cycle;
          // Assign branches independently of orbital age, including after mobile sampling.
          const target = targets.length ? targets[starIndex % targets.length] : undefined;
          starIndex++;
          const attraction = target?.focus ?? 0;
          const life = phaseAge + attraction * .65 * phaseAge * (1 - phaseAge);
          const swirl = star.angle + cycle * 2.4 + life * 1.3 + life ** 3 * 1.35;
          // Linger in a broad outer band, then accelerate into the name.
          const launchRadius = .74 + star.distance * .26;
          const radial = launchRadius * (1 - life ** 4);
          // Ease the inward stream toward its destination without translating the rim.
          const pull = branchMix * life ** 5;
          const orbitScale = 1 - pull * .65;
          const targetX = target?.x ?? centerX;
          const targetY = target?.y ?? centerY;
          const orbitX = Math.cos(swirl) * skyX * radial;
          const orbitY = Math.sin(swirl) * skyY * radial;
          const baseX = centerX + orbitX * orbitScale + (targetX - centerX) * pull;
          const baseY = centerY + orbitY * orbitScale + (targetY - centerY) * pull;
          // Keep the broad orbit at launch, then draw a tight arc into the hovered branch.
          const approach = Math.min(1, Math.max(0, (life - .22) / .62));
          const focus = attraction * branchMix * approach ** 2 * (3 - 2 * approach);
          let x = baseX + (targetX + orbitX * .24 - baseX) * focus;
          let y = baseY + (targetY + orbitY * .24 - baseY) * focus;
          if (departure) {
            const dx = x - rippleX;
            const dy = y - rippleY;
            const distance = Math.hypot(dx, dy);
            const speed = .10 + .77 * (phase * 103 % 1) ** 1.35;
            const displacement = scatterDistance * speed;
            const directionX = distance > 1 ? dx / distance : Math.cos(phase * Math.PI * 2);
            const directionY = distance > 1 ? dy / distance : Math.sin(phase * Math.PI * 2);
            x += directionX * displacement;
            y += directionY * displacement;
          }
          if (wakeActive) {
            const index = wakeIndex;
            wakeIndex += 2;
            let ox = wake[index] * release;
            let oy = wake[index + 1] * release;
            if (contact && pointer) {
              const dx = x - pointer.x;
              const dy = y - pointer.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < reachPx * reachPx) {
                const weight = (1 - d2 / (reachPx * reachPx)) ** 3;
                const push = weight * 1.4 * lensStrength;
                // Let the moving pointer carry a little stardust along its direction.
                const driftX = Math.max(-15, Math.min(15, pointer.x - lensX));
                const driftY = Math.max(-15, Math.min(15, pointer.y - lensY));
                ox += ((dx + driftX) * push - ox) * follow;
                oy += ((dy + driftY) * push - oy) * follow;
              }
            }
            wake[index] = ox;
            wake[index + 1] = oy;
            const settle = 1 - Math.min(1, rippleAge * 5);
            x += ox * settle;
            // Keep the cursor wake from pushing the upper rim into the menu.
            const headroom = Math.max(0, y - (centerY - skyY));
            y += oy * settle * (oy < 0 ? Math.min(1, headroom / 40) : 1);
          }
          const fade = Math.min(1, life * 12, (1 - life) * 8);
          const edge = Math.min(1, Math.max(0, (radial - .56) / .24));
          // Broad spiral lanes turn slowly through the existing particle paths.
          const lane = .5 + .5 * Math.cos(3 * swirl + 9 * radial - skyTime * .11);
          const light = .46 + .54 * lane * lane;
          const beacon = star.radius > 1.24;
          const pulse = beacon ? .88 + .12 * Math.sin(skyTime * (1.2 + phase) + phase * 74) : 1;
          const diameter = Math.min(2, star.radius) * (beacon ? 9.4 : 6.1)
            * Math.sqrt(1 + edge * 1.45) * pulse;
          // Clear the type softly, then move the clear area to the active label.
          const textX = (x - centerX) / titleWidth;
          const textY = (y - centerY) / 64;
          const quiet = Math.min(1, textX * textX + textY * textY);
          let legibility = 1 - .86 * (1 - quiet) * (1 - branchMix);
          for (const label of targets) {
            const dy = (y - label.y) / 34;
            if (Math.abs(dy) >= 1) continue;
            const dx = (x - label.x) / label.radius;
            legibility *= 1 - .94 * branchMix * Math.max(0, 1 - dx * dx - dy * dy);
          }
          const alpha = Math.min(1, star.brightness * 2.15) * fade * arrival * skyFade
            * (beacon ? pulse : light) * legibility;
          if (batch) {
            points[offset++] = x;
            points[offset++] = y;
            points[offset++] = diameter;
            points[offset++] = alpha;
            continue;
          }
          ctx!.globalAlpha = alpha;
          ctx!.drawImage(starSprite, x - diameter / 2, y - diameter / 2, diameter, diameter);
          continue;
        }
        const orbit = sweep + drift * (1.3 - .6 * star.distance);
        const cos = Math.cos(orbit);
        const sin = Math.sin(orbit);
        const depth = 1 + (star.x * sin + star.y * cos) * .19;
        const spread = .57 + arrival * .43;
        const baseX = centerX + (star.x * cos - star.y * sin) * skyX * spread;
        const baseY = centerY + (star.x * sin + star.y * cos) * skyY * spread;
        const dx = baseX - lensX;
        const dy = baseY - lensY;
        const distance = lensStrength > .001 && Math.abs(dx) < reach && Math.abs(dy) < reach
          ? Math.hypot(dx, dy) : reach;
        const falloff = Math.max(0, 1 - distance / reach) ** 2 * lensStrength;
        const angle = falloff * 1.65;
        const bend = 1 + falloff * 1.25;
        const x = !falloff ? baseX : lensX + (dx * Math.cos(angle) - dy * Math.sin(angle)) * bend;
        const y = !falloff ? baseY : lensY + (dx * Math.sin(angle) + dy * Math.cos(angle)) * bend;
        const brightness = Math.min(1, star.brightness * depth) * arrival;
        const diameter = star.radius * depth * 5;
        ctx!.globalAlpha = brightness;
        ctx!.drawImage(starSprite, x - diameter / 2, y - diameter / 2, diameter, diameter);
      }
      batch?.draw(points);
      if (expanded && contact && pointer) {
        const previous = lastTrailPoint ?? pointer;
        const dx = pointer.x - previous.x;
        const dy = pointer.y - previous.y;
        const steps = Math.min(12, Math.floor(Math.hypot(dx, dy) / 4));
        for (let step = 1; step <= steps; step++) {
          cursorTrail.push({ x: previous.x + dx * step / steps, y: previous.y + dy * step / steps, born: now });
        }
        if (!lastTrailPoint || steps) lastTrailPoint = pointer;
        if (cursorTrail.length > 54) cursorTrail.splice(0, cursorTrail.length - 54);
      } else {
        lastTrailPoint = undefined;
      }
      while (cursorTrail.length && now - cursorTrail[0].born > 320) cursorTrail.shift();
      overlayDirty = cursorTrail.length > 0 || !!burst.current;
      for (const spark of cursorTrail) {
        const age = (now - spark.born) / 320;
        const diameter = 8 - age * 4;
        const driftX = Math.sin(spark.x * .38 + spark.y * .21) * (4 + age * 12);
        ctx!.globalAlpha = (1 - age) ** 1.6 * (1 - rippleAge);
        ctx!.drawImage(starSprite, spark.x + driftX - diameter / 2,
          spark.y + age * 10 - diameter / 2, diameter, diameter);
      }
      const spray = burst.current;
      if (spray && !reducedMotion.matches) {
        const age = (now - spray.start) / 2050;
        if (age >= 1) {
          burst.current = null;
        } else {
          for (const spark of burstSparks) {
            const life = (age - spark.delay) / (1 - spark.delay);
            if (life <= 0) continue;
            const edgeX = spark.dx >= 0 ? width - spray.x : spray.x;
            const edgeY = spark.dy >= 0 ? height - spray.y : spray.y;
            const edgeDistance = Math.min(edgeX / Math.max(.001, Math.abs(spark.dx)),
              edgeY / Math.max(.001, Math.abs(spark.dy)));
            const distance = edgeDistance * spark.reach * (1 - (1 - life) ** 3);
            const x = spray.x + spark.dx * distance;
            const y = spray.y + spark.dy * distance;
            const alpha = Math.min(1, life * 22) * (1 - life) ** 1.5;
            const tail = (6 + 20 * spark.reach) * (1 - life);
            ctx!.globalAlpha = alpha * .33;
            ctx!.strokeStyle = "#bcdfff";
            ctx!.beginPath();
            ctx!.moveTo(x - spark.dx * tail, y - spark.dy * tail);
            ctx!.lineTo(x, y);
            ctx!.stroke();
            ctx!.globalAlpha = alpha;
            const size = spark.size * (1 - life * .4);
            ctx!.drawImage(starSprite, x - size / 2, y - size / 2, size, size);
          }
          // Catch the leading edge of the new page as the outgoing sparks fade.
          const reveal = arrivalPage?.getAnimations()
            .find(animation => animation instanceof CSSAnimation && animation.animationName === "page-arrival")
            ?.effect?.getComputedTiming().progress;
          if (reveal != null) {
            const radius = Math.max(width, height) * .85 * reveal;
            const strength = Math.sin(Math.PI * reveal) * .68;
            for (let i = 0; i < burstSparks.length; i += 5) {
              const spark = burstSparks[i];
              const spread = radius + (spark.reach - .55) * 38;
              const x = width / 2 + spark.dx * spread;
              const y = height / 2 + spark.dy * spread;
              const size = spark.size * .82;
              ctx!.globalAlpha = strength * spark.reach;
              ctx!.drawImage(starSprite, x - size / 2, y - size / 2, size, size);
            }
          }
        }
      }
      ctx!.globalAlpha = 1;
      if (!home && lensStrength > .01) {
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
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      if (!batch) {
        scene.width = canvas!.width;
        scene.height = canvas!.height;
      }
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      background.setTransform(dpr, 0, 0, dpr, 0, 0);

      dark = document.documentElement.dataset.theme === "dark";
      sprite.clearRect(0, 0, 32, 32);
      const starlight = sprite.createRadialGradient(16, 16, 0, 16, 16, 16);
      if (home && dark) {
        starlight.addColorStop(0, "#fff");
        starlight.addColorStop(.14, "#f4fbff");
        starlight.addColorStop(.25, "#a8d7ff");
        starlight.addColorStop(.37, "rgba(105,174,255,.42)");
        starlight.addColorStop(.62, "rgba(76,127,255,.12)");
      } else {
        starlight.addColorStop(0, dark ? "#f3f9ff" : "#174b92");
        starlight.addColorStop(.24, dark ? "#d5ebff" : "#286dbc");
        starlight.addColorStop(.42, "rgba(91,175,255,.26)");
      }
      starlight.addColorStop(1, "rgba(91,175,255,0)");
      sprite.fillStyle = starlight;
      sprite.fillRect(0, 0, 32, 32);
      // The name slides in on load. Anchor to the stationary section instead.
      const homeBounds = home ? document.querySelector(".classic-home")?.getBoundingClientRect() : null;
      centerX = homeBounds ? homeBounds.left + homeBounds.width / 2 - bounds.left : width / 2;
      centerY = homeBounds ? homeBounds.top + homeBounds.height / 2 - bounds.top : height / 2;
      // On a portrait phone the dome was a ~200px disc floating in black: reach the farthest corner
      const portrait = height > width;
      skyX = portrait ? Math.max(width * .55, Math.max(centerX, width - centerX) * 1.42) : width * .55;
      skyY = portrait ? Math.max(centerY, height - centerY) * 1.42 : Math.min(height * .52, width * .51);
      if (home) {
        // Measure the text line, excluding the menu's generous touch padding.
        const menu = document.querySelector(".site-menu");
        const line = document.createRange();
        let textBottom = 0;
        menu?.querySelectorAll("a").forEach(link => {
          line.selectNodeContents(link);
          textBottom = Math.max(textBottom, line.getBoundingClientRect().bottom);
        });
        const clearance = (textBottom || 44) - bounds.top + 14;
        const room = Math.max(1, Math.min(centerY - clearance, height - centerY - 14));
        skyX = Math.min(room, width * .465);
        skyY = portrait ? Math.min(room, width * 1.36) : skyX;
      }
      const glow = background.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width * .7, skyY));
      const theme = getComputedStyle(document.documentElement);
      glow.addColorStop(0, dark ? theme.getPropertyValue("--sky-core").trim() : "#ffffff");
      glow.addColorStop(.5, dark ? theme.getPropertyValue("--sky-mid").trim() : "#eef5ff");
      glow.addColorStop(1, dark ? theme.getPropertyValue("--bg").trim() : "#e1eaf7");
      if (batch && field) {
        batch.resize(width, height, dpr, starSprite);
        field.style.background = `radial-gradient(circle ${Math.max(width * .7, skyY)}px at ${centerX}px ${centerY}px, var(--sky-core), var(--sky-mid), var(--bg))`;
      } else {
        background.fillStyle = glow;
        background.fillRect(0, 0, width, height);
      }

      stars = seoulStars.map(([azimuth, altitude, magnitude]) => {
        const theta = azimuth * Math.PI * 2;
        const radius = .23 + altitude * .77;
        return {
          angle: theta, distance: radius,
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
          angle: theta, distance: radius,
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

      // Sample both populations evenly on small displays, preserving their paths and phases.
      if (Math.min(width, height) <= 600) {
        const stride = width * height < 400000 ? 3 : 2;
        stars = stars.filter((_, index) => index % stride === 0);
      }

      if (home) wake = new Float32Array(stars.length * 2);
      if (batch) points = new Float32Array(stars.length * 4);
      cancelAnimationFrame(frame);
      pointer = undefined;
      lensStrength = 0;
      render();
    }

    function move(event: PointerEvent) {
      if (reducedMotion.matches || (home ? event.pointerType !== "mouse" : event.pointerType === "touch")) return;
      const x = event.clientX;
      const y = event.clientY;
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

    function fallback() {
      batch?.dispose();
      batch = null;
      resize();
    }
    field?.addEventListener("webglcontextlost", fallback);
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
      field?.removeEventListener("webglcontextlost", fallback);
      batch?.dispose();
      size.disconnect();
      theme.disconnect();
      reducedMotion.removeEventListener("change", resize);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      window.removeEventListener("pointermove", move);
    };
  }, [home]);

  return <>
    {home && <canvas ref={layer} className="water-surface" aria-hidden="true" />}
    <canvas ref={ref} className="water-surface" aria-hidden="true" />
  </>;
}
