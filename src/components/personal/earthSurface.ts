// Project the equirectangular map once per fragment. Pins and routes use the
// same camera basis on the 2D canvas, so their hit testing stays unchanged.
export function createEarthSurface(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });
  if (!gl || image.naturalWidth > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return null;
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
    attribute vec2 position;
    varying highp vec2 p;
    void main() { p = position; gl_Position = vec4(position,0.,1.); }
  `);
  attach(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying highp vec2 p;
    uniform mat3 basis;
    uniform sampler2D earth;
    void main() {
      float r2 = dot(p,p);
      if (r2 >= 1.) { gl_FragColor = vec4(0.); return; }
      vec3 n = vec3(p, sqrt(1.-r2));
      vec3 world = basis*n;
      vec2 uv = vec2(.5+atan(world.z,world.x)/6.2831853, .5-asin(clamp(world.y,-1.,1.))/3.14159265);
      float light = .33+.72*max(0.,dot(vec3(-.38,.36,.85),n));
      vec3 rim = vec3(45.,115.,190.)/255.*.32*pow(1.-n.z,4.);
      gl_FragColor = vec4(texture2D(earth,uv).rgb*light+rim,1.);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  const basis = gl.getUniformLocation(program, "basis");
  return {
    render(size: number, east: number[], north: number[], center: number[]) {
      if (gl.isContextLost()) return null;
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = canvas.height = size;
        gl.viewport(0, 0, size, size);
      }
      gl.uniformMatrix3fv(basis, false, [...east, ...north, ...center]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
