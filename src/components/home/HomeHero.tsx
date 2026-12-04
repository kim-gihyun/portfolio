"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { PlanetCanvas } from "./PlanetCanvas";

const planets = [
  { name: "About me", href: "/about/", color: "#82baff", preview: "Background · HKU" },
  { name: "CV", href: "/cv/", color: "#b4a5ea", preview: "Education · Experience" },
  { name: "Projects", href: "/portfolio/", color: "#ffd09a", preview: "CAD · Robotics" },
  { name: "Miscellaneous", href: "/personal/", color: "#82c7b9", preview: "Travel · Keyboards · Music" },
  { name: "Research", href: "/research/", color: "#79c8ea", preview: "Laidlaw · TENGs · C-TPU" },
];

const colors = planets.map(planet => planet.color);

export function HomeHero() {
  const router = useRouter();
  const flight = useRef<HTMLDivElement>(null);
  const navigating = useRef(false);
  const animation = useRef<Animation | null>(null);

  useEffect(() => () => animation.current?.cancel(), []);

  function enterStar(event: MouseEvent<HTMLAnchorElement>, href: string, color: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
      || event.shiftKey || event.altKey || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const overlay = flight.current;
    const star = event.currentTarget.querySelector(".planet-sphere");
    if (!overlay || !star) return;
    event.preventDefault();
    if (navigating.current) return;
    navigating.current = true;
    const bounds = star.getBoundingClientRect();
    const scene = event.currentTarget.closest<HTMLElement>(".planet-home")!;
    const sceneBounds = scene.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const dx = window.innerWidth / 2 - x;
    const dy = window.innerHeight / 2 - y;
    scene.style.transformOrigin = `${x - sceneBounds.left}px ${y - sceneBounds.top}px`;
    scene.classList.add("planet-flight-active");
    overlay.style.setProperty("--landing-color", color);
    overlay.animate([
      { opacity: 0 },
      { opacity: 0, offset: .58 },
      { opacity: .72, offset: .86 },
      { opacity: 1 },
    ], { duration: 1080, fill: "forwards" });
    const motion = scene.animate([
      { transform: "translate3d(0,0,0) scale(1)", easing: "cubic-bezier(.35,0,.2,1)" },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(2.4)`, offset: .46, easing: "cubic-bezier(.42,0,.72,.6)" },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(16)`, offset: .85, easing: "ease-out" },
      { transform: `translate3d(${dx}px,${dy - 38}px,0) scale(24)` },
    ], { duration: 1080, fill: "forwards" });
    animation.current = motion;
    void motion.finished.then(() => router.push(href), () => {});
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
            onClick={event => enterStar(event, href, color)}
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
      <PlanetCanvas colors={colors} />
    </section>
    <div className="star-flight" ref={flight} aria-hidden="true" />
    </>
  );
}
