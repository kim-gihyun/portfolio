"use client";

import { useSyncExternalStore } from "react";

const eventName = "portfolio:ready";
// the loader has begun lifting: the page underneath starts its entrance now, so the two
// crossfade instead of the scene popping in after the loader is already gone
export function markSiteRevealing() {
  document.documentElement.dataset.siteReveal = "true";
  window.dispatchEvent(new Event("portfolio:revealing"));
}
export function markSiteReady() {
  document.documentElement.dataset.siteReady = "true";
  window.dispatchEvent(new Event(eventName));
}
function subscribe(notify: () => void) {
  window.addEventListener(eventName, notify);
  return () => window.removeEventListener(eventName, notify);
}
function snapshot() { return document.documentElement.dataset.siteReady === "true"; }
function serverSnapshot() { return false; }
export function useSiteReady() { return useSyncExternalStore(subscribe, snapshot, serverSnapshot); }
