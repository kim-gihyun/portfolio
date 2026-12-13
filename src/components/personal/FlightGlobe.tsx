"use client";

import { useEffect, useRef } from "react";
import { createEarthSurface } from "./earthSurface";
import { places, type Place } from "@/lib/data/travel";

type Vec = [number, number, number];
type Point = [number, number];

const RAD = Math.PI / 180;
const STEPS = 48;

// Simplified coastlines for the illustrated globe.
const coasts: Point[][] = [
  [[-168,66],[-152,71],[-125,71],[-100,74],[-82,68],[-63,58],[-53,49],[-66,43],[-74,41],[-80,30],[-81,25],[-90,29],[-97,25],[-94,18],[-88,20],[-83,10],[-79,8],[-87,13],[-105,22],[-117,32],[-124,42],[-126,51],[-137,59],[-153,57],[-166,56],[-161,62],[-168,66]],
  [[-80,9],[-71,12],[-61,9],[-49,2],[-35,-6],[-39,-17],[-49,-27],[-58,-38],[-65,-55],[-74,-50],[-76,-32],[-71,-18],[-80,-5],[-80,9]],
  [[-73,60],[-62,77],[-43,83],[-22,76],[-18,68],[-44,59],[-57,59],[-73,60]],
  [[-10,36],[-9,43],[-4,48],[5,51],[8,58],[16,69],[34,71],[52,68],[70,72],[102,77],[139,72],[163,68],[178,66],[166,57],[156,51],[143,49],[135,44],[130,41],[126,35],[122,29],[117,23],[108,20],[105,10],[103,2],[99,7],[96,17],[90,22],[83,17],[79,8],[73,19],[67,25],[58,25],[53,17],[44,12],[40,24],[35,29],[31,31],[25,35],[20,39],[13,45],[13,37],[7,43],[0,43],[-10,36]],
  [[-17,15],[-17,28],[-8,35],[10,37],[24,32],[32,31],[35,23],[43,12],[51,11],[45,-1],[38,-10],[35,-24],[28,-34],[18,-35],[13,-24],[10,-13],[9,2],[0,6],[-10,5],[-17,15]],
  [[113,-22],[119,-15],[130,-12],[137,-15],[142,-10],[147,-20],[153,-27],[149,-37],[140,-39],[132,-33],[122,-34],[114,-29],[113,-22]],
  [[-10,50],[-7,58],[-3,59],[1,52],[-4,50],[-10,50]],
  [[130,31],[134,34],[139,36],[142,44],[146,45],[143,39],[139,35],[134,32],[130,31]],
  [[95,5],[105,-6],[116,-8],[125,-8],[135,-4],[141,-4]],
  [[-180,-72],[-135,-74],[-95,-71],[-60,-65],[-18,-73],[30,-71],[80,-68],[125,-66],[180,-72]],
];

function vector(lon: number, lat: number): Vec {
  const phi = lat * RAD;
  const lambda = lon * RAD;
  return [Math.cos(phi) * Math.cos(lambda), Math.sin(phi), Math.cos(phi) * Math.sin(lambda)];
}

function dot(a: Vec, b: Vec) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function interpolate(a: Vec, b: Vec, t: number): Vec {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  if (angle < .0001) return a;
  const scale = Math.sin(angle);
  const from = Math.sin((1 - t) * angle) / scale;
  const to = Math.sin(t * angle) / scale;
  return [a[0] * from + b[0] * to, a[1] * from + b[1] * to, a[2] * from + b[2] * to];
}

const cityPoints = places.map((place) => ({ place, point: vector(place.lon, place.lat) }));
const routeNames = ["Seoul", "London", "Seoul", "Istanbul", "Seoul", "Hong Kong"];
const points = routeNames.map((name) => cityPoints.find(({ place }) => place.name === name)!.point);
const legs = points.slice(1).map((end, index) =>
  Array.from({ length: STEPS + 1 }, (_, step) => interpolate(points[index], end, step / STEPS)),
);
const shores = coasts.map((line) => line.flatMap(([lon, lat], index) => {
  if (!index) return [vector(lon, lat)];
  const [lastLon, lastLat] = line[index - 1];
  const segments = Math.ceil(Math.hypot(lon - lastLon, lat - lastLat) / 3);
  return Array.from({ length: segments }, (_, segment) => {
    const t = (segment + 1) / segments;
    return vector(lastLon + (lon - lastLon) * t, lastLat + (lat - lastLat) * t);
  });
}));
const grid = [
  ...Array.from({ length: 12 }, (_, i) => Array.from({ length: 49 }, (_, j) => vector(i * 30, -90 + j * 3.75))),
  ...Array.from({ length: 5 }, (_, i) => Array.from({ length: 73 }, (_, j) => vector(j * 5, -60 + i * 30))),
];

export function FlightGlobe({ place, tracking, focusCity, onArrival, onPreview }: {
  place: Place;
  tracking: boolean;
  focusCity: boolean;
  onArrival: () => void;
  onPreview: (place: Place | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const position = useRef(0);
  const earthRenderer = useRef<ReturnType<typeof createEarthSurface>>(null);
  useEffect(() => () => {
    earthRenderer.current?.dispose();
    earthRenderer.current = null;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ctx = context;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previous: number | undefined;
    let visible = false;
    let width = 0;
    let height = 0;
    let lastDraw = -Infinity;
    let pointer: { x: number; y: number } | undefined;
    let hoveredCity: Place | null = null;
    const sphere = document.createElement("canvas");
    const sphereContext = sphere.getContext("2d")!;
    let texture: ImageData | undefined;
    let globe: ImageData | undefined;
    let visiblePixels: { offset: number; x: number; y: number; z: number; light: number }[] = [];
    const image = new Image();
    function loadFallback() {
      const source = document.createElement("canvas");
      source.width = image.naturalWidth;
      source.height = image.naturalHeight;
      const sourceContext = source.getContext("2d")!;
      sourceContext.drawImage(image, 0, 0);
      texture = sourceContext.getImageData(0, 0, source.width, source.height);
    }
    image.onload = () => {
      earthRenderer.current ??= createEarthSurface(image);
      if (!earthRenderer.current) loadFallback();
      sync();
    };
    if (!earthRenderer.current) image.src = "/assets/blue-marble.webp";
    if (tracking && position.current >= legs.length) position.current = 0;

    function drawEarth(cx: number, cy: number, radius: number, east: Vec, north: Vec, center: Vec) {
      if (earthRenderer.current) {
        const frame = earthRenderer.current.render(Math.ceil(radius * 2 * Math.min(window.devicePixelRatio, 2)), east, north, center);
        if (frame) {
          ctx.drawImage(frame, cx-radius, cy-radius, radius*2, radius*2);
          return;
        }
        earthRenderer.current.dispose();
        earthRenderer.current = null;
        if (image.naturalWidth) loadFallback();
        else image.src = "/assets/blue-marble.webp";
      }
      if (!texture) return;
      const size = Math.max(2, Math.min(460, Math.ceil(radius * 2)));
      if (sphere.width !== size || !globe) {
        sphere.width = sphere.height = size;
        globe = sphereContext.createImageData(size, size);
        visiblePixels = [];
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) {
            const x = (col + .5) * 2 / size - 1;
            const y = 1 - (row + .5) * 2 / size;
            if (x*x + y*y >= 1) continue;
            const z = Math.sqrt(1 - x*x - y*y);
            const light = .33 + .72 * Math.max(0, -.38*x + .36*y + .85*z);
            visiblePixels.push({ offset: (row*size + col)*4, x, y, z, light });
          }
        }
      }
      const { data: source, width: sw, height: sh } = texture;
      const pixels = globe.data;
      for (const { offset, x, y, z, light } of visiblePixels) {
        const px = east[0]*x + north[0]*y + center[0]*z;
        const py = north[1]*y + center[1]*z;
        const pz = east[2]*x + north[2]*y + center[2]*z;
        const lon = Math.atan2(pz, px);
        const lat = Math.asin(Math.max(-1, Math.min(1, py)));
        const u = Math.floor((lon / (2*Math.PI) + .5)*sw) % sw;
        const v = Math.min(sh - 1, Math.floor((.5 - lat/Math.PI)*sh));
        const sample = (v*sw + u)*4;
        const rim = (1-z)**4 * .32;
        pixels[offset] = source[sample]*light + 45*rim;
        pixels[offset+1] = source[sample+1]*light + 115*rim;
        pixels[offset+2] = source[sample+2]*light + 190*rim;
        pixels[offset+3] = Math.min(255, z*size*8);
      }
      sphereContext.putImageData(globe, 0, 0);
      ctx.drawImage(sphere, cx-radius, cy-radius, radius*2, radius*2);
    }

    function draw(time: number) {
      if (!earthRenderer.current && tracking && !motion.matches && time - lastDraw < 32) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastDraw = time;
      if (tracking && !motion.matches && previous !== undefined) {
        position.current = Math.min(legs.length, position.current + Math.min(80, time - previous) / 5300);
      }
      previous = time;
      const index = Math.min(legs.length - 1, Math.floor(position.current));
      const progress = position.current - index;
      const showPlane = !focusCity && !motion.matches;
      const plane = interpolate(points[index], points[index + 1], progress);
      const lookAhead = interpolate(points[index], points[index + 1], progress + .1 * Math.sin(Math.PI * progress));
      const center = showPlane ? lookAhead : vector(place.lon, place.lat);
      const lon = Math.atan2(center[2], center[0]);
      const east: Vec = [-Math.sin(lon), 0, Math.cos(lon)];
      const north: Vec = [-center[1] * east[2], Math.hypot(center[0], center[2]), center[1] * east[0]];
      const radius = Math.min(width, height) * .454;
      const cx = width / 2;
      const cy = height / 2;
      const [surface, background, ink, line, accent] = ["#193248", "#060d19", "#e0edfa", "#34546d", "#79dbff"];
      const project = (point: Vec, lift = 1) => ({
        x: cx + radius * dot(point, east) * lift,
        y: cy - radius * dot(point, north) * lift,
        front: dot(point, center) >= 0,
      });
      const stroke = (paths: Vec[][]) => {
        ctx.beginPath();
        for (const path of paths) {
          let drawing = false;
          for (const point of path) {
            const p = project(point);
            if (p.front) {
              if (drawing) ctx.lineTo(p.x, p.y);
              else ctx.moveTo(p.x, p.y);
            }
            drawing = p.front;
          }
        }
        ctx.stroke();
      };
      ctx.clearRect(0, 0, width, height);
      const ocean = ctx.createRadialGradient(cx - radius * .28, cy - radius * .33, 0, cx, cy, radius);
      ocean.addColorStop(0, surface);
      ocean.addColorStop(1, background);
      ctx.fillStyle = ocean;
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      if (earthRenderer.current || texture) {
        drawEarth(cx, cy, radius, east, north, center);
      } else {
        ctx.globalAlpha = .75;
        stroke(grid);
        ctx.strokeStyle = ink;
        ctx.globalAlpha = .45;
        stroke(shores);
      }
      ctx.strokeStyle = accent;
      ctx.globalAlpha = .75;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 4]);
      stroke(legs);
      ctx.restore();

      ctx.font = "600 11px system-ui, sans-serif";
      let hit: { city: Place; x: number; y: number; distance: number } | undefined;
      for (const { place: city, point } of cityPoints) {
        const p = project(point);
        if (!p.front || dot(point, center) < .13) continue;
        const selected = place.name === city.name;
        ctx.fillStyle = selected || city.kind !== "visited" ? accent : ink;
        ctx.beginPath();
        ctx.arc(p.x, p.y, selected ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        const labeled = selected || city.kind !== "visited" || city.name === "New York City";
        const labelX = p.x + (p.x > width * .67 ? -8 : 8);
        if (labeled) {
          ctx.textAlign = p.x > width * .67 ? "right" : "left";
          ctx.strokeStyle = background;
          ctx.lineWidth = 3;
          ctx.strokeText(city.name, labelX, p.y - 6);
          ctx.fillText(city.name, labelX, p.y - 6);
        }
        if (pointer) {
          const distance = Math.hypot(pointer.x - p.x, pointer.y - p.y);
          const labelOffset = (pointer.x - labelX) * (p.x > width * .67 ? -1 : 1);
          const overLabel = labeled && pointer.y >= p.y - 19 && pointer.y <= p.y - 4
            && labelOffset >= 0 && labelOffset <= ctx.measureText(city.name).width;
          if ((distance <= 10 || overLabel) && (!hit || distance < hit.distance)) {
            hit = { city, x: p.x, y: p.y, distance };
          }
        }
      }
      if ((hit?.city ?? null) !== hoveredCity) {
        hoveredCity = hit?.city ?? null;
        onPreview(hoveredCity);
      }
      if (hit) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(hit.x, hit.y, 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (showPlane) {
        const craft = project(plane, 1.028);
        const heading = project(interpolate(points[index], points[index + 1], Math.min(1, progress + .02)), 1.028);
        ctx.save();
        ctx.translate(craft.x, craft.y);
        ctx.rotate(Math.atan2(heading.y - craft.y, heading.x - craft.x));
        ctx.fillStyle = accent;
        ctx.strokeStyle = background;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-7, 6);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, -6);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.restore();
      }
      if (tracking && position.current >= legs.length) onArrival();
      else if (tracking && !motion.matches && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function sync() {
      cancelAnimationFrame(frame);
      previous = undefined;
      lastDraw = -Infinity;
      if (visible && !document.hidden && width && height) draw(performance.now());
    }

    function movePointer(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const rect = canvas!.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      if (!tracking || motion.matches || !visible) sync();
    }

    function clearPointer() {
      pointer = undefined;
      if (hoveredCity) onPreview(null);
      hoveredCity = null;
      if (!tracking || motion.matches || !visible) sync();
    }

    const layout = new ResizeObserver(() => {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sync();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    // Delay the CPU-intensive globe projection until the radial entrance finishes.
    let disposed = false;
    const start = () => {
      if (disposed) return;
      layout.observe(canvas);
      visibility.observe(canvas);
    };
    const reveal = canvas.closest(".page-arrival")?.getAnimations()
      .find(a => a instanceof CSSAnimation && a.animationName === "page-arrival");
    if (reveal) void reveal.finished.then(start, start);
    else start();
    canvas.addEventListener("pointermove", movePointer);
    canvas.addEventListener("pointerleave", clearPointer);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      disposed = true;
      layout.disconnect();
      visibility.disconnect();
      image.onload = null;
      canvas.removeEventListener("pointermove", movePointer);
      canvas.removeEventListener("pointerleave", clearPointer);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [place, tracking, focusCity, onArrival, onPreview]);

  return <canvas ref={canvasRef} className="flight-globe" role="img" aria-label="Satellite globe showing Seoul, London, Seoul, Istanbul, Seoul, and Hong Kong. Use the city list to focus a stop." />;
}
