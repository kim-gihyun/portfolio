"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { WaterRipples } from "./WaterRipples";
import { useSiteReady } from "@/lib/site-ready";

const branches = [
  { label: "Shin Group", detail: "TENG & materials", href: "/portfolio/#shin-group", x: 0, y: -40, color: "#efa477", primary: false },
  { label: "CV", detail: "Experience & education", href: "/cv", x: 36, y: -22, color: "#52bff0", primary: true },
  { label: "Projects", detail: "All research & builds", href: "/portfolio", x: 36, y: 24, color: "#f08e60", primary: true },
  { label: "Miscellaneous", detail: "Places, keyboards & music", href: "/personal", x: 0, y: 39, color: "#b8ceca", primary: false },
  { label: "Robocon", detail: "Robotics & fabrication", href: "/portfolio/#robocon", x: -36, y: 24, color: "#d2a1cf", primary: false },
  { label: "Laidlaw", detail: "Atmospheric turbulence", href: "/portfolio/#laidlaw", x: -36, y: -22, color: "#0297de", primary: false },
];

export function HomeHero() {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const siteReady = useSiteReady();
  useEffect(() => {
    if (!siteReady) return;
    const timer = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [siteReady]);
  useEffect(() => {
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750;
    const timer = window.setTimeout(() => setReady(open), open ? delay : 0);
    return () => window.clearTimeout(timer);
  }, [open]);
  return <section className={`home-reveal ${open ? "is-open" : ""} ${ready && open ? "are-ready" : ""}`}
    onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}
    onMouseLeave={() => setOpen(false)}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="home-terrain" aria-hidden="true" />
    <WaterRipples />
    <a className="terrain-credit" href="https://registry.opendata.aws/terrain-tiles/" aria-label="Mont Blanc terrain source: Mapzen Terrain Tiles">45.83° N &nbsp; 6.87° E <span>· Mapzen Terrain Tiles</span></a>
    <div className="name-scene shell" onPointerMove={e => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.pointerType === "mouse") {
        const distance = Math.hypot((e.clientX-rect.left-rect.width*.5)/(rect.width*.46),(e.clientY-rect.top-rect.height*.5)/(rect.height*.44));
        const overButton = (e.target as HTMLElement).closest(".name-destination,.name-trigger");
        if (distance > 1 && !overButton) setOpen(false);
      }
    }}>
      <div className="name-core">
        <h1><button className="name-trigger" aria-label="Gihyun Kim" aria-expanded={open} aria-controls="home-branches" onPointerEnter={e => { if (e.pointerType === "mouse") setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}>
          <span className="name-full" aria-hidden>Gihyun <em>Kim</em></span><span className="name-monogram" aria-hidden>GK</span>
        </button></h1>
        <p className="name-description" aria-hidden={open}>Mechanical engineering student at HKU.</p>
      </div>
      <nav id="home-branches" className="name-destinations" aria-label="My work and interests">
        {branches.map(b => <Link key={b.label} href={b.href} inert={!b.primary && (!open || !ready)} className={`name-destination ${b.primary ? `name-destination--primary name-destination--${b.label.toLowerCase()}` : ""}`} style={{"--nx":`${b.x}%`,"--ny":`${b.y}%`,"--branch":b.color} as CSSProperties}>
          <span className="name-branch-dot"/><span><b>{b.label}</b><small>{b.detail}</small></span><span className="name-branch-arrow" aria-hidden>↗</span>
        </Link>)}
      </nav>
    </div>
  </section>;
}
