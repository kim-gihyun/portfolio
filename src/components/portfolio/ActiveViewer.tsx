"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Project } from "@/lib/data/projects";

const ModelViewer = dynamic(() => import("@/components/three/ModelViewer").then(m => m.ModelViewer), {
  ssr: false,
  loading: () => <div className="model-viewer" role="status">Loading 3D model…</div>,
});

// The Work page is where the CAD lives — every project is an interactive 3D
// model. Only one is mounted at a time (the active sheet), so it stays light.
export function ActiveViewer({ project }: { project: Project }) {
  const placeholder = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const element = placeholder.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setNearby(true);
      }
    }, { rootMargin: "300px" });
    let disposed = false;
    const start = () => { if (!disposed) observer.observe(element); };
    const reveal = element.closest(".page-arrival")?.getAnimations()
      .find(a => a instanceof CSSAnimation && a.animationName === "page-arrival");
    if (reveal) void reveal.finished.then(start, start);
    else start();
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, []);
  if (!nearby) return <div ref={placeholder} className="pf-canvas" />;
  return (
    <ModelViewer
      key={project.id}
      src={project.model}
      orient={project.orient}
      className="pf-canvas"
      label={project.title}
    />
  );
}
