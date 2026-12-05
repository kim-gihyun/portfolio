"use client";

import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlightGlobe } from "./FlightGlobe";
import { places, travelStats, type Place } from "@/lib/data/travel";

const kindLabel: Record<Place["kind"], string> = { now: "Now", lived: "Lived", visited: "Visited" };
const home = places.find((place) => place.kind === "now")!;

export function JourneyMap() {
  const [shown, setShown] = useState(home);
  const [tracking, setTracking] = useState(true);
  const [focusCity, setFocusCity] = useState(false);

  const finishFlight = useCallback(() => { setShown(home); setTracking(false); }, []);

  return (
    <div className="journey">
      <div className="journey-map">
        <div className="map-head readout">
          <span>Journey · 2006–present</span>
          <button type="button" className="map-tracking" onClick={() => { setFocusCity(false); setTracking((value) => !value); }}>
            {tracking ? "Pause tracking" : "Follow plane"}
          </button>
        </div>
        <FlightGlobe place={shown} tracking={tracking} focusCity={focusCity} onArrival={finishFlight} />
        <a className="map-imagery-credit" href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/">NASA Blue Marble imagery</a>
        <ul className="map-legend readout">
          <li><i className="lg-dot lg-now" /> now</li>
          <li><i className="lg-dot lg-lived" /> lived</li>
          <li><i className="lg-dot lg-visited" /> visited</li>
        </ul>
      </div>

      <div className="journey-panel">
        <AnimatePresence mode="wait">
          <motion.div
            key={shown.name}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="journey-card"
          >
            <span className="readout">{kindLabel[shown.kind]} · {shown.stat}</span>
            <h3>{shown.name}</h3>
            {shown.years && <p className="journey-years readout">{shown.years}</p>}
            {shown.name === "New York City" && <p>{shown.quip}</p>}
          </motion.div>
        </AnimatePresence>

        <ul className="journey-list">
          {[...places].sort((a, b) => b.days - a.days).map((p) => (
            <li key={p.name}>
              <button
                type="button"
                className={`journey-place ${shown.name === p.name ? "is-active" : ""}`}
                aria-pressed={shown.name === p.name}
                onClick={() => {
                  setShown(p);
                  setTracking(false);
                  setFocusCity(true);
                }}
                data-cursor="link"
              >
                <i className={`lg-dot lg-${p.kind}`} />
                <span>{p.name}</span>
                <span className="readout journey-place-stat">{p.stat}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="journey-stats">
          {travelStats.map((s) => (
            <div key={s.k}>
              <span className="readout">{s.k}</span>
              <b>{s.v}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
