"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { navItems } from "@/lib/data/profile";

// Decode just the selected page's first image during the outgoing burst.
const leadImages: Record<string, string> = {
  "/cv": "/assets/hku-eng.png",
  "/portfolio": "/assets/laidlaw/poster-preview.webp",
  "/research": "/assets/laidlaw/poster-preview.webp",
  "/about": "/assets/profile-1440.webp",
  "/personal": "/assets/blue-marble.webp",
};

let prepared: HTMLImageElement | undefined;
function prepareImage(href: string) {
  const source = leadImages[href];
  if (!source || prepared?.getAttribute("src") === source) return;
  const image = new Image();
  prepared = image;
  image.src = source;
  void image.decode().catch(() => {
    if (prepared === image) prepared = undefined;
  });
}

const branches = navItems.filter(item => item.href !== "/");

export function HomeHero() {
  const router = useRouter();
  const prefetched = useRef(new Set<string>());
  function anticipate(href: string) {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    if (!prefetched.current.has(href)) {
      prefetched.current.add(href);
      router.prefetch(href);
    }
    prepareImage(href);
  }
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [departing, setDeparting] = useState<{ href: string; x: number; y: number; startedAt: number; duration: number }>();
  const cancelDeparture = useRef<() => void>(null);
  useEffect(() => () => {
    cancelDeparture.current?.();
    prepared = undefined;
  }, []);
  useEffect(() => {
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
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
    const duration = 860;
    const startedAt = event.timeStamp;

    setDeparting({ href, x, y, startedAt, duration });
    prepareImage(href);
    // The particle layer lives outside the route and can finish over the next page.
    const navigate = window.setTimeout(() => router.push(href), duration * .55);
    const recover = window.setTimeout(() => {
      cancelDeparture.current?.();
      cancelDeparture.current = null;
      setDeparting(undefined);
    }, duration + 2500);
    cancelDeparture.current = () => {
      window.clearTimeout(navigate);
      window.clearTimeout(recover);
    };
  }

  return <section className={`home-reveal classic-home ${open || departing ? "is-open" : ""} ${ready && open || departing ? "are-ready" : ""}`}
    onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}
    onPointerLeave={e => { if (e.pointerType === "mouse") setOpen(false); }}
    onPointerDown={e => {
      if (e.pointerType === "touch" && !(e.target as Element).closest("button, a")) setOpen(false);
    }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="name-scene shell" onPointerMove={e => {
      if (!open || e.pointerType !== "mouse") return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (ready && !departing) {
        const links = e.currentTarget.querySelectorAll(".name-destination");
        for (let i = 0; i < links.length; i++) {
          const box = links[i].getBoundingClientRect();
          if (Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2)
            < box.width / 2 + 48) {
            anticipate(branches[i].href);
            break;
          }
        }
      }
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (!(e.target as HTMLElement).closest(".name-destination")
        && !e.currentTarget.querySelector(":focus-visible")
        && Math.hypot((x - rect.width / 2) / (rect.width * .46),
          (y - rect.height / 2) / (rect.height * .5)) > 1) setOpen(false);
    }}>
      <div className="name-core">
        <h1><button className="name-trigger" aria-label="Gihyun Kim" aria-expanded={open} aria-controls="home-branches" onPointerEnter={event => { if (event.pointerType === "mouse") setOpen(true); }} onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setOpen(true); }} onClick={() => setOpen(true)}>
          <span className="name-full" aria-hidden>{Array.from("Gihyun Kim", (letter, i) =>
            <span key={i} className="name-letter" style={{ animationDelay: i * 39 + "ms" }}>
              {letter === " " ? "\u00a0" : letter}
            </span>) }</span><span className="name-monogram" aria-hidden>GK</span>
        </button></h1>
      </div>
      <nav id="home-branches" className="name-destinations" aria-label="My work and interests" inert={!departing && (!open || !ready)}>
        {branches.map(({ label, href }, index) => {
          const angle = index * 2 * Math.PI / branches.length;
          const departure = departing?.href === href ? departing : undefined;
          return <Link key={href} href={href} prefetch={false} className="name-destination" data-departing={departure ? "true" : undefined}
            data-ripple-x={departure?.x} data-ripple-y={departure?.y}
            data-ripple-start={departure?.startedAt} data-ripple-duration={departure?.duration}
            onPointerEnter={event => { if (event.pointerType === "mouse") anticipate(href); }}
            onFocus={() => anticipate(href)}
            onTouchStart={() => anticipate(href)}
            onClick={event => followBranch(event, href)} style={{
            "--pentagon-x": Math.sin(angle),
            "--pentagon-y": -Math.cos(angle),
          } as CSSProperties}><span>{label}</span></Link>;
        })}
      </nav>
    </div>
  </section>;
}
