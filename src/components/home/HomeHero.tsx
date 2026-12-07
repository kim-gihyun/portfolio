"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { FLIGHT_MS, PlanetCanvas, type PlanetSpec } from "./PlanetCanvas";

// The orbit: Earth and Saturn wear real surface maps (Solar System Scope, CC BY 4.0, from NASA
// imagery); the black hole, galaxy and nebula are drawn in the shader. The colour drives the glow
// and the hover accent; `air` is how strongly a planet's atmosphere rim shows.
const planets = [
  { name: "About me", href: "/about/", color: "#a9c4ff", kind: "galaxy", preview: "Background · HKU" },
  { name: "CV", href: "/cv/", color: "#82baff", kind: "planet", map: "/assets/planets/earth.jpg", air: 1, preview: "Education · Experience" },
  { name: "Projects", href: "/portfolio/", color: "#ffc98a", kind: "blackhole", preview: "CAD · Robotics" },
  { name: "Miscellaneous", href: "/personal/", color: "#e8d3a2", kind: "ringed", map: "/assets/planets/saturn.jpg", air: .4, preview: "Travel · Keyboards · Music" },
  { name: "Research", href: "/research/", color: "#7fd6e0", kind: "nebula", preview: "Laidlaw · TENGs · C-TPU" },
] as const;

const planetSpecs: PlanetSpec[] = planets.map(p => ({ color: p.color, kind: p.kind, map: "map" in p ? p.map : undefined, air: "air" in p ? p.air : undefined }));

export function HomeHero() {
  const router = useRouter();
  const flight = useRef<HTMLDivElement>(null);
  const navigating = useRef(false);
  const animation = useRef<Animation | null>(null);

  useEffect(() => () => {
    animation.current?.cancel();
    document.documentElement.classList.remove("is-flying");
  }, []);

  // dive into the chosen object: PlanetCanvas grows it to fill the screen while the rest of the
  // scene falls away, the starfield pushes past, and the page fades through to its destination
  function enterStar(event: MouseEvent<HTMLAnchorElement>, href: string, index: number) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
      || event.shiftKey || event.altKey || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const overlay = flight.current;
    const scene = event.currentTarget.closest<HTMLElement>(".planet-home");
    if (!overlay || !scene || scene.dataset.planets3d !== "true") return; // no WebGL: plain navigation
    event.preventDefault();
    if (navigating.current) return;
    navigating.current = true;
    scene.dataset.flightIndex = String(index);
    scene.dataset.flightStart = String(event.timeStamp); // same clock as performance.now()
    scene.classList.add("planet-flight-active");
    document.documentElement.classList.add("is-flying");
    const fadeOut = overlay.animate([
      { opacity: 0 },
      { opacity: 0, offset: .7 },
      { opacity: 1 },
    ], { duration: FLIGHT_MS, easing: "ease-in", fill: "forwards" });
    animation.current = fadeOut;
    void fadeOut.finished.then(() => router.push(href), () => {});
  }

  return (
    <>
    <section className="planet-home shell">
      <header className="planet-intro">
        <h1 className="name-trigger">Gihyun Kim</h1>
        <p>Mechanical engineering student at HKU.</p>
      </header>
      <nav className="planet-nav" aria-label="Explore the portfolio">
        {planets.map(({ name, href, color, preview }, index) => (
          <Link key={href} href={href} className="planet-link" aria-label={name}
            onClick={event => enterStar(event, href, index)}
            style={{ "--planet": color, "--order": index } as CSSProperties}>
            <span className="planet-art" aria-hidden="true">
              <span className="planet-sphere" />
              <span className="planet-hud-ring" />
              <span className="planet-hud-leader" />
            </span>
            <strong>{name}</strong>
            <span className="planet-telemetry">{preview}</span>
          </Link>
        ))}
      </nav>
      <PlanetCanvas planets={planetSpecs} />
    </section>
    <div className="star-flight" ref={flight} aria-hidden="true" />
    </>
  );
}
