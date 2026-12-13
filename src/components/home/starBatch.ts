// Each point carries CSS x/y, diameter and opacity. Reuse the same sprite as Canvas2D.
export function createStarBatch(canvas: HTMLCanvasElement) {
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
    attribute vec4 star;
    uniform vec3 viewport;
    varying mediump float opacity;
    void main() {
      gl_Position = vec4((star.xy / viewport.xy * 2.0 - 1.0) * vec2(1.0,-1.0), 0.0, 1.0);
      gl_PointSize = star.z * viewport.z;
      opacity = star.w;
    }`);
  attach(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying mediump float opacity;
    uniform sampler2D sprite;
    void main() {
      gl_FragColor = texture2D(sprite, gl_PointCoord) * opacity;
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const viewport = gl.getUniformLocation(program, "viewport");
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const attribute = gl.getAttribLocation(program, "star");
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    resize(width: number, height: number, dpr: number, sprite: HTMLCanvasElement) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform3f(viewport, width, height, dpr);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite);
    },
    draw(points: Float32Array) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW);
      gl.drawArrays(gl.POINTS, 0, points.length / 4);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}
