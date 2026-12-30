// The front page's flight over the old towns of our cities, one after the other (data/flyby/cities.json). The town is drawn as a plain grey scene, unseen; what is shown is its print: two dot screens, gold for the middle tones and olive for the dark ones, set at two angles like the
// inks of a poster. The dots stand still on the page and only grow and shrink; a dark pen line runs along every outline, ridge and corner. The flight goes down into the streets and up over the roofs, and leans a little towards the pointer.
const canvas = document.getElementById("flyby");
const TOWN = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 p; layout(location=1) in float kind; layout(location=2) in vec2 uv; layout(location=3) in float height;
uniform mat3 R; uniform vec3 eye, lo; uniform vec2 S, mid; uniform float F, step_; uniform int part; uniform vec4 field; uniform int wide;
out vec3 at; out vec2 u; flat out float k; out float deep, foot;
void main() {
  if (part == 1) { at = vec3(field.xy + vec2(gl_VertexID % wide, gl_VertexID / wide) * field.z, height * step_ - 60.); k = 2.; foot = 0.; u = vec2(0.); }
  else { at = lo + p * step_; k = mod(kind, 4.); foot = kind > 3.5 ? 1. : 0.; u = uv; }
  vec3 q = R * (at - eye); deep = q.y;
  gl_Position = vec4(q.x * F * 2. / S.x + (mid.x / S.x * 2. - 1.) * q.y, q.z * F * 2. / S.y + (1. - mid.y / S.y * 2.) * q.y, (q.y * 1.002 - 3.), q.y);
}`;
const GREY = `#version 300 es
precision highp float; precision highp int; in vec3 at; in vec2 u; flat in float k; in float deep, foot; uniform sampler2D photo, walls; uniform vec4 sheet; uniform vec2 far; uniform vec3 eye_, sun; layout(location=0) out vec4 o; layout(location=1) out vec4 way;
void main() {
  vec3 n = normalize(cross(dFdx(at), dFdy(at))); if (n.z < 0.) n = -n;
  float lit = max(0., dot(n, sun)), t;
  float seen = k > 2.5 ? texture(walls, u).r : 0.;
  if (seen > .1) t = seen;
  else if (k > 2.5 || k > .5 && k < 1.5) {
    vec2 m = normalize(n.xy + 1e-5); float side = dot(m, normalize(sun.xy)); t = .56 + .2 * side * (dot(at - eye_, vec3(m, 0.)) > 0. ? -1. : 1.) - .2 * foot * foot;
  }
  else { t = texture(photo, vec2((at.x - sheet.x) / sheet.z, (sheet.y - at.y) / sheet.w)).r; t = k > 1.5 ? t * (.62 + .5 * mix(.66, lit, .55)) + .1 : t * (.42 + .82 * lit) + .02; }
  float haze = smoothstep(far.x, far.y, deep); t = mix(t, 1., haze); float d = clamp(deep / 800., 0., .999) * 255.; o = vec4(t, floor(d) / 255., fract(d), 1. - haze); way = vec4((dot(n, eye_ - at) < 0. ? -n : n) * .5 + .5, k > 1.5 && k < 2.5 ? 0. : 1.);      // which way it faces, and whether it is a building: for the pen
}`;
// between two towns: Europe in the same print, every land facing its own way so that the pen draws the borders
const LANDS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec2 p; layout(location=1) in float land; uniform vec2 S, mid, at; uniform float k; flat out float l;
void main() { l = land; vec2 q = (p - at) * k; gl_Position = vec4((mid.x + q.x) / S.x * 2. - 1., 1. - (mid.y - q.y) / S.y * 2., 0., 1.); }`;
const PLAIN = `#version 300 es
precision highp float; precision highp int; flat in float l; layout(location=0) out vec4 o; layout(location=1) out vec4 way;
void main() { int f = int(l) & 7; vec3 n = vec3(0.); n[f % 3] = f > 2 ? -1. : 1.; o = vec4(l > 7.5 ? .55 : .8, 14. / 255., 0., 1.); way = vec4(n * .5 + .5, 1.); }`;
const FULL = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }`;
const PRINT = `#version 300 es
precision highp float; precision highp int; uniform sampler2D scene, form; uniform vec2 S; uniform float ratio, pitch, inn, pen; uniform vec4 fade; uniform vec2 beside; out vec4 o;
ivec2 cell(vec2 q) { ivec2 z = textureSize(scene, 0); return clamp(ivec2(vec2(q.x / S.x, 1. - q.y / S.y) * vec2(z)), ivec2(0), z - 1); }
float deep(ivec2 c) { vec4 v = texelFetch(scene, clamp(c, ivec2(0), textureSize(scene, 0) - 1), 0); return v.a < .004 ? 1. / 900. : 1. / max(.5, (v.g * 255. + v.b) / 255. * 800.); }      // one over the distance: it runs straight along every plane, however steeply seen
float near(vec2 q) { return deep(cell(q)); }
float tone(vec2 q) { return texture(scene, vec2(q.x / S.x, 1. - q.y / S.y)).r; }
bool same(float a, float b) { return abs(a / b - 1.) < .13; }
float room(vec2 p) { float side = smoothstep(beside.x, beside.y, clamp(p.x / S.x, 0., 1.)); return 1. - smoothstep(mix(fade.x, fade.z, side), mix(fade.y, fade.w, side), p.y / S.y); }
float dark(vec2 c, float r) {                           // how much ink the place asks for, asked only of what lies as near as it does
  float w = near(c), t = tone(c) * 2., n = 2.;
  for (int i = 0; i < 4; i++) { vec2 q = c + r * (i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.)); if (same(near(q), w)) { t += tone(q); n += 1.; } }
  return clamp(1. - t / n, 0., 1.);
}
float cover(vec2 p, float w, float angle, float size, float lift, float gain) {          // one ink: a dot in the middle of each cell of a turned grid, cut off where another thing begins
  float a = cos(angle), b = sin(angle); mat2 M = mat2(a, b, -b, a); vec2 g = M * p / size, c = (floor(g) + .5), q = c * M * size;
  float d = clamp((dark(same(near(q), w) ? q : p, size * .4) - lift) * gain, 0., 1.) * room(q) * inn, r = sqrt(d / 3.1416) * 1.12 * size; if (d < .012) return 0.;
  float l = length((g - c) * size); return clamp((r - l) * ratio + .5, 0., 1.);
}
float line(vec2 p, float w) {                           // the pen: along every outline, on the nearer side, and thinner along ridges, eaves and corners; wide close by and fine far off
  if (w < 1. / 880.) return 0.;
  vec4 me = texelFetch(form, cell(p), 0); vec3 n = me.xyz * 2. - 1.; float r = pen * clamp(34. * w, .34, 1.), W[16], edge = 0., fold = 0.;
  for (int i = 0; i < 16; i++) { float a = float(i) * .392699; W[i] = me.a < .5 ? deep(cell(p) + ivec2(round(r * vec2(cos(a), sin(a)) * vec2(textureSize(scene, 0)) / S))) : near(p + r * vec2(cos(a), sin(a))); }      // on the ground as many cells to one side as to the other: uneven by one, far flat ground passed for an outline and turned black
  for (int i = 0; i < 16; i++) if (W[i] < w && W[i] + W[(i + 8) & 15] - 2. * w < -.035 * w) edge += 1.;
  if (me.a > .5) for (int i = 0; i < 12; i++) { float a = float(i) * .523599; vec2 q = p + r * .42 * vec2(cos(a), sin(a)); vec4 v = texelFetch(form, cell(q), 0); if (same(near(q), w) && (v.a < .5 || dot(normalize(v.xyz * 2. - 1.), normalize(n)) < .88)) fold += 1.; }
  return max(smoothstep(.03, .2, edge / 16.), .8 * smoothstep(.03, .22, fold / 12.)) * smoothstep(0., .5, texelFetch(scene, cell(p), 0).a) * room(p) * inn;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, S.y * ratio - gl_FragCoord.y) / ratio; float w = near(p); o = vec4(.984, .980, .965, 1.); if (w < 1. / 880. || room(p) * inn <= 0.) return;      // the sky, and where the page's words stand: bare paper
  float gold = cover(p, w, .26, pitch, .16, 1.15), olive = cover(p, w, .785, pitch, .43, 1.75);
  o = vec4(mix(vec3(.984, .980, .965) * mix(vec3(1.), vec3(.80, .63, .28), gold) * mix(vec3(1.), vec3(.29, .36, .15), olive), vec3(.115, .135, .065), line(p, w)), 1.);
}`;
const still = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 700px)").matches;
function path(P) {                                      // a closed smooth line through the places (Catmull-Rom), measured, so that the flight keeps its pace
  const N = P.length, at = (u) => { u = ((u % N) + N) % N; const i = Math.floor(u), f = u - i, [a, b, c, d] = [-1, 0, 1, 2].map((k) => P[(i + k + N) % N]); return [0, 1, 2, 3].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
  const M = N * 60, L = [0]; let q = at(0); for (let i = 1; i <= M; i++) { const r = at(i / 60); L.push(L[i - 1] + Math.hypot(r[0] - q[0], r[1] - q[1])); q = r; }
  const all = L[M]; return { all, at: (m) => { m = ((m % all) + all) % all; let a = 0, b = M; while (b - a > 1) { const c = (a + b) >> 1; L[c] > m ? (b = c) : (a = c); } return at((a + (m - L[a]) / (L[b] - L[a])) / 60); } };
}
async function start() {
  if (!(canvas instanceof HTMLCanvasElement) || !window.DecompressionStream) throw new Error("too old a browser");
  if (!document.createElement("canvas").getContext("webgl2")) throw new Error("no webgl2");      // the canvas itself stays empty until everything is here: its first frame, a picture, shows through
  const bring = async (from, priority) => { const get = async (n) => { const r = await fetch(from[n], { priority }); if (!r.ok) throw new Error(n); return r; }, picture = async (n) => createImageBitmap(await (await get(n)).blob()); return Promise.all([get("town").then((r) => r.json()), get("bin").then((r) => new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), picture("photo"), picture("walls")]); };
  const first = await bring(canvas.dataset, "high");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }); if (!gl) return; gl.clearColor(0.984, 0.98, 0.965, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  const program = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const U = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; U[n] = gl.getUniformLocation(p, n); } return { p, U }; };
  const town = program(TOWN, GREY), print = program(FULL, PRINT), lands = program(LANDS, PLAIN);
  const buffer = (d, k = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); hold.push(() => gl.deleteBuffer(b)); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); }, shape = (f) => { const v = gl.createVertexArray(); hold.push(() => gl.deleteVertexArray(v)); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; }, feed = (i, n, t, norm = false) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, 0, 0); };
  const texture = (unit, image) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); if (image) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); hold.push(() => gl.deleteTexture(t)); return t; };
  let say, way, nx, houses, land, count, hold = [], europe = null, trip = null;
  const map = async () => {                               // the map of Europe, fetched once the first flight is under way
    const r = await fetch(canvas.dataset.europe); if (!r.ok) throw new Error("europe"); const raw = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), h = new DataView(raw), n = h.getUint32(0, true), i = h.getUint32(4, true), kept = hold; hold = [];
    const unit = h.getFloat32(8, true), v = Float32Array.from(new Int16Array(raw, 12, n * 2), (x) => x * unit); europe = { count: i, shape: shape(() => { buffer(v); feed(0, 2, gl.FLOAT); buffer(new Uint8Array(raw, 12 + n * 4 + i * 2, n)); feed(1, 1, gl.UNSIGNED_BYTE); buffer(new Uint16Array(raw.slice(12 + n * 4, 12 + n * 4 + i * 2)), gl.ELEMENT_ARRAY_BUFFER); }) }; hold = kept;
  };
  function build([told, raw, photo, walls]) {              // one city's scene on the graphics card, in place of the one before
    for (const f of hold) f(); hold = []; say = told; way = path(say.way); const cut = (n) => new Uint8Array(raw, ...say.parts[n]);
  houses = shape(() => { buffer(cut("body")); feed(0, 3, gl.UNSIGNED_SHORT); buffer(cut("flag")); feed(1, 1, gl.UNSIGNED_BYTE); buffer(cut("uv")); feed(2, 2, gl.UNSIGNED_SHORT, true); });
  let ny; [nx, ny] = say.field; const high = new Uint16Array(cut("field").slice().buffer), mesh = (s) => { const I = []; for (let j = 0; j + s < ny; j += s) for (let i = 0; i + s < nx; i += s) { const a = j * nx + i, b = a + s, c = a + s * nx, d = c + s; if (high[a] && high[b] && high[c] && high[d]) I.push(a, b, d, a, d, c); } return new Uint32Array(I); };
  count = 0; land = shape(() => { buffer(high); feed(3, 1, gl.UNSIGNED_SHORT); const I = mesh(Math.max(1, Math.floor((small ? 4.5 : 3) / say.field[2]))); count = I.length; buffer(I, gl.ELEMENT_ARRAY_BUFFER); });
  texture(0, photo); texture(1, walls);
  }
  const seenBy = texture(2), facing = texture(3); hold = []; build(first); const pane = gl.createFramebuffer(), zed = gl.createRenderbuffer(); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
  const top = canvas.closest(".top") || canvas, stop = document.getElementById("street-stop");
  let w = 0, h = 0, ratio = 1, share = 1, sw = 1, sh = 1, run = !still.matches, seen = true, gone = +canvas.dataset.start || 40, stay = 0, frozen = false, age = still.matches ? 9 : 0, last = 0, slow = 0, turn = null, dip = null, bank = 0, aimX = 0, aimY = 0, sway = 0, nod = 0, pull = 0, held = null, alive = false;
  function size() {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height); ratio = Math.min(2, devicePixelRatio || 1) * (share < 0.6 ? 0.75 : 1); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); clear(); const fine = share * (small ? ratio : Math.min(1.5, ratio)); sw = Math.round(w * fine); sh = Math.round(h * fine);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, seenBy); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, facing); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindRenderbuffer(gl.RENDERBUFFER, zed); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, sw, sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pane); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seenBy, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, facing, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zed); draw(); go();      // at once: a canvas of a new size is black until it is drawn
  }
  const heading = () => { const e = way.at(gone), a = way.at(gone + 24 + e[3] * 1.1); return Math.atan2(a[0] - e[0], a[1] - e[1]); };      // low in a street it looks to the next bend, high up further ahead
  const slope = () => { const e = way.at(gone), a = way.at(gone + 18), t = Math.min(1, Math.max(0, (e[3] - 9) / 40)); return -0.04 + t * (small ? 0.3 : 0.27) - Math.min(0, Math.atan2(a[2] - e[2], 18)) * 0.35; };      // going down it looks further down; going up it keeps the town in the picture
  const soft = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const middle = () => (w > 900 ? [w * 0.74, h * 0.34] : [w / 2, h * 0.38]);      // on a wide page beside the headline, not behind it
  const UP = 1.5, DOWN = 1.9, across = (d) => 2.3 + Math.min(1.5, d / 900);      // seconds out of a town, into the next, and over the map in between
  function over() {                                       // where the map stands at this moment: the place in the middle, the scale, how far the line has come
    const [a, b] = [trip.a, trip.b], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = trip.u, s = soft((u - 0.22) / 0.56), near = w / 110, wide = Math.min((w > 900 ? w * 0.62 : w) / Math.max(560, Math.abs(b[0] - a[0]) * 1.6), h * 0.6 / Math.max(260, Math.abs(b[1] - a[1]) * 1.45)), t = soft(u / 0.34) * (1 - soft((u - 0.68) / 0.32));
    return { at: [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], k: Math.exp(Math.log(near) + (Math.log(wide) - Math.log(near)) * t), s, inn: Math.min(1, u / 0.12, (1 - u) / 0.1), t };
  }
  const NS = "http://www.w3.org/2000/svg", route = document.createElementNS(NS, "svg"); route.setAttribute("aria-hidden", "true"); route.style.cssText = "position:absolute;pointer-events:none;display:none;overflow:hidden"; canvas.after(route);
  const mark_ = small ? [5, 16, 2.6, 7] : [6.5, 20, 3.4, 9];      // half a square, the letters, the pen, a dash
  route.innerHTML = `<path fill="none" stroke="#FBFAF6" stroke-linecap="round" stroke-width="${mark_[2] + 4}"/><path fill="none" stroke="#1d2210" stroke-linecap="round" stroke-width="${mark_[2]}" stroke-dasharray="${mark_[3]} ${mark_[3]}"/>` +
    `<g fill="#1d2210" stroke="#FBFAF6" stroke-width="5" paint-order="stroke" stroke-linejoin="round" font-weight="600" font-size="${mark_[1]}"><rect width="${2 * mark_[0]}" height="${2 * mark_[0]}"/><text></text></g>`.repeat(2);
  const [under, dashes, from_, to_] = route.children;
  function line(o) {                                      // the way flown so far, the two towns and their names, in the pen's ink over the print
    Object.assign(route.style, { display: "block", left: canvas.offsetLeft + "px", top: canvas.offsetTop + "px", width: w + "px", height: h + "px" });
    const [mx, my] = middle(), put = (p) => [mx + (p[0] - o.at[0]) * o.k, my - (p[1] - o.at[1]) * o.k], a = put(trip.a), b = put(trip.b), far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, high = Math.min(h * 0.16, far * 0.16) * o.t;
    route.style.opacity = o.inn * soft(o.t * 1.6); let d = "M" + a.map((v) => v.toFixed(1)); for (let i = 1; i <= 40; i++) { const s = o.s * i / 40; d += "L" + (a[0] + (b[0] - a[0]) * s).toFixed(1) + " " + (a[1] + (b[1] - a[1]) * s - high * 4 * s * (1 - s)).toFixed(1); }
    under.setAttribute("d", d); dashes.setAttribute("d", d); const r = mark_[0];
    for (const [g, q, name, there] of [[from_, a, trip.names[0], 1], [to_, b, trip.names[1], soft((o.s - 0.1) * 3)]]) {
      const [box, text] = g.children, wide = name.length * mark_[1] * 0.58, right = q[0] + r + 8 + wide < w - 12; g.setAttribute("opacity", there);
      box.setAttribute("x", q[0] - r); box.setAttribute("y", q[1] - r); if (text.textContent !== name) text.textContent = name;
      text.setAttribute("x", right ? q[0] + r + 8 : q[0] - r - 8); text.setAttribute("text-anchor", right ? "start" : "end"); text.setAttribute("y", q[1] + mark_[1] * 1.2);
    }
  }
  function press(inn, fade) {                             // the print of whatever stands in the hidden scene
    const U = print.U; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST); gl.useProgram(print.p); gl.bindVertexArray(null); gl.uniform1i(U.scene, 2); gl.uniform1i(U.form, 3); gl.uniform1f(U.pen, small ? 2.1 : 3); gl.uniform2f(U.S, w, h); gl.uniform1f(U.ratio, ratio); gl.uniform1f(U.pitch, small ? 3 : 3.7);
    gl.uniform1f(U.inn, inn); gl.uniform4f(U.fade, ...fade); gl.uniform2f(U.beside, open, open + 0.14); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const head = document.querySelector(".hero-text h1"), FADE = small ? [0.6, 1, 0.6, 1] : [0.3, 0.52, 0.68, 0.82];
  let open = 0.56;                                       // where, across the page, the headline has ended and the street may go down to its paving
  const clear = () => {                                   // beside each other: the print ends over the headline and the caption, not behind them
    if (small || !head) return;
    const c = canvas.getBoundingClientRect(), t = (head.getBoundingClientRect().top - c.top - 6) / c.height, words = document.createRange(), cap = document.querySelector(".hero-text .cap"); words.selectNodeContents(head);
    if (t > 0.15 && t < 1) { FADE[0] = t * 0.7; FADE[1] = t; }
    open = Math.min(0.86, (Math.max(...[...words.getClientRects()].map((r) => r.right)) - c.left) / c.width + 0.015);
    if (cap) { FADE[3] = Math.max(0.5, Math.min(0.95, (cap.getBoundingClientRect().top - c.top - 6) / c.height)); FADE[2] = FADE[3] - 0.14; }
  };
  function drawMap() {
    const o = over(), U = lands.U; gl.bindFramebuffer(gl.FRAMEBUFFER, pane); gl.viewport(0, 0, sw, sh); gl.disable(gl.DEPTH_TEST); gl.clearColor(1, 1, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(lands.p);
    gl.uniform2f(U.S, w, h); gl.uniform2f(U.mid, ...middle()); gl.uniform2f(U.at, ...o.at); gl.uniform1f(U.k, o.k); gl.bindVertexArray(europe.shape); gl.drawElements(gl.TRIANGLES, europe.count, gl.UNSIGNED_SHORT, 0); press(o.inn, FADE); line(o);
  }
  function draw() {
    if (trip?.leg === "map") return drawMap(); if (route.style.display !== "none") route.style.display = "none";
    if (turn === null) { turn = heading(); dip = slope(); bank = 0; } const e = way.at(gone), v = !trip ? 0 : trip.leg === "up" ? trip.u : 1 - trip.u, rise = v * v * (3 - 2 * v), yaw = turn + sway + pull, down = dip + nod + (1.42 - dip) * soft(v * 1.25); e[2] += 380 * rise * v; const c = Math.cos(yaw), s = Math.sin(yaw), cd = Math.cos(down), sd = Math.sin(down), cr = Math.cos(bank), sr = Math.sin(bank), X = [c, -s, 0], Z = [s * sd, c * sd, cd], R = [X.map((v, i) => v * cr - Z[i] * sr), [s * cd, c * cd, -sd], X.map((v, i) => v * sr + Z[i] * cr)]; let U = town.U;
    gl.bindFramebuffer(gl.FRAMEBUFFER, pane); gl.viewport(0, 0, sw, sh); gl.enable(gl.DEPTH_TEST); gl.clearColor(1, 1, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(town.p);
    gl.uniformMatrix3fv(U.R, false, [0, 1, 2].flatMap((j) => R.map((r) => r[j]))); gl.uniform3f(U.eye, e[0], e[1], e[2]); gl.uniform3f(U.eye_, e[0], e[1], e[2]); { const a = Math.sin(turn), b = Math.cos(turn), x = 0.6 * a - 0.45 * b, y = 0.6 * b + 0.45 * a, l = Math.hypot(x, y, 0.62); gl.uniform3f(U.sun, x / l, y / l, 0.62 / l); }      // the light comes from ahead on the left all the way, so that no leg of the flight is flat
    gl.uniform3fv(U.lo, say.lo); gl.uniform1f(U.step_, say.step); gl.uniform2f(U.S, w, h); gl.uniform2f(U.mid, small ? w / 2 : w * (Math.max(0.66, Math.min(0.84, open + 0.12)) * (1 - v) + 0.74 * v), small ? h * 0.44 : h * (0.3 + 0.03 * v));      // on a wide page the street opens beside the headline, down to its paving
    gl.uniform1f(U.F, small ? w * 0.68 : Math.max(w * 0.8, h * 0.95));
    gl.uniform4f(U.field, say.field[3], say.field[4], say.field[2], 0); gl.uniform1i(U.wide, nx); gl.uniform1i(U.photo, 0); gl.uniform1i(U.walls, 1); gl.uniform4fv(U.sheet, say.photo); gl.uniform2f(U.far, 200 + 700 * rise, 620 + 900 * rise);
    gl.uniform1i(U.part, 0); gl.bindVertexArray(houses); gl.drawArrays(gl.TRIANGLES, 0, say.corners); gl.uniform1i(U.part, 1); gl.bindVertexArray(land); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    press(Math.min(1, (1 - v) / 0.24), FADE);
  }
  function frame(now) {
    if (frozen) { alive = false; return; }
    const past = (now - last) / 1000 || 0.016, dt = Math.min(0.05, past); last = now; age += dt; if (run) { const u = way.at(gone)[3]; gone += dt * (8.5 + Math.min(5, Math.max(0, u - 12) * 0.14)) * Math.min(1, 0.3 + age / 3); if (!trip && !busy) { stay += dt; if (!picked) tick(); if (stay > STAY && !picked) onward(); } }
    if (trip) travel(Math.min(0.3, past));
    if (turn !== null) { let d = heading() - turn; d -= Math.round(d / 2 / Math.PI) * 2 * Math.PI; turn += d * Math.min(1, dt * 1.5); bank += (Math.max(-0.12, Math.min(0.12, d * 0.45)) - bank) * Math.min(1, dt * 1.6); dip += (slope() - dip) * Math.min(1, dt * 1.6); }
    sway += (aimX - sway) * Math.min(1, dt * 2.5); nod += (aimY - nod) * Math.min(1, dt * 2.5); if (held === null) pull *= 1 - Math.min(1, dt * 1.2);
    draw(); slow += ((dt > 0.03 ? 1 : 0) - slow) * 0.03; if (slow > 0.6 && share > 0.5) { share *= 0.75; slow = 0; size(); }      // a slow machine draws the hidden scene coarser
    const moving = run || trip || age < 2 || Math.abs(aimX - sway) + Math.abs(aimY - nod) + Math.abs(pull) > 0.002;
    if (seen && moving && !document.hidden) requestAnimationFrame(frame); else alive = false;
  }
  // the other cities: by hand from the row of names, or by itself after a while over each, unless the visitor saves data
  const STAY = 24, row = document.getElementById("towns"), words = document.getElementById("town-words"), note = document.getElementById("town-kind"); let cities = null, here = 0, busy = false, want = null, coming = null, picked = false; const been = [];      // where each town's flight was left
  const mark = (i = here) => { for (const [j, b] of [...(row?.children || [])].entries()) { b.setAttribute("aria-pressed", String(j === i)); if (j !== i) b.style.removeProperty("--done"); } const b = row?.children[i]; if (b) row.scrollLeft = b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;      // sideways only, never the page
    };
  const tick = () => row?.children[here]?.style.setProperty("--done", Math.min(1, stay / STAY).toFixed(3));
  const tell = (i) => { const c = cities[i]; if (words) words.textContent = c.words; if (note) note.textContent = c.kind || "Measured."; const more = document.getElementById("town-more"); if (more) { more.hidden = !c.street; more.replaceChildren(...(c.street ? [Object.assign(document.createElement("a"), { href: c.street.href, textContent: c.street.words }), ` (${c.street.size}).`] : [])); } canvas.setAttribute("aria-label", c.label); };
  const said = (i) => document.dispatchEvent(new CustomEvent("okra:city", { detail: cities[i].name }));      // for the map further down the page
  let cover = null;                                        // where nothing may move: the city's first frame shows at once, over the flight, until its scene is here
  const lift = () => { cover?.remove(); cover = null; };
  const land_ = (i, next) => { been[here] = gone % way.all; build(next); here = i; gone = been[i] ?? cities[i].start ?? 40; turn = null; pull = sway = nod = bank = 0; stay = 0; };
  function travel(dt) {
    const d = Math.hypot(trip.b[0] - trip.a[0], trip.b[1] - trip.a[1]), whole = trip.leg === "up" ? UP : trip.leg === "down" ? DOWN : across(d); let u = trip.u + dt / whole;
    if (trip.leg === "map") { if (trip.next && !trip.built && u > 0.15) { land_(trip.to, trip.next); trip.built = true; } if (!trip.built) u = Math.min(u, 0.74); }      // it waits over the map until the next town is here
    trip.u = Math.min(1, u); if (u < 1) return;
    if (trip.failed && trip.leg === "up") { trip = { ...trip, leg: "down", u: 0 }; return; }
    if (trip.leg === "up") trip = { ...trip, leg: "map", u: 0 }; else if (trip.leg === "map") trip = { ...trip, leg: "down", u: 0 };
    else { trip = null; busy = false; lift(); mark(); if (want !== null && want !== here) { const i = want; want = null; show(i, true); } else want = null; }
  }
  async function show(i, byHand) {
    if (!cities) return; if (byHand) { said(i); picked = true; } if (busy) { if (byHand) { want = i; mark(i); } return; } if (i === here) return; busy = true;
    mark(i); if (!still.matches && !europe) await (coming ??= map()).catch(() => { coming = null; });
    if (!still.matches && europe && cities[here].at) {      // out of the town, over the map, into the next
      const from = here, mine = trip = { leg: "up", u: 0, a: cities[here].at, b: cities[i].at, to: i, names: [cities[here].name, cities[i].name], next: null, built: false, failed: false }; go();
      try { const next = await bring(cities[i], "auto"); trip.next = next; tell(i); }
      catch (e) { console.warn("flight: " + e); if (trip) { trip.failed = true; if (trip.leg === "map") { trip = { leg: "down", u: 0, a: mine.b, b: mine.a, to: from, names: mine.names, next: null, built: true }; } mark(from); } }
      return;
    }
    const first = cities[i][small ? "firstSmall" : "first"];
    if (byHand && first) {
      lift(); cover = Object.assign(new Image(), { src: first, alt: "", className: "flyby-first" }); canvas.after(cover);
      Object.assign(cover.style, { position: "absolute", left: canvas.offsetLeft + "px", top: canvas.offsetTop + "px", width: canvas.offsetWidth + "px", height: canvas.offsetHeight + "px", objectFit: "cover", pointerEvents: "none" });
    }
    try { const next = await bring(cities[i], "auto"); land_(i, next); lift(); draw(); tell(i); mark(); go(); }
    catch (e) { console.warn("flight: " + e); gone %= way.all; lift(); mark(); } busy = false;
  }
  const onward = () => { stay = 0; if (!cities || cities.length < 2 || navigator.connection?.saveData) return; show((here + 1) % cities.length); };
  if (row && canvas.dataset.cities) fetch(canvas.dataset.cities).then((r) => r.json()).then((l) => {
    cities = l; for (const i of l.keys()) row.children[i]?.addEventListener("click", () => show(i, true));      // the buttons stand in the page already (scripts/site/flights.py)
    mark(); row.parentElement.hidden = l.length < 2;
  }).catch(() => {});
  function go() { if (!alive && seen) { alive = true; last = performance.now(); requestAnimationFrame(frame); } }
  const where = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  addEventListener("pointermove", (e) => {
    const [x, y] = where(e); if (e.pointerType !== "mouse" && held === null) return;
    if (y < -30 || y > h + 30) return;
    if (held !== null) pull = -(x - held) / w * 1.1; else { aimX = (x / w - 0.5) * 0.3; aimY = (y / h - 0.5) * 0.06; } go();
  }, { passive: true });
  canvas.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { held = where(e)[0]; go(); } });
  const free = () => { if (held !== null) { held = null; go(); } }; for (const k of ["pointerup", "pointercancel"]) addEventListener(k, free);
  document.documentElement.addEventListener("pointerleave", () => { aimX = aimY = 0; go(); });
  if (stop) { const tell = () => { stop.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${run ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 1.5v13l10-6.5z"}"/></svg>`; stop.setAttribute("aria-label", run ? "Pause the flight" : "Play the flight"); stop.hidden = false; }; stop.addEventListener("click", () => { run = !run; tell(); go(); }); tell(); }
  new IntersectionObserver((m) => { seen = m[m.length - 1].isIntersecting; if (seen) go(); }).observe(top); document.addEventListener("visibilitychange", go); new ResizeObserver(size).observe(canvas); size(); document.fonts?.ready.then(() => { clear(); go(); }); if (!still.matches && !navigator.connection?.saveData) setTimeout(() => (coming ??= map()).catch(() => { coming = null; }), 3000);
  canvas.style.opacity = getComputedStyle(canvas).opacity; canvas.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => { canvas.style.opacity = ""; }));      // from where the pulse stands to full
  window.FLY = { to: (m) => { gone = m; turn = null; age = 9; go(); }, get all() { return way.all; }, get n() { return say.corners / 3; }, show, many: () => share, fps: () => slow, get trip() { return trip && { ...trip, next: !!trip.next }; }, pose: (leg, u) => { frozen = true; if (trip) Object.assign(trip, { leg, u }); draw(); } };
}
start().catch((e) => { canvas?.classList.add("failed"); const sky = document.querySelector(".sky"); if (sky) sky.hidden = true; console.warn("flight: " + e); });
