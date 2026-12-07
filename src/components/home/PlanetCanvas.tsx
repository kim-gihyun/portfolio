"use client";

import { useEffect, useRef } from "react";

/* The home "orbit": each link is a real object.
   - planet / ringed: an equirectangular surface map (Solar System Scope, CC BY 4.0,
     from NASA imagery) wrapped on a sphere and lit from the name; Saturn adds rings.
   - blackhole, galaxy, nebula: drawn procedurally, self-luminous.
   One quad per object; `extent` is the quad's half-size in units of the marker radius. */

const vertexSource = `
attribute vec2 point;
varying vec2 uv;
void main() {
  uv = point;
  gl_Position = vec4(point, 0.0, 1.0);
}`;

const fragmentBody = `
precision mediump float;
varying vec2 uv;
uniform sampler2D map;
uniform vec3 tint;
uniform vec3 light;
uniform float spin;
uniform float energy;
uniform float air;
uniform float kind;
uniform float extent;
uniform float body;
uniform float time;
uniform float fade;
const float PI = 3.14159265;

float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = .5;
  for (int i = 0; i < 4; i++) { v += a*vnoise(p); p *= 2.03; a *= .5; }
  return v;
}
vec4 over(vec4 top, vec4 under) { return top+under*(1.0-top.a); }

// textured, lit sphere of radius 1 in q-space (premultiplied rgba)
vec4 sphere(vec2 q) {
  float r = length(q);
  if (r > 1.0) {
    float facing = smoothstep(-.28,.78,dot(q/max(r,1e-4),normalize(light.xy)));
    float halo = exp(-13.0*(r-1.0))*(1.0-smoothstep(1.09,1.23,r));
    float a = halo*facing*(.10+.30*air)*(1.0+.6*energy);
    return vec4(tint*a,a);
  }
  vec3 n = vec3(q,sqrt(max(0.0,1.0-r*r)));
  float c = cos(spin), s = sin(spin);
  vec3 p = vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
  vec2 st = vec2(atan(p.x,p.z)/(2.0*PI)+.5, .5-asin(clamp(p.y,-1.0,1.0))/PI);
#ifdef SEAM_FIX
  // longitude wraps 1 -> 0 at the back; sample the side whose step is small (no seam line)
  float w = fract(st.x+.5)-.5;
  if (fwidth(st.x) > fwidth(w)+1e-4) st.x = w;
#endif
  vec3 base = texture2D(map,st).rgb;
  base *= base;
  float inc = dot(n,light);
  float day = smoothstep(-.06,.55,inc);
  float limb = mix(.72,1.0,pow(n.z,.45));
  vec3 lit = base*(.025+1.18*day)*limb;
  float rim = pow(1.0-n.z,2.6)*smoothstep(-.18,.6,inc);
  lit += tint*tint*rim*air*(.55+.35*energy);
  lit = sqrt(lit);
  float a = 1.0-smoothstep(.969,1.0,r);
  return vec4(lit*a,a);
}

vec4 ringed(vec2 p) {
  float ca = cos(-.38), sa = sin(-.38);
  vec2 t = vec2(ca*p.x-sa*p.y, sa*p.x+ca*p.y);
  vec4 planet = sphere(t/body);
  float rr = length(vec2(t.x,t.y/.27))/body;          // ring radius, in planet radii
  float band = smoothstep(1.24,1.30,rr)*(1.0-smoothstep(2.22,2.30,rr));
  float cassini = 1.0-.88*exp(-pow((rr-1.93)/.04,2.0));
  float ringAngle = atan(t.y/.27,t.x);
  float grain = .3+.7*fbm(vec2(rr*26.0,ringAngle*3.0-time*.95)); // clumps orbit the planet
  vec3 col = mix(vec3(.56,.49,.38),vec3(.95,.88,.72),fbm(vec2(rr*8.0,1.3)));
  float lit = .55+.45*smoothstep(-1.0,1.0,dot(normalize(t),light.xy));
  float ra = band*cassini*grain*.85;
  vec4 ring = vec4(col*lit*ra,ra);
  // the near half of the rings crosses in front of the planet, the far half goes behind it
  vec4 system = t.y < 0.0 ? over(ring,planet) : over(planet,ring);
  // a small moon on a tilted orbit: in front of everything on the near side, behind on the far side
  vec2 mt = vec2(cos(time*.7),sin(time*.7)*.27)*body*2.55;
  float ma = 1.0-smoothstep(.045,.062,length(t-mt));
  vec3 mc = vec3(.84,.8,.72)*(.35+.65*smoothstep(-1.0,1.0,dot(normalize(t-mt+1e-4),light.xy)));
  vec4 moon = vec4(mc*ma,ma);
  return mt.y < 0.0 ? over(moon,system) : over(system,moon);
}

vec4 blackhole(vec2 p) {
  float r = length(p);
  float rh = .34;
  vec3 hot = vec3(1.0,.94,.82);
  vec3 warm = mix(tint,vec3(1.0,.66,.32),.35);
  // the far side of the disc, bent up over the top and under the shadow by gravity
  float ang = atan(p.y,p.x);
  float swirl = fbm(vec2(ang*3.0+time*.9+spin,r*6.0-time*.3));
  float halo = exp(-pow((r-.52)/.13,2.0))*(.5+.5*smoothstep(-.3,.9,p.y/max(r,1e-3)))*(.55+.45*swirl);
  float photon = exp(-pow((r-rh*1.13)/.016,2.0))*1.5;
  float horizon = smoothstep(rh,rh*1.04,r);
  vec4 back = vec4((warm*halo+hot*photon)*horizon, max(clamp(halo+photon,0.0,1.0)*horizon, 1.0-smoothstep(rh*.98,rh*1.02,r)));
  // the near side of the disc, seen almost edge-on, brighter on the approaching (left) side
  float ty = p.y/.17;
  float dr = length(vec2(p.x,ty));
  float disc = smoothstep(.42,.56,dr)*(1.0-smoothstep(1.2,1.5,dr));
  float doppler = 1.0+.7*clamp(-p.x/max(dr,.1),-1.0,1.0);
  float phi = atan(ty,p.x);
  float streak = .3+.7*fbm(vec2(phi*4.0-time*1.7-spin*2.0,dr*9.0)); // the disc visibly swirls
  float hotspot = pow(.5+.5*cos(phi-time*2.2),10.0)*1.6;              // a bright clump orbiting the hole
  float di = disc*doppler*(streak+hotspot)*exp(-(dr-.5)*1.6)*(1.0+.35*energy);
  float front = p.y < 0.0 ? 1.0 : horizon;
  vec3 dc = mix(warm,hot,smoothstep(0.0,1.2,di))*di*front;
  vec4 col = over(vec4(dc,clamp(di,0.0,1.0)*front),back);
  float glow = exp(-r*3.2)*(.2+.05*sin(time*1.3))*(1.0+.5*energy);
  return over(col,vec4(warm*glow,glow*.5));
}

vec4 galaxy(vec2 p) {
  float ca = cos(.5), sa = sin(.5);
  vec2 t = vec2(ca*p.x-sa*p.y, sa*p.x+ca*p.y);
  vec2 g = vec2(t.x,t.y/.5)*.74;                      // tilted disc, drawn larger than a planet
  float rr = length(g);
  float th = atan(g.y,g.x)+time*.2+spin*.6; // the arms wheel round
  float arms = pow(.5+.5*cos(2.0*(th-2.6*log(rr+.05))),2.2);
  float clump = fbm(g*7.0+vec2(time*.05+spin*.3));
  float disk = exp(-rr*2.1);
  float dust = smoothstep(.45,.75,fbm(g*5.0-1.3))*arms*.55;
  float core = exp(-rr*rr*28.0)*1.3+exp(-rr*rr*6.0)*.35;
  float knots = smoothstep(.78,.92,fbm(g*11.0))*arms*disk;
  vec3 armC = mix(vec3(.55,.70,1.0),vec3(.95,.97,1.0),clump);
  vec3 c = armC*arms*disk*(.5+.9*clump)*(1.0-dust)
         + vec3(1.0,.9,.72)*core
         + vec3(1.0,.58,.66)*knots*.7;
  c *= 1.55*(1.0+.4*energy)*(1.0-smoothstep(1.0,1.18,rr));
  float a = clamp(max(c.r,max(c.g,c.b)),0.0,1.0);
  return vec4(c,a);
}

// a planetary nebula (the Ring Nebula): oxygen-teal core, glowing shell, hydrogen-red rim,
// and the white dwarf that blew it off sitting in the middle
vec4 nebula(vec2 p) {
  float r = length(p);
  float fil = fbm(p*3.2+vec2(time*.12+spin*.15,-time*.08));
  float fil2 = fbm(p*7.0-vec2(time*.18,spin*.1));
  float breathe = .025*sin(time*.9);
  float shell = exp(-pow((r-.6-breathe)/(.17+.05*fil),2.0)); // the shell slowly breathes
  float inner = exp(-r*r*5.0)*.5;
  float rim = exp(-pow((r-.8-breathe*1.4)/.1,2.0))*(.45+.65*fil2);
  float halo = exp(-pow((r-1.04)/.2,2.0))*.2*fil;
  vec3 teal = vec3(.33,.84,.95), gold = vec3(.96,.86,.58), red = vec3(.95,.34,.4);
  vec3 c = teal*inner*(.6+.6*fil)
         + mix(teal,gold,smoothstep(.45,.75,r))*shell*(.55+.75*fil)
         + red*rim*.95 + red*halo
         + vec3(.92,.96,1.0)*exp(-r*r*900.0)*(1.7+.5*sin(time*3.1)); // the white dwarf twinkles
  c *= (1.0+.4*energy)*(1.0-smoothstep(1.12,1.38,r));
  float a = clamp(max(c.r,max(c.g,c.b)),0.0,1.0);
  return vec4(c,a);
}

void main() {
  vec2 p = uv*extent;
  if (kind < .5) gl_FragColor = sphere(p);
  else if (kind < 1.5) gl_FragColor = ringed(p);
  else if (kind < 2.5) gl_FragColor = blackhole(p);
  else if (kind < 3.5) gl_FragColor = galaxy(p);
  else gl_FragColor = nebula(p);
  gl_FragColor *= fade;
}`;

export type CosmicKind = "planet" | "ringed" | "blackhole" | "galaxy" | "nebula";
export type PlanetSpec = { color: string; kind: CosmicKind; map?: string; air?: number };

const KIND_ID: Record<CosmicKind, number> = { planet: 0, ringed: 1, blackhole: 2, galaxy: 3, nebula: 4 };
const EXTENT: Record<CosmicKind, number> = { planet: 1.24, ringed: 1.65, blackhole: 1.7, galaxy: 1.6, nebula: 1.5 };

/* Selecting an object dives into it: the chosen one glides to the centre and grows until it
   fills the screen (re-rendered sharp at every size), the others fall away and fade. */
export const FLIGHT_MS = 1400;
const easeInQuart = (t: number) => t * t * t * t;
const easeInOutCubic = (t: number) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function PlanetCanvas({ planets }: { planets: readonly PlanetSpec[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const scene = canvas?.closest<HTMLElement>(".planet-home");
    const title = scene?.querySelector("h1");
    const gl = canvas?.getContext("webgl", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!canvas || !scene || !title || !gl) return;
    const links = Array.from(scene.querySelectorAll(".planet-link"));
    const markers = links.map(link => link.querySelector(".planet-sphere")!);
    const seamFix = !!gl.getExtension("OES_standard_derivatives");
    const fragmentSource = (seamFix ? "#extension GL_OES_standard_derivatives : enable\n#define SEAM_FIX\n" : "") + fragmentBody;
    function compile(type: number, source: string) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      return shader;
    }
    const program = gl.createProgram()!;
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return; // CSS spheres stay as the fallback
    }
    gl.useProgram(program);
    gl.clearColor(0, 0, 0, 0);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, "point");
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(
      ["map","tint","light","spin","energy","air","kind","extent","body","time","fade"].map(key => [key, gl.getUniformLocation(program,key)]),
    );
    gl.uniform1i(uniforms.map, 0);
    gl.activeTexture(gl.TEXTURE0);

    const tints = planets.map(({ color }) => [1,3,5].map(start => parseInt(color.slice(start,start+2),16)/255));
    const angles = planets.map((_, i) => i*1.7);
    const energy = planets.map(() => 0);
    const textures: (WebGLTexture | null)[] = planets.map(() => null);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let disposed = false;

    function draw(now: number) {
      const delta = last ? Math.min(.12,(now-last)/1000) : 0;
      last = now;
      const bounds = canvas!.getBoundingClientRect();
      const heading = title!.getBoundingClientRect();
      const ratio = canvas!.width / Math.max(1,bounds.width);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.uniform1f(uniforms.time, reduced.matches ? 0 : now/1000);
      const flightIndex = scene!.dataset.flightIndex;
      const flying = flightIndex !== undefined;
      const chosen = flying ? Number(flightIndex) : -1;
      const u = flying ? Math.min(1,(now-Number(scene!.dataset.flightStart))/FLIGHT_MS) : 0;
      const cx = bounds.left+bounds.width/2;
      const cy = bounds.top+bounds.height/2;
      markers.forEach((marker,i) => {
        const spec = planets[i];
        if (spec.map && !textures[i]) return;
        const rect = marker.getBoundingClientRect();
        let x = rect.left+rect.width/2;
        let y = rect.top+rect.height/2;
        const dx = heading.left+heading.width/2-x;
        const dy = y-heading.top-heading.height/2;
        const distance = Math.hypot(dx,dy)||1;
        const active = links[i].matches(":hover, :focus-visible") || i === chosen;
        energy[i] += ((active ? 1 : 0)-energy[i])*(1-Math.exp(-delta*10));
        if (!reduced.matches) angles[i] += delta*(.12+i*.017+energy[i]*.48);
        const extent = EXTENT[spec.kind];
        let size = rect.width*ratio*extent;
        let fade = 1;
        if (i === chosen) {
          const glide = easeInOutCubic(Math.min(1,u*1.25));
          x += (cx-x)*glide;
          y += (cy-y)*glide;
          const fill = Math.hypot(canvas!.width,canvas!.height)*2.4;
          size *= Math.pow(fill/size, easeInQuart(u));
        } else if (flying) {
          const push = 1+.7*easeInQuart(u);
          x = cx+(x-cx)*push;
          y = cy+(y-cy)*push;
          fade = 1-easeOutCubic(Math.min(1,u*2.2));
          if (fade <= 0) return;
        }
        size = Math.round(size);
        gl!.viewport(Math.round((x-bounds.left)*ratio-size/2),Math.round((bounds.bottom-y)*ratio-size/2),size,size);
        if (textures[i]) gl!.bindTexture(gl!.TEXTURE_2D, textures[i]);
        gl!.uniform3fv(uniforms.tint,tints[i]);
        gl!.uniform3f(uniforms.light,dx/distance*.9,dy/distance*.9,.435);
        gl!.uniform1f(uniforms.spin,angles[i]);
        gl!.uniform1f(uniforms.energy,energy[i]);
        gl!.uniform1f(uniforms.air,spec.air ?? .5);
        gl!.uniform1f(uniforms.kind,KIND_ID[spec.kind]);
        gl!.uniform1f(uniforms.extent,extent);
        gl!.uniform1f(uniforms.body,.62);
        gl!.uniform1f(uniforms.fade,fade);
        gl!.drawArrays(gl!.TRIANGLE_STRIP,0,4);
      });
      if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function resize() {
      cancelAnimationFrame(frame);
      const ratio = Math.min(window.devicePixelRatio||1,1.5);
      canvas!.width = Math.max(1,Math.round(canvas!.clientWidth*ratio));
      canvas!.height = Math.max(1,Math.round(canvas!.clientHeight*ratio));
      draw(performance.now());
    }

    // load the surface maps, then hand over from the CSS spheres in one step
    Promise.all(planets.map(({ map }, i) => new Promise<void>(resolve => {
      if (!map) return resolve();
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        if (disposed) return resolve();
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (seamFix) {
          gl.generateMipmap(gl.TEXTURE_2D); // maps are 1024x512 (power of two)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        }
        textures[i] = texture;
        resolve();
      };
      image.onerror = () => resolve();
      image.src = map;
    }))).then(() => {
      if (disposed || planets.some((p, i) => p.map && !textures[i])) return; // a map failed: keep the CSS spheres
      scene.dataset.planets3d = "true";
      resize();
    });

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener("visibilitychange",resize);
    reduced.addEventListener("change",resize);
    return () => {
      disposed = true;
      delete scene.dataset.planets3d;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange",resize);
      reduced.removeEventListener("change",resize);
      textures.forEach(t => t && gl.deleteTexture(t));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [planets]);

  return <canvas ref={ref} className="planet-canvas" aria-hidden="true" />;
}
