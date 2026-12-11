"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { navItems } from "@/lib/data/profile";

const branches = navItems.filter(item => item.href !== "/");

export function HomeHero() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [departing, setDeparting] = useState<string>();
  const cancelDeparture = useRef<() => void>(null);
  useEffect(() => () => cancelDeparture.current?.(), []);
  useEffect(() => {
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750;
    const timer = window.setTimeout(() => setReady(open), open ? delay : 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  function followBranch(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    if (cancelDeparture.current) return;

    const link = event.currentTarget;
    const bounds = link.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const pan = `translate(${window.innerWidth / 2 - x}px, ${window.innerHeight / 2 - y}px) scale(2.85)`;
    const duration = 680;
    const animations = [link.closest(".name-scene"), document.querySelector(".water-surface")].flatMap(layer => {
      if (!layer) return [];
      const rect = layer.getBoundingClientRect();
      const origin = `${x - rect.left}px ${y - rect.top}px`;
      return [layer.animate([
        { transformOrigin: origin, transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transformOrigin: origin, transform: pan, opacity: 0 },
      ], { duration, easing: "cubic-bezier(.55,.05,.35,1)", fill: "forwards" })];
    });

    setDeparting(href);
    const navigate = window.setTimeout(() => router.push(href), duration);
    const recover = window.setTimeout(() => {
      cancelDeparture.current?.();
      cancelDeparture.current = null;
      setDeparting(undefined);
    }, duration + 2500);
    cancelDeparture.current = () => {
      window.clearTimeout(navigate);
      window.clearTimeout(recover);
      animations.forEach(animation => animation.cancel());
    };
  }

  return <section className={`home-reveal classic-home ${open || departing ? "is-open" : ""} ${ready && open || departing ? "are-ready" : ""}`}
    onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}
    onMouseLeave={() => setOpen(false)}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="name-scene shell" onPointerMove={e => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (e.pointerType === "mouse" && !(e.target as HTMLElement).closest(".name-destination")
        && !e.currentTarget.querySelector(":focus-visible")
        && Math.hypot((x - rect.width / 2) / (rect.width * .46),
          (y - rect.height / 2) / (rect.height * .5)) > 1) setOpen(false);
    }}>
      <div className="name-core">
        <h1><button className="name-trigger" aria-label="Gihyun Kim" aria-expanded={open} aria-controls="home-branches" onPointerEnter={event => { if (event.pointerType === "mouse") setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}>
          <span className="name-full" aria-hidden>Gihyun <em>Kim</em></span><span className="name-monogram" aria-hidden>GK</span>
        </button></h1>
      </div>
      <nav id="home-branches" className="name-destinations" aria-label="My work and interests" inert={!departing && (!open || !ready)}>
        {branches.map(({ label, href }, index) => {
          const angle = index * 2 * Math.PI / branches.length;
          return <Link key={href} href={href} className="name-destination" data-departing={departing === href || undefined}
            onClick={event => followBranch(event, href)} style={{
            "--pentagon-x": Math.sin(angle),
            "--pentagon-y": -Math.cos(angle),
          } as CSSProperties}><span>{label}</span></Link>;
        })}
      </nav>
    </div>
  </section>;
}
