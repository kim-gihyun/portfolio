"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PostBody } from "@/components/blog/PostBody";
import type { Post } from "@/lib/posts";

type Lenisish = { stop(): void; start(): void };

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/* Lab notes as a reading view: a card expands from its place in the list into a centred
   reading panel (shared layout), the page behind blurs away, and Esc, the backdrop or
   the close button send it back. */
export function ShinReader({ posts }: { posts: Post[] }) {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const active = posts.find(p => p.meta.slug === openSlug);
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 300, damping: 34, mass: .9 };

  // the reader portals into <body>: inside <main> it would sit under the fixed nav's layer
  // eslint-disable-next-line react-hooks/set-state-in-effect -- portal target exists only after mount
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!openSlug) return;
    const root = document.documentElement;
    const lenis = (window as unknown as { __lenis?: Lenisish }).__lenis;
    lenis?.stop();
    root.classList.add("is-reading");
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenSlug(null); };
    window.addEventListener("keydown", onKey);
    const id = requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true }));
    const returnTo = trigger.current;
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", onKey);
      root.classList.remove("is-reading");
      lenis?.start();
      returnTo?.focus({ preventScroll: true });
    };
  }, [openSlug]);

  return (
    <>
      <ul className="shin-articles">
        {posts.map(({ meta }) => (
          <li key={meta.slug}>
            <motion.button
              layoutId={`note-${meta.slug}`}
              transition={spring}
              type="button"
              className="shin-article"
              style={{ borderRadius: 12, opacity: openSlug === meta.slug ? 0 : 1 }}
              onClick={e => { trigger.current = e.currentTarget; setOpenSlug(meta.slug); }}
              aria-haspopup="dialog"
              data-cursor="link"
            >
              <span className="readout tnum">{fmtDate(meta.date)} · {meta.readMins} min read</span>
              <b>{meta.title}</b>
              <span className="shin-article-excerpt">{meta.excerpt}</span>
            </motion.button>
          </li>
        ))}
      </ul>

      {mounted && createPortal(<AnimatePresence>
        {active && (
          <>
            <motion.div
              key="veil"
              className="reader-veil"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : .3 }}
              onClick={() => setOpenSlug(null)}
            />
            <div key="frame" className="reader-frame">
              <motion.article
                layoutId={`note-${active.meta.slug}`}
                transition={spring}
                className="reader-panel"
                style={{ borderRadius: 18 }}
                role="dialog"
                aria-modal="true"
                aria-label={active.meta.title}
                data-lenis-prevent
              >
                <motion.div
                  className="reader-inner"
                  initial={{ opacity: 0, y: reduce ? 0 : 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: reduce ? 0 : .16, duration: .3 } }}
                  exit={{ opacity: 0, transition: { duration: .1 } }}
                >
                  <div className="reader-bar">
                    <span className="readout tnum">{fmtDate(active.meta.date)} · {active.meta.readMins} min read</span>
                    <div className="reader-actions">
                      <Link href={`/blog/${active.meta.slug}/`} className="ulink reader-page-link" data-cursor="link">Open as page ↗</Link>
                      <button ref={closeRef} type="button" className="reader-close" onClick={() => setOpenSlug(null)} aria-label="Close article" data-cursor="link">
                        <span aria-hidden>×</span>
                      </button>
                    </div>
                  </div>
                  <h2 className="reader-title">{active.meta.title}</h2>
                  <div className="post-tags">
                    {active.meta.tags.map(t => <span key={t} className="log-tag">{t}</span>)}
                  </div>
                  <PostBody html={active.html} />
                </motion.div>
              </motion.article>
            </div>
          </>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}
