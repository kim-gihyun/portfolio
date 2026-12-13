"use client";

import { useEffect, useRef } from "react";
import { cvGroups, skillGroups } from "@/lib/data/cv";
import { prefersReducedMotion } from "@/lib/theme";

export function CVTimeline() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;

    // The radial page reveal already animates visible entries. Only animate new rows on scroll.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (entry.boundingClientRect.top > window.innerHeight * .7) {
          entry.target.animate([{ transform: "translateY(30px)" }, { transform: "translateY(0)" }],
            { duration: 900, easing: "cubic-bezier(.16,1,.3,1)" });
        }
      }
    }, { rootMargin: "0px 0px -14% 0px" });
    el.querySelectorAll(".cv-entry").forEach(entry => observer.observe(entry));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="cv" ref={root}>
      <div className="cv-track cv-record">

        <div className="cv-groups">
          {cvGroups.map((group) => (
            <section className="cv-group" key={group.id} aria-label={group.label}>
              <header className="cv-group-head">

                <h2>{group.label}</h2>
              </header>

              {group.entries.map((e, i) => (
                <article className={`cv-entry ${e.highlight ? "is-key" : ""}`} key={`${group.id}-${i}`}>
                  <div className="cv-when readout tnum">{e.when}</div>
                  <div className="cv-what">
                    <div className="cv-what-head">
                      {e.logo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={e.logo} alt="" className="cv-logo" loading="lazy" decoding="async" />
                      )}
                      <div>
                        <h3>{e.title}</h3>
                        <div className="cv-org">
                          {e.org}
                          {e.location ? <span className="cv-loc"> · {e.location}</span> : null}
                        </div>
                      </div>
                    </div>
                    <ul className="cv-notes">
                      {e.notes.map((n, j) => (
                        <li key={j}>{n}</li>
                      ))}
                    </ul>
                    {e.link && (
                      <a
                        className="cv-entry-link"
                        href={e.link.href}
                        target="_blank"
                        rel="noopener"
                        data-cursor="link"
                      >
                        {e.link.label} <span aria-hidden>↗</span>
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      </div>

      <section className="cv-skills">
        <header className="cv-group-head">

          <h2>Skills</h2>
        </header>
        <div className="cv-skill-grid">
          {skillGroups.map((s) => (
            <div className="cv-skill-col" key={s.label}>
              <span className="readout">{s.label}</span>
              <ul>
                {s.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
