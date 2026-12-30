// How the page you leave makes way for the next one. It works on a picture of the old page, which only exists in memory for that moment.
//   ripple  a wave spreads from the account you clicked, bending the old page as it passes, and the new page is behind it
//   dust    the picture turns into thousands of very tiny specks that blow away
//   pixels  the picture turns into bigger and bigger squares, which then drop out
//   fade    the picture simply fades
// Ripple, dust and pixels are drawn by the graphics card (WebGL). If that is not available, the picture fades instead.
const c = document.getElementById('c'), im = document.getElementById('i'), LONG = { ripple: 780, dust: 1000, pixels: 700, fade: 320 };
const RAND = 'float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }';

const DUST = [`precision highp float; attribute float n; uniform vec2 size; uniform float step, cols, k, dpr; varying vec2 uv; varying float a, loose, r;
${RAND}
void main() {
  vec2 cell = vec2(mod(n, cols), floor(n / cols)), p = cell * step; r = rnd(cell); float q = rnd(cell + 7.3);
  uv = p / size;
  float wait = (1.0 - uv.x) * .5 + r * .1 + .05 * sin(uv.y * 9.0), f = clamp((k - wait) / .35, 0.0, 1.0), e = f * f;
  loose = step(.0001, f);
  p += step * .5;
  p.x -= e * size.x * (.16 + q * .3); p.y += (sin(uv.y * 11.0 + uv.x * 6.0 + f * 3.5) * 46.0 + (r - .6) * 90.0) * f * dpr;
  a = 1.0 - e; if (f >= 1.0) a = 0.0;
  gl_PointSize = mix(step, (.9 + q * 1.1) * dpr, smoothstep(0.0, .05, f));
  gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
}`.replace(/uniform float step,/, 'uniform float cell_,').replace(/\bstep\b(?!\()/g, 'cell_'),
`precision highp float; uniform sampler2D pic; uniform vec2 size; uniform float cell_; uniform vec3 tint; varying vec2 uv; varying float a, loose, r;
void main() {
  if (a <= 0.0) discard;
  vec3 col = texture2D(pic, uv + gl_PointCoord * cell_ / size * (1.0 - loose)).rgb;
  // White specks would vanish on a white page, so pale ones borrow the next account's colour.
  if (loose > .5) { float pale = smoothstep(.72, .9, dot(col, vec3(.333))); col = mix(col, tint, max(pale, r > .75 ? 1.0 : 0.0)); }
  gl_FragColor = vec4(col * a, a);
}`];
const PIXELS = ['attribute float n; varying vec2 uv; void main() { vec2 p = vec2(mod(n, 2.0), floor(n / 2.0)); uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }',
`precision highp float; uniform sampler2D pic; uniform vec2 size; uniform float k, dpr; uniform vec3 tint; varying vec2 uv;
${RAND}
void main() {
  float big = 40.0 * dpr, s = big / pow(2.0, max(0.0, 3.0 - floor(k * 9.0)));
  vec2 cell = floor(uv * size / s); vec3 col = texture2D(pic, (cell + .5) * s / size).rgb;
  vec2 b = floor(uv * size / big); float gone = .38 + .32 * (1.0 - b.x * big / size.x) + .24 * rnd(b);
  if (k > gone + .05) discard;
  if (k > gone) col = tint;
  gl_FragColor = vec4(col, 1.0);
}`];

const RIPPLE = [PIXELS[0],
`precision highp float; uniform sampler2D pic; uniform vec2 size; uniform float k, dpr, at; uniform vec3 tint; varying vec2 uv;
void main() {
  vec2 p = uv * size, from = vec2(0.0, at * size.y), d = p - from; float far = length(d);
  float reach = length(vec2(size.x, max(at, 1.0 - at) * size.y)), wide = 130.0 * dpr;
  // The wave front. Its edge wobbles a little, as water does.
  float front = k * (reach + wide * 1.6) - wide * .3 + sin(atan(d.y, d.x + 1.0) * 7.0 + k * 9.0) * 9.0 * dpr * k, x = (far - front) / wide;
  if (x < 0.0) { float glow = exp(x * 9.0) * .5 * (1.0 - k); gl_FragColor = vec4(vec3(glow), glow); return; }
  float bend = x < 1.0 ? sin(x * 3.14159) * (1.0 - x) : 0.0;
  vec2 way = d / max(far, 1.0), q = clamp((p - way * bend * 58.0 * dpr) / size, 0.0, 1.0);
  vec3 col = texture2D(pic, q).rgb;
  float rim = smoothstep(.10, 0.0, x), lip = x < 1.0 ? sin(x * 6.28318) * (1.0 - x) : 0.0;
  col += lip * .10; col = mix(col, mix(tint, vec3(1.0), .55), rim * .75);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0) * smoothstep(0.0, .02, x);
}`];

let gl = null; const made = {};
function program(how) {
  gl ||= c.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
  if (!gl || gl.isContextLost()) return null;
  if (made[how]) return made[how];
  const p = gl.createProgram();
  ({ dust: DUST, pixels: PIXELS, ripple: RIPPLE })[how].forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
  gl.bindAttribLocation(p, 0, 'n'); gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? made[how] = p : null;
}
c.addEventListener('webglcontextlost', () => { for (const x in made) delete made[x]; gl = null; });

let run = 0;
desk.onSwoosh(async ({ img, color, how, at: origin }) => {
  const mine = ++run, dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  im.src = img; await im.decode();
  if (mine !== run) return;
  const p = how === 'fade' ? null : program(how);
  let draw = k => { im.style.opacity = 1 - k * k * (3 - 2 * k); };
  im.hidden = !!p; c.hidden = !p; if (!p) how = 'fade';
  if (p) {
    c.width = W; c.height = H; gl.viewport(0, 0, W, H); gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Specks start about 3 pixels apart. Very large windows use a slightly wider gap, so slower computers keep up.
    const step = Math.max(Math.round(3 * dpr), Math.ceil(Math.sqrt(W * H / 200000))), cols = Math.ceil(W / step), count = how === 'dust' ? cols * Math.ceil(H / step) : 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: count }, (_, i) => i), gl.STREAM_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
    const buf = gl.getParameter(gl.ARRAY_BUFFER_BINDING), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    const at = n => gl.getUniformLocation(p, n);
    gl.uniform2f(at('size'), W, H); gl.uniform1f(at('cell_'), step); gl.uniform1f(at('cols'), cols); gl.uniform1f(at('dpr'), dpr); gl.uniform1f(at('at'), origin ?? .5);
    gl.uniform3f(at('tint'), ...[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255));
    const kAt = at('k');
    draw = k => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (k < 1) { gl.uniform1f(kAt, k); gl.drawArrays(how === 'dust' ? gl.POINTS : gl.TRIANGLE_STRIP, 0, count); } else { gl.deleteBuffer(buf); gl.deleteTexture(tex); } };
  }
  draw(0);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (mine !== run) return;
    desk.fx('ready');
    const start = performance.now();
    (function frame(now) {
      if (mine !== run) return;
      const k = Math.min(1, Math.max(0, now - start) / LONG[how]);
      draw(k);
      if (k < 1) requestAnimationFrame(frame); else { im.hidden = true; im.removeAttribute('src'); desk.fx('done'); }
    })(start);
  }));
});
