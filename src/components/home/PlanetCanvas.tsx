"use client";

import { useEffect, useRef } from "react";

const vertexSource = `
attribute vec2 point;
varying vec2 uv;
void main() {
  uv = point;
  gl_Position = vec4(point, 0.0, 1.0);
}`;

const fragmentSource = `
precision mediump float;
varying vec2 uv;
uniform vec3 tint;
uniform vec3 light;
uniform float spin;
uniform float kind;
uniform float energy;

vec3 gradient(vec3 p) {
  vec3 v = vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));
  return normalize(fract(sin(v)*4375.85)*2.0-1.0+vec3(.001));
}
float noise(vec3 v) {
  vec3 p = floor(v), f = fract(v), u = f*f*(3.0-2.0*f);
  return mix(
    mix(mix(dot(gradient(p),f),dot(gradient(p+vec3(1,0,0)),f-vec3(1,0,0)),u.x),
        mix(dot(gradient(p+vec3(0,1,0)),f-vec3(0,1,0)),dot(gradient(p+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
    mix(mix(dot(gradient(p+vec3(0,0,1)),f-vec3(0,0,1)),dot(gradient(p+vec3(1,0,1)),f-vec3(1,0,1)),u.x),
        mix(dot(gradient(p+vec3(0,1,1)),f-vec3(0,1,1)),dot(gradient(p+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);
}
void main() {
  vec2 plane = uv*1.24;
  float radius = length(plane);
  if (radius > 1.0) {
    float facing = smoothstep(-.28,.78,dot(plane/radius,normalize(light.xy)));
    float halo = exp(-13.0*(radius-1.0))*(1.0-smoothstep(1.09,1.23,radius));
    float alpha = halo*facing*(.27+.21*energy);
    gl_FragColor = vec4(tint*alpha,alpha);
    return;
  }
  vec3 normal = vec3(plane,sqrt(max(0.0,1.0-radius*radius)));
  float c = cos(spin), s = sin(spin);
  vec3 p = vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z);
  vec3 q = p*3.7+kind*7.0;
  float coarse = noise(q), grain = noise(q*4.3);
  float terrain = coarse+.48*noise(q*2.1)+.24*grain;
  vec3 base;
  if (kind < .5) {
    float land = smoothstep(-.03,.12,terrain);
    float clouds = smoothstep(.2,.55,noise(p*7.0+vec3(5,8,4)));
    base = mix(vec3(.09,.30,.51),mix(vec3(.33,.61,.32),vec3(.89,.77,.46),smoothstep(.14,.43,terrain)),land);
    base = mix(base,vec3(.88,.96,1),clouds*.55);
  } else if (kind < 1.5) {
    base = mix(vec3(.26,.18,.43),vec3(.79,.69,.98),smoothstep(.025,.20,abs(noise(q*2.8))));
  } else if (kind < 2.5) {
    float bands = .5+.5*sin(p.y*31.0+coarse*4.0+grain);
    base = mix(vec3(.65,.27,.095),vec3(1.0,.82,.49),bands*.88+.08);
  } else if (kind < 3.5) {
    float rock = smoothstep(-.24,.21,terrain);
    float pits = smoothstep(.025,.105,abs(noise(q*2.7)));
    base = mix(vec3(.08,.27,.25),vec3(.55,.85,.65),rock*.75+pits*.21);
  } else {
    float veins = exp(-abs(terrain+.12)*23.0);
    base = mix(vec3(.08,.24,.49),vec3(.40,.77,.91),smoothstep(-.24,.32,terrain));
    base += vec3(.49,.76,.88)*veins*.36;
  }
  float incidence = dot(normal,light);
  float day = smoothstep(-.12,.86,incidence);
  float atmosphere = pow(1.0-normal.z,3.2)*smoothstep(-.22,.72,incidence);
  vec3 lit = mix(base*vec3(.17,.20,.26),base*vec3(1.10,1.07,1.03),day);
  lit += tint*atmosphere*(.34+.25*energy);
  float alpha = 1.0-smoothstep(.969,1.0,radius);
  gl_FragColor = vec4(lit*alpha,alpha);
}`;

export function PlanetCanvas({ colors }: { colors: readonly string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const scene = canvas?.closest<HTMLElement>(".planet-home");
    const title = scene?.querySelector("h1");
    const gl = canvas?.getContext("webgl", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!canvas || !scene || !title || !gl) return;
    const links = Array.from(scene.querySelectorAll(".planet-link"));
    const markers = links.map(link => link.querySelector(".planet-sphere")!);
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
      return;
    }
    gl.useProgram(program);
    gl.clearColor(0, 0, 0, 0);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, "point");
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(["tint","light","spin","kind","energy"].map(key => [key, gl.getUniformLocation(program,key)]));
    const tints = colors.map(hex => [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255));
    const angles = colors.map((_, i) => i*1.7);
    const energy = colors.map(() => 0);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    function draw(now: number) {
      if (scene!.classList.contains("planet-flight-active")) return;
      const delta = last ? Math.min(.12,(now-last)/1000) : 0;
      last = now;
      const bounds = canvas!.getBoundingClientRect();
      const heading = title!.getBoundingClientRect();
      const ratio = canvas!.width / Math.max(1,bounds.width);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      markers.forEach((marker,i) => {
        const rect = marker.getBoundingClientRect();
        const x = rect.left+rect.width/2;
        const y = rect.top+rect.height/2;
        const dx = heading.left+heading.width/2-x;
        const dy = y-heading.top-heading.height/2;
        const distance = Math.hypot(dx,dy)||1;
        const active = links[i].matches(":hover, :focus-visible");
        energy[i] += ((active ? 1 : 0)-energy[i])*(1-Math.exp(-delta*10));
        if (!reduced.matches) angles[i] += delta*(.12+i*.017+energy[i]*.48);
        const size = Math.round(rect.width*ratio*1.24);
        gl!.viewport(Math.round((x-bounds.left)*ratio-size/2),Math.round((bounds.bottom-y)*ratio-size/2),size,size);
        gl!.uniform3fv(uniforms.tint,tints[i]);
        gl!.uniform3f(uniforms.light,dx/distance*.9,dy/distance*.9,.435);
        gl!.uniform1f(uniforms.spin,angles[i]);
        gl!.uniform1f(uniforms.kind,i);
        gl!.uniform1f(uniforms.energy,energy[i]);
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
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener("visibilitychange",resize);
    reduced.addEventListener("change",resize);
    scene.dataset.planets3d = "true";
    resize();
    return () => {
      delete scene.dataset.planets3d;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange",resize);
      reduced.removeEventListener("change",resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [colors]);

  return <canvas ref={ref} className="planet-canvas" aria-hidden="true" />;
}
