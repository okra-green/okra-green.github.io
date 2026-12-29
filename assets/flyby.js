// The front page's flight over the old towns of our cities, one after the other (data/flyby/cities.json). The town is drawn as a plain grey scene, unseen; what is shown is its print: two dot screens, gold for the middle tones and olive for the dark ones, set at two angles like the
// inks of a poster. The dots stand still on the page and only grow and shrink. The flight goes down into the streets and up over the roofs, and leans a little towards the pointer.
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
precision highp float; precision highp int; in vec3 at; in vec2 u; flat in float k; in float deep, foot; uniform sampler2D photo, walls; uniform vec4 sheet; uniform vec2 far; uniform vec3 eye_, sun; out vec4 o;
void main() {
  vec3 n = normalize(cross(dFdx(at), dFdy(at))); if (n.z < 0.) n = -n;
  float lit = max(0., dot(n, sun)), t;
  float seen = k > 2.5 ? texture(walls, u).r : 0.;
  if (seen > .1) t = seen;
  else if (k > 2.5 || k > .5 && k < 1.5) {
    vec2 m = normalize(n.xy + 1e-5); float side = dot(m, normalize(sun.xy)); t = .56 + .2 * side * (dot(at - eye_, vec3(m, 0.)) > 0. ? -1. : 1.) - .2 * foot * foot;
  }
  else { t = texture(photo, vec2((at.x - sheet.x) / sheet.z, (sheet.y - at.y) / sheet.w)).r; t = k > 1.5 ? t * (.62 + .5 * mix(.66, lit, .55)) + .1 : t * (.42 + .82 * lit) + .02; }
  float haze = smoothstep(far.x, far.y, deep); t = mix(t, 1., haze); float d = clamp(deep / 800., 0., .999) * 255.; o = vec4(t, floor(d) / 255., fract(d), 1. - haze);
}`;
const FULL = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }`;
const PRINT = `#version 300 es
precision highp float; precision highp int; uniform sampler2D scene; uniform vec2 S; uniform float ratio, pitch, inn; uniform vec4 fade; out vec4 o;
float depth(vec2 q) { ivec2 z = textureSize(scene, 0); vec4 v = texelFetch(scene, clamp(ivec2(vec2(q.x / S.x, 1. - q.y / S.y) * vec2(z)), ivec2(0), z - 1), 0); return v.a < .004 ? 900. : (v.g * 255. + v.b) / 255. * 800.; }
float tone(vec2 q) { return texture(scene, vec2(q.x / S.x, 1. - q.y / S.y)).r; }
float dark(vec2 c, float r) {                           // how much ink the place asks for
  float t = (tone(c) * 2. + tone(c + vec2(r, 0.)) + tone(c - vec2(r, 0.)) + tone(c + vec2(0., r)) + tone(c - vec2(0., r))) / 6., z = depth(c), g = 0.;
  for (int i = 0; i < 4; i++) { vec2 a = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.); g = max(g, (depth(c + a * r * 1.5) - z) / (z + 12.)); }
  float line = smoothstep(.07, .2, g) * (z < 890. ? 1. : 0.) * (1. - smoothstep(240., 420., z)); return clamp((1. - t) + line * .55, 0., 1.);
}
float cover(vec2 p, float angle, float size, float lift, float gain) {          // one ink: a dot in the middle of each cell of a turned grid
  float a = cos(angle), b = sin(angle); mat2 M = mat2(a, b, -b, a); vec2 g = M * p / size, c = (floor(g) + .5), q = c * M * size;
  float x = clamp(q.x / S.x, 0., 1.), y = q.y / S.y, side = smoothstep(.6, .85, x), room = 1. - smoothstep(mix(fade.x, fade.z, side), mix(fade.y, fade.w, side), y);
  float d = clamp((dark(q, size * .4) - lift) * gain, 0., 1.) * room * inn, r = sqrt(d / 3.1416) * 1.12 * size; if (d < .012) return 0.;
  float l = length((g - c) * size); return clamp((r - l) * ratio + .5, 0., 1.);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, S.y * ratio - gl_FragCoord.y) / ratio; float gold = cover(p, .26, pitch, .16, 1.15), olive = cover(p, .785, pitch, .43, 1.75);
  o = vec4(vec3(.984, .980, .965) * mix(vec3(1.), vec3(.80, .63, .28), gold) * mix(vec3(1.), vec3(.29, .36, .15), olive), 1.);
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
  const town = program(TOWN, GREY), print = program(FULL, PRINT);
  const buffer = (d, k = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); hold.push(() => gl.deleteBuffer(b)); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); }, shape = (f) => { const v = gl.createVertexArray(); hold.push(() => gl.deleteVertexArray(v)); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; }, feed = (i, n, t, norm = false) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, 0, 0); };
  const texture = (unit, image) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); if (image) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); hold.push(() => gl.deleteTexture(t)); return t; };
  let say, way, nx, houses, land, count, hold = [];
  function build([told, raw, photo, walls]) {              // one city's scene on the graphics card, in place of the one before
    for (const f of hold) f(); hold = []; say = told; way = path(say.way); const cut = (n) => new Uint8Array(raw, ...say.parts[n]);
  houses = shape(() => { buffer(cut("body")); feed(0, 3, gl.UNSIGNED_SHORT); buffer(cut("flag")); feed(1, 1, gl.UNSIGNED_BYTE); buffer(cut("uv")); feed(2, 2, gl.UNSIGNED_SHORT, true); });
  let ny; [nx, ny] = say.field; const high = new Uint16Array(cut("field").slice().buffer), mesh = (s) => { const I = []; for (let j = 0; j + s < ny; j += s) for (let i = 0; i + s < nx; i += s) { const a = j * nx + i, b = a + s, c = a + s * nx, d = c + s; if (high[a] && high[b] && high[c] && high[d]) I.push(a, b, d, a, d, c); } return new Uint32Array(I); };
  count = 0; land = shape(() => { buffer(high); feed(3, 1, gl.UNSIGNED_SHORT); const I = mesh(Math.max(1, Math.floor((small ? 4.5 : 3) / say.field[2]))); count = I.length; buffer(I, gl.ELEMENT_ARRAY_BUFFER); });
  texture(0, photo); texture(1, walls);
  }
  const seenBy = texture(2); hold = []; build(first); const pane = gl.createFramebuffer(), zed = gl.createRenderbuffer(); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL);
  const top = canvas.closest(".top") || canvas, stop = document.getElementById("street-stop");
  let w = 0, h = 0, ratio = 1, share = 1, sw = 1, sh = 1, run = !still.matches, seen = true, gone = 40, age = still.matches ? 9 : 0, last = 0, slow = 0, turn = null, dip = null, bank = 0, aimX = 0, aimY = 0, sway = 0, nod = 0, pull = 0, held = null, alive = false;
  function size() {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height); ratio = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); sw = Math.round(w * share); sh = Math.round(h * share);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, seenBy); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindRenderbuffer(gl.RENDERBUFFER, zed); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, sw, sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pane); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seenBy, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zed); go();
  }
  const heading = () => { const e = way.at(gone), a = way.at(gone + 24 + e[3] * 1.1); return Math.atan2(a[0] - e[0], a[1] - e[1]); };      // low in a street it looks to the next bend, high up further ahead
  const slope = () => { const e = way.at(gone), a = way.at(gone + 18), t = Math.min(1, Math.max(0, (e[3] - 9) / 40)); return -0.04 + t * (small ? 0.3 : 0.27) - Math.atan2(a[2] - e[2], 18) * 0.35; };
  function draw() {
    if (turn === null) { turn = heading(); dip = slope(); bank = 0; } const e = way.at(gone), yaw = turn + sway + pull, down = dip + nod, c = Math.cos(yaw), s = Math.sin(yaw), cd = Math.cos(down), sd = Math.sin(down), cr = Math.cos(bank), sr = Math.sin(bank), X = [c, -s, 0], Z = [s * sd, c * sd, cd], R = [X.map((v, i) => v * cr - Z[i] * sr), [s * cd, c * cd, -sd], X.map((v, i) => v * sr + Z[i] * cr)]; let U = town.U;
    gl.bindFramebuffer(gl.FRAMEBUFFER, pane); gl.viewport(0, 0, sw, sh); gl.enable(gl.DEPTH_TEST); gl.clearColor(1, 1, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(town.p);
    gl.uniformMatrix3fv(U.R, false, [0, 1, 2].flatMap((j) => R.map((r) => r[j]))); gl.uniform3f(U.eye, e[0], e[1], e[2]); gl.uniform3f(U.eye_, e[0], e[1], e[2]); { const a = Math.sin(turn), b = Math.cos(turn), x = 0.6 * a - 0.45 * b, y = 0.6 * b + 0.45 * a, l = Math.hypot(x, y, 0.62); gl.uniform3f(U.sun, x / l, y / l, 0.62 / l); }      // the light comes from ahead on the left all the way, so that no leg of the flight is flat
    gl.uniform3fv(U.lo, say.lo); gl.uniform1f(U.step_, say.step); gl.uniform2f(U.S, w, h); gl.uniform2f(U.mid, w / 2, small ? h * 0.44 : h * 0.3); gl.uniform1f(U.F, small ? w * 0.68 : Math.max(w * 0.8, h * 0.95));
    gl.uniform4f(U.field, say.field[3], say.field[4], say.field[2], 0); gl.uniform1i(U.wide, nx); gl.uniform1i(U.photo, 0); gl.uniform1i(U.walls, 1); gl.uniform4fv(U.sheet, say.photo); gl.uniform2f(U.far, 200, 620);
    gl.uniform1i(U.part, 0); gl.bindVertexArray(houses); gl.drawArrays(gl.TRIANGLES, 0, say.corners); gl.uniform1i(U.part, 1); gl.bindVertexArray(land); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    U = print.U; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST); gl.useProgram(print.p); gl.bindVertexArray(null); gl.uniform1i(U.scene, 2); gl.uniform2f(U.S, w, h); gl.uniform1f(U.ratio, ratio); gl.uniform1f(U.pitch, small ? 3 : 3.7);
    gl.uniform1f(U.inn, 1); gl.uniform4f(U.fade, ...(small ? [0.6, 1, 0.6, 1] : [0.3, 0.52, 0.5, 0.82])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; age += dt; if (run) { const u = way.at(gone)[3]; gone += dt * (8.5 + Math.min(5, Math.max(0, u - 12) * 0.14)) * Math.min(1, 0.3 + age / 3); if (gone > way.all + 30 && !busy) onward(); }
    if (turn !== null) { let d = heading() - turn; d -= Math.round(d / 2 / Math.PI) * 2 * Math.PI; turn += d * Math.min(1, dt * 1.5); bank += (Math.max(-0.12, Math.min(0.12, d * 0.45)) - bank) * Math.min(1, dt * 1.6); dip += (slope() - dip) * Math.min(1, dt * 1.6); }
    sway += (aimX - sway) * Math.min(1, dt * 2.5); nod += (aimY - nod) * Math.min(1, dt * 2.5); if (held === null) pull *= 1 - Math.min(1, dt * 1.2);
    draw(); slow += ((dt > 0.03 ? 1 : 0) - slow) * 0.03; if (slow > 0.6 && share > 0.5) { share *= 0.75; slow = 0; size(); }      // a slow machine draws the hidden scene coarser
    const moving = run || age < 2 || Math.abs(aimX - sway) + Math.abs(aimY - nod) + Math.abs(pull) > 0.002;
    if (seen && moving && !document.hidden) requestAnimationFrame(frame); else alive = false;
  }
  // the other cities: by hand from the row of names, or by itself after a round, unless the visitor saves data
  const row = document.getElementById("towns"), words = document.getElementById("town-words"); let cities = null, here = 0, busy = false;
  const mark = () => { for (const [i, b] of [...(row?.children || [])].entries()) b.setAttribute("aria-pressed", String(i === here)); };
  let cover = null;                                        // chosen by hand: the city's first frame shows at once, over the flight, until its scene is here
  const lift = () => { cover?.remove(); cover = null; };
  async function show(i, byHand) {
    if (!cities || busy || i === here) return; busy = true;
    const first = cities[i][small ? "firstSmall" : "first"];
    if (byHand && first) {
      lift(); cover = Object.assign(new Image(), { src: first, alt: "", className: "flyby-first" }); canvas.after(cover);
      Object.assign(cover.style, { position: getComputedStyle(canvas).position === "sticky" ? "relative" : "absolute", left: canvas.offsetLeft + "px", top: canvas.offsetTop + "px", width: canvas.offsetWidth + "px", height: canvas.offsetHeight + "px", objectFit: "cover", pointerEvents: "none" });
      if (getComputedStyle(canvas).position === "sticky") Object.assign(cover.style, { left: "0px", top: "0px", marginTop: -canvas.offsetHeight - parseFloat(getComputedStyle(canvas).marginBottom) + "px", marginLeft: getComputedStyle(canvas).marginLeft, marginBottom: getComputedStyle(canvas).marginBottom });
      for (const [j, b] of [...(row?.children || [])].entries()) b.setAttribute("aria-pressed", String(j === i));
    }
    try {
      const next = await bring(cities[i], "auto"); canvas.style.opacity = "0"; await new Promise((f) => setTimeout(f, 450)); build(next); lift(); here = i; gone = 40; turn = null; pull = sway = nod = 0; draw(); canvas.style.opacity = ""; mark();
      if (words) words.textContent = cities[i].words; canvas.setAttribute("aria-label", cities[i].label); go();
    } catch (e) { console.warn("flight: " + e); gone %= way.all; lift(); mark(); } busy = false;
  }
  const onward = () => { if (!cities || cities.length < 2 || navigator.connection?.saveData) { gone %= way.all; return; } show((here + 1) % cities.length); };
  if (row && canvas.dataset.cities) fetch(canvas.dataset.cities).then((r) => r.json()).then((l) => { cities = l; for (const [i, c] of l.entries()) { const b = document.createElement("button"); b.type = "button"; b.textContent = c.name; b.addEventListener("click", () => show(i, true)); row.append(b); } mark(); row.hidden = l.length < 2; }).catch(() => {});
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
  if (stop) { const tell = () => { stop.textContent = run ? "Pause" : "Play"; stop.hidden = false; }; stop.addEventListener("click", () => { run = !run; tell(); go(); }); tell(); }
  new IntersectionObserver((m) => { seen = m[m.length - 1].isIntersecting; if (seen) go(); }).observe(top); document.addEventListener("visibilitychange", go); new ResizeObserver(size).observe(canvas); size(); draw();
  canvas.style.opacity = getComputedStyle(canvas).opacity; canvas.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => { canvas.style.opacity = ""; }));      // from where the pulse stands to full
  window.FLY = { to: (m) => { gone = m; turn = null; age = 9; go(); }, get all() { return way.all; }, get n() { return say.corners / 3; }, show, many: () => share, fps: () => slow };
}
start().catch((e) => { canvas?.classList.add("failed"); console.warn("flight: " + e); });
