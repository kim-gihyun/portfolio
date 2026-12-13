export function createStarBatch(canvas: HTMLCanvasElement | OffscreenCanvas) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const program = gl.createProgram();
  if (!program) return null;
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type);
    if (!shader) return;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program!, shader);
    gl!.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, `
    // Static orbital elements. Only the camera, clock and interaction uniforms change.
    attribute vec4 star; // angle, distance, radius, brightness
    attribute vec4 seed; // phase, destination, scatter speed, inner stream
    uniform vec3 viewport;
    uniform lowp float overlay;
    uniform vec2 parallax;
    uniform vec4 sky, clockData, scatter, lens, interaction;
    uniform vec4 labels[5];
    varying mediump float opacity, softness;
    void main() {
      softness = 0.0;
      if (overlay > 0.0) {
        gl_Position = vec4((star.xy/viewport.xy*2.0-1.0)*vec2(1.0,-1.0),0.0,1.0);
        gl_PointSize = star.z*viewport.z;
        opacity = star.w;
        return;
      }
      float time = clockData.x;
      float arrival = clockData.y;
      float opened = clockData.z;
      vec2 pos;
      float size;
      if (clockData.w > 0.5) {
        float plane = step(.82,star.z) + step(1.24,star.z);
        softness = .23*(2.0-plane);
        float t = seed.x + time * (.88 + .12*plane) / 23.0;
        vec4 label = labels[int(seed.y)];
        float age = fract(t);
        float life = age + label.w * .65 * age * (1.0-age);
        float ll = life * life;
        float angle = star.x + floor(t)*2.4 + life*(1.3 + ll*1.35);
        float r = (.74 + star.y*.26) * (1.0 - mix(ll*ll, ll, seed.w));
        float pull = opened * ll * ll * life;
        vec2 orbit = vec2(cos(angle),sin(angle))*sky.zw*r;
        pos = mix(sky.xy,label.xy,pull) + orbit*(1.0-pull*.65);
        pos = mix(pos,label.xy+orbit*.24,label.w*opened*smoothstep(.22,.84,life));
        pos += parallax * (plane-.65) * (1.0-pull) * (1.0-label.w);
        // Deflect the local stream tangentially before it falls into the label.
        vec2 arm = pos-label.xy;
        float bend = label.w * opened * (1.0-smoothstep(12.,max(90.,label.z*2.),length(arm)));
        pos += (vec2(-arm.y,arm.x)*.54 - arm*.22)*bend;
        vec2 delta = pos - scatter.xy;
        pos += delta / max(1.0,length(delta)) * scatter.z * seed.z;
        vec2 d = pos - lens.xy;
        float w = max(0.0,1.0-dot(d,d)/(lens.z*lens.z));
        vec2 offset = (d + interaction.xy)*w*w*w*lens.w;
        if (offset.y < 0.0) offset.y *= clamp((pos.y-sky.y+sky.w)/40.0,0.0,1.0);
        pos += offset;
        float lane = .5 + .5*cos(3.0*angle + 9.0*r - time*.11);
        bool bright = star.z > 1.24;
        float pulse = bright ? .88 + .12*sin(time*(1.2+seed.x)+seed.x*74.0) : 1.0;
        size = min(2.0,star.z)*(bright ? 9.4 : 6.1)*sqrt(1.0+1.45*clamp((r-.56)/.24,0.0,1.0))*pulse;
        size *= .94 + plane*.055;
        vec2 q = (pos-sky.xy)/vec2(interaction.z,64.0);
        float clearText = 1.0-.86*(1.0-opened)*max(0.0,1.0-dot(q,q));
        if (opened > .001) {
          for (int i=0;i<5;i++) {
            vec2 diff = (pos-labels[i].xy)/vec2(max(1.0,labels[i].z),34.0);
            clearText *= 1.0-.94*opened*max(0.0,1.0-dot(diff,diff));
          }
        }
        opacity = min(1.0,star.w*2.15)*min(1.0,min(life*12.0,(1.0-life)*8.0))
          *arrival*scatter.w*(bright ? pulse : .46+.54*lane*lane)*clearText*(.76+.14*plane);
      } else {
        float angle = star.x + time/27.0*(1.3-.6*star.y) - (1.0-arrival)*.75;
        vec2 dir = vec2(cos(angle),sin(angle))*star.y;
        float depth = 1.0 + dir.y*.19;
        pos = sky.xy + dir * sky.zw * (.57+.43*arrival);
        vec2 d = pos - lens.xy;
        float f = max(0.0,1.0-length(d)/lens.z);
        f *= f*lens.w;
        float c = cos(f*1.65), s = sin(f*1.65);
        pos = lens.xy + mat2(c,s,-s,c)*d*(1.0+1.25*f);
        size = star.z*depth*5.0;
        opacity = min(1.0,star.w*depth)*arrival*.66;
      }
      gl_Position = vec4((pos/viewport.xy*2.0-1.0)*vec2(1.0,-1.0),0.0,1.0);
      gl_PointSize = size*viewport.z;
    }`);
  attach(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying mediump float opacity, softness;
    uniform sampler2D sprite;
    uniform lowp float overlay;
    void main() {
      vec4 light = overlay > 1.5 ? vec4(.74,.87,1.,1.) : texture2D(sprite, gl_PointCoord);
      gl_FragColor = light * opacity * (1.0 - softness * light.a);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer = gl.createBuffer();
  const uniforms = ["sky", "clockData", "scatter", "lens", "interaction", "labels[0]"]
    .map(name => gl.getUniformLocation(program, name));
  const labels = new Float32Array(20);
  let count = 0;
  let warmed = false;
  let storedStride = 0;
  let storedHome = false;
  let storedCount = 0;
  const extras = gl.createBuffer();
  const overlay = gl.getUniformLocation(program, "overlay");
  const texture = gl.createTexture();
  let uploaded = false;
  const parallax = gl.getUniformLocation(program, "parallax");
  const viewport = gl.getUniformLocation(program, "viewport");
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const attribute = gl.getAttribLocation(program, "star");
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 32, 0);
  const seed = gl.getAttribLocation(program, "seed");
  gl.enableVertexAttribArray(seed);
  gl.vertexAttribPointer(seed, 4, gl.FLOAT, false, 32, 16);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    resize(width: number, height: number, dpr: number, sprite?: HTMLCanvasElement | ImageData) {
      if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
      if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform3f(viewport, width, height, dpr);
      // Keep the sprite resident across routes; uploading a canvas can stall the GPU.
      if (!uploaded && sprite) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite);
        uploaded = true;
      }
    },
    // The first two populations in the homepage buffer are the entire inner-page sky.
    reuse(home: boolean, stride: number, innerCount: number) {
      if (storedStride !== stride || (home && !storedHome)) return false;
      count = home ? storedCount : innerCount;
      return true;
    },
    upload(home: boolean, stride: number, stars: { angle: number; distance: number; radius: number; brightness: number; phase?: number; inner?: boolean }[]) {
      this.uploadBuffer(home, stride, packStars(stars));
    },
    uploadBuffer(home: boolean, stride: number, data: Float32Array) {
      storedStride = stride;
      storedHome = home;
      storedCount = count = data.length / 8;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      // Exercise the line and point pipelines once while the loader is up.
      if (!warmed) {
        this.sparks(new Float32Array(12), 2, 1);
        warmed = true;
      }
    },
    draw(state: {
      parallax: number[]; sky: number[]; clock: number[]; scatter: number[]; lens: number[]; interaction: number[];
      targets: { x: number; y: number; radius: number; focus: number }[];
    }) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2fv(parallax, state.parallax);
      labels.fill(0);
      state.targets.forEach(({x,y,radius,focus}, i) => labels.set([x,y,radius,focus], i*4));
      gl.uniform4fv(uniforms[0], state.sky);
      gl.uniform4fv(uniforms[1], state.clock);
      gl.uniform4fv(uniforms[2], state.scatter);
      gl.uniform4fv(uniforms[3], state.lens);
      gl.uniform4fv(uniforms[4], state.interaction);
      gl.uniform4fv(uniforms[5], labels);
      gl.drawArrays(gl.POINTS, 0, count);
    },
    sparks(vertices: Float32Array, lineCount: number, pointCount: number) {
      gl.bindBuffer(gl.ARRAY_BUFFER, extras);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STREAM_DRAW);
      gl.disableVertexAttribArray(seed);
      gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(overlay, 2);
      gl.drawArrays(gl.LINES, 0, lineCount);
      gl.uniform1f(overlay, 1);
      gl.drawArrays(gl.POINTS, lineCount, pointCount);
      gl.uniform1f(overlay, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(seed);
    },
    dispose() {
      gl.deleteBuffer(extras);
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}

export type StarBatch = NonNullable<ReturnType<typeof createStarBatch>>;
export function packStars(stars: Parameters<StarBatch["upload"]>[2]) {
  const data = new Float32Array(stars.length * 8);
  stars.forEach((star, index) => {
    const phase = star.phase ?? 0;
    data.set([star.angle, star.distance, star.radius, star.brightness, phase, index % 5,
      .1 + .77 * (phase * 103 % 1) ** 1.35, Number(!!star.inner)], index * 8);
  });
  return data;
}
