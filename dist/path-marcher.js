var t3 = Object.defineProperty;
var i3 = (e, n, t) => n in e ? t3(e, n, { enumerable: !0, configurable: !0, writable: !0, value: t }) : e[n] = t;
var Te = (e, n, t) => i3(e, typeof n != "symbol" ? n + "" : n, t);
class $1 {
  constructor(n) {
    Te(this, "releases", []);
    this.gl = n;
  }
  own(n, t, a) {
    if (!n) throw Error(`Could not create a WebGL ${a}`);
    return this.releases.push(() => t.call(this.gl, n)), n;
  }
  texture() {
    return this.own(this.gl.createTexture(), this.gl.deleteTexture, "texture");
  }
  framebuffer() {
    return this.own(this.gl.createFramebuffer(), this.gl.deleteFramebuffer, "framebuffer");
  }
  renderbuffer() {
    return this.own(this.gl.createRenderbuffer(), this.gl.deleteRenderbuffer, "renderbuffer");
  }
  shader(n) {
    return this.own(this.gl.createShader(n), this.gl.deleteShader, "shader");
  }
  program() {
    return this.own(this.gl.createProgram(), this.gl.deleteProgram, "program");
  }
  vertexArray() {
    return this.own(this.gl.createVertexArray(), this.gl.deleteVertexArray, "vertex array");
  }
  buffer() {
    return this.own(this.gl.createBuffer(), this.gl.deleteBuffer, "buffer");
  }
  dispose() {
    this.gl.useProgram(null);
    for (let n = this.releases.length - 1; n >= 0; n--) this.releases[n]();
    this.releases.length = 0;
  }
}
const G1 = 2147483647;
function ce(e, n) {
  if (!Number.isSafeInteger(n) || n < 1 || n > G1)
    throw Error(`${e} must be an integer from 1 to ${G1}, received ${n}`);
  return n;
}
function a3({ minBounces: e = 4, maxBounces: n = 64 } = {}) {
  return { minBounces: ce("minBounces", e), maxBounces: ce("maxBounces", n) };
}
const r3 = Object.freeze({
  preserveDrawingBuffer: !0,
  antialias: !1,
  depth: !1,
  stencil: !1,
  powerPreference: "high-performance"
}), o3 = {
  samples: "is now maxSamples",
  bounceLimits: "is gone. bounceLimits.rouletteDepth is now minBounces, and bounceLimits.maxSurfaceHits is now maxBounces",
  marchLimits: "is now rayMarching",
  presentation: "is gone. Pass displayTransform and postShader without it, next to the other settings",
  printView: "is gone. stereo renders all views at once",
  samplesPerDraw: "is gone, because noiseThreshold saves more time. Leave it out"
}, s3 = {
  touchingGlass: "was renamed and inverted: omit it for contact tracing or set disableContactTracing: true to opt out",
  surfaceMaterial: "is now getMaterial",
  nextCutFace: "is now nextCellWall, and so is its GLSL function"
}, ke = { cutFaceReach: "is now cellWallReach" }, c3 = { width: "is now printWidth", height: "is now printHeight" }, l3 = { radiance: "is now emission" }, f3 = {
  center: "is now position",
  u: "is gone. A rect light has a position, a lookAt, a width and a height",
  v: "is gone. A rect light has a position, a lookAt, a width and a height"
}, h3 = { direction: "is gone. Set lookAt to a point that the spot shines at", angle: "is now spread" };
function B1(e, n, t = "") {
  for (const [a, i] of Object.entries(n))
    if ((e == null ? void 0 : e[a]) !== void 0) throw Error(`${t}${a} ${i}`);
}
const o1 = (e) => Object.keys(e);
function u3(e, n) {
  let t = Array.from({ length: n.length + 1 }, (a, i) => i);
  for (let a = 1; a <= e.length; a++) {
    const i = [a];
    for (let o = 1; o <= n.length; o++) i[o] = Math.min(t[o] + 1, i[o - 1] + 1, t[o - 1] + (e[a - 1] === n[o - 1] ? 0 : 1));
    t = i;
  }
  return t[n.length];
}
function _1(e, n, t = "", a = t.slice(0, -1)) {
  for (const [i, o] of Object.entries(e ?? {})) {
    if (o === void 0 || n.includes(i)) continue;
    const r = i.toLowerCase(), h = n.find((s) => s.toLowerCase() === r) ?? n.find((s) => u3(r, s.toLowerCase()) <= Math.min(2, (i.length - 1) / 2));
    throw Error(`${t}${i} is not a setting.${h ? ` Did you mean ${h}?` : ""} ${a} takes ${n.join(", ")}`);
  }
}
const Ae = {
  placeInImage: "placeInImage() is now imageUV()",
  pow2: "Use x * x instead of pow2(x)",
  dot2: "Use dot(v, v) instead of dot2(v)",
  lenSQ: "Use dot(v, v) instead of lenSQ(v)",
  fOpUnionStairs: "Supply the stepped union in your own shader library",
  opUnionStairs: "Supply the stepped union with your map",
  specularTint: "specularTint is now specularColor",
  absorptionCoefficient: "absorptionCoefficient is now absorption. transmissionColor sets the tint, which albedo used to do",
  newMaterial: "newMaterial() takes no material ID",
  getMaterial: "getMaterial needs the form Material getMaterial(Hit hit)",
  matID: "A Material has no matID. Use hit.matID",
  nextCutFace: "nextCutFace is now nextCellWall",
  CUT_FACE_REACH: "CUT_FACE_REACH is now CELL_WALL_REACH",
  MAX_SURFACE_HITS: "MAX_SURFACE_HITS is now MAX_BOUNCES",
  MAX_DIST: "MAX_DIST is now MAX_DISTANCE",
  roughnessX: "A Material has no roughnessX. roughness and anisotropy set it",
  roughnessY: "A Material has no roughnessY. roughness and anisotropy set it",
  uRegionCorner: "imageUV() gives the place in the picture, without uRegionCorner and uFullSize",
  uFullSize: "imageUV() gives the place in the picture, without uRegionCorner and uFullSize"
};
function d3(e, n) {
  const t = new Set(Array.from(n.matchAll(/'(\w+)'/g), ([, a]) => a));
  return t.has("nextCellWall") && /\bnextCutFace\b/.test(e) && t.add("nextCutFace"), Object.keys(Ae).filter((a) => t.has(a)).map((a) => Ae[a]);
}
const Be = 50, m3 = 35, p3 = 14, v3 = 3.2, te = {
  go: { columns: 11, rows: 6, width: 4092, height: 4092, aspect: 0.5625 },
  portrait: { columns: 8, rows: 6, width: 3360, height: 3360, aspect: 0.75 }
}, ie = { depthAdjustment: !0, optics: !0, convergeAt: !0 }, Le = {
  lenticular: o1({
    layout: !0,
    printWidth: !0,
    printHeight: !0,
    dpi: !0,
    viewingDistance: !0,
    mechanicalPitch: !0,
    opticalPitch: !0,
    viewingAngle: !0,
    views: !0,
    ...ie
  }),
  quilt: o1({ layout: !0, display: !0, columns: !0, rows: !0, width: !0, height: !0, aspect: !0, viewCone: !0, ...ie }),
  "side-by-side": o1({ layout: !0, width: !0, height: !0, squeeze: !0, interaxial: !0, ...ie })
}, pe = (e) => Number.isFinite(e) && e > 0;
function g3({ mechanicalPitch: e, opticalPitch: n, viewingAngle: t = Be, views: a, ...i }) {
  if (e === void 0 && n === void 0) throw Error("stereo needs a mechanicalPitch, the LPI of the lens sheet, or an opticalPitch from a pitch test");
  const { printWidth: o, printHeight: r, dpi: h, viewingDistance: s } = i;
  for (const [u, l] of Object.entries({ printWidth: o, printHeight: r, dpi: h, viewingDistance: s, mechanicalPitch: e, opticalPitch: n }))
    if (!pe(l) && !(l === void 0 && u.endsWith("Pitch"))) throw Error(`stereo.${u} must be above 0, received ${l}`);
  if (e && n && Math.abs(n / e - 1) > 0.1)
    throw Error(`stereo.opticalPitch should be within 10% of the mechanical pitch of ${e}, received ${n}. Leave out mechanicalPitch to use it anyway`);
  if (!(t > 0 && t < 180)) throw Error(`stereo.viewingAngle must be between 0 and 180 degrees, received ${t}`);
  if (a !== void 0 && !(Number.isSafeInteger(a) && a > 0)) throw Error(`stereo.views must be a whole number above 0, received ${a}`);
}
function ve(e) {
  if (e.layout === "side-by-side") {
    const { width: s = 1920, height: u = 1080, squeeze: l = !0 } = e;
    return Re({ columns: 2, rows: 1, width: l ? s : s * 2, height: u, aspect: s / u });
  }
  const { display: n } = e;
  if (n !== void 0 && !Object.keys(te).includes(n)) throw Error(`stereo.display must be ${Object.keys(te).join(" or ")}, received ${n}`);
  const t = n ? te[n] : {}, { columns: a = t.columns, rows: i = t.rows, width: o = t.width, height: r = t.height, aspect: h = t.aspect } = e;
  return Re({ columns: a, rows: i, width: o, height: r, aspect: h });
}
function Re(e) {
  for (const [r, h] of Object.entries(e))
    if (!pe(h) || r !== "aspect" && !Number.isSafeInteger(h))
      throw Error(`stereo.${r} must be ${r === "aspect" ? "a number" : "a whole number"} above 0, received ${h}. A quilt needs a display, or columns, rows, width, height and aspect`);
  const { columns: n, rows: t, width: a, height: i, aspect: o } = e;
  if (a % n || i % t) throw Error(`${n} × ${t} views don't fit evenly into ${a}×${i} pixels`);
  return { columns: n, rows: t, width: a, height: i, aspect: o };
}
function He(e) {
  const n = e == null ? void 0 : e.layout;
  if (!Object.prototype.hasOwnProperty.call(Le, n)) throw Error(`stereo.layout must be lenticular, quilt or side-by-side, received ${n}`);
  if (n === "lenticular" && B1(e, c3, "stereo."), _1(e, Le[n], "stereo.", `A ${n} image`), e.layout !== "lenticular") {
    const { width: o, height: r } = ve(e);
    return { width: o, height: r };
  }
  g3(e);
  const { printWidth: t, printHeight: a, dpi: i } = e;
  return { width: Math.round(t * i), height: Math.round(a * i) };
}
function S3(e, n, t = Be) {
  const a = 0.5 / e / Math.tan(t * Math.PI / 360);
  return e / (1 + a / n);
}
function E3(e, n, t) {
  const { layout: a, depthAdjustment: i = 0, optics: o = a === "side-by-side" ? "camera" : "human" } = e;
  if (!["lenticular", "quilt", "side-by-side"].includes(a)) throw Error(`stereo.layout must be lenticular, quilt or side-by-side, received ${a}`);
  if (o !== "human" && o !== "camera") throw Error(`stereo.optics must be human or camera, received ${o}`);
  if (!(Math.abs(i) <= 1)) throw Error(`stereo.depthAdjustment must be from -1 to 1, received ${i}`);
  const r = He(e);
  if (t.width !== r.width || t.height !== r.height)
    throw Error(`This stereo image needs ${r.width}×${r.height} pixels, received ${t.width}×${t.height}. stereoSize() gives the size.`);
  const { position: h, lookAt: s, focalLength: u, sensorHeight: l, orthoScale: f } = n, { convergeAt: d = s } = e, c = 1 + i, m = s.map((A, g) => A - h[g]), v = Math.hypot(...m);
  let p = m.reduce((A, g, w) => A + g / v * (d[w] - h[w]), 0);
  if (!(p > 0)) throw Error("stereo.convergeAt must be in front of the camera");
  const b = f || p * l / u;
  if (o === "human" && !f) {
    const A = a === "lenticular" ? e.viewingDistance / e.printHeight : a === "quilt" ? 0.5 / Math.tan(p3 * Math.PI / 360) : v3, g = A * b;
    if (v - p + g <= 0) throw Error("The camera would move past lookAt. Bring convergeAt closer to it, or use optics: 'camera'");
    n = {
      ...n,
      position: h.map((w, R) => w + m[R] / v * (p - g)),
      focalLength: l * A
    }, p = g;
  }
  if (a !== "lenticular") {
    const { columns: A, rows: g, aspect: w } = ve(e), { viewCone: R = m3 } = e, { interaxial: T } = e;
    if (!(R > 0 && R < 180)) throw Error(`stereo.viewCone must be between 0 and 180 degrees, received ${R}`);
    if (T !== void 0 && !pe(T)) throw Error(`stereo.interaxial must be above 0, received ${T}`);
    const S = a === "quilt" ? 2 * p * Math.tan(R * Math.PI / 360) : T ?? b * w / 30;
    return { camera: n, view: { distance: p, spread: c * S, grid: { columns: A, rows: g, aspect: w } } };
  }
  const { dpi: _, viewingDistance: E, mechanicalPitch: y, viewingAngle: D, opticalPitch: z = S3(y, E, D), views: N } = e;
  return { camera: n, view: { distance: p, spread: c * p / 6, lens: { columns: _ / z, views: N } } };
}
function b3(e) {
  let n = 4294967295;
  for (const t of e) {
    n ^= t;
    for (let a = 0; a < 8; a++) n = n & 1 ? n >>> 1 ^ 3988292384 : n >>> 1;
  }
  return ~n >>> 0;
}
function y3(e, n) {
  const t = new Uint8Array(21), a = new DataView(t.buffer), i = Math.round(n / 0.0254);
  return a.setUint32(0, 9), t.set([112, 72, 89, 115], 4), a.setUint32(8, i), a.setUint32(12, i), t[16] = 1, a.setUint32(17, b3(t.subarray(4, 17))), [e.slice(0, 33), t, e.slice(33)];
}
async function Gt(e, n, t = "stereo") {
  const a = "convertToBlob" in e ? await e.convertToBlob() : await new Promise((i) => e.toBlob(i));
  if (!a) throw Error("The browser could not save the canvas");
  if (n.layout === "quilt") {
    const { columns: i, rows: o, aspect: r } = ve(n);
    t += `_qs${i}x${o}a${r}`;
  }
  return new File(n.layout === "lenticular" ? y3(a, n.dpi) : [a], `${t}.png`, { type: "image/png" });
}
const w3 = o1({ maxSteps: !0, maxDistance: !0, stepScale: !0, cellWallReach: !0, longerSteps: !0 });
function x3(e) {
  B1(e, ke, "rayMarching."), _1(e, w3, "rayMarching.");
}
function _3(e = {}) {
  B1(e, ke, "rayMarching.");
  const { maxSteps: n = 2048, maxDistance: t = 128, stepScale: a = 1, cellWallReach: i = 15, longerSteps: o = !1 } = e;
  if (!Number.isSafeInteger(n) || n < 1 || n > G1)
    throw Error(`rayMarching.maxSteps must be an integer from 1 to ${G1}, received ${n}`);
  if (!(Number.isFinite(t) && t > 0 && t <= 34e37))
    throw Error(`rayMarching.maxDistance must be a positive finite number, received ${t}`);
  if (!(Number.isFinite(a) && a >= 1e-3 && a <= 1))
    throw Error(`rayMarching.stepScale must be a number from 0.001 to 1, received ${a}`);
  if (!(Number.isFinite(i) && i > 0 && i <= 34e37))
    throw Error(`rayMarching.cellWallReach must be a positive finite number, received ${i}`);
  if (typeof o != "boolean") throw Error(`rayMarching.longerSteps must be true or false, received ${o}`);
  return { maxSteps: n, maxDistance: t, stepScale: a, cellWallReach: i, longerSteps: o };
}
const T3 = o1({ x: !0, y: !0, width: !0, height: !0, fullWidth: !0, fullHeight: !0 });
function A3(e) {
  _1(e, T3, "region.");
  const { x: n, y: t, width: a, height: i, fullWidth: o, fullHeight: r } = e;
  if (![n, t, a, i, o, r].every(Number.isSafeInteger) || n < 0 || t < 0 || a < 1 || i < 1 || n + a > o || t + i > r)
    throw Error(`region: ${a} × ${i} pixels at ${n}, ${t} don't fit in a picture of ${o} × ${r}. All six need whole numbers`);
}
function kt({ width: e, height: n }, t, a) {
  if (![e, n, t, a].every((o) => Number.isSafeInteger(o) && o > 0) || t > e || a > n)
    throw Error(`listRegions: can't divide ${e} × ${n} pixels into ${t} × ${a} regions`);
  const i = (o, r, h) => Math.round(o * h / r);
  return Array.from({ length: t * a }, (o, r) => {
    const h = r % t, s = Math.floor(r / t), u = i(e, t, h), l = i(n, a, s);
    return { x: u, y: l, width: i(e, t, h + 1) - u, height: i(n, a, s + 1) - l, fullWidth: e, fullHeight: n };
  });
}
const j1 = ["background", "emission", "volume", "diffuse", "specular", "transmission"], le = ["beauty", "albedo", "alpha", "normal", "averageDepth", ...j1], L3 = ["depth", "position"], R3 = { float: 1, vec2: 2, vec3: 3, vec4: 4 }, De = 4, ge = (e) => j1.includes(e), fe = (e) => e === "beauty" || ge(e), D3 = ({ draws: e }) => e.filter((n) => n.some(fe)).length;
function I3(e, n) {
  var i;
  if (!/^[A-Za-z_]\w*$/.test(e)) throw Error(`aovs: "${e}" is not a valid GLSL name`);
  if ([...le, ...L3].includes(e)) throw Error(`aovs: "${e}" is the name of a standard pass. Choose another label`);
  const a = (i = n.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, " ").match(new RegExp(`\\b(float|vec[234])\\s+${e}\\s*\\(`))) == null ? void 0 : i[1];
  if (!a) throw Error(`aovs.${e}: expected a function such as float ${e}(Hit hit), returning a float, vec2, vec3 or vec4`);
  return R3[a];
}
function We(e = [], n = {}, { absent: t = [], fits: a = (i) => i <= De } = {}) {
  const i = new Map(Object.entries(n).map(([l, f]) => [l, I3(l, f)])), o = [];
  let r = 0;
  for (const l of new Set(e)) {
    if (le.includes(l)) continue;
    const f = i.get(l);
    if (!f) throw Error(`passes: "${l}" is not available. Choose from ${[...le, ...i.keys()].join(", ")}`);
    o.push({ name: l, numbers: f, start: r }), r += f;
  }
  if (r > 4)
    throw Error(`passes: the scene's own passes share four numbers a pixel, but these need ${r}: ${o.map(({ name: l, numbers: f }) => `${l} (${f})`).join(", ")}`);
  const h = ["beauty", ...j1.filter((l) => e.includes(l) && !t.includes(l))];
  ["albedo", "alpha", "averageDepth"].some((l) => e.includes(l)) && h.push("surface"), (e.includes("normal") || e.includes("averageDepth")) && h.push("angle"), o.length && h.push("aovs");
  let s = h.length;
  for (; s > De && !a(s); ) s--;
  const u = [];
  for (let l = 0; l < h.length; l += s) u.push(h.slice(l, l + s));
  return { names: e, images: h, draws: u, labels: o };
}
const he = (e) => e === "beauty" ? "uTexture" : `u${e[0].toUpperCase()}${e.slice(1)}History`;
function F3(e) {
  const n = {};
  return e[0] !== "beauty" && (n.SKIPS_BEAUTY = !0), e.some(ge) && (n.SPLITS_LIGHT = !0), e.some(fe) || (n.STOPS_AT_LANDING = !0), e.forEach((t, a) => {
    fe(t) || (n.RECORDS_LANDING = !0, n[`${t.toUpperCase()}_IMAGE`] = a);
  }), n;
}
function C3(e) {
  const n = e.flatMap((a, i) => ge(a) ? [{ name: a, i, history: he(a) }] : []);
  if (!n.length) return "";
  const t = (a) => n.map(a).join(`
`);
  return `${t(({ name: a, i, history: o }) => `layout(location = ${i}) out vec4 out_${a};
uniform sampler2D ${o};
vec4 average_${a};`)}
void readSplit() {
${t(({ name: a, history: i }) => `    average_${a} = texture(${i}, vTexcoord);`)}
}
void averageSplit() {
${t(({ name: a }) => `    averageLight(average_${a}, lightSplit.${a});`)}
}
void writeSplit() {
${t(({ name: a }) => `    out_${a} = average_${a};`)}
}`;
}
function N3({ labels: e }, n = {}) {
  const t = e.reduce((i, { numbers: o }) => i + o, 0), a = [...e.map(({ name: i }) => `${i}(hit)`), ...Array(4 - t).fill("0.0")];
  return `${Object.values(n).join(`
`)}
vec4 sceneAovs(Hit hit) { return vec4(${a.join(", ")}); }`;
}
function Ie({ names: e, images: n, labels: t }, a) {
  const i = { aovs: {} };
  e.includes("beauty") && (i.beauty = a("beauty"));
  for (const h of j1) n.includes(h) && (i[h] = a(h));
  const o = n.includes("surface") ? a("surface") : void 0, r = n.includes("angle") ? a("angle") : void 0;
  if (e.includes("albedo") && (i.albedo = o), e.includes("alpha") && (i.alpha = Float32Array.from({ length: o.length / 4 }, (h, s) => o[s * 4 + 3])), e.includes("averageDepth") && (i.averageDepth = Float32Array.from({ length: r.length / 4 }, (h, s) => o[s * 4 + 3] > 0 ? r[s * 4 + 3] / o[s * 4 + 3] : 1 / 0)), e.includes("normal")) {
    for (let h = 3; h < r.length; h += 4) r[h] = 0;
    i.normal = r;
  }
  if (t.length) {
    const h = a("aovs");
    for (const { name: s, numbers: u, start: l } of t) {
      const f = new Float32Array(h.length / 4 * u);
      for (let d = 0; d < f.length; d++) f[d] = h[Math.floor(d / u) * 4 + l + d % u];
      i.aovs[s] = f;
    }
  }
  return i;
}
function ae(e, n, t = {}) {
  const { x: a = n.x, y: i = n.y } = t, { width: o = n.x + n.width - a, height: r = n.y + n.height - i } = t, h = (s, u, l, f) => Number.isInteger(s) && Number.isInteger(u) && s >= l && u >= 1 && s + u <= l + f;
  if (!h(a, o, n.x, n.width) || !h(i, r, n.y, n.height)) {
    const s = n.x || n.y ? ` at ${n.x}, ${n.y}` : "";
    throw Error(`${e}: the region ${o} × ${r} at ${a}, ${i} doesn't fit in the ${n.width} × ${n.height} image${s}`);
  }
  return { x: a, y: i, width: o, height: r };
}
const a1 = 8, Fe = 1.5, k1 = 16, O3 = 4096, M3 = 300, U3 = 256, P3 = 60, G3 = 0.15;
function k3({ width: e, height: n }, t, a) {
  const i = new Float32Array(e * n * 4);
  let o = [], r = [0, n];
  return function* (h, s) {
    const u = s.reduce((m, v) => m + v, 0), l = Math.min(a, O3);
    let f = k1;
    for (; f > 1 && u / f < l; ) f /= 2;
    const d = (m) => {
      let v = Math.min(m, Math.max(f, Math.ceil(m / a)));
      for (; m % v; ) v++;
      return v;
    }, c = /* @__PURE__ */ new Map();
    for (const m of t) {
      if (!s[m]) continue;
      const v = d(s[m]), p = c.get(v);
      p ? p.push(m) : c.set(v, [m]);
    }
    for (const [m, v] of c) for (let p = 0; p < v.length; ) {
      for (const D of o) i.fill(0, 4 * D, 4 * D + 4);
      const b = [], _ = [];
      let E = n, y = 0;
      for (; p < v.length; p++) {
        const D = v[p], z = s[D] / m, N = b.length / 4, A = Math.floor(D / e);
        if (N + z > a) break;
        for (let g = 0; g < z; g++) b.push(N + g, D % e, A, h[D] + g * m);
        i.set([N, z, h[D], m], 4 * D), _.push(D), E = Math.min(E, A), y = Math.max(y, A + 1);
      }
      yield { slots: Float32Array.from(b), samples: m, blocks: _, table: i, rows: [Math.min(E, r[0]), Math.max(y, r[1])] }, o = _, r = [E, y];
    }
  };
}
function B3() {
  let e = 1 / 0, n = 0;
  return {
    /** Whether a submission has enough work. */
    full: (t) => t > 0 && t * e >= P3,
    /** How many of the slots that are left to put in the next draw. */
    drawSize(t) {
      const a = Math.max(U3, M3 / e);
      return Math.ceil(t / Math.max(1, Math.round(t / a)));
    },
    /** Note submissions that were found finished at the same moment, oldest first. */
    finished(t, a) {
      if (!t.length) return;
      const i = a - Math.max(n, t[0].queued), o = t.reduce((r, { count: h }) => r + h, 0);
      o && (e = i / o), n = a;
    }
  };
}
const Y1 = (e) => k1 * Math.ceil(e / k1), H3 = (e) => Math.max(2 * k1, Y1(e));
function W3({ width: e, height: n }, { samples: t, least: a, threshold: i }) {
  const o = e * n, r = Math.max(k1, Y1(a / 4)), h = new Int32Array(o), s = new Int32Array(o), u = new Float64Array(o), l = new Float64Array(o);
  let f = !1;
  const d = (c) => l[c] ? u[c] / l[c] / i ** 2 : 1 / 0;
  return {
    /** Samples that each block has. */
    taken: h,
    /** How many each block takes in the coming round. Zero for clean ones. */
    next: s,
    /** Noise left in each block, in steps of 255. */
    noise: () => Float32Array.from(h, (c, m) => l[m] ? Math.sqrt(u[m] / l[m] / c) : 1 / 0),
    /** Whether the changes of the coming round tell about noise. All blocks go together until they have the least samples. */
    measures: () => h[0] >= r,
    /** Note the changes that the last round brought. */
    measure(c) {
      for (let m = 0; m < o; m++) {
        if (!s[m]) continue;
        const v = h[m] - s[m];
        u[m] += c[m] * h[m] * v, l[m] += s[m];
      }
    },
    /** Choose what comes next. Returns whether anything is left to do. */
    plan() {
      let c = !1;
      const m = h[0] >= a ? Float64Array.from(h, (p, b) => d(b)) : void 0;
      for (let p = 0, b = 0; p < n; p++) for (let _ = 0; _ < e; _++, b++) {
        let E;
        if (!m)
          E = Math.min(h[b] || 1, (h[b] < r ? r : a) - h[b]);
        else {
          let y = 0, D = 0;
          for (let N = Math.max(p - 1, 0); N <= Math.min(p + 1, n - 1); N++) for (let A = Math.max(_ - 1, 0); A <= Math.min(_ + 1, e - 1); A++)
            y += m[N * e + A], D++;
          const z = Math.max(m[b], y / D) - h[b];
          E = z > 0 ? Math.min(Math.max(Y1(z), Y1(h[b] / 8)), h[b]) : 0;
        }
        s[b] = Math.max(0, Math.min(E, t - h[b])), c || (c = s[b] > 0);
      }
      const v = s.reduce((p, b) => Math.max(p, b), 0);
      return f = c && h.every((p) => p === h[0]) && s.reduce((p, b) => p + b, 0) > (1 - G3) * v * o, f && s.fill(v), c;
    },
    /**
     * Whether all blocks take the coming round, from the same sample to the same sample. That includes clean ones when there are
     * too few to be worth skipping.
     */
    get together() {
      return f;
    },
    /** Count the round that was planned as taken. */
    finish() {
      for (let c = 0; c < o; c++) h[c] += s[c];
    },
    /** The most samples that any block has after the coming round. */
    reach: () => h.reduce((c, m, v) => Math.max(c, m + s[v]), 0),
    /** The share of all samples that are taken after the coming round, as far as the noise tells so far. */
    done() {
      let c = 0, m = 0;
      for (let v = 0; v < o; v++) {
        const p = h[v] + s[v];
        c += p, m += Math.max(0, Math.min(d(v), t) - p);
      }
      return c / (c + m);
    }
  };
}
const ze = ({ width: e, height: n }) => ({ width: Math.ceil(e / a1), height: Math.ceil(n / a1) });
function z3(e, n, t) {
  const a = t ? n.map((o, r) => ({ x: o.x, y: o.y, size: { width: Math.min(o.size, e.width - o.x), height: Math.min(o.size, e.height - o.y) }, tiles: [r] })) : [{ x: 0, y: 0, size: e, tiles: n.map((o, r) => r) }], i = a.map(({ size: o }) => ze(o));
  return {
    parts: a.map((o, r) => ({ ...o, grid: i[r] })),
    largest: { width: Math.max(...i.map(({ width: o }) => o)), height: Math.max(...i.map(({ height: o }) => o)) }
  };
}
function $3({ draw: e, view: n, blocks: t, canvas: a, corner: i, buckets: o, parts: r, settings: h }) {
  const { samples: s, least: u, noiseThreshold: l, exportEvery: f, handsOver: d } = h, c = B3(), m = ze(a), v = o[0].size / a1, p = new Int32Array(m.width * m.height), b = new Float32Array(p.length).fill(1 / 0), _ = { done: 0, sweeps: 0 };
  let E = 0, y = !1;
  function D(A) {
    const g = o[A].x / a1, w = o[A].y / a1;
    let R = 0;
    for (let T = w; T < Math.min(w + v, m.height); T++) for (let S = g; S < Math.min(g + v, m.width); S++) R = Math.max(R, p[T * m.width + S]);
    return R;
  }
  function* z({ x: A, y: g, grid: w, tiles: R }, T) {
    const S = W3(w, { samples: s, least: u, threshold: l * Fe }), { taken: C, next: G } = S, B = A / a1, k = g / a1, I = (M, U) => {
      for (let j = 0; j < w.height; j++) U.set(M.subarray(j * w.width, (j + 1) * w.width), (k + j) * m.width + B);
    }, L = new Int32Array(G.length), O = new Int32Array(G.length);
    let $ = 0;
    for (const M of R) {
      const U = o[M].x / a1 - B, j = o[M].y / a1 - k;
      for (let Y = j; Y < Math.min(j + v, w.height); Y++) for (let W = U; W < Math.min(U + v, w.width); W++) {
        const K = Y * w.width + W;
        L[K] = M, O[$++] = K;
      }
    }
    const Q = (M) => [...new Set(Array.from(M, (U) => L[U]))].map((U) => o[U]), H = k3(w, O, t.slots);
    let v1 = !1;
    const T1 = { x: i.x + A, y: i.y + g };
    let i1 = 0, X = 0, f1 = 0, h1 = 0, L1 = 0, A1 = 0;
    const s1 = (M) => {
      f1 += M;
      const U = Math.min(1, f1 / h1);
      return _.done = Math.min(X, i1 + (X - i1) * U), _.sweeps = Math.floor((E + L1 + (A1 - L1) * U) / r.length + 1e-6), { work: M };
    }, N1 = (M, U) => {
      y && !h.tileByTile && n.developAll(e.beauty()), y = !1, M && n.develop(M, U), n.showAll();
    }, F1 = (M) => {
      const U = new Float32Array(G.length * 4);
      for (const j of M) U[4 * j + 1] = 1;
      t.setTable(U), v1 = !0;
    };
    function* H1(M, U, j) {
      j && F1(O);
      let Y = 0;
      for (const W of R) {
        const K = o[W], Z = Math.min(v, m.width - K.x / a1), J = Math.min(v, m.height - K.y / a1);
        e.setTile(K, i, M > 0);
        for (let e1 = M + 1; e1 <= U; e1++)
          e.drawTile(K, e1), e.nextSample(), Y += Z * J, e1 < U && (e1 - M) % k1 === 0 && N1(K, e.latest()), e1 < U && c.full(Y) && (yield s1(Y), Y = 0);
        e.gatherSlots(K, (e1, n1) => n1, (e1, n1) => {
          j && t.compare(K, e1, { texture: n1, x: 0, y: 0 }), n.develop(K, n1);
        }), N1(), yield s1(Y), Y = 0;
      }
    }
    function* m1(M, U, j) {
      for (const { slots: Y, samples: W, blocks: K, table: Z, rows: J } of H(M, U)) {
        const e1 = Y.length / 4;
        e.setSlots(Y, T1);
        let n1 = 0;
        for (let p1 = 1; p1 <= W; p1++) {
          for (let u1 = 0; u1 < e1; ) {
            const d1 = c.drawSize(e1 - u1);
            e.drawSlots(u1, d1, p1), u1 += d1, n1 += d1, c.full(n1) && (yield s1(n1), n1 = 0);
          }
          e.nextSample();
        }
        t.setTable(Z, v1 ? void 0 : J), v1 = !1;
        for (const p1 of Q(K))
          e.gatherSlots(p1, (u1, d1) => t.gather(p1, u1, d1), (u1, d1) => {
            const Q1 = { texture: d1, x: 0, y: 0 };
            j && t.compare(p1, u1, Q1), n.develop(p1, d1);
          });
        N1(), yield s1(n1);
      }
    }
    t.setPart({ x: A, y: g }, w);
    let R1 = !0;
    for (; S.plan(); ) {
      L1 = A1, A1 = S.reach(), i1 = _.done, X = Math.max(i1, (T + S.done()) / r.length), f1 = 0, h1 = G.reduce((Z, J) => Z + J, 0);
      const M = [];
      if (f) for (let Z = f * (Math.floor(L1 / f) + 1); Z <= A1 && Z < s; Z += f) M.push(Z);
      const U = M[M.length - 1] === A1 ? M : [...M, A1], j = U.length > 1, Y = S.measures(), W = Y && j ? t.keepBeauty(e.beauty()) : void 0;
      let K = C.slice();
      for (const Z of U) {
        const J = K.map((e1, n1) => Math.max(0, Math.min(C[n1] + G[n1], Z) - e1));
        S.together ? yield* H1(K[0], K[0] + J[0], Y && !j) : yield* m1(K, J, Y && !j), K = K.map((e1, n1) => e1 + J[n1]), I(K, p), R1 = M.includes(Z), R1 && (yield { work: 0, exports: !0 });
      }
      if (W) {
        const Z = O.filter((J) => G[J] > 0);
        F1(Z);
        for (const J of Q(Z)) t.compare(J, { ...J, texture: W }, { ...J, texture: e.beauty() });
      }
      S.finish(), Y && (t.request(), yield { work: 0, waits: !0 }, S.measure(t.collect()), I(S.noise().map((Z) => Z / Fe), b));
    }
    if (E += A1, f && !R1 && (yield { work: 0, exports: !0 }), d) for (const M of R) yield { work: 0, finishedTile: M };
  }
  function* N() {
    for (const [A, g] of r.entries()) yield* z(g, A);
    _.done = 1;
  }
  return {
    steps: N(),
    pacer: c,
    progress: _,
    reached: D,
    samples: p,
    noise: b,
    grid: m,
    /** Note that the host has drawn over the picture. The next draw shows all of it again. */
    cover() {
      y = !0;
    }
  };
}
const $e = `1
3 1
7 1 3
11 1 3 1
13 1 1 1
19 1 1 3 3
25 1 3 5 13
37 1 1 5 5 17
41 1 1 5 5 5
47 1 1 7 11 19
55 1 1 5 1 1
59 1 1 1 3 11
61 1 3 5 5 31
67 1 3 3 9 7 49
91 1 1 1 15 21 21
97 1 3 1 13 27 49
103 1 1 1 15 7 5
109 1 3 1 15 13 25
115 1 1 5 5 19 61
131 1 3 7 11 23 15 103
137 1 3 7 13 13 15 69
143 1 1 3 13 7 35 63
145 1 3 5 9 1 25 53
157 1 3 1 13 9 35 107
167 1 3 1 5 27 61 31
171 1 1 5 11 19 41 61
185 1 3 5 3 3 13 69
191 1 1 7 13 1 19 1
193 1 3 7 5 13 19 59
203 1 1 3 9 25 29 41
211 1 3 5 13 23 1 55
213 1 3 7 3 13 59 17
229 1 3 1 3 5 53 69
239 1 1 5 5 23 33 13
241 1 1 7 7 1 61 123
247 1 1 7 9 13 61 49
253 1 3 3 5 3 55 33
285 1 3 1 15 31 13 49 245
299 1 3 5 15 31 59 63 97
301 1 3 1 11 11 11 77 249
333 1 3 1 11 27 43 71 9
351 1 1 7 15 21 11 81 45
355 1 3 7 3 25 31 65 79
357 1 3 1 1 19 11 3 205
361 1 1 5 9 19 21 29 157
369 1 3 7 11 1 33 89 185
391 1 3 3 3 15 9 79 71
397 1 3 7 11 15 39 119 27
425 1 1 3 1 11 31 97 225
451 1 1 1 3 23 43 57 177
463 1 3 7 7 17 17 37 71
487 1 3 1 5 27 63 123 213
501 1 1 3 5 11 43 53 133
529 1 3 5 5 29 17 47 173 479
539 1 3 3 11 3 1 109 9 69
545 1 1 1 5 17 39 23 5 343
557 1 3 1 5 25 15 31 103 499
563 1 1 1 11 11 17 63 105 183
601 1 1 5 11 9 29 97 231 363
607 1 1 5 15 19 45 41 7 383
617 1 3 7 7 31 19 83 137 221
623 1 1 1 3 23 15 111 223 83
631 1 1 5 13 31 15 55 25 161
637 1 1 3 13 25 47 39 87 257
647 1 1 1 11 21 53 125 249 293
661 1 1 7 11 11 7 57 79 323
675 1 1 5 5 17 13 81 3 131
677 1 1 7 13 23 7 65 251 475
687 1 3 5 1 9 43 3 149 11
695 1 1 3 13 31 13 13 255 487
701 1 3 3 1 5 63 89 91 127
719 1 1 3 3 1 19 123 127 237
721 1 1 5 7 23 31 37 243 289
731 1 1 5 11 17 53 117 183 491
757 1 1 1 5 1 13 13 209 345
761 1 1 3 15 1 57 115 7 33
787 1 3 1 11 7 43 81 207 175
789 1 3 1 1 15 27 63 255 49
799 1 3 5 3 27 61 105 171 305
803 1 1 5 3 1 3 57 249 149
817 1 1 3 5 5 57 15 13 159
827 1 1 1 11 7 11 105 141 225
847 1 3 3 5 27 59 121 101 271
859 1 3 5 9 11 49 51 59 115
865 1 1 7 1 23 45 125 71 419
875 1 1 3 5 23 5 105 109 75
877 1 1 7 15 7 11 67 121 453
883 1 3 7 3 9 13 31 27 449
895 1 3 1 15 19 39 39 89 15
901 1 1 1 1 1 33 73 145 379
911 1 3 1 15 15 43 29 13 483
949 1 1 7 3 19 27 85 131 431
953 1 3 3 3 5 35 23 195 349
967 1 3 3 7 9 27 39 59 297
971 1 1 3 9 11 17 13 241 157
973 1 3 7 15 25 57 33 189 213
981 1 1 7 1 9 55 73 83 217
985 1 3 3 13 19 27 23 113 249
995 1 3 5 3 23 43 3 253 479
1001 1 1 5 5 11 5 45 117 217
1019 1 3 3 7 29 37 33 123 147
1033 1 3 1 15 5 5 37 227 223 459
1051 1 1 7 5 5 39 63 255 135 487
1063 1 3 1 7 9 7 87 249 217 599
1069 1 1 3 13 9 47 7 225 363 247
1125 1 3 7 13 19 13 9 67 9 737
1135 1 3 5 5 19 59 7 41 319 677
1153 1 1 5 3 31 63 15 43 207 789
1163 1 1 7 9 13 39 3 47 497 169
1221 1 3 1 7 21 17 97 19 415 905
1239 1 3 7 1 3 31 71 111 165 127
1255 1 1 5 11 1 61 83 119 203 847
1267 1 3 3 13 9 61 19 97 47 35
1279 1 1 7 7 15 29 63 95 417 469
1293 1 3 1 9 25 9 71 57 213 385
1305 1 3 5 13 31 47 101 57 39 341
1315 1 1 3 3 31 57 125 173 365 551
1329 1 3 7 1 13 57 67 157 451 707
1341 1 1 1 7 21 13 105 89 429 965
1347 1 1 5 9 17 51 45 119 157 141
1367 1 3 7 7 13 45 91 9 129 741
1387 1 3 7 1 23 57 67 141 151 571
1413 1 1 3 11 17 47 93 107 375 157
1423 1 3 3 5 11 21 43 51 169 915
1431 1 1 5 3 15 55 101 67 455 625
1441 1 3 5 9 1 23 29 47 345 595
1479 1 3 7 7 5 49 29 155 323 589
1509 1 3 3 7 5 41 127 61 261 717
1527 1 3 7 7 17 23 117 67 129 1009
1531 1 1 3 13 11 39 21 207 123 305
1555 1 1 3 9 29 3 95 47 231 73
1557 1 3 1 9 1 29 117 21 441 259
1573 1 3 1 13 21 39 125 211 439 723
1591 1 1 7 3 17 63 115 89 49 773
1603 1 3 7 13 11 33 101 107 63 73
1615 1 1 5 5 13 57 63 135 437 177
1627 1 1 3 7 27 63 93 47 417 483
1657 1 1 3 1 23 29 1 191 49 23
1663 1 1 3 15 25 55 9 101 219 607
1673 1 3 1 7 7 19 51 251 393 307
1717 1 3 3 3 25 55 17 75 337 3
1729 1 1 1 13 25 17 65 45 479 413
1747 1 1 7 7 27 49 99 161 213 727
1759 1 3 5 1 23 5 43 41 251 857
1789 1 3 3 7 11 61 39 87 383 835
1815 1 1 3 15 13 7 29 7 505 923
1821 1 3 7 1 5 31 47 157 445 501
1825 1 1 3 7 1 43 9 147 115 605
1849 1 3 3 13 5 1 119 211 455 1001
1863 1 1 3 5 13 19 3 243 75 843
1869 1 3 7 7 1 19 91 249 357 589
1877 1 1 1 9 1 25 109 197 279 411
1881 1 3 1 15 23 57 59 135 191 75
1891 1 1 5 15 29 21 39 253 383 349
1917 1 3 3 5 19 45 61 151 199 981
1933 1 3 5 13 9 61 107 141 141 1
1939 1 3 1 11 27 25 85 105 309 979
1969 1 3 3 11 19 7 115 223 349 43
2011 1 1 7 9 21 39 123 21 275 927
2035 1 1 7 13 15 41 47 243 303 437
2041 1 1 1 7 7 3 15 99 409 719
2053 1 3 3 15 27 49 113 123 113 67 469
2071 1 3 7 11 3 23 87 169 119 483 199
2091 1 1 5 15 7 17 109 229 179 213 741
2093 1 1 5 13 11 17 25 135 403 557 1433
2119 1 3 1 1 1 61 67 215 189 945 1243
2147 1 1 7 13 17 33 9 221 429 217 1679
2149 1 1 3 11 27 3 15 93 93 865 1049
2161 1 3 7 7 25 41 121 35 373 379 1547
2171 1 3 3 9 11 35 45 205 241 9 59
2189 1 3 1 7 3 51 7 177 53 975 89
2197 1 1 3 5 27 1 113 231 299 759 861
2207 1 3 3 15 25 29 5 255 139 891 2031
2217 1 3 1 1 13 9 109 193 419 95 17
2225 1 1 7 9 3 7 29 41 135 839 867
2255 1 1 7 9 25 49 123 217 113 909 215
2257 1 1 7 3 23 15 43 133 217 327 901
2273 1 1 3 3 13 53 63 123 477 711 1387
2279 1 1 3 15 7 29 75 119 181 957 247
2283 1 1 1 11 27 25 109 151 267 99 1461
2293 1 3 7 15 5 5 53 145 11 725 1501
2317 1 3 7 1 9 43 71 229 157 607 1835
2323 1 3 3 13 25 1 5 27 471 349 127
2341 1 1 1 1 23 37 9 221 269 897 1685
2345 1 1 3 3 31 29 51 19 311 553 1969
2363 1 3 7 5 5 55 17 39 475 671 1529
2365 1 1 7 1 1 35 47 27 437 395 1635
2373 1 1 7 3 13 23 43 135 327 139 389
2377 1 3 7 3 9 25 91 25 429 219 513
2385 1 1 3 5 13 29 119 201 277 157 2043
2395 1 3 5 3 29 57 13 17 167 739 1031
2419 1 3 3 5 29 21 95 27 255 679 1531
2421 1 3 7 15 9 5 21 71 61 961 1201
2431 1 3 5 13 15 57 33 93 459 867 223
2435 1 1 1 15 17 43 127 191 67 177 1073
2447 1 1 1 15 23 7 21 199 75 293 1611
2475 1 3 7 13 15 39 21 149 65 741 319
2477 1 3 7 11 23 13 101 89 277 519 711
2489 1 3 7 15 19 27 85 203 441 97 1895
2503 1 3 1 3 29 25 21 155 11 191 197
2521 1 1 7 5 27 11 81 101 457 675 1687
2533 1 3 1 5 25 5 65 193 41 567 781
2551 1 3 1 5 11 15 113 77 411 695 1111
2561 1 1 3 9 11 53 119 171 55 297 509
2567 1 1 1 1 11 39 113 139 165 347 595
2579 1 3 7 11 9 17 101 13 81 325 1733
2581 1 3 1 1 21 43 115 9 113 907 645
2601 1 1 7 3 9 25 117 197 159 471 475
2633 1 3 1 9 11 21 57 207 485 613 1661
2657 1 1 7 7 27 55 49 223 89 85 1523
2669 1 1 5 3 19 41 45 51 447 299 1355
2681 1 3 1 13 1 33 117 143 313 187 1073
2687 1 1 7 7 5 11 65 97 377 377 1501
2693 1 3 1 1 21 35 95 65 99 23 1239
2705 1 1 5 9 3 37 95 167 115 425 867
2717 1 3 3 13 1 37 27 189 81 679 773
2727 1 1 3 11 1 61 99 233 429 969 49
2731 1 1 1 7 25 63 99 165 245 793 1143
2739 1 1 5 11 11 43 55 65 71 283 273
2741 1 1 5 5 9 3 101 251 355 379 1611
2773 1 1 1 15 21 63 85 99 49 749 1335
2783 1 1 5 13 27 9 121 43 255 715 289
2793 1 3 1 5 27 19 17 223 77 571 1415
2799 1 1 5 3 13 59 125 251 195 551 1737
2801 1 3 3 15 13 27 49 105 389 971 755
2811 1 3 5 15 23 43 35 107 447 763 253
2819 1 3 5 11 21 3 17 39 497 407 611
2825 1 1 7 13 15 31 113 17 23 507 1995
2833 1 1 7 15 3 15 31 153 423 79 503
2867 1 1 7 9 19 25 23 171 505 923 1989
2879 1 1 5 9 21 27 121 223 133 87 697
2881 1 1 5 5 9 19 107 99 319 765 1461
2891 1 1 3 3 19 25 3 101 171 729 187
2905 1 1 3 1 13 23 85 93 291 209 37
2911 1 1 1 15 25 25 77 253 333 947 1073
2917 1 1 3 9 17 29 55 47 255 305 2037
2927 1 3 3 9 29 63 9 103 489 939 1523
2941 1 3 7 15 7 31 89 175 369 339 595
2951 1 3 7 13 25 5 71 207 251 367 665
2955 1 3 3 3 21 25 75 35 31 321 1603
2963 1 1 1 9 11 1 65 5 11 329 535
2965 1 1 5 3 19 13 17 43 379 485 383
2991 1 3 5 13 13 9 85 147 489 787 1133
2999 1 3 1 1 5 51 37 129 195 297 1783
3005 1 1 3 15 19 57 59 181 455 697 2033
3017 1 3 7 1 27 9 65 145 325 189 201
3035 1 3 1 15 31 23 19 5 485 581 539
3037 1 1 7 13 11 15 65 83 185 847 831
3047 1 3 5 7 7 55 73 15 303 511 1905
3053 1 3 5 9 7 21 45 15 397 385 597
3083 1 3 7 3 23 13 73 221 511 883 1265
3085 1 1 3 11 1 51 73 185 33 975 1441
3097 1 3 3 9 19 59 21 39 339 37 143
3103 1 1 7 1 31 33 19 167 117 635 639
3159 1 1 1 3 5 13 59 83 355 349 1967
3169 1 1 1 5 19 3 53 133 97 863 983
3179 1 3 1 13 9 41 91 105 173 97 625
3187 1 1 5 3 7 49 115 133 71 231 1063
3205 1 1 7 5 17 43 47 45 497 547 757
3209 1 3 5 15 21 61 123 191 249 31 631
3223 1 3 7 9 17 7 11 185 127 169 1951
3227 1 1 5 13 11 11 9 49 29 125 791
3229 1 1 1 15 31 41 13 167 273 429 57
3251 1 3 5 3 27 7 35 209 65 265 1393
3263 1 3 1 13 31 19 53 143 135 9 1021
3271 1 1 7 13 31 5 115 153 143 957 623
3277 1 1 5 11 25 19 29 31 297 943 443
3283 1 3 3 5 21 11 127 81 479 25 699
3285 1 1 3 11 25 31 97 19 195 781 705
3299 1 1 5 5 31 11 75 207 197 885 2037
3305 1 1 1 11 9 23 29 231 307 17 1497
3319 1 1 5 11 11 43 111 233 307 523 1259
3331 1 1 7 5 1 21 107 229 343 933 217
3343 1 1 1 11 3 21 125 131 405 599 1469
3357 1 3 5 5 9 39 33 81 389 151 811
3367 1 1 7 7 7 1 59 223 265 529 2021
3373 1 3 1 3 9 23 85 181 47 265 49
3393 1 3 5 11 19 23 9 7 157 299 1983
3399 1 3 1 5 15 5 21 105 29 339 1041
3413 1 1 1 1 5 33 65 85 111 705 479
3417 1 1 1 7 9 35 77 87 151 321 101
3427 1 1 5 7 17 1 51 197 175 811 1229
3439 1 3 3 15 23 37 85 185 239 543 731
3441 1 3 1 7 7 55 111 109 289 439 243
3475 1 1 7 11 17 53 35 217 259 853 1667
3487 1 3 1 9 1 63 87 17 73 565 1091
3497 1 1 3 3 11 41 1 57 295 263 1029
3515 1 1 5 1 27 45 109 161 411 421 1395
3517 1 3 5 11 25 35 47 191 339 417 1727
3529 1 1 5 15 21 1 93 251 351 217 1767
3543 1 3 3 11 3 7 75 155 313 211 491
3547 1 3 3 5 11 9 101 161 453 913 1067
3553 1 1 3 1 15 45 127 141 163 727 1597
3559 1 3 3 7 1 33 63 73 73 341 1691
3573 1 3 5 13 15 39 53 235 77 99 949
3589 1 1 5 13 31 17 97 13 215 301 1927
3613 1 1 7 1 1 37 91 93 441 251 1131
3617 1 3 7 9 25 5 105 69 81 943 1459
3623 1 3 7 11 31 43 13 209 27 1017 501
3627 1 1 7 15 1 33 31 233 161 507 387
3635 1 3 3 5 5 53 33 177 503 627 1927
3641 1 1 7 11 7 61 119 31 457 229 1875
3655 1 1 5 15 19 5 53 201 157 885 1057
3659 1 3 7 9 1 35 51 113 249 425 1009
3669 1 3 5 7 21 53 37 155 119 345 631
3679 1 3 5 7 15 31 109 69 503 595 1879
3697 1 3 3 1 25 35 65 131 403 705 503
3707 1 3 7 7 19 33 11 153 45 633 499
3709 1 3 3 5 11 3 29 93 487 33 703
3713 1 1 3 15 21 53 107 179 387 927 1757
3731 1 1 3 7 21 45 51 147 175 317 361
3743 1 1 1 7 7 13 15 243 269 795 1965
3747 1 1 3 5 19 33 57 115 443 537 627
3771 1 3 3 9 3 39 25 61 185 717 1049
3791 1 3 7 3 7 37 107 153 7 269 1581
3805 1 1 7 3 7 41 91 41 145 489 1245
3827 1 1 5 9 7 7 105 81 403 407 283
3833 1 1 7 9 27 55 29 77 193 963 949
3851 1 1 5 3 25 51 107 63 403 917 815
3865 1 1 7 3 7 61 19 51 457 599 535
3889 1 3 7 1 23 51 105 153 239 215 1847
3895 1 1 3 5 27 23 79 49 495 45 1935
3933 1 1 1 11 11 47 55 133 495 999 1461
3947 1 1 3 15 27 51 93 17 355 763 1675
3949 1 3 1 3 1 3 79 119 499 17 995
3957 1 1 1 1 15 43 45 17 167 973 799
3971 1 1 1 3 27 49 89 29 483 913 2023
3985 1 1 3 3 5 11 75 7 41 851 611
3991 1 3 1 3 7 57 39 123 257 283 507
3995 1 3 3 11 27 23 113 229 187 299 133
4007 1 1 3 13 9 63 101 77 451 169 337
4013 1 3 7 3 3 59 45 195 229 415 409
4021 1 3 5 3 11 19 71 93 43 857 369
4045 1 3 7 9 19 33 115 19 241 703 247
4051 1 3 5 11 5 35 21 155 463 1005 1073
4069 1 3 7 3 25 15 109 83 93 69 1189
4073 1 3 5 7 5 21 93 133 135 167 903
4179 1 1 7 7 3 59 121 161 285 815 1769 3705
4201 1 3 1 1 3 47 103 171 381 609 185 373
4219 1 3 3 15 23 33 107 131 441 445 689 2059
4221 1 3 3 11 7 53 101 167 435 803 1255 3781
4249 1 1 5 11 15 59 41 19 135 835 1263 505
4305 1 1 7 11 21 49 23 219 127 961 1065 385
4331 1 3 5 15 7 47 117 217 45 731 1639 733
4359 1 1 7 11 27 57 91 87 81 35 1269 1007
4383 1 1 3 11 15 37 53 219 193 937 1899 3733
4387 1 3 5 3 13 11 27 19 199 393 965 2195
4411 1 3 1 3 5 1 37 173 413 1023 553 409
4431 1 3 1 7 15 29 123 95 255 373 1799 3841
4439 1 3 5 13 21 57 51 17 511 195 1157 1831
4449 1 1 1 15 29 19 7 73 295 519 587 3523
4459 1 1 5 13 13 35 115 191 123 535 717 1661
4485 1 3 3 5 23 21 47 251 379 921 1119 297
4531 1 3 3 9 29 53 121 201 135 193 523 2943
4569 1 1 1 7 29 45 125 9 99 867 425 601
4575 1 3 1 9 13 15 67 181 109 293 1305 3079
4621 1 3 3 9 5 35 15 209 305 87 767 2795
4663 1 3 3 11 27 57 113 123 179 643 149 523
4669 1 1 3 15 11 17 67 223 63 657 335 3309
4711 1 1 1 9 25 29 109 159 39 513 571 1761
4723 1 1 3 1 5 63 75 19 455 601 123 691
4735 1 1 1 3 21 5 45 169 377 513 1951 2565
4793 1 1 3 11 3 33 119 69 253 907 805 1449
4801 1 1 5 13 31 15 17 7 499 61 687 1867
4811 1 3 7 11 17 33 73 77 299 243 641 2345
4879 1 1 7 11 9 35 31 235 359 647 379 1161
4893 1 3 3 15 31 25 5 67 33 45 437 4067
4897 1 1 3 11 7 17 37 87 333 253 1517 2921
4921 1 1 7 15 7 15 107 189 153 769 1521 3427
4927 1 3 5 13 5 61 113 37 293 393 113 43
4941 1 1 1 15 29 43 107 31 167 147 301 1021
4977 1 1 1 13 3 1 35 93 195 181 2027 1491
5017 1 3 3 3 13 33 77 199 153 221 1699 3671
5027 1 3 5 13 7 49 123 155 495 681 819 809
5033 1 3 5 15 27 61 117 189 183 887 617 4053
5127 1 1 1 7 31 59 125 235 389 369 447 1039
5169 1 3 5 1 5 39 115 89 249 377 431 3747
5175 1 1 1 5 7 47 59 157 77 445 699 3439
5199 1 1 3 5 11 21 19 75 11 599 1575 735
5213 1 3 5 3 19 13 41 69 199 143 1761 3215
5223 1 3 5 7 19 43 25 41 41 11 1647 2783
5237 1 3 1 9 19 45 111 97 405 399 457 3219
5287 1 1 3 1 23 15 65 121 59 985 829 2259
5293 1 1 3 7 17 13 107 229 75 551 1299 2363
5331 1 1 5 5 21 57 23 199 509 139 2007 3875
5391 1 3 1 11 19 53 15 229 215 741 695 823
5405 1 3 7 1 29 3 17 163 417 559 549 319
5453 1 3 1 13 17 9 47 133 365 7 1937 1071
5523 1 3 5 7 19 37 55 163 301 249 689 2327
5573 1 3 5 13 11 23 61 205 257 377 615 1457
5591 1 3 5 1 23 37 13 75 331 495 579 3367
5597 1 1 1 9 1 23 49 129 475 543 883 2531
5611 1 3 1 5 23 59 51 35 343 695 219 369
5641 1 3 3 1 27 17 63 97 71 507 1929 613
5703 1 1 5 1 21 31 11 109 247 409 1817 2173
5717 1 1 3 15 23 9 7 209 301 23 147 1691
5721 1 1 7 5 5 19 37 229 249 277 1115 2309
5797 1 1 1 5 5 63 5 249 285 431 343 2467
5821 1 1 1 11 7 45 35 75 505 537 29 2919
5909 1 3 5 15 11 39 15 63 263 9 199 445
5913 1 3 3 3 27 63 53 171 227 63 1049 827
5955 1 1 3 13 7 11 115 183 179 937 1785 381
5957 1 3 1 11 13 15 107 81 53 295 1785 3757
6005 1 3 3 13 11 5 109 243 3 505 323 1373
6025 1 3 3 11 21 51 17 177 381 937 1263 3889
6061 1 3 5 9 27 25 85 193 143 573 1189 2995
6067 1 3 5 11 13 9 81 21 159 953 91 1751
6079 1 1 3 3 27 61 11 253 391 333 1105 635
6081 1 3 3 15 9 57 95 81 419 735 251 1141
6231 1 1 5 9 31 39 59 13 319 807 1241 2433
6237 1 3 3 5 27 13 107 141 423 937 2027 3233
6289 1 3 3 9 9 25 125 23 443 835 1245 847
6295 1 1 7 15 17 17 83 107 411 285 847 1571
6329 1 1 3 13 29 61 37 81 349 727 1453 1957
6383 1 3 7 11 31 13 59 77 273 591 1265 1533
6427 1 1 7 7 13 17 25 25 187 329 347 1473
6453 1 3 7 7 5 51 37 99 221 153 503 2583
6465 1 3 1 13 19 27 11 69 181 479 1183 3229
6501 1 3 3 13 23 21 103 147 323 909 947 315
6523 1 3 1 3 23 1 31 59 93 513 45 2271
6539 1 3 5 1 7 43 109 59 231 41 1515 2385
6577 1 3 1 5 31 57 49 223 283 1013 11 701
6589 1 1 5 1 19 53 55 31 31 299 495 693
6601 1 3 3 9 5 33 77 253 427 791 731 1019
6607 1 3 7 11 1 9 119 203 53 877 1707 3499
6631 1 1 3 7 13 39 55 159 423 113 1653 3455
6683 1 1 3 5 21 47 51 59 55 411 931 251
6699 1 3 7 3 31 25 81 115 405 239 741 455
6707 1 1 5 1 31 3 101 83 479 491 1779 2225
6761 1 3 3 3 9 37 107 161 203 503 767 3435
6795 1 3 7 9 1 27 61 119 233 39 1375 4089
6865 1 1 5 9 1 31 45 51 369 587 383 2813
6881 1 3 7 5 31 7 49 119 487 591 1627 53
6901 1 1 7 1 9 47 1 223 369 711 1603 1917
6923 1 3 5 3 21 37 111 17 483 739 1193 2775
6931 1 3 3 7 17 11 51 117 455 191 1493 3821
6943 1 1 5 9 23 39 99 181 343 485 99 1931
6999 1 3 1 7 29 49 31 71 489 527 1763 2909
7057 1 1 5 11 5 5 73 189 321 57 1191 3685
7079 1 1 5 15 13 45 125 207 371 415 315 983
7103 1 3 3 5 25 59 33 31 239 919 1859 2709
7105 1 3 5 13 27 61 23 115 61 413 1275 3559
7123 1 3 7 15 5 59 101 81 47 967 809 3189
7173 1 1 5 11 31 15 39 25 173 505 809 2677
7185 1 1 5 9 19 13 95 89 511 127 1395 2935
7191 1 1 5 5 31 45 9 57 91 303 1295 3215
7207 1 3 3 3 19 15 113 187 217 489 1285 1803
7245 1 1 3 1 13 29 57 139 255 197 537 2183
7303 1 3 1 15 11 7 53 255 467 9 757 3167
7327 1 3 3 15 21 13 9 189 359 323 49 333
7333 1 3 7 11 7 37 21 119 401 157 1659 1069
7355 1 1 5 7 17 33 115 229 149 151 2027 279
7365 1 1 5 15 5 49 77 155 383 385 1985 945
7369 1 3 7 3 7 55 85 41 357 527 1715 1619
7375 1 1 3 1 21 45 115 21 199 967 1581 3807
7411 1 1 3 7 21 39 117 191 169 73 413 3417
7431 1 1 1 13 1 31 57 195 231 321 367 1027
7459 1 3 7 3 11 29 47 161 71 419 1721 437
7491 1 1 7 3 11 9 43 65 157 1 1851 823
7505 1 1 1 5 21 15 31 101 293 299 127 1321
7515 1 1 7 1 27 1 11 229 241 705 43 1475
7541 1 3 7 1 5 15 73 183 193 55 1345 49
7557 1 3 3 3 19 3 55 21 169 663 1675 137
7561 1 1 1 13 7 21 69 67 373 965 1273 2279
7701 1 1 7 7 21 23 17 43 341 845 465 3355
7705 1 3 5 5 25 5 81 101 233 139 359 2057
7727 1 1 3 11 15 39 55 3 471 765 1143 3941
7749 1 1 7 15 9 57 81 79 215 433 333 3855
7761 1 1 5 5 19 45 83 31 209 363 701 1303
7783 1 3 7 5 1 13 55 163 435 807 287 2031
7795 1 3 3 7 3 3 17 197 39 169 489 1769
7823 1 1 3 5 29 43 87 161 289 339 1233 2353
7907 1 3 3 9 21 9 77 1 453 167 1643 2227
7953 1 1 7 1 15 7 67 33 193 241 1031 2339
7963 1 3 1 11 1 63 45 65 265 661 849 1979
7975 1 3 1 13 19 49 3 11 159 213 659 2839
8049 1 3 5 11 9 29 27 227 253 449 1403 3427
8089 1 1 3 1 7 3 77 143 277 779 1499 475
8123 1 1 1 5 11 23 87 131 393 849 193 3189
8125 1 3 5 11 3 3 89 9 449 243 1501 1739
8137 1 3 1 9 29 29 113 15 65 611 135 3687
8219 1 1 1 9 21 19 39 151 395 501 1339 959 2725
8231 1 3 7 1 7 35 45 33 119 225 1631 1695 1459
8245 1 1 1 3 25 55 37 79 167 907 1075 271 4059
8275 1 3 5 13 5 13 53 165 437 67 1705 3177 8095
8293 1 3 3 13 27 57 95 55 443 245 1945 1725 1929
8303 1 3 1 9 5 33 109 35 99 827 341 2401 2411
8331 1 1 5 9 7 33 43 39 87 799 635 3481 7159
8333 1 3 1 1 31 15 45 27 337 113 987 2065 2529
8351 1 1 5 9 5 15 105 123 479 289 1609 2177 4629
8357 1 3 5 11 31 47 97 87 385 195 1041 651 3271
8367 1 1 3 7 17 3 101 55 87 629 1687 1387 2745
8379 1 3 5 5 7 21 9 237 313 549 1107 117 6183
8381 1 1 3 9 9 5 55 201 487 851 1103 2993 4055
8387 1 1 5 9 31 19 59 7 363 381 1167 2057 5715
8393 1 3 3 15 23 63 19 227 387 827 487 1049 7471
8417 1 3 1 5 23 25 61 245 363 863 963 3583 6475
8435 1 1 5 1 5 27 81 85 275 49 235 3291 1195
8461 1 1 5 7 23 53 85 107 511 779 1265 1093 7859
8469 1 3 3 1 9 21 75 219 59 485 1739 3845 1109
8489 1 3 5 1 13 41 19 143 293 391 2023 1791 4399
8495 1 3 7 15 21 13 21 195 215 413 523 2099 2341
8507 1 1 1 3 29 51 47 57 135 575 943 1673 541
8515 1 3 5 1 9 13 113 175 447 115 657 4077 5973
8551 1 1 1 11 17 41 37 95 297 579 911 2207 2387
8555 1 3 5 3 23 11 23 231 93 667 711 1563 7961
8569 1 1 7 3 17 59 13 181 141 991 1817 457 1711
8585 1 3 3 5 31 59 81 205 245 537 1049 997 1815
8599 1 3 7 5 17 13 9 79 17 185 5 2211 6263
8605 1 3 7 13 7 53 61 145 13 285 1203 947 2933
8639 1 1 7 3 31 19 69 217 47 441 1893 673 4451
8641 1 1 1 1 25 9 23 225 385 629 603 3747 4241
8647 1 3 1 9 5 37 31 237 431 79 1521 459 2523
8653 1 3 7 3 9 43 105 179 5 225 799 1777 4893
8671 1 1 3 1 29 45 29 159 267 247 455 847 3909
8675 1 1 3 7 25 21 121 57 467 275 719 1521 7319
8689 1 3 1 3 11 35 119 123 81 979 1187 3623 4293
8699 1 1 1 7 15 25 121 235 25 487 873 1787 1977
8729 1 1 1 11 3 7 17 135 345 353 383 4011 2573
8741 1 3 7 15 27 13 97 123 65 675 951 1285 6559
8759 1 3 7 3 7 1 71 19 325 765 337 1197 2697
8765 1 3 5 1 31 37 11 71 169 283 83 3801 7083
8771 1 1 3 15 17 29 83 65 275 679 1749 4007 7749
8795 1 1 3 1 21 11 41 95 237 361 1819 2783 2383
8797 1 3 7 11 29 57 111 187 465 145 605 1987 8109
8825 1 1 3 3 19 15 55 83 357 1001 643 1517 6529
8831 1 3 1 5 29 35 73 23 77 619 1523 1725 8145
8841 1 1 5 5 19 23 7 197 449 337 717 2921 315
8855 1 3 5 9 7 63 117 97 97 813 1925 2817 1579
8859 1 1 1 11 31 7 25 235 231 133 1007 1371 1553
8883 1 1 7 5 19 7 47 171 267 243 1331 567 6033
8895 1 1 5 1 7 49 55 89 109 735 1455 3193 6239
8909 1 1 1 7 1 61 9 103 3 929 1481 2927 2957
8943 1 1 5 13 17 21 75 49 255 1019 1161 2133 1177
8951 1 3 1 3 13 15 41 247 211 409 1163 523 2635
8955 1 3 7 7 21 59 91 149 479 391 681 2311 6249
8965 1 1 5 11 27 53 21 211 197 815 719 1605 255
8999 1 1 3 3 9 33 59 3 323 1 101 1135 8105
9003 1 3 3 1 29 5 17 141 51 991 841 327 3859
9031 1 3 1 5 11 19 23 89 175 173 165 2881 1881
9045 1 1 1 15 13 51 87 39 495 611 1341 1531 7029
9049 1 1 3 11 13 55 75 185 57 61 1917 2051 5965
9071 1 1 5 5 7 53 11 217 213 933 921 3607 5175
9073 1 3 3 5 17 53 103 251 369 781 1319 3717 4439
9085 1 3 5 13 1 39 25 235 321 773 251 3111 6397
9095 1 1 7 3 31 5 25 29 325 385 1313 127 4705
9101 1 1 5 15 15 27 15 85 239 243 1633 3473 2621
9109 1 3 3 3 9 19 113 13 137 165 25 2957 7549
9123 1 3 1 3 11 21 3 97 417 183 1205 1437 247
9129 1 1 7 3 17 21 125 55 67 387 385 2323 887
9137 1 3 5 5 29 11 103 223 233 641 133 415 1297
9143 1 3 3 11 1 9 5 189 235 1007 1363 3985 889
9147 1 3 7 9 23 19 19 183 269 403 1643 3559 5189
9185 1 3 7 3 29 45 17 69 475 149 1291 2689 7625
9197 1 3 7 3 27 37 41 73 253 1001 431 1111 7887
9209 1 1 7 5 3 7 87 143 289 495 631 3011 6151
9227 1 1 1 13 5 45 17 167 23 975 801 1975 6833
9235 1 3 1 11 7 21 39 23 213 429 1301 2059 197
9247 1 3 3 15 3 57 121 133 29 711 1961 2497 189
9253 1 1 3 5 11 55 115 137 233 673 985 2849 5911
9257 1 1 7 15 29 45 1 241 329 323 925 2821 3331
9277 1 1 5 7 13 31 81 105 199 145 195 1365 5119
9297 1 3 7 11 3 55 11 31 117 343 1265 1837 2451
9303 1 1 3 7 29 57 61 179 429 591 177 1945 2159
9313 1 3 5 11 23 49 101 137 339 323 1035 1749 7737
9325 1 3 1 13 21 35 55 79 19 269 1055 2651 7083
9343 1 3 3 11 9 9 95 167 437 361 1185 4083 603
9347 1 1 1 7 31 61 77 65 489 657 691 2423 4147
9371 1 3 5 7 21 37 87 191 311 453 2013 829 2619
9373 1 1 5 9 17 47 35 101 5 813 1157 1279 7365
9397 1 1 5 3 11 35 113 199 369 721 901 1471 7801
9407 1 3 1 5 9 61 83 157 391 739 1957 2123 4341
9409 1 3 5 11 19 19 111 225 383 219 997 717 7505
9415 1 3 1 11 13 63 35 127 209 831 501 3017 3507
9419 1 3 7 9 29 7 11 163 81 563 1445 3215 6377
9443 1 3 7 11 25 3 39 195 491 45 839 4021 4899
9481 1 3 7 15 13 5 67 143 117 505 1281 3679 5695
9495 1 3 7 9 9 19 21 221 147 763 683 2211 589
9501 1 1 3 5 21 47 53 109 299 807 1153 1209 7961
9505 1 3 7 11 9 31 45 43 505 647 1127 2681 4917
9517 1 1 5 15 31 41 63 113 399 727 673 2587 5259
9529 1 1 1 13 17 53 35 99 57 243 1447 1919 2831
9555 1 3 7 11 23 51 13 9 49 449 997 3073 4407
9557 1 3 5 7 23 33 89 41 415 53 697 1113 1489
9571 1 1 3 7 1 13 29 13 255 749 77 3463 1761
9585 1 3 3 7 13 15 93 191 309 869 739 1041 3053
9591 1 3 5 13 5 19 109 211 347 839 893 2947 7735
9607 1 3 1 13 27 3 119 157 485 99 1703 3895 573
9611 1 3 7 11 1 23 123 105 31 359 275 1775 3685
9621 1 3 3 5 27 11 125 3 413 199 2043 2895 2945
9625 1 3 3 3 15 49 121 159 233 543 193 4007 321
9631 1 1 3 5 9 47 87 1 51 1011 1595 2239 6467
9647 1 3 7 9 1 33 87 137 469 749 1413 805 6817
9661 1 3 1 13 19 45 95 227 29 677 1275 3395 4451
9669 1 1 7 5 7 63 33 71 443 561 1311 3069 6943
9679 1 1 1 13 9 37 23 69 13 415 1479 1197 861
9687 1 3 3 13 27 21 13 233 105 777 345 2443 1105
9707 1 1 7 11 23 13 21 147 221 549 73 2729 6279
9731 1 1 7 7 25 27 15 45 227 39 75 1191 3563
9733 1 1 5 7 13 49 99 167 227 13 353 1047 8075
9745 1 1 3 13 31 9 27 7 461 737 1559 3243 53
9773 1 3 1 1 21 41 97 165 171 821 587 2137 2293
9791 1 3 1 11 17 41 29 187 87 599 1467 1395 5931
9803 1 1 1 9 9 49 89 205 409 453 61 1923 1257
9811 1 3 7 3 9 43 89 143 431 83 1243 1795 3599
9817 1 3 5 13 3 25 59 219 43 223 797 2651 6015
9833 1 1 5 15 7 55 65 207 213 311 1287 1269 6467
9847 1 3 7 11 21 57 31 183 351 857 911 1683 7155
9851 1 3 5 11 27 1 21 47 387 383 1593 115 3805
9863 1 3 1 1 13 23 87 173 181 619 1653 3931 6073
9875 1 1 7 5 17 43 37 61 307 621 1785 55 115
9881 1 3 7 15 25 61 123 15 237 671 1473 467 1907
9905 1 1 7 5 29 57 75 237 85 699 159 3577 4771
9911 1 1 1 11 25 19 51 1 147 31 895 2617 625
9917 1 3 7 5 29 15 115 175 395 391 1141 1827 1181
9923 1 3 5 7 17 7 11 193 89 243 561 3787 4551
9963 1 3 1 11 7 57 7 125 403 947 1261 409 8083
9973 1 1 5 13 21 63 115 233 231 921 1747 3635 2519
10003 1 1 5 11 3 27 15 91 505 591 1451 3881 2997
10025 1 1 3 11 21 9 109 153 317 533 593 3967 2797
10043 1 3 3 13 9 57 121 245 219 867 967 791 7095
10063 1 1 1 9 29 21 99 35 375 959 329 4087 7171
10071 1 1 1 9 11 17 17 97 89 135 631 3809 3253
10077 1 1 1 15 21 51 91 249 459 801 757 2353 2033
10091 1 3 5 9 23 29 77 53 399 767 1817 2171 1629
10099 1 1 3 5 29 5 43 121 17 859 1479 3785 6641
10105 1 1 3 7 7 61 45 109 371 833 91 153 4553
10115 1 1 3 11 7 55 81 123 389 139 1933 891 1789
10129 1 3 7 15 25 17 93 165 503 717 1553 1475 1627
10145 1 1 1 13 13 63 13 225 357 571 33 4073 3795
10169 1 1 3 11 1 31 107 145 407 961 501 2987 103
10183 1 1 7 1 23 63 49 193 173 281 25 2465 5927
10187 1 1 7 1 1 1 85 77 273 693 349 1239 4503
10207 1 1 5 11 7 61 9 121 25 357 1443 405 7827
10223 1 1 7 13 11 53 11 207 145 211 1703 1081 2117
10225 1 1 3 11 27 23 19 9 297 279 1481 2273 6387
10247 1 3 3 5 15 45 3 41 305 87 1815 3461 5349
10265 1 3 3 13 9 37 79 125 259 561 1087 4091 793
10271 1 3 5 7 31 55 7 145 347 929 589 2783 5905
10275 1 1 7 15 3 25 1 181 13 243 653 2235 7445
10289 1 3 5 5 17 53 65 7 33 583 1363 1313 2319
10299 1 3 3 7 27 47 97 201 187 321 63 1515 7917
10301 1 1 3 5 23 9 3 165 61 19 1789 3783 3037
10309 1 3 1 13 15 43 125 191 67 273 1551 2227 5253
10343 1 1 1 13 25 53 107 33 299 249 1475 2233 907
10357 1 3 5 1 23 37 85 17 207 643 665 2933 5199
10373 1 1 7 7 25 57 59 41 15 751 751 1749 7053
10411 1 3 3 1 13 25 127 93 281 613 875 2223 6345
10413 1 1 5 3 29 55 79 249 43 317 533 995 1991
10431 1 3 3 15 17 49 79 31 193 233 1437 2615 819
10445 1 1 5 15 25 3 123 145 377 9 455 1191 3953
10453 1 3 5 3 15 19 41 231 81 393 3 19 2409
10463 1 1 3 1 27 43 113 179 7 853 947 2731 297
10467 1 1 1 11 29 39 53 191 443 689 529 3329 7431
10473 1 3 7 5 3 29 19 67 441 113 949 2769 4169
10491 1 3 5 11 11 55 85 169 215 815 803 2345 3967
10505 1 1 7 9 5 45 111 5 419 375 303 1725 4489
10511 1 3 5 15 29 43 79 19 23 417 381 541 4923
10513 1 1 3 15 3 31 117 39 117 305 1227 1223 143
10523 1 1 5 9 5 47 87 239 181 353 1561 3313 1921
10539 1 3 3 1 3 15 53 221 441 987 1997 2529 8059
10549 1 1 7 11 15 57 111 139 137 883 1881 2823 5661
10559 1 3 5 5 21 11 5 13 27 973 587 1331 1373
10561 1 1 7 11 29 51 93 29 217 221 55 2477 1979
10571 1 3 3 13 3 11 49 75 379 371 1441 793 7633
10581 1 1 1 13 19 45 89 249 91 649 1695 915 5619
10615 1 3 1 7 7 29 1 77 313 895 519 771 295
10621 1 3 1 15 5 3 1 57 331 109 485 2853 6831
10625 1 1 1 15 17 3 35 99 245 971 839 2509 2803
10643 1 3 3 3 9 37 57 251 325 317 529 1313 6379
10655 1 1 1 15 25 59 1 119 95 15 795 2375 6463
10671 1 3 1 5 1 49 117 21 47 179 863 85 1669
10679 1 3 7 3 9 37 19 221 455 973 571 1427 817
10685 1 1 1 15 17 9 67 213 127 887 1299 2913 7451
10691 1 3 1 13 27 27 41 43 171 623 691 391 4885
10711 1 3 1 13 17 17 123 239 143 227 1151 519 6543
10739 1 3 7 5 7 63 97 39 101 555 1057 381 7891
10741 1 3 5 1 3 27 85 129 161 875 1945 3541 695
10755 1 3 3 5 21 59 25 183 35 25 987 1459 181
10767 1 3 5 13 1 15 127 237 349 337 1491 2383 7811
10781 1 3 5 5 31 5 109 51 409 733 1395 3207 6049
10785 1 1 5 7 13 35 113 25 263 389 299 2521 1783
10803 1 3 7 11 15 47 97 73 55 75 113 2695 1023
10805 1 3 1 1 3 13 69 211 289 483 1335 787 677
10829 1 1 3 3 17 7 37 77 505 137 1113 345 2975
10857 1 1 1 13 3 11 95 199 453 109 479 3725 239
10863 1 1 7 15 19 53 3 145 359 863 347 3833 3043
10865 1 1 7 15 25 63 127 129 125 195 155 2211 8153
10875 1 1 7 13 9 49 121 115 73 119 1851 727 47
10877 1 3 3 13 13 11 71 7 45 591 133 2407 5563
10917 1 1 1 13 23 29 87 89 501 71 1759 1119 687
10921 1 1 7 7 13 7 13 183 53 951 1877 3991 6771
10929 1 3 7 11 7 1 27 47 61 21 919 961 1091
10949 1 3 5 5 1 27 1 5 63 157 1297 1049 5893
10967 1 3 7 9 19 33 17 133 425 797 1721 153 119
10971 1 3 3 7 13 37 1 215 509 1003 61 2353 7511
10987 1 1 7 1 29 19 31 79 199 555 1209 1603 6089
10995 1 3 1 1 5 31 111 127 333 429 1863 3925 5411
11009 1 1 7 5 5 5 123 191 47 993 269 4051 2111
11029 1 1 5 15 1 9 87 5 47 463 865 1813 7357
11043 1 3 1 3 23 63 123 83 511 777 63 1285 4537
11045 1 3 3 7 27 25 31 65 441 529 1815 1893 323
11055 1 3 7 5 11 19 7 5 397 811 755 2883 4217
11063 1 3 1 13 9 21 13 7 271 539 1769 3243 5325
11075 1 1 7 1 31 13 47 131 181 457 1559 2663 6653
11081 1 3 3 7 29 55 25 203 419 91 437 1159 5691
11117 1 1 3 13 29 19 71 217 337 329 501 939 2205
11135 1 1 3 1 1 27 17 201 97 285 1269 4043 2207
11141 1 1 1 1 3 41 13 199 141 129 1515 3129 5969
11159 1 3 3 9 3 17 119 41 271 933 877 701 2197
11163 1 1 1 7 15 47 3 195 115 821 725 843 6071
11181 1 3 5 15 17 33 85 65 297 571 1123 2743 5727
11187 1 1 5 11 27 15 37 235 415 293 1439 2739 4171
11225 1 3 7 7 1 55 71 35 307 11 401 1881 933
11237 1 3 1 11 21 37 3 177 119 339 559 3991 3437
11261 1 3 3 9 17 17 97 119 301 169 157 3267 2261
11279 1 3 3 9 29 3 111 101 355 869 375 2609 7377
11297 1 3 5 9 7 21 123 99 343 693 1927 1605 4923
11307 1 1 3 5 13 31 99 17 75 385 1539 1553 7077
11309 1 3 3 5 31 35 107 11 407 1019 1317 3593 7203
11327 1 3 3 13 17 33 99 245 401 957 157 1949 1571
11329 1 3 1 11 27 15 11 109 429 307 1911 2701 861
11341 1 1 5 13 13 35 55 255 311 957 1803 2673 5195
11377 1 1 1 11 19 3 89 37 211 783 1355 3567 7135
11403 1 1 5 5 21 49 79 17 509 331 183 3831 855
11405 1 3 7 5 29 19 85 109 105 523 845 3385 7477
11413 1 1 1 7 25 17 125 131 53 757 253 2989 2939
11427 1 3 3 9 19 23 105 39 351 677 211 401 8103
11439 1 3 5 1 5 11 17 3 405 469 1569 2865 3133
11453 1 1 3 13 15 5 117 179 139 145 477 1137 2537
11461 1 1 7 9 5 21 9 93 211 963 1207 3343 4911
11473 1 1 1 9 13 43 17 53 81 793 1571 2523 3683
11479 1 3 3 13 25 21 5 59 489 987 1941 171 6009
11489 1 3 3 7 1 39 89 171 403 467 1767 3423 2791
11495 1 1 3 9 19 49 91 125 163 1013 89 2849 6785
11499 1 1 5 9 9 11 15 241 43 297 1719 1541 1821
11533 1 3 7 15 29 23 103 239 191 33 1043 3649 6579
11545 1 3 3 9 21 51 123 55 223 645 1463 4021 5891
11561 1 1 5 7 3 41 27 235 391 303 2021 3187 7607
11567 1 1 1 9 5 49 49 29 377 251 1887 1017 1301
11575 1 1 3 3 13 41 27 47 223 23 517 3227 6731
11579 1 1 7 1 31 25 47 9 511 623 2047 1263 1511
11589 1 1 3 15 15 23 53 1 261 595 85 241 7047
11611 1 3 3 11 17 5 81 73 149 781 2035 3163 4247
11623 1 3 7 7 29 59 49 79 397 901 1105 2191 6277
11637 1 3 3 11 13 27 25 173 107 73 1265 585 5251
11657 1 1 7 15 29 23 73 229 235 887 1469 4073 2591
11663 1 1 3 9 17 15 83 173 207 879 1701 1509 11
11687 1 1 3 5 5 37 65 161 39 421 1153 2007 5355
11691 1 1 7 11 23 37 5 11 9 499 17 157 5747
11701 1 3 7 13 25 9 49 7 39 945 1349 1759 1441
11747 1 1 5 3 21 15 113 81 265 837 333 3625 6133
11761 1 3 1 11 13 27 73 109 297 327 299 3253 6957
11773 1 1 3 13 19 39 123 73 65 5 1061 2187 5055
11783 1 1 3 1 11 31 21 115 453 857 711 495 549
11795 1 3 7 7 15 29 79 103 47 713 1735 3121 6321
11797 1 1 5 5 29 9 97 33 471 705 329 1501 1349
11817 1 3 3 1 21 9 111 209 71 47 491 2143 1797
11849 1 3 3 3 11 39 21 135 445 259 607 3811 5449
11855 1 1 7 9 11 25 113 251 395 317 317 91 1979
11867 1 3 1 9 3 21 103 133 389 943 1235 1749 7063
11869 1 1 3 7 1 11 5 15 497 477 479 3079 6969
11873 1 1 3 3 15 39 105 131 475 465 181 865 3813
11883 1 1 7 9 19 63 123 131 415 525 457 2471 3135
11919 1 3 7 15 25 35 123 45 341 805 485 4049 7065
11921 1 1 1 5 29 9 47 227 51 867 1873 1593 2271
11927 1 1 7 15 31 9 71 117 285 711 837 1435 6275
11933 1 3 1 1 5 19 79 25 301 415 1871 645 3251
11947 1 3 1 3 17 51 99 185 447 43 523 219 429
11955 1 3 1 13 29 13 51 93 7 995 757 3017 6865
11961 1 1 3 15 7 25 75 17 155 981 1231 1229 1995
11999 1 3 5 3 27 45 71 73 225 763 377 1139 2863
12027 1 1 3 1 1 39 69 113 29 371 1051 793 3749
12029 1 1 3 13 23 61 27 183 307 431 1345 2757 4031
12037 1 3 7 5 5 59 117 197 303 721 877 723 1601
12041 1 3 5 1 27 33 99 237 485 711 665 3077 5105
12049 1 1 3 1 13 9 103 201 23 951 2029 165 2093
12055 1 3 5 13 5 29 55 85 221 677 611 3613 4567
12095 1 1 1 1 7 61 9 233 261 561 953 4023 2443
12097 1 3 3 13 1 17 103 71 223 213 833 1747 6999
12107 1 3 5 15 25 53 57 187 25 695 1207 4089 2877
12109 1 1 7 1 7 31 87 129 493 519 1555 1155 4637
12121 1 1 1 15 21 17 23 29 19 255 927 1791 3093
12127 1 1 3 9 17 33 95 129 175 461 287 2633 2325
12133 1 3 5 7 23 19 63 209 249 583 1373 2039 2225
12137 1 3 3 5 5 19 79 241 459 355 1455 3313 3639
12181 1 1 7 9 21 41 97 119 129 769 1541 3495 7741
12197 1 1 7 11 9 29 35 255 141 937 1763 41 1393
12207 1 3 7 1 13 51 61 157 177 847 1829 3539 285
12209 1 1 1 15 21 13 9 55 397 19 1495 1255 7235
12239 1 1 7 7 25 37 53 237 319 197 269 1205 1485
12253 1 1 5 15 23 17 35 247 323 807 233 3681 4407
12263 1 1 3 7 9 59 85 105 493 763 1639 391 1451
12269 1 3 3 9 15 33 5 253 129 625 1527 2793 6057
12277 1 3 1 1 7 47 21 161 235 83 397 3563 5953
12287 1 3 7 11 3 41 25 117 375 779 1297 3715 8117
12295 1 1 3 7 31 19 103 173 475 189 2035 2921 1107
12309 1 1 7 3 25 7 93 255 307 113 1893 2233 6919
12313 1 3 5 15 9 57 79 143 165 5 1389 193 693
12335 1 3 5 1 29 45 91 49 189 461 439 1283 7835
12361 1 1 3 13 11 61 41 231 373 695 395 915 5393
12367 1 3 7 11 5 51 67 53 483 95 1943 247 5653
12391 1 3 7 5 5 57 45 235 137 793 1069 1661 1557
12409 1 3 5 3 25 55 103 177 81 861 1151 143 7655
12415 1 1 3 1 21 41 67 131 253 431 1269 3181 3429
12433 1 3 1 1 21 7 77 221 257 663 71 2949 2481
12449 1 3 5 3 3 23 45 107 299 739 1013 3 3165
12469 1 1 5 1 3 37 109 37 243 983 1221 1691 3869
12479 1 1 5 5 31 7 5 193 397 867 1495 3435 7441
12481 1 1 1 1 17 59 97 233 389 597 1013 1631 483
12499 1 1 1 11 7 41 107 53 111 125 1513 1921 7647
12505 1 3 3 3 31 29 117 3 365 971 1139 2123 5913
12517 1 1 1 13 23 3 1 167 475 639 1811 3841 3081
12527 1 1 5 3 5 47 65 123 275 783 95 119 7591
12549 1 3 1 15 13 33 93 237 467 431 705 4013 4035
12559 1 3 5 1 19 7 101 231 155 737 1381 3343 2051
12597 1 1 5 9 15 49 45 163 433 765 2031 201 2589
12615 1 3 7 9 19 41 31 89 93 623 105 745 4409
12621 1 1 5 1 11 45 127 85 389 439 829 477 7965
12639 1 3 3 15 13 41 1 207 435 585 311 1725 2737
12643 1 3 3 3 13 49 21 31 197 799 1411 2959 7133
12657 1 3 1 3 7 43 9 141 133 579 1059 93 957
12667 1 3 7 1 15 51 23 213 381 851 699 2261 3419
12707 1 3 5 9 25 35 67 141 35 409 1423 365 1645
12713 1 3 3 11 15 33 27 181 93 87 1761 3511 1353
12727 1 3 5 3 25 63 111 137 321 819 705 1547 7271
12741 1 3 1 1 5 57 99 59 411 757 1371 3953 3695
12745 1 3 5 11 11 21 25 147 239 455 709 953 7175
12763 1 3 3 15 5 53 91 205 341 63 723 1565 7135
12769 1 1 7 15 11 21 99 79 63 593 2007 3629 5271
12779 1 3 3 1 9 21 45 175 453 435 1855 2649 6959
12781 1 1 3 15 15 33 121 121 251 431 1127 3305 4199
12787 1 1 1 9 31 15 71 29 345 391 1159 2809 345
12799 1 3 7 1 23 29 95 151 327 727 647 1623 2971
12809 1 1 7 7 9 29 79 91 127 909 1293 1315 5315
12815 1 1 5 11 13 37 89 73 149 477 1909 3343 525
12829 1 3 5 7 5 59 55 255 223 459 2027 237 4205
12839 1 1 1 7 27 11 95 65 325 835 907 3801 3787
12857 1 1 1 11 27 33 99 175 51 913 331 1851 4133
12875 1 3 5 5 13 37 31 99 273 409 1827 3845 5491
12883 1 1 3 7 23 19 107 85 283 523 509 451 421
12889 1 3 5 7 13 9 51 81 87 619 61 2803 5271
12901 1 1 1 15 9 45 35 219 401 271 953 649 6847
12929 1 1 7 11 9 45 17 219 169 837 1483 1605 2901
12947 1 1 7 7 21 43 37 33 291 359 71 2899 7037
12953 1 3 3 13 31 53 37 15 149 949 551 3445 5455
12959 1 3 1 5 19 45 81 223 193 439 2047 3879 789
12969 1 1 7 3 11 63 35 61 255 563 459 2991 3359
12983 1 1 5 9 13 49 47 185 239 221 1533 3635 2045
12987 1 3 7 3 25 37 127 223 51 357 483 3837 6873
12995 1 1 7 9 31 37 113 31 387 833 1243 1543 5535
13015 1 3 1 9 23 59 119 221 73 185 2007 2885 2563
13019 1 1 1 13 7 33 53 179 67 185 1541 1807 4659
13031 1 3 1 11 31 37 23 215 269 357 207 645 4219
13063 1 3 3 13 19 27 107 55 91 71 1695 1815 89
13077 1 1 3 15 3 19 35 247 49 529 1523 3317 6151
13103 1 1 7 7 23 25 107 139 483 503 1277 243 7879
13137 1 3 3 13 3 15 11 197 135 839 985 275 5527
13149 1 3 5 3 25 47 95 21 113 307 1001 3065 295
13173 1 1 3 9 19 19 99 213 363 449 735 2851 2521
13207 1 1 3 9 5 49 63 61 157 857 497 2801 6987
13211 1 1 1 9 1 41 109 119 499 939 867 3675 8023
13227 1 3 1 1 13 33 109 123 289 3 1271 2773 4265
13241 1 3 1 11 9 57 83 221 95 43 1189 457 7133
13249 1 1 7 3 11 49 33 219 229 289 685 3359 4495
13255 1 3 1 3 19 43 67 193 41 771 407 81 3891
13269 1 1 7 11 5 29 51 175 297 539 1 2245 6439
13283 1 3 7 15 21 33 117 183 511 489 1283 3281 5979
13285 1 3 7 5 9 3 125 147 359 549 369 3049 2405
13303 1 3 5 7 19 5 65 97 483 377 1523 1457 2995
13307 1 1 5 1 11 21 41 113 277 131 1475 1043 2367
13321 1 3 3 1 15 17 101 69 443 865 817 1421 5231
13339 1 1 3 3 3 55 95 99 75 195 1929 3931 5855
13351 1 3 1 3 19 23 93 213 241 551 1307 585 7729
13377 1 3 1 11 23 15 53 249 467 519 95 741 409
13389 1 1 1 15 29 37 43 203 233 877 77 1933 2729
13407 1 3 7 11 27 39 43 161 255 15 1463 833 495
13417 1 1 7 11 3 53 81 67 375 823 1903 3061 395
13431 1 1 1 1 15 37 93 233 247 501 1321 3275 5409
13435 1 3 3 7 7 11 5 105 139 983 1239 531 3881
13447 1 1 5 3 19 49 107 227 361 101 355 2649 7383
13459 1 1 7 5 25 41 101 121 209 293 1937 2259 5557
13465 1 1 3 7 7 1 9 13 463 1019 995 3159 107
13477 1 3 5 11 5 35 127 97 261 789 807 807 6257
13501 1 1 7 5 11 13 45 91 417 101 1973 3645 2107
13513 1 1 3 7 5 63 57 49 203 157 115 1393 8117
13531 1 3 5 5 3 43 15 155 127 489 1165 3701 4867
13543 1 1 7 7 29 29 69 215 415 367 371 1901 6075
13561 1 1 1 3 11 33 89 149 433 705 1437 1597 505
13581 1 3 5 1 13 37 19 119 5 581 2037 1633 2099
13599 1 3 7 13 5 49 103 245 215 515 133 2007 1933
13605 1 3 1 9 1 3 25 197 253 387 1683 2267 221
13617 1 3 5 15 21 9 73 201 405 999 437 3877 6045
13623 1 1 3 1 31 55 25 83 421 395 1807 2129 7797
13637 1 1 3 1 23 21 121 183 125 347 143 3685 4317
13647 1 3 3 3 17 45 17 223 267 795 1815 1309 155
13661 1 1 1 15 17 59 5 133 15 715 1503 153 2887
13677 1 1 1 1 27 13 119 77 243 995 1851 3719 4695
13683 1 3 1 5 31 49 43 165 49 609 1265 1141 505
13695 1 1 7 13 11 63 21 253 229 585 1543 3719 4141
13725 1 3 7 11 23 27 17 131 295 895 1493 1411 3247
13729 1 1 5 9 29 7 97 15 113 445 859 1483 1121
13753 1 3 1 9 13 49 99 107 323 201 681 3071 5281
13773 1 1 1 15 9 19 61 161 7 87 587 2199 2811
13781 1 3 3 15 15 19 95 45 299 829 981 3479 487
13785 1 1 1 9 3 37 7 19 227 13 397 513 1257
13795 1 1 5 15 15 13 17 111 135 929 1145 811 1801
13801 1 3 1 3 27 57 31 19 279 103 693 631 3409
13807 1 1 1 1 15 13 67 83 23 799 1735 2063 3363
13825 1 3 3 7 3 1 61 31 41 533 2025 4067 6963
13835 1 1 5 7 17 27 81 79 107 205 29 97 4883
13855 1 1 1 5 19 49 91 201 283 949 651 3819 5073
13861 1 1 7 9 11 13 73 197 37 219 1931 3369 6017
13871 1 1 7 15 11 7 75 205 7 819 399 661 6487
13883 1 3 3 3 27 37 95 41 307 165 1077 3485 563
13897 1 3 5 3 21 49 57 179 109 627 1789 431 2941
13905 1 1 7 5 11 19 43 137 149 679 1543 245 1381
13915 1 3 5 5 15 3 69 81 135 159 1363 3401 6355
13939 1 3 5 1 9 61 49 53 319 25 1647 1297 615
13941 1 3 5 11 31 43 9 101 71 919 335 3147 5823
13969 1 3 1 1 15 5 29 109 511 945 867 3677 6915
13979 1 3 3 15 17 49 91 111 215 29 1879 97 2505
13981 1 3 1 13 19 61 11 111 163 777 533 1113 5339
13997 1 1 7 9 17 55 117 91 455 289 557 913 4455
14027 1 3 1 7 25 19 123 37 1 277 717 2965 4469
14035 1 3 7 3 19 23 87 235 209 457 2041 2893 1805
14037 1 3 3 5 5 43 23 61 351 791 59 2009 2909
14051 1 1 3 7 5 1 27 231 385 257 1261 2701 1807
14063 1 3 1 1 27 19 87 253 131 685 1743 3983 2651
14085 1 3 7 11 21 17 11 81 191 641 1821 3005 7251
14095 1 3 3 5 15 31 41 213 55 931 1953 49 6037
14107 1 1 7 15 7 27 65 223 113 79 1875 911 5445
14113 1 3 7 7 23 55 51 167 495 25 1585 3447 799
14125 1 1 3 7 27 15 95 193 337 415 975 3085 967
14137 1 1 7 15 19 7 93 41 433 551 401 3169 3971
14145 1 1 7 11 13 15 53 69 433 59 1117 3359 6231
14151 1 1 7 3 23 5 115 201 225 109 1903 3897 6265
14163 1 1 1 11 17 1 39 143 361 659 1105 23 4923
14193 1 1 1 9 27 57 85 227 261 119 1881 3965 6999
14199 1 3 7 7 15 7 107 17 315 49 1591 905 7789
14219 1 3 1 7 29 3 47 237 157 769 839 3199 3195
14229 1 1 3 15 25 39 63 15 111 857 881 1505 7671
14233 1 1 7 1 3 35 41 215 99 895 1025 1483 4707
14243 1 3 5 1 1 31 25 247 113 841 397 1825 6969
14277 1 1 3 5 19 41 49 243 225 973 241 175 1041
14287 1 1 1 7 15 15 105 141 83 75 1675 3523 5219
14289 1 1 7 5 13 27 47 199 445 841 959 1157 2209
14295 1 3 5 15 23 31 31 81 85 33 785 2639 7799
14301 1 1 5 13 21 3 47 99 235 943 1731 2467 7891
14305 1 1 1 3 17 53 85 219 73 131 1339 875 1191
14323 1 1 5 7 17 63 113 7 185 557 749 3563 4973
14339 1 3 3 15 15 21 43 111 155 689 345 423 3597
14341 1 1 5 1 15 29 93 5 361 713 695 3937 425
14359 1 3 7 7 13 41 115 175 315 937 123 2841 4457
14365 1 1 3 11 25 5 103 53 423 811 657 399 7257
14375 1 1 1 1 1 13 101 211 383 325 97 1703 4429
14387 1 3 7 9 31 45 83 157 509 701 841 1105 3643
14411 1 1 1 7 1 9 69 17 129 281 1161 2945 7693
14425 1 3 7 1 11 29 51 143 77 433 1723 2317 5641
14441 1 1 1 1 21 43 13 67 177 505 1629 1267 4885
14449 1 1 3 11 27 63 111 47 233 781 453 1679 3209
14499 1 1 3 13 29 27 119 141 493 971 461 1159 633
14513 1 1 3 15 23 5 79 215 163 149 1805 2399 61
14523 1 3 5 13 19 5 1 39 409 561 709 829 1357
14537 1 3 3 13 19 43 9 177 449 447 73 2107 5669
14543 1 3 5 1 23 13 63 109 203 593 829 4017 6881
14561 1 1 5 7 3 9 53 175 391 169 1283 3793 4451
14579 1 1 5 7 29 43 9 5 209 77 927 2941 8145
14585 1 3 5 15 17 49 5 143 131 771 1685 925 2175
14593 1 1 3 11 27 27 27 159 161 1015 1587 4049 1983
14599 1 3 1 3 23 57 119 67 481 577 389 3319 5325
14603 1 3 5 1 19 39 87 61 329 657 1773 31 1707
14611 1 1 3 1 5 25 15 241 131 815 1751 3029 8039
14641 1 3 3 13 27 13 77 87 437 57 621 1031 7891
14671 1 3 1 13 23 51 117 37 331 745 605 3179 4713
14695 1 1 5 5 19 17 99 167 87 721 737 789 2165
14701 1 3 5 13 1 51 119 211 165 299 1327 3053 3343
14723 1 1 5 15 29 45 17 129 67 345 1553 2705 7369
14725 1 1 1 9 23 7 13 209 7 407 317 3077 7287
14743 1 1 1 5 9 59 89 3 487 451 505 2499 7563
14753 1 3 1 7 21 1 21 203 101 417 1389 2751 1397
14759 1 3 7 13 7 31 3 247 349 485 1259 549 6321
14765 1 1 7 7 27 33 107 197 293 729 1753 2571 103
14795 1 3 5 9 25 35 5 253 137 213 2041 3387 1809
14797 1 1 7 13 15 35 67 83 295 175 839 2831 839
14803 1 3 3 11 3 17 55 141 247 991 117 3799 1221
14831 1 1 5 1 11 37 87 233 457 653 899 2933 3105
14839 1 1 3 15 3 31 67 167 437 9 651 1109 1139
14845 1 1 3 1 7 63 67 17 11 883 1855 1941 4751
14855 1 3 7 9 19 33 113 117 495 39 1795 2561 5519
14889 1 1 7 5 1 3 103 37 201 223 1101 877 6483
14895 1 1 5 9 29 49 51 33 439 917 861 1321 2135
14909 1 1 3 3 1 5 17 93 217 619 613 1357 6095
14929 1 3 1 11 3 21 5 41 15 175 843 2937 6849
14941 1 3 3 7 9 57 55 127 79 287 445 2205 7989
14945 1 1 7 13 23 17 93 129 157 135 1747 1813 4183
14951 1 1 1 5 31 59 99 33 425 329 887 367 1761
14963 1 1 7 9 17 53 77 139 435 387 49 3649 1773
14965 1 3 3 15 21 57 45 161 331 719 273 3479 4173
14985 1 1 3 9 3 3 105 201 373 877 919 1263 6649
15033 1 3 1 15 13 43 13 99 73 163 353 3569 5601
15039 1 3 7 3 5 9 69 177 449 47 781 1125 4245
15053 1 1 1 5 3 45 1 123 409 903 205 2057 7637
15059 1 3 5 9 19 47 87 135 481 799 101 3409 2241
15061 1 3 1 13 3 25 15 27 181 967 669 2577 7249
15071 1 1 7 3 31 5 103 53 1 911 1209 3697 6685
15077 1 1 3 1 5 5 49 135 281 747 761 2973 7963
15081 1 3 3 5 19 61 125 199 299 515 1365 369 7027
15099 1 3 1 7 5 41 63 229 283 571 147 447 657
15121 1 3 1 11 5 15 55 7 259 61 27 1429 5631
15147 1 1 5 1 3 53 51 253 155 553 1293 3735 6567
15149 1 3 5 9 5 41 21 159 101 785 1981 3799 7693
15157 1 3 7 7 9 3 95 105 129 213 1215 1027 5699
15167 1 1 3 3 29 13 9 253 449 321 341 2879 171
15187 1 3 7 11 21 11 75 35 43 965 675 2217 7175
15193 1 1 5 15 31 5 29 137 311 751 47 1367 5921
15203 1 1 3 15 17 1 45 69 55 649 835 569 7615
15205 1 3 1 13 31 7 23 15 391 145 1845 1825 1403
15215 1 1 3 15 5 9 79 77 105 399 1933 2503 4781
15217 1 3 1 3 17 47 19 13 107 475 759 2933 3761
15223 1 1 7 11 3 7 121 209 397 877 293 847 7039
15243 1 1 1 15 29 45 5 109 335 461 143 931 4045
15257 1 3 1 7 11 57 73 89 201 173 803 3953 5205
15269 1 1 5 11 11 33 37 29 263 1019 657 1453 7807
15273 1 3 3 13 31 25 37 47 261 607 1703 2603 417
15287 1 1 1 1 31 61 45 115 275 239 1989 1897 4329
15291 1 3 5 3 31 3 11 173 335 579 1193 2219 7875
15313 1 1 7 9 29 45 13 67 399 177 1293 3865 2225
15335 1 1 7 11 11 51 121 227 469 905 929 2635 4165
15347 1 3 7 9 13 39 55 167 23 147 1603 2083 4645
15359 1 1 3 15 27 53 11 155 157 629 259 3009 4605
15373 1 3 1 7 15 47 51 1 259 603 887 2833 6581
15379 1 3 5 3 1 47 91 43 361 571 29 1453 4269
15381 1 1 3 9 11 51 55 23 415 277 1423 3475 1527
15391 1 1 3 11 29 49 101 75 299 709 805 4037 4389
15395 1 1 7 3 23 1 37 51 379 771 1301 3717 6673
15397 1 1 5 3 23 11 125 177 375 665 951 1577 2603
15419 1 1 1 1 1 5 71 255 21 459 467 2083 5415
15439 1 1 5 13 23 29 109 157 363 971 549 647 1177
15453 1 1 3 9 7 15 101 3 365 213 745 1155 6099
15469 1 3 5 15 15 19 47 179 303 521 1279 219 2415
15491 1 3 3 13 27 11 83 165 369 989 261 3933 4809
15503 1 1 3 11 31 59 1 185 53 703 1471 2935 1107
15517 1 3 3 7 25 3 81 27 93 521 433 2859 5861
15527 1 3 3 11 29 15 49 167 315 927 543 3473 4307
15531 1 3 1 3 29 33 53 15 183 691 703 1311 3393
15545 1 3 5 13 23 49 3 11 1 357 1407 415 7211
15559 1 3 7 15 1 25 91 113 323 371 189 925 1181
15593 1 3 3 3 17 59 119 199 115 223 877 2193 193
15611 1 1 1 5 5 35 31 59 437 411 37 2405 3797
15613 1 3 1 13 9 37 1 241 59 157 1785 1223 563
15619 1 3 5 13 3 21 25 95 15 745 85 701 5361
15639 1 3 7 1 31 33 111 195 35 913 2013 2951 6611
15643 1 3 5 1 19 3 75 119 111 409 951 1457 4957
15649 1 3 1 15 19 59 3 155 237 657 1967 3323 6235
15661 1 1 5 1 3 19 45 105 377 881 167 2255 4483
15667 1 1 7 7 13 13 99 89 201 279 161 2483 6001
15669 1 1 7 3 13 17 97 129 137 377 1519 183 3725
15681 1 1 7 9 9 5 45 135 115 181 1685 3505 4387
15693 1 1 1 1 19 35 69 113 305 419 949 2969 247
15717 1 1 5 13 23 61 13 139 501 811 67 1501 6493
15721 1 1 3 13 15 41 27 217 293 13 145 2631 6991
15741 1 3 3 13 15 37 71 123 285 49 627 1283 5993
15745 1 3 3 11 9 25 11 1 203 353 1347 1999 2799
15765 1 3 5 1 7 49 101 231 499 63 1977 2207 7829
15793 1 1 7 1 17 15 115 139 381 943 623 4037 2971
15799 1 1 3 5 13 55 23 87 139 795 1669 1375 1185
15811 1 3 3 5 5 45 97 253 241 333 645 555 7867
15825 1 3 5 1 1 1 89 27 407 509 1433 609 2355
15835 1 3 7 1 27 29 5 157 495 811 1293 1143 827
15847 1 1 3 3 25 49 127 111 191 3 845 1383 2521
15851 1 1 5 7 5 51 101 155 237 461 831 3091 3851
15865 1 3 7 1 29 35 105 91 285 705 131 395 6011
15877 1 3 5 3 13 21 83 173 221 827 1775 1931 6727
15881 1 1 3 5 3 25 95 115 205 569 1447 933 6425
15887 1 1 7 9 31 3 17 175 145 447 1321 1069 6527
15899 1 1 3 3 23 1 79 51 421 419 873 3939 1801
15915 1 1 5 1 3 39 15 85 169 669 919 397 5579
15935 1 3 5 1 21 61 87 217 251 619 1091 4009 229
15937 1 1 1 11 23 55 85 121 363 867 315 447 3373
15955 1 3 3 13 29 19 89 85 137 469 1873 2765 3975
15973 1 3 7 13 19 63 61 77 67 361 11 1787 4703
15977 1 1 3 11 7 15 127 105 179 857 1671 3647 3389
16011 1 1 1 7 19 21 99 161 499 519 1287 2973 479
16035 1 1 3 13 29 51 95 251 55 519 1955 2881 5951
16061 1 1 3 11 23 63 121 237 175 311 701 1539 2383
16069 1 1 7 5 5 45 73 97 5 153 715 2037 3353
16087 1 1 1 3 13 7 67 173 425 843 1497 2729 5193
16093 1 1 7 1 23 3 119 11 77 141 1905 2269 4269
16097 1 1 7 15 1 23 79 251 439 603 405 2449 6383
16121 1 3 7 11 29 27 47 255 47 661 1967 1007 3689
16141 1 3 7 5 19 39 35 115 417 373 291 329 603
16153 1 3 1 9 11 33 27 193 207 423 1311 1369 7307
16159 1 1 3 11 9 29 83 17 497 493 329 3141 5935
16165 1 3 1 5 31 51 29 171 51 493 1621 3501 4091
16183 1 1 5 9 21 43 105 207 245 363 1191 699 1139
16189 1 1 3 11 19 5 81 119 247 169 1337 45 6565
16195 1 3 1 11 3 51 3 101 159 11 253 299 5043
16197 1 3 1 5 11 53 85 39 57 645 2007 1039 3627
16201 1 3 5 3 17 61 97 165 415 357 283 601 5505
16209 1 3 7 3 9 51 49 85 3 227 137 309 243
16215 1 1 5 3 11 59 11 131 409 703 455 123 6727
16225 1 3 7 9 25 49 21 171 287 379 667 313 713
16259 1 1 3 9 7 35 47 3 367 581 1627 1665 3905
16265 1 3 1 1 29 57 35 55 255 653 823 2197 6179
16273 1 3 7 15 17 15 117 83 359 163 115 2999 5373
16299 1 1 5 3 21 61 35 97 71 687 207 2917 1049
16309 1 1 1 15 13 15 125 81 263 661 417 3243 1669
16355 1 1 7 3 3 19 111 193 443 339 659 1211 1557
16375 1 3 1 3 27 3 3 173 391 213 803 3281 3207
16381 1 1 5 15 19 1 7 211 157 603 403 1387 1583
16427 1 3 5 13 17 53 125 13 339 723 521 413 5801 10451
16441 1 1 3 13 29 9 99 77 141 609 1533 983 2039 51
16467 1 1 3 11 21 55 5 51 423 309 525 3715 3025 15055
16479 1 1 3 7 9 21 77 171 239 341 1653 1093 2273 10723
16507 1 1 1 15 31 15 23 35 317 869 1917 1415 4313 3687
16553 1 1 1 5 21 25 99 167 439 453 473 431 6665 4989
16559 1 1 7 9 31 47 81 83 345 43 1363 1885 3155 3185
16571 1 3 7 1 31 17 61 185 341 129 547 717 2071 9991
16573 1 3 1 13 23 61 77 217 455 77 1263 1601 3501 14953
16591 1 1 7 7 19 19 1 229 431 943 1069 1949 1289 15729
16619 1 1 3 5 1 35 97 251 487 459 1265 1739 165 10365
16627 1 3 5 3 11 25 79 175 383 545 187 197 4329 3363
16653 1 1 3 3 29 9 63 55 175 277 431 2549 2629 6409
16659 1 1 3 15 17 21 79 139 99 135 1763 1805 3471 5439
16699 1 1 3 9 9 15 35 119 289 835 769 3843 4119 4421
16707 1 1 1 5 19 19 67 199 307 815 1367 1231 3927 6593
16795 1 1 3 1 29 51 121 209 431 47 1115 907 2535 9755
16797 1 1 3 5 17 1 5 119 121 223 1719 1291 3947 15891
16807 1 3 1 15 29 25 3 131 373 307 645 3513 1289 1987
16813 1 3 3 11 29 45 105 179 331 465 891 1315 403 3057
16821 1 1 5 13 17 59 77 127 485 855 1147 3093 891 9869
16853 1 1 1 7 23 27 31 203 285 463 827 685 1349 15051
16857 1 1 1 5 29 5 107 195 31 425 19 2865 3869 11153
16881 1 1 7 5 7 47 1 73 307 347 393 2205 7709 15121
16909 1 1 1 13 15 61 25 131 113 369 1995 2527 4475 1745
16983 1 1 1 1 31 63 21 253 307 281 859 3319 6721 2891
16993 1 1 3 11 1 17 5 183 301 979 651 1685 6343 10067
17023 1 1 5 15 23 45 99 145 263 507 1381 3425 2215 1815
17029 1 3 1 5 11 63 85 203 411 881 1369 1237 4657 6541
17053 1 3 3 13 17 53 121 201 269 983 215 3187 7121 6111
17095 1 3 5 15 15 5 13 143 3 313 1677 1093 3295 3387
17099 1 1 3 13 3 23 73 17 257 965 239 1271 2803 7327
17101 1 3 5 13 9 57 115 37 41 467 135 1403 3811 4741
17123 1 3 7 15 9 33 39 203 351 367 1355 1403 3685 4757
17129 1 3 5 11 31 3 113 123 203 421 1821 3151 2375 4419
17135 1 1 1 7 21 63 99 23 133 79 991 1755 4989 4709
17161 1 3 5 1 25 63 113 239 49 443 173 1261 3201 10599
17185 1 3 3 13 3 25 101 169 23 585 327 1327 111 10059
17215 1 3 3 5 19 1 33 89 437 213 1933 1741 2603 5625
17277 1 3 1 3 15 15 25 139 73 335 237 2461 3101 14951
17287 1 3 5 1 31 15 31 187 177 659 1339 3767 4975 7123
17301 1 3 1 3 25 19 47 89 107 107 649 683 3123 11085
17327 1 3 7 9 15 21 101 25 11 625 1555 675 3893 5805
17353 1 1 1 5 7 49 123 21 439 369 207 535 4619 14665
17387 1 1 5 7 1 25 103 185 99 239 1093 1561 6177 4039
17389 1 3 7 5 29 21 43 103 343 973 1561 2975 7467 7947
17419 1 1 7 9 19 3 13 23 461 813 1191 985 559 3317
17475 1 3 5 5 27 31 79 15 365 901 1949 117 3619 13311
17523 1 3 5 7 5 33 67 199 425 189 1691 3099 815 1677
17619 1 1 7 11 13 29 73 137 265 601 445 3893 2511 8047
17621 1 1 3 1 13 5 57 101 357 391 335 601 1359 1065
17631 1 1 1 1 25 57 27 115 31 873 611 2125 447 13585
17635 1 3 3 13 27 17 73 11 359 33 1153 271 4537 15141
17659 1 3 7 3 11 63 103 61 59 629 1629 3279 3919 3177
17707 1 1 5 15 3 63 85 193 381 165 175 3247 2501 4209
17721 1 1 5 15 1 33 59 219 487 193 1557 703 2907 7953
17753 1 1 7 3 9 3 105 95 389 991 21 3841 6983 285
17775 1 1 1 1 1 31 25 137 117 67 1283 1963 6591 15541
17817 1 3 5 11 7 15 127 89 453 777 1827 2311 7661 11833
17823 1 1 7 13 19 29 79 165 223 453 2039 3961 6467 5481
17829 1 3 3 7 17 41 43 157 323 3 1001 2109 4513 12127
17847 1 1 5 9 31 57 3 217 113 271 1663 1367 6949 8165
17861 1 1 7 15 27 35 81 235 61 205 525 311 6357 2527
17879 1 3 1 9 19 29 71 207 321 1011 1615 1333 3459 6681
17895 1 3 7 7 3 57 41 19 25 397 565 1837 7625 11813
17907 1 3 3 1 27 47 31 79 441 961 1255 423 2405 913
17919 1 3 3 13 3 29 69 227 85 201 395 3199 3869 13099
17935 1 3 3 7 29 61 99 7 27 227 945 873 475 4363
17949 1 3 5 13 19 21 57 149 217 443 565 453 5487 10981
17959 1 3 3 1 9 27 47 191 35 395 1429 4079 6871 8013
17973 1 3 5 15 5 43 9 79 279 563 1125 985 8117 4099
17991 1 3 5 1 13 41 21 117 287 667 701 1483 8167 13283
18009 1 3 1 3 15 15 59 5 383 509 1657 3977 7697 10941
18019 1 3 1 1 17 29 19 23 377 45 981 1631 3557 6749
18033 1 3 3 9 9 51 9 193 345 361 1679 3333 713 5387
18043 1 3 5 5 17 45 97 17 385 349 105 2245 7295 14393
18085 1 3 7 3 19 51 35 99 79 301 1563 399 5879 14675
18117 1 1 7 15 13 53 55 203 417 161 2033 1845 6763 3585
18127 1 1 3 3 7 23 11 43 241 309 1453 3147 2619 3163
18139 1 1 1 11 17 1 17 137 443 465 993 3217 7879 14607
18225 1 1 7 13 29 49 71 217 291 793 135 21 2503 11091
18255 1 3 1 11 31 51 121 227 377 157 1457 1317 5625 6217
18303 1 1 3 7 23 61 47 93 79 617 1805 2403 5513 16335
18343 1 3 5 11 23 25 41 11 495 587 1223 3107 1469 15223
18369 1 3 7 7 9 1 1 49 23 723 1761 3717 7375 10875
18405 1 3 3 11 25 37 57 63 309 603 183 285 1663 5627
18409 1 3 7 11 19 25 25 201 391 257 529 1645 1 15111
18415 1 3 3 9 11 43 91 65 5 959 301 1015 6343 3453
18451 1 3 3 11 17 17 103 37 77 973 575 439 49 3639
18457 1 1 5 7 1 15 107 237 231 967 923 1101 6715 1713
18491 1 3 1 15 9 33 29 211 245 601 1783 887 1209 11785
18499 1 3 3 7 21 43 27 89 27 141 865 367 1379 4063
18523 1 3 7 7 15 17 15 15 131 649 1955 3289 3983 10689
18529 1 3 1 5 17 7 125 69 359 981 1345 933 5281 7113
18535 1 1 5 9 17 7 41 207 497 1015 493 891 3563 3541
18559 1 3 5 11 27 3 47 31 303 1007 2047 2203 6257 8369
18563 1 1 1 15 25 15 89 51 217 357 1133 1917 213 3365
18659 1 1 5 13 29 23 123 207 429 805 819 2357 6313 11019
18717 1 1 3 7 19 15 41 73 279 11 1089 3107 7737 15953
18733 1 3 5 7 7 15 41 73 493 457 1731 1139 2513 12373
18745 1 3 5 9 17 5 55 155 173 1005 529 3175 7667 4747
18793 1 1 7 7 5 21 105 31 205 847 1033 3167 2347 8499
18807 1 3 5 3 11 17 59 189 179 1007 33 3287 4813 8177
18823 1 3 3 13 27 47 47 171 413 875 1081 1259 7139 8645
18857 1 3 5 7 25 21 51 29 361 293 51 1119 1453 5283
18895 1 3 7 7 29 55 103 199 511 341 1957 3987 2855 1279
18913 1 1 1 9 23 51 61 63 391 37 55 3771 6517 15913
18997 1 1 1 9 3 19 13 147 453 855 1321 189 5043 11215
19045 1 3 3 13 23 3 87 155 401 981 607 3413 995 6473
19067 1 3 1 9 29 47 95 123 421 353 1867 2609 2569 14083
19073 1 1 5 13 25 39 29 111 125 545 1493 2371 6361 6307
19079 1 3 3 11 13 31 87 75 27 393 921 3655 3343 16349
19083 1 1 5 9 19 19 7 129 223 715 433 1627 4463 2951
19107 1 1 7 1 31 13 49 33 89 43 1529 725 3809 3427
19145 1 1 7 3 1 27 45 9 309 875 659 2661 553 7069
19165 1 1 7 15 13 37 61 19 125 683 1227 2255 1455 9339
19193 1 3 5 7 19 7 71 21 465 645 1885 873 7405 1913
19255 1 3 1 11 11 35 79 61 79 57 1603 3719 6323 16371
19273 1 1 7 1 29 57 85 21 205 37 2045 683 4901 8223
19291 1 1 5 13 31 31 65 131 259 535 967 3943 2605 2089
19307 1 1 7 9 27 61 39 243 207 41 1909 3279 1331 4635
19309 1 3 3 5 11 63 105 19 169 95 773 3175 1869 1797
19315 1 3 3 15 13 33 107 197 153 795 1477 105 4965 991
19321 1 3 7 11 11 37 23 149 197 3 1035 3857 553 1059
19333 1 3 1 3 17 29 89 189 193 59 1477 3517 2565 7739
19351 1 1 1 9 23 3 25 163 469 305 1791 3393 6141 8119
19361 1 3 5 7 7 41 19 101 179 487 1071 2761 8043 5103
19371 1 1 7 9 1 21 101 103 349 85 1841 1033 4473 3563
19385 1 1 3 13 23 61 39 27 479 13 45 1371 7897 10637
19403 1 1 5 9 17 61 71 55 355 99 1695 3053 839 959
19405 1 1 3 1 7 27 87 221 327 241 461 3177 5933 8299
19413 1 3 7 9 5 41 111 245 447 263 1363 1767 6331 3355
19423 1 3 3 13 15 11 15 169 429 149 1965 2477 7733 2499
19441 1 1 5 15 15 47 25 33 469 701 773 2747 1533 14633
19451 1 3 1 5 19 57 37 75 423 11 685 2487 1779 8797
19465 1 3 1 5 19 41 67 99 333 991 953 3221 939 4197
19485 1 3 1 15 11 39 25 1 159 679 465 1611 5799 2537
19519 1 1 5 11 5 37 37 7 101 703 235 23 2209 12799
19527 1 1 7 3 11 23 71 215 45 269 1539 3625 5773 6889
19531 1 3 5 15 27 33 105 109 205 653 821 435 1087 2495
19541 1 1 3 5 11 39 53 213 41 385 1425 25 5553 12523
19581 1 3 5 15 29 49 13 253 505 407 985 2569 6727 4761
19597 1 1 1 3 29 17 69 47 25 819 1145 2479 1183 3343
19621 1 3 1 15 25 61 43 55 279 579 361 355 6101 3143
19645 1 3 5 11 3 59 125 101 451 495 1711 3443 3625 15579
19653 1 3 1 11 25 61 49 219 23 795 481 3609 3691 15419
19665 1 3 7 5 9 59 49 233 345 143 181 3587 3041 1219
19671 1 3 7 13 9 31 39 137 261 919 1367 3145 4659 5875
19693 1 1 3 3 27 43 95 65 301 915 31 451 7743 7277
19743 1 3 1 5 23 37 53 31 203 453 71 1585 6011 16369
19761 1 1 5 1 15 47 91 227 297 45 1415 3647 7811 14015
19781 1 1 1 1 29 27 93 121 169 69 1361 2907 1867 7017
19791 1 3 1 7 23 53 77 41 25 873 1333 3889 3239 1771
19793 1 1 1 7 31 27 87 81 167 343 1981 2499 7749 15747
19829 1 3 5 13 1 17 97 37 81 645 1167 3547 7769 10731
19855 1 1 7 5 9 17 31 55 151 463 1041 2303 4015 3737
19885 1 1 3 11 31 9 81 213 95 215 2031 2129 4299 3021
19891 1 1 1 3 25 25 115 229 101 441 783 1729 7905 2375
19905 1 1 5 9 3 19 73 35 379 493 1333 1647 13 197
19963 1 1 7 9 3 55 99 43 281 9 73 2477 8183 11055
19969 1 3 7 13 25 19 27 195 469 175 355 1861 7255 15377
19989 1 1 3 11 15 19 115 31 413 835 697 879 6515 13465
20023 1 3 3 15 3 61 105 201 151 739 49 3963 2573 3303
20035 1 3 5 7 23 5 11 215 19 591 509 2887 1631 4391
20041 1 3 3 3 25 1 109 5 363 545 1745 503 827 4677
20049 1 1 3 15 1 45 121 141 497 745 1825 2041 2561 8153
20075 1 3 1 11 29 7 71 241 7 39 1379 2479 7483 7195
20077 1 1 7 11 3 27 39 97 339 217 1409 1569 4761 1567
20099 1 1 5 15 11 53 87 213 297 923 393 717 3297 16123
20123 1 1 1 11 27 41 121 49 225 379 1305 319 2461 5445
20179 1 1 5 5 25 3 121 23 47 843 1679 1427 6393 4199
20197 1 1 5 13 17 3 17 25 161 487 121 361 1375 10745
20201 1 1 7 3 3 37 7 245 107 107 745 2415 2131 11419
20207 1 1 5 3 3 23 67 91 281 387 465 905 883 9775
20253 1 3 7 15 25 55 123 49 23 983 1903 2589 2073 7823
20309 1 1 5 11 25 17 63 229 267 175 1759 1947 479 11089
20319 1 3 7 3 11 37 83 95 415 1003 1175 2361 2117 9809
20329 1 3 1 9 5 39 51 129 249 161 1981 2755 8057 13641
20335 1 1 7 1 15 47 9 197 199 549 1091 2853 2331 4535
20383 1 3 3 13 15 21 23 111 463 719 1667 377 5039 10723
20393 1 1 3 7 23 47 39 47 307 949 1651 2525 5835 1425
20407 1 3 3 9 23 47 111 39 251 1001 179 3985 535 15435
20411 1 1 3 13 5 45 51 123 205 651 1583 1691 1631 11975
20459 1 1 7 9 1 29 59 27 389 497 1459 1633 521 14037
20487 1 1 3 3 3 23 35 247 371 729 931 681 1777 8353
20511 1 3 3 1 19 15 17 191 495 643 319 37 5691 7049
20517 1 3 5 11 5 31 123 243 335 573 113 209 4825 7783
20573 1 3 7 7 29 19 25 191 89 515 55 3013 4523 12913
20641 1 1 3 3 15 3 35 37 339 7 697 359 4553 1431
20693 1 3 1 1 9 15 33 77 161 13 255 1187 6587 11715
20713 1 3 7 7 25 57 61 171 231 43 1219 903 5623 4781
20781 1 1 5 15 29 47 117 23 213 907 1423 369 4529 9651
20819 1 1 5 7 15 55 105 249 401 37 1885 3779 3441 9057
20825 1 1 5 3 3 27 49 89 335 561 1235 3251 2731 12711
20831 1 1 1 15 29 49 37 173 25 743 1321 821 5899 9213
20861 1 1 7 3 1 41 61 209 275 925 521 3029 1569 9277
20875 1 3 5 13 17 1 11 171 441 119 1589 299 157 11439
20889 1 1 5 9 13 33 27 77 363 939 1103 2135 1759 5429
20901 1 3 7 1 17 39 49 201 49 803 2003 1193 7415 13847
20913 1 1 5 5 17 49 39 19 311 801 1441 3263 7973 14181
20945 1 1 3 9 9 27 59 89 81 473 1369 3121 7929 10905
20955 1 3 3 5 17 35 35 239 379 431 501 3561 2059 9679
20971 1 3 5 15 25 29 113 179 269 891 301 2017 7513 9379
20973 1 3 1 11 17 35 49 149 135 661 1691 3169 3765 9003
20981 1 3 7 15 5 21 53 241 475 271 683 2351 2181 6333
20991 1 1 7 13 25 33 71 153 221 507 2017 2401 7545 8489
20997 1 1 7 5 1 49 87 1 179 331 1597 3713 809 11109
21007 1 3 1 5 5 61 93 39 479 977 1099 1291 7049 2797
21037 1 3 1 13 19 41 57 77 5 117 125 115 3969 1345
21093 1 1 1 9 15 9 57 7 219 41 767 23 5771 14175
21131 1 3 7 9 17 61 1 59 227 349 63 189 3871 7919
21145 1 3 5 5 9 29 33 203 413 701 1129 2103 1889 8377
21155 1 1 3 1 9 17 69 115 123 1001 1 2893 3957 8593
21169 1 1 3 1 31 41 83 91 113 195 1121 2665 6815 1189
21187 1 1 1 13 3 59 13 123 95 103 1689 2809 5049 4055
21189 1 1 1 15 21 41 11 167 375 589 207 1631 1597 8091
21201 1 3 5 5 1 33 57 89 157 921 1353 2777 461 14567
21223 1 1 5 1 25 5 51 247 1 577 463 3741 303 16059
21285 1 1 7 5 13 7 17 87 51 987 835 93 5203 3973
21289 1 1 7 7 3 27 7 1 135 171 231 3349 4459 2925
21339 1 1 5 5 9 51 71 153 115 315 265 2207 4127 12631
21403 1 1 3 15 23 59 35 121 425 921 1255 2123 5811 15937
21405 1 3 7 7 11 21 45 57 269 395 555 783 6677 2889
21415 1 3 5 7 31 19 73 35 465 349 1429 863 4707 6121
21433 1 3 3 9 25 27 119 159 195 949 19 73 4511 15711
21439 1 3 3 7 9 59 47 57 91 749 1579 1297 2445 5167
21447 1 3 3 3 31 57 19 203 61 927 1477 2863 1305 11673
21489 1 3 7 11 29 13 3 111 351 79 1863 2213 3273 7049
21507 1 3 3 9 7 23 47 237 121 877 441 119 2723 3989
21519 1 3 3 11 17 23 63 177 231 363 1451 33 2169 7251
21527 1 1 5 11 31 41 93 229 39 1009 1061 433 2393 15401
21557 1 1 5 15 31 37 25 135 135 897 33 3713 7663 8079
21561 1 1 5 7 17 49 43 89 411 731 1431 3893 1635 7063
21575 1 1 1 13 29 27 5 77 283 913 789 817 3309 475
21599 1 1 3 1 19 21 67 77 423 551 5 1057 5469 7859
21627 1 1 5 1 1 21 99 237 215 759 1505 1983 1517 8923
21645 1 3 5 7 19 61 73 215 165 127 205 259 7755 15395
21663 1 1 5 9 15 23 17 111 471 751 1923 775 6901 13095
21691 1 1 7 1 25 5 63 141 461 687 1589 1559 7719 11349
21725 1 1 1 3 11 63 11 27 253 439 297 1315 829 3765
21729 1 3 1 1 9 47 127 179 173 809 241 35 7355 5049
21785 1 3 1 11 19 63 93 1 205 977 303 3409 6529 10927
21807 1 3 7 9 31 63 41 79 477 91 1801 3487 6885 13341
21815 1 1 3 7 15 59 9 101 459 247 549 2855 5765 7785
21881 1 1 7 3 13 59 71 123 93 517 1453 2389 4429 5053
21887 1 1 5 3 19 21 77 53 81 879 1653 1637 3667 2623
21891 1 1 1 15 17 57 65 53 407 765 417 497 5009 2175
21893 1 3 3 7 31 13 5 203 263 17 119 1607 6773 11195
21905 1 3 3 13 19 13 13 147 93 735 689 781 655 6853
21933 1 1 1 1 1 25 63 159 493 987 71 1249 5859 11717
21953 1 1 1 15 13 23 61 61 5 947 1853 3331 467 8081
21971 1 1 3 9 19 61 65 189 95 309 283 1725 5683 15463
21993 1 1 7 5 9 33 35 75 475 831 1445 1485 5047 9631
22007 1 1 3 15 11 23 59 87 433 221 685 3113 4095 13819
22029 1 1 7 15 25 29 67 17 349 353 1321 563 57 533
22037 1 3 3 3 5 43 109 217 15 185 1895 1015 1831 10623
22057 1 1 7 1 1 47 81 185 59 691 191 3709 1535 13347
22063 1 1 5 1 23 57 83 217 457 771 1877 2789 8143 4797
22065 1 1 3 7 23 35 79 49 227 205 1523 3873 4843 10505
22171 1 1 1 1 17 43 121 95 205 35 189 2061 1693 13273
22187 1 1 1 15 31 49 83 249 433 497 1949 1845 5215 5971
22189 1 3 1 1 21 53 73 211 265 929 923 279 3621 9469
22195 1 3 7 7 1 57 13 45 467 705 371 1345 1647 3411
22209 1 3 1 11 27 29 117 163 143 669 489 3913 7891 9031
22215 1 3 7 15 27 15 77 217 107 839 1517 1543 357 10365
22221 1 1 1 5 31 17 107 245 345 939 1453 3645 6865 16173
22263 1 3 5 5 9 61 43 97 453 917 945 2143 5473 5611
22315 1 1 5 11 3 33 71 97 137 549 1605 3839 4883 2677
22317 1 3 1 11 29 23 85 47 225 633 1613 1297 1415 15813
22335 1 1 3 3 9 19 57 107 79 449 1951 753 6317 10377
22361 1 1 1 5 21 3 39 187 299 517 1313 741 7259 4197
22371 1 1 5 13 1 39 39 41 381 123 1257 3185 493 3723
22397 1 3 7 7 3 37 15 161 129 169 555 3605 4287 15831
22419 1 3 7 15 15 23 81 163 257 791 505 1903 2703 11919
22447 1 3 7 7 27 63 17 147 111 851 1533 1365 5359 3315
22461 1 3 7 1 15 5 61 143 385 261 1019 1705 1737 14485
22467 1 3 5 5 25 17 49 229 431 567 1613 3431 2139 2981
22469 1 3 5 11 17 57 71 241 31 1007 1695 2965 149 14125
22487 1 1 3 11 7 49 39 101 5 501 1491 3061 225 12255
22531 1 3 5 7 17 35 37 97 415 15 1349 997 2949 4511
22561 1 3 1 5 25 35 99 183 161 59 1363 515 3767 3641
22579 1 1 7 15 7 15 127 137 281 67 139 2315 3517 13371
22581 1 1 5 15 23 49 19 79 425 805 1035 429 7707 14195
22591 1 3 5 3 21 25 123 11 425 475 961 2995 7405 5449
22593 1 1 7 1 21 1 75 231 451 595 719 2369 5907 1227
22677 1 1 1 9 21 57 45 255 19 79 481 3363 3451 8399
22681 1 1 7 13 31 49 95 69 483 427 37 4047 7057 9111
22691 1 3 3 11 3 61 87 79 499 91 771 1987 2017 3381
22703 1 3 1 7 5 57 1 121 155 225 501 477 6555 9863
22749 1 3 7 11 27 49 83 213 61 283 1599 3205 2525 8553
22759 1 1 1 9 9 49 3 51 141 33 301 2167 587 15067
22763 1 1 1 11 7 55 99 81 191 553 953 3753 6731 1093
22783 1 1 3 3 11 59 57 235 297 197 853 1411 3799 7527
22863 1 3 5 3 7 7 5 201 393 95 91 3273 6285 10661
22911 1 1 5 7 17 57 87 3 413 915 659 369 3593 14429
22927 1 3 7 1 31 31 45 115 417 427 745 4087 953 1119
22935 1 3 7 3 29 43 45 221 41 641 451 173 2999 12103
22941 1 1 3 11 25 57 117 201 135 787 1525 3879 3247 8907
22945 1 1 7 11 3 35 69 157 331 615 573 2169 3575 289
22951 1 3 3 13 15 51 67 127 265 495 103 3145 2685 15919
22965 1 3 5 11 31 27 65 57 153 465 1163 467 4103 4713
23007 1 3 7 3 23 31 9 51 239 417 1597 229 2865 15199
23017 1 3 5 3 11 45 123 217 31 765 1009 2001 3645 9407
23071 1 3 3 9 5 23 117 83 237 1017 251 1187 2631 5151
23077 1 1 1 7 23 55 97 141 501 305 467 4061 2369 15973
23099 1 1 7 5 31 51 125 191 219 495 37 3337 813 241
23101 1 3 1 1 11 39 93 109 285 147 1297 737 4051 7223
23107 1 3 1 15 13 17 57 171 463 163 609 1681 7583 9231
23109 1 3 1 1 23 5 51 5 205 415 419 989 4239 10943
23113 1 1 3 15 3 13 65 145 387 59 395 1067 4143 5649
23157 1 3 1 13 9 59 121 127 95 71 1541 1423 1753 8041
23221 1 1 3 15 7 5 69 167 181 991 1189 4017 5935 6669
23233 1 3 5 7 23 41 53 21 47 261 1231 2011 133 2247
23251 1 1 1 5 17 47 77 19 331 609 1893 3965 3123 9093
23253 1 3 1 3 9 39 103 231 249 75 373 107 1823 10801
23257 1 3 3 7 1 51 35 111 137 879 1221 225 4285 2287
23311 1 1 7 9 23 17 75 245 409 163 395 3731 7111 6845
23319 1 1 3 13 29 47 75 153 497 621 1691 3187 2125 10533
23339 1 1 7 7 9 7 55 159 255 417 1335 643 3843 3733
23353 1 3 3 1 21 41 7 21 5 679 1655 95 5699 5785
23395 1 1 1 13 19 7 85 7 195 357 1097 2893 2913 9635
23401 1 1 5 9 25 33 41 155 39 655 1993 3117 3639 7977
23415 1 1 1 13 3 63 121 247 151 673 609 285 2299 7663
23449 1 3 7 11 17 13 49 253 245 21 273 993 911 863
23491 1 1 5 5 23 1 121 95 225 9 1237 1183 6461 559
23493 1 3 7 13 3 7 121 151 233 561 281 3583 897 1767
23521 1 1 7 7 9 47 107 41 25 569 1697 2299 6231 12209
23531 1 3 7 7 27 43 59 37 31 51 503 149 4043 11847
23559 1 3 3 11 5 1 119 181 47 641 685 4017 637 16251
23563 1 3 3 7 11 1 101 7 239 747 307 1721 5979 4367
23577 1 3 5 7 1 63 19 151 469 333 1587 2453 897 4711
23601 1 3 1 5 11 61 21 253 91 993 1347 1993 5607 13031
23625 1 3 5 5 1 39 65 71 189 389 1437 1055 6439 3989
23645 1 1 3 3 19 15 93 3 339 165 1675 3953 2145 12113
23673 1 1 3 13 13 45 5 175 211 993 705 2761 3023 13633
23683 1 1 3 1 19 39 121 29 287 87 281 3491 7107 13007
23713 1 1 7 1 29 49 103 187 39 923 51 1533 3249 4399
23743 1 1 5 5 5 43 25 107 453 955 115 57 4589 14573
23745 1 1 3 5 21 45 103 99 183 987 1207 1697 8033 13703
23755 1 1 5 7 11 23 9 17 261 749 1957 935 6283 8625
23757 1 1 1 9 9 51 69 225 265 323 1161 2993 7305 2249
23781 1 3 1 9 23 19 57 205 503 489 1499 3277 817 11931
23813 1 3 3 5 1 7 49 1 313 123 643 2027 1469 3585
23837 1 3 7 11 27 47 95 111 27 213 465 3693 3661 7531
23859 1 1 7 9 3 37 115 189 31 613 1393 1229 4767 12425
23919 1 1 3 3 25 17 99 47 161 931 959 1293 7095 8325
23949 1 1 1 7 23 9 11 51 205 419 479 1497 2493 13921
23957 1 3 1 9 17 29 51 79 159 435 477 413 3815 5589
23971 1 3 7 5 7 23 99 43 169 665 403 1163 4337 1335
23977 1 3 1 5 25 27 125 249 421 267 1259 4089 59 9377
23995 1 3 3 1 27 37 91 17 123 597 1749 3449 6503 11043
24015 1 3 7 7 23 41 19 245 109 569 547 1917 7943 2697
24067 1 3 7 7 9 1 123 105 329 435 2013 2745 347 11045
24079 1 1 1 13 29 53 51 67 105 89 1887 3543 963 8159
24091 1 1 5 3 5 27 41 67 67 883 973 1785 901 14969
24109 1 3 3 13 17 11 117 115 163 939 79 641 4365 2267
24135 1 1 3 3 9 5 41 123 149 9 1533 3939 5995 12701
24189 1 1 1 15 31 1 101 229 191 965 61 2671 4177 15779
24193 1 1 5 15 1 25 49 185 33 697 1043 2639 7819 3171
24217 1 3 5 13 19 9 111 49 47 847 1865 717 5287 13417
24279 1 3 7 11 5 61 63 111 171 735 2003 73 5701 647
24283 1 3 1 11 1 49 121 79 431 671 1241 1161 2057 263
24295 1 3 3 1 1 23 75 15 117 641 313 1525 2041 1409
24309 1 3 5 11 15 57 13 67 139 131 1339 2419 7945 11877
24327 1 3 1 1 19 39 97 83 297 595 1611 5 4753 3435
24345 1 3 1 9 7 49 125 101 383 717 63 2295 3873 13461
24355 1 1 3 3 15 29 89 77 269 689 229 1207 7311 8663
24381 1 1 1 1 1 61 25 255 203 233 271 987 2277 8735
24387 1 1 5 7 21 27 63 79 337 133 1453 3633 6157 15875
24389 1 3 1 7 7 55 31 81 203 709 1743 1677 4247 11411
24417 1 1 3 3 29 51 37 17 487 325 1393 1433 3467 2851
24427 1 1 7 9 3 41 99 177 241 869 739 2729 4585 14801
24437 1 1 3 1 9 43 97 65 99 295 1693 2083 3241 4073
24471 1 1 1 9 5 39 67 119 235 543 795 2773 3195 6273
24543 1 1 5 5 21 41 89 1 85 81 57 2951 1531 10101
24589 1 1 1 7 3 35 127 69 39 265 1643 2973 267 12365
24597 1 3 1 1 21 57 99 205 119 477 1771 1989 2761 12573
24623 1 1 3 13 1 59 93 125 279 935 1877 2061 4845 7835
24637 1 1 7 9 7 45 69 99 273 35 1579 2137 7175 6999
24679 1 1 7 7 29 21 127 91 9 383 787 1783 601 5047
24683 1 1 7 13 7 29 35 219 43 581 2043 2211 6169 12173
24713 1 3 5 13 29 29 39 63 411 645 415 2383 1989 11411
24733 1 1 7 9 15 9 87 95 321 709 543 3831 2453 4167
24747 1 3 1 5 31 25 5 85 239 487 1613 3937 4661 3535
24755 1 3 5 11 27 41 3 201 39 91 1997 237 5639 14703
24761 1 1 7 3 27 49 87 71 473 247 1007 47 475 5413
24789 1 3 7 15 9 57 81 149 287 333 1911 3417 1081 8995
24841 1 1 5 1 3 63 43 151 97 431 961 1019 5153 2407
24849 1 1 5 5 27 21 127 161 507 311 129 3489 1133 3241
24877 1 3 7 15 21 33 117 83 497 667 1399 931 1695 8171
24889 1 1 1 13 3 39 53 27 193 993 671 1871 7579 11457
24897 1 1 5 11 7 39 81 107 195 387 849 395 1317 6487
24957 1 3 3 3 3 15 45 127 279 111 331 357 4637 4697
24991 1 1 3 9 21 49 47 97 61 101 181 1867 1201 14099
24997 1 1 5 11 25 19 51 51 101 451 545 101 7497 9141
25007 1 1 1 3 13 53 119 81 377 245 765 251 3757 16045
25019 1 1 1 3 5 61 65 37 331 925 1439 3219 2843 11397
25069 1 3 5 9 23 31 95 155 83 641 1129 135 477 1623
25077 1 1 3 9 9 61 93 11 331 585 799 1417 1533 463
25139 1 1 7 7 21 51 61 29 467 935 11 3357 1087 12337
25187 1 3 3 11 1 39 103 153 351 893 1823 835 2149 4203
25199 1 1 1 9 31 13 61 235 369 359 835 2067 2697 15289
25213 1 1 7 1 15 1 107 27 201 451 1521 313 3195 3847
25229 1 1 5 13 1 27 63 137 355 489 2039 1015 2519 13797
25247 1 1 7 9 29 33 23 197 49 555 1087 3447 7299 15513
25253 1 3 5 11 7 37 55 63 443 573 1715 631 3405 6155
25257 1 3 3 3 31 35 51 167 225 617 2007 2555 6819 12709
25271 1 1 1 13 15 5 73 85 109 43 1067 3941 1125 10269
25303 1 1 7 11 17 3 127 145 279 19 1007 3287 4751 12507
25307 1 3 7 3 19 1 117 111 193 435 47 1801 529 8547
25309 1 3 3 13 1 19 101 19 469 187 207 1243 8153 3273
25331 1 3 1 5 11 51 69 189 453 775 241 3331 4067 14759
25379 1 1 1 1 23 55 113 133 497 731 391 2777 3529 955
25393 1 3 1 11 5 49 59 35 261 949 325 3595 7433 11099
25399 1 3 5 9 13 37 103 219 329 865 1787 2497 7249 9877
25435 1 3 7 9 11 33 19 255 191 935 1115 1901 1577 9623
25453 1 1 5 7 29 23 77 43 283 143 1211 73 2835 10235
25461 1 1 7 3 3 27 35 173 453 425 1225 3023 2159 8433
25481 1 1 1 5 27 21 35 25 71 145 1545 523 4527 7655
25489 1 1 5 3 13 49 61 157 113 775 763 1785 225 11851
25505 1 1 3 1 31 57 97 229 291 777 213 4067 921 8203
25535 1 1 5 1 25 13 125 123 263 207 119 3111 3841 843
25583 1 1 7 7 25 57 81 129 31 133 1869 2949 5563 14965
25609 1 3 3 7 3 51 33 127 281 425 1253 405 7941 8799
25623 1 1 3 9 3 63 93 173 255 609 49 111 7785 15865
25665 1 1 1 3 17 59 113 55 155 789 1335 177 3071 1851
25671 1 3 7 15 15 23 35 35 131 623 47 437 1337 9891
25739 1 3 7 5 29 57 39 31 111 271 59 1473 949 3899
25759 1 1 3 11 17 19 41 229 259 691 1455 3023 7455 9711
25831 1 3 5 11 29 13 9 165 499 355 1415 1395 7595 15571
25845 1 3 1 9 5 5 25 247 185 241 1325 3133 7471 2649
25857 1 3 3 11 17 29 57 61 51 203 993 1837 3785 15163
25867 1 1 7 7 21 57 79 165 277 133 93 1055 7169 15685
25911 1 1 5 3 5 17 25 177 95 323 367 1359 4915 6409
25915 1 1 1 1 11 25 115 45 373 221 1483 591 6561 4527
25925 1 3 5 3 5 23 69 77 313 473 1037 4045 3969 5445
25947 1 3 1 5 1 15 73 83 439 463 203 361 6835 1061
26001 1 1 3 11 21 5 89 233 405 253 773 3901 6085 5677
26029 1 1 3 9 15 53 71 29 101 599 1073 705 4507 12779
26041 1 1 3 1 3 9 27 97 207 859 417 735 2179 5071
26047 1 1 1 3 13 63 65 125 195 611 649 2221 3143 143
26069 1 3 3 15 17 57 99 119 243 407 1229 813 5245 1893
26095 1 1 1 5 27 27 49 13 313 287 473 2629 3509 11371
26103 1 1 7 7 23 3 75 59 245 689 1215 2375 3325 1593
26119 1 3 1 5 21 51 43 107 91 611 1405 677 2087 9565
26125 1 3 7 11 9 27 81 101 449 201 1507 2217 6767 8059
26147 1 1 3 9 13 41 21 195 421 315 347 2621 2359 9247
26171 1 1 5 7 31 45 77 229 455 575 1087 1147 2273 13773
26205 1 1 1 1 9 5 87 19 207 545 1435 495 1299 4947
26219 1 1 3 3 15 9 63 67 219 735 1911 2361 6503 11977
26243 1 3 1 9 31 27 103 153 81 939 461 2753 697 537
26263 1 3 3 9 21 53 49 211 415 817 321 3775 2921 9473
26279 1 1 7 3 23 55 15 51 435 1013 73 3967 4575 13099
26283 1 1 3 7 5 27 43 225 267 21 1261 603 6913 4421
26293 1 1 7 13 25 31 101 109 237 91 1587 1987 2795 6991
26329 1 1 3 13 23 51 91 89 287 39 1513 463 6135 10469
26335 1 3 3 1 9 43 125 157 369 495 1849 785 6357 6557
26385 1 3 1 13 5 25 107 139 367 239 1671 1239 7027 5291
26395 1 3 5 13 11 13 35 177 45 939 251 59 333 13105
26443 1 3 5 7 29 57 109 227 435 739 423 1941 3345 12731
26463 1 3 3 9 23 51 19 207 69 99 955 519 7305 2415
26473 1 1 5 13 17 1 67 201 61 403 1059 2915 2419 12773
26487 1 3 1 11 17 19 25 27 207 299 143 1955 5669 2301
26497 1 1 5 3 25 57 45 255 489 1011 1699 2637 5279 12211
26531 1 3 3 15 7 47 113 33 511 907 1815 1741 2091 13857
26577 1 3 3 5 5 27 95 3 353 253 947 393 1815 14551
26641 1 1 5 11 29 19 63 117 293 861 2039 9 5999 6909
26653 1 3 7 3 15 63 107 173 509 817 99 2825 131 7917
26707 1 3 1 1 29 49 33 153 119 777 1315 3581 5675 4043
26743 1 3 5 15 13 11 17 147 327 305 367 3237 5423 13757
26771 1 1 5 13 1 39 35 29 25 751 1365 2243 8181 7063
26783 1 3 7 11 25 53 11 111 289 755 1201 691 3679 3725
26789 1 1 1 11 11 37 33 211 395 691 1817 861 6485 12077
26793 1 3 3 11 21 3 111 171 305 561 1501 2011 7841 10931
26821 1 3 7 9 9 59 109 113 31 915 103 1861 2779 10619
26879 1 1 1 1 7 25 61 97 103 723 1145 3105 371 339
26905 1 1 7 13 17 9 113 51 233 209 1117 211 6969 2347
26927 1 1 5 9 25 43 21 217 327 735 197 1063 799 801
26987 1 1 7 13 9 13 73 33 415 923 863 1999 5383 8119
26995 1 3 1 5 7 33 51 185 289 967 1277 1011 767 15505
27023 1 3 3 13 21 11 105 235 343 1021 2009 2251 3865 6923
27037 1 3 5 9 29 11 33 17 149 155 1739 3039 7015 2401
27041 1 3 7 7 17 13 89 177 297 267 545 3861 329 13267
27051 1 3 5 15 27 33 1 231 181 557 447 379 7845 1295
27113 1 1 5 13 3 63 59 33 263 877 1867 1383 641 7139
27137 1 3 7 5 13 51 9 113 223 605 1189 4063 6925 9563
27183 1 1 1 13 5 35 83 107 295 231 265 5 4087 6407
27217 1 1 5 1 7 25 95 137 97 987 1753 2781 1369 6903
27227 1 1 5 13 19 61 77 229 193 165 811 249 79 10719
27239 1 3 7 7 27 9 119 193 459 43 1989 2959 3595 6341
27243 1 1 5 11 5 43 35 33 25 581 897 351 4201 3971
27245 1 1 7 11 21 29 53 45 359 197 313 3825 6717 4077
27253 1 1 1 15 3 45 99 133 357 315 1159 241 2463 11253
27267 1 1 7 11 9 33 111 85 443 601 447 337 6471 7029
27287 1 3 7 9 13 33 25 31 9 729 1763 4077 7575 7877
27315 1 3 5 13 13 37 29 103 53 229 591 1073 1323 14405
27317 1 1 5 1 17 33 15 183 473 297 2003 93 4955 1787
27327 1 1 5 13 5 29 113 161 267 451 1193 149 273 11809
27339 1 1 1 9 17 39 47 233 165 373 955 2891 7523 7235
27369 1 1 1 3 7 21 115 205 153 449 339 2073 1077 5749
27375 1 1 7 13 9 39 117 187 37 753 227 3519 7391 5751
27395 1 1 1 9 5 19 41 161 141 195 1719 3321 5 12877
27415 1 3 7 11 21 13 83 55 299 75 1905 3765 4685 12297
27435 1 1 7 3 3 23 111 243 187 297 1061 2515 977 9555
27443 1 3 7 3 29 11 103 177 225 875 1649 1401 6383 8309
27449 1 3 5 3 3 41 71 3 373 757 701 2825 1521 13217
27463 1 1 5 3 11 5 103 227 209 723 1543 3895 6345 7901
27467 1 1 5 1 9 51 77 67 359 937 557 993 3871 3577
27497 1 3 7 1 1 15 121 239 29 113 1123 3877 6941 14129
27517 1 1 5 1 27 61 83 113 185 601 947 3933 381 13869
27521 1 1 5 3 5 37 97 31 81 367 747 1811 5313 14151
27533 1 3 5 9 27 61 87 31 185 521 837 959 5001 3957
27575 1 3 5 3 11 61 37 19 107 749 1345 3829 6701 4315
27589 1 3 1 15 13 45 101 113 243 963 1861 3283 1419 12131
27607 1 1 7 1 11 63 17 117 271 819 677 669 1991 12511
27617 1 1 1 13 13 33 41 73 187 537 993 3147 1013 16063
27629 1 3 1 1 25 21 107 81 117 917 113 349 4475 9149
27641 1 1 1 11 21 21 29 251 125 681 141 2893 5843 14359
27695 1 3 3 1 5 41 85 163 387 29 1593 221 2769 10809
27709 1 3 5 11 1 17 69 127 273 449 1855 2971 7031 10583
27735 1 1 5 7 1 61 9 211 123 563 111 1883 5801 2191
27763 1 1 3 11 11 51 1 81 405 803 2017 161 5429 731
27829 1 1 7 9 15 55 65 51 459 485 1539 3135 2929 7867
27833 1 1 7 11 3 45 15 7 331 417 1813 4009 1341 10965
27841 1 1 1 5 9 29 89 121 277 509 1989 1293 4787 16097
27847 1 1 3 9 17 45 97 197 339 943 1377 2947 5833 7
27877 1 1 7 9 15 61 75 233 401 705 825 2521 3787 14387
27913 1 1 7 15 25 57 3 43 361 459 1551 1859 6787 2293
27927 1 3 3 11 11 35 91 65 43 509 1829 1149 4801 4109
27947 1 3 5 9 15 3 81 109 231 481 417 2505 315 6693
27987 1 1 3 9 3 7 107 221 297 543 149 579 927 79
28003 1 3 1 11 17 3 81 137 157 587 741 1277 2631 3953
28005 1 1 7 5 13 43 117 19 495 185 1105 605 5249 11099
28009 1 1 7 9 23 55 91 213 21 779 857 2047 7813 10053
28067 1 1 1 1 27 7 39 181 63 519 1073 3147 4111 363
28081 1 3 7 9 15 61 7 139 495 805 1545 3789 2411 3989
28091 1 1 3 1 25 11 23 241 167 607 479 153 7787 13929
28093 1 3 5 15 29 35 45 71 457 297 883 3021 5361 15427
28101 1 3 1 7 29 27 93 241 427 89 1185 37 3863 14095
28169 1 3 1 5 5 45 51 15 235 889 1649 2331 2713 10943
28199 1 1 3 11 11 15 71 85 135 163 139 1147 1043 3195
28205 1 3 5 13 3 43 71 131 473 933 569 2491 7751 1865
28211 1 1 7 9 21 37 105 227 329 509 1319 307 1557 14625
28225 1 1 3 13 15 1 25 93 335 953 769 4039 369 10727
28243 1 3 7 5 17 21 59 89 437 679 437 1543 7663 5005
28283 1 1 7 15 27 49 125 13 397 877 1087 2191 4711 9065
28289 1 1 7 5 15 47 115 125 187 31 1003 2575 5397 3883
28295 1 1 7 11 15 1 127 207 383 707 183 1053 3123 14071
28309 1 3 3 1 31 53 15 19 477 245 777 1613 5813 7443
28335 1 3 1 11 23 59 65 23 493 157 1389 2833 4535 3907
28355 1 1 7 1 19 7 51 135 327 441 1841 3091 3451 14381
28379 1 1 7 7 3 37 29 249 437 319 1693 945 7639 5923
28381 1 3 7 15 7 61 81 127 383 99 23 3833 3973 7651
28409 1 3 1 7 7 21 119 185 243 619 1363 2033 4835 5089
28417 1 3 1 1 3 27 63 145 271 735 695 3981 3049 5433
28437 1 3 3 1 3 29 79 211 279 819 501 3665 1455 10455
28457 1 1 3 3 31 61 113 5 411 91 489 3257 5939 6715
28465 1 1 5 1 23 11 103 89 377 441 43 967 3383 8717
28475 1 1 5 13 29 39 97 189 197 621 1755 333 6783 9711
28495 1 1 5 13 27 17 97 197 351 799 335 765 5329 12549
28503 1 1 5 11 29 17 9 211 127 633 1187 3965 4145 12667
28561 1 1 7 5 27 29 65 115 287 325 461 5 899 2027
28615 1 1 1 5 27 17 31 13 231 627 1163 649 1693 9975
28633 1 3 1 15 7 49 113 123 427 603 347 2785 7129 4645
28639 1 1 3 7 1 33 113 105 411 939 205 3965 4361 4649
28649 1 1 1 1 5 21 35 159 275 929 1193 3205 4787 3515
28677 1 1 1 5 1 21 29 191 275 233 1239 515 4349 14989
28701 1 1 5 11 27 43 111 83 153 577 1537 149 231 839
28723 1 3 5 13 21 19 57 69 87 163 271 3535 1057 8517
28797 1 3 3 13 17 49 65 45 457 241 391 2033 2507 7771
28841 1 1 5 7 11 19 79 133 341 761 27 3905 4137 14363
28859 1 3 3 13 19 1 11 139 249 245 1393 2151 2857 1665
28873 1 1 3 15 11 7 127 47 385 1007 713 2235 5489 8755
28879 1 3 5 13 19 21 21 167 405 655 1653 889 7367 4177
28897 1 1 5 3 19 63 99 39 89 415 951 2863 6569 3797
28947 1 1 1 13 31 29 119 35 311 839 1749 941 7487 2385
28949 1 3 7 3 17 3 97 143 465 345 1457 2201 5329 359
28953 1 3 7 11 1 15 3 115 335 567 1749 1811 3491 15939
28977 1 1 3 13 3 21 7 141 149 571 1877 473 2143 9569
28983 1 3 3 11 23 61 47 179 297 453 181 3405 2981 13409
28989 1 3 1 13 1 43 5 201 371 1003 367 2709 7675 14973
29035 1 3 3 15 29 17 19 241 495 317 1135 2227 6457 4783
29083 1 3 3 7 29 9 57 95 261 531 1717 3389 7991 3793
29089 1 1 1 5 31 43 73 119 499 589 1529 3337 4097 15641
29109 1 1 7 9 29 43 127 91 243 979 1325 2835 2787 9445
29151 1 1 7 5 9 3 115 199 219 901 747 1077 3197 2443
29157 1 3 5 1 3 43 7 117 297 313 1043 1579 5099 13289
29175 1 1 7 11 29 33 15 121 131 579 317 1871 1121 11653
29179 1 1 5 9 25 25 43 89 355 1011 1385 2901 6387 1653
29215 1 1 1 9 5 47 61 165 85 757 1397 1177 1657 4899
29233 1 1 3 9 11 49 15 139 261 613 931 1299 2777 2835
29243 1 1 1 5 3 55 83 227 125 581 1607 1171 6681 14463
29263 1 3 5 13 5 55 3 247 493 155 1073 3743 5719 4019
29287 1 1 7 1 11 23 13 75 399 847 499 1643 6977 3699
29363 1 3 1 9 11 41 47 131 313 627 481 2469 3281 979
29377 1 3 5 13 29 3 65 101 11 29 1807 153 1487 16109
29389 1 1 5 9 13 31 83 195 351 355 467 3871 3085 4441
29407 1 3 5 3 19 21 111 179 143 361 1619 1547 3409 6905
29413 1 1 5 9 31 1 93 199 491 135 1627 2559 1389 14561
29425 1 3 3 9 25 53 3 105 39 445 259 1045 1129 9153
29431 1 1 5 9 19 63 71 9 73 435 1377 4015 1821 6453
29443 1 3 7 13 19 13 37 247 391 23 1491 1257 6395 237
29449 1 1 3 3 19 55 109 23 227 747 729 2221 727 2209
29479 1 1 5 11 25 21 75 37 219 355 1005 1895 7039 5225
29483 1 3 5 13 11 43 9 67 87 797 1077 245 4521 11845
29581 1 3 5 3 15 29 127 237 277 373 1859 3083 587 1123
29587 1 1 7 15 13 7 103 53 13 965 1497 775 3439 1501
29605 1 3 3 15 17 13 97 169 67 953 189 2739 1459 10543
29629 1 1 5 1 17 39 15 127 327 989 1471 3235 2801 15311
29649 1 1 1 15 5 37 55 155 47 463 1851 3467 2765 9359
29695 1 3 3 15 1 13 93 239 291 115 365 61 395 15853
29715 1 1 5 1 19 27 61 95 105 369 1557 961 6917 3621
29717 1 3 3 9 7 35 115 53 111 345 1145 1687 3401 12107
29775 1 1 1 5 7 31 63 19 373 79 1369 3037 2835 4439
29787 1 3 7 9 11 17 29 33 331 447 1981 3333 6535 6557
29803 1 3 3 5 11 41 29 43 365 279 1919 945 179 1987
29805 1 3 1 13 7 7 25 33 103 367 1267 763 5691 8643
29867 1 3 1 5 11 15 3 213 511 211 1069 4047 3335 12729
29875 1 1 3 1 5 11 27 201 361 537 679 3709 293 2997
29901 1 1 3 1 25 15 19 185 369 577 1625 655 2363 3861
29919 1 1 5 5 1 47 61 45 411 597 955 1007 3775 5809
29929 1 1 5 3 27 51 101 167 429 333 1703 3541 2947 3695
29949 1 3 5 5 1 53 17 63 141 215 1223 3129 635 15919
29979 1 3 3 1 23 31 25 11 195 241 995 3941 573 13855
29985 1 3 3 7 17 13 71 203 465 479 1857 1493 8067 7113
30071 1 1 5 3 11 57 9 59 225 691 425 2423 6031 6631
30075 1 3 7 1 29 57 103 123 401 807 471 2759 5113 15937
30105 1 3 1 1 3 1 67 123 157 655 519 323 1853 15041
30115 1 1 7 5 11 11 105 135 247 689 1141 2347 7113 9347
30141 1 1 3 11 15 37 87 3 209 575 1521 3863 3893 211
30159 1 3 1 3 29 55 115 31 19 195 985 3275 363 9801
30161 1 1 3 9 13 31 57 251 201 275 1751 389 1463 13159
30187 1 3 5 15 19 51 127 255 397 243 29 3007 7845 4687
30197 1 1 7 15 9 37 39 217 509 137 1123 3361 6323 5323
30265 1 3 7 5 25 3 93 203 345 581 261 2811 4829 6977
30279 1 1 7 1 15 41 51 227 447 893 1209 3865 5229 4277
30291 1 1 1 5 31 19 23 195 359 853 595 337 2503 16371
30293 1 3 7 5 5 13 89 157 351 777 151 3565 4219 7423
30303 1 1 1 5 7 1 9 89 175 909 1523 2295 7949 6739
30307 1 3 5 15 27 17 11 235 19 105 457 465 3819 11335
30313 1 3 1 13 3 41 85 221 451 613 543 2265 6831 1725
30367 1 1 7 7 3 29 9 197 455 665 343 1811 5395 393
30371 1 1 3 13 29 55 71 95 475 615 2029 123 413 16127
30383 1 1 5 9 15 61 9 51 105 271 511 2801 693 11839
30417 1 1 7 13 29 9 105 59 377 635 717 4033 6963 10541
30443 1 1 1 13 7 13 59 17 335 355 77 3665 7003 9521
30457 1 3 1 1 23 43 51 209 151 365 1021 2859 3937 2899
30475 1 1 3 3 31 41 111 107 171 433 1233 505 2971 6927
30537 1 3 7 13 17 25 127 195 257 551 1867 2145 3695 14567
30551 1 1 5 13 13 45 39 195 55 991 1981 1043 5875 581
30573 1 3 3 11 25 31 91 153 415 449 1301 563 7755 10671
30579 1 1 3 5 31 63 1 157 229 949 971 137 6589 8387
30631 1 3 7 15 25 7 89 133 73 497 1361 613 455 1005
30645 1 3 3 1 13 5 119 93 175 511 1923 763 7573 7545
30663 1 1 3 15 27 59 49 205 497 485 117 2523 4495 15153
30675 1 3 7 9 15 47 111 31 363 11 475 2931 6813 1259
30677 1 1 5 5 1 35 95 225 17 991 809 2601 6455 13803
30741 1 1 5 5 15 1 1 171 433 887 1813 3431 2471 7803
30757 1 3 3 15 1 15 43 179 15 949 1881 1027 6989 8955
30769 1 3 7 13 1 3 49 183 373 175 1733 913 929 1065
30781 1 3 5 7 15 51 107 115 323 357 167 2069 7541 9601
30829 1 1 3 5 5 21 31 107 21 299 1937 43 3673 8155
30923 1 3 5 11 9 55 35 113 29 99 161 1607 8141 4951
30925 1 3 7 15 25 7 113 179 213 19 1717 1027 2021 11263
30937 1 1 5 1 31 33 85 111 67 95 2013 2217 871 5329
30959 1 1 1 7 7 63 67 145 495 419 1945 3437 6255 151
30999 1 3 5 7 17 37 97 187 215 399 1603 2195 5923 769
31015 1 1 3 9 25 1 119 193 385 861 2005 2769 675 767
31053 1 3 1 15 19 7 5 227 173 383 289 461 579 3689
31065 1 3 1 11 1 37 93 239 465 891 1479 921 4439 15265
31087 1 1 1 13 27 61 99 69 279 655 1853 1593 6319 9003
31089 1 1 1 11 5 7 19 7 387 303 321 931 5809 16029
31099 1 1 1 15 21 55 43 107 217 687 19 3225 3419 9991
31105 1 1 7 5 7 55 79 41 317 357 859 1205 191 9395
31111 1 1 3 11 3 43 7 133 115 995 1205 1055 4153 10481
31153 1 1 7 11 31 57 53 9 459 223 1969 3513 7033 8505
31177 1 1 3 7 17 11 115 255 281 97 1685 2039 2845 11637
31191 1 3 7 1 23 41 69 199 53 105 657 1453 4429 1101
31197 1 3 1 5 11 33 91 131 191 73 823 117 1053 127
31235 1 3 7 11 7 3 21 65 187 103 1393 1797 6673 1409
31259 1 3 7 1 31 25 25 161 299 275 417 2267 6861 1255
31275 1 3 5 13 5 11 61 155 115 1001 747 889 3235 5709
31285 1 3 7 7 7 1 97 177 507 273 1781 3455 5123 15607
31295 1 1 7 5 1 7 59 49 147 343 97 3517 5611 8705
31307 1 1 5 13 21 29 13 21 503 515 1217 3905 5513 15849
31317 1 3 1 9 9 39 65 111 385 757 583 2225 2039 2817`, M1 = 32, V3 = $e.split(`
`).length, ue = 1;
let re;
function X3() {
  if (re) return re;
  const e = $e.split(`
`), n = new Uint32Array(e.length * M1);
  for (let t = 0; t < e.length; t++) {
    const a = e[t].split(" ").map(Number), i = a.length - 1, o = t * M1;
    for (let r = 0; r < M1; r++) {
      let h = 1 << 31 - r;
      if (r < i)
        h = a[r + 1] << 31 - r;
      else if (i > 0) {
        h = n[o + r - i], h ^= h >>> i;
        for (let s = 1; s < i; s++)
          a[0] >>> i - s & 1 && (h ^= n[o + r - s]);
      }
      n[o + r] = h;
    }
  }
  return re = n, n;
}
function K3(e, n) {
  if (n === null) return;
  const t = e.gl, a = e.texture();
  t.activeTexture(t.TEXTURE0 + ue), t.bindTexture(t.TEXTURE_2D, a);
  const i = X3(), o = i.length / M1;
  t.texStorage2D(t.TEXTURE_2D, 1, t.R32UI, M1, o), t.texSubImage2D(t.TEXTURE_2D, 0, 0, 0, M1, o, t.RED_INTEGER, t.UNSIGNED_INT, i), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST), t.uniform1i(n, ue), t.activeTexture(t.TEXTURE0);
}
const q1 = 2, oe = {
  r8: { channels: 1, internal: "R8", layout: "RED", half: !1 },
  rg8: { channels: 2, internal: "RG8", layout: "RG", half: !1 },
  rgba8: { channels: 4, internal: "RGBA8", layout: "RGBA", half: !1 },
  r16f: { channels: 1, internal: "R16F", layout: "RED", half: !0 },
  rg16f: { channels: 2, internal: "RG16F", layout: "RG", half: !0 },
  rgba32f: { channels: 4, internal: "RGBA32F", layout: "RGBA", half: !1 },
  rgba16f: { channels: 4, internal: "RGBA16F", layout: "RGBA", half: !0 }
}, Ve = (e) => typeof ImageBitmap < "u" && e instanceof ImageBitmap;
function Se(e = {}) {
  return Object.entries(e).map(([n, { depth: t }]) => {
    if (!/^[A-Za-z_]\w*$/.test(n) || /^(gl_|webgl_|_webgl_)|__/.test(n)) throw Error(`textures: "${n}" is not a valid GLSL name`);
    return `uniform highp ${t === void 0 ? "sampler2D" : "sampler3D"} ${n};`;
  }).join(`
`);
}
const Y3 = o1({ data: !0, width: !0, height: !0, depth: !0, format: !0, filter: !0, wrap: !0, srgb: !0 });
function q3(e, n, t) {
  const a = (E) => Error(`textures.${n}: ${E}`);
  _1(t, Y3, `textures.${n}.`);
  const { data: i, depth: o, filter: r = "linear", wrap: h = "clamp", srgb: s = !1 } = t, u = Ve(i), { format: l = u ? "rgba8" : void 0, width: f = u ? i.width : void 0, height: d = u ? i.height : void 0 } = t;
  if (!l || !Object.prototype.hasOwnProperty.call(oe, l))
    throw a(`format must be one of ${Object.keys(oe).join(", ")}, received ${l}`);
  if (l === "rgba32f" && (!(i instanceof Float32Array) || r !== "nearest" || o !== void 0))
    throw a("rgba32f requires a 2D Float32Array and nearest filtering");
  if (r !== "linear" && r !== "nearest") throw a(`filter must be 'linear' or 'nearest', received ${r}`);
  if (h !== "clamp" && h !== "repeat") throw a(`wrap must be 'clamp' or 'repeat', received ${h}`);
  if (s && l !== "rgba8") throw a(`srgb needs the rgba8 format, received ${l}`);
  const c = e.getParameter(o === void 0 ? e.MAX_TEXTURE_SIZE : e.MAX_3D_TEXTURE_SIZE), m = o === void 0 ? { width: f, height: d } : { width: f, height: d, depth: o };
  for (const [E, y] of Object.entries(m))
    if (!Number.isInteger(y) || y < 1 || y > c)
      throw a(`${E} must be a whole number from 1 to ${c} on this GPU, received ${y}`);
  const { channels: v, internal: p, layout: b, half: _ } = oe[l];
  if (u) {
    if (l !== "rgba8" || o !== void 0) throw a("an ImageBitmap can only fill a 2D rgba8 texture");
    if (f !== i.width || d !== i.height) throw a(`the ImageBitmap is ${i.width} × ${i.height}, not ${f} × ${d}`);
  } else {
    if (!(l === "rgba32f" || (_ ? i instanceof Float32Array || i instanceof Uint16Array : i instanceof Uint8Array || i instanceof Uint8ClampedArray))) throw a(`${l} data must be a ${_ ? "Float32Array, or a Uint16Array of half floats" : "Uint8Array"}`);
    const y = f * d * (o ?? 1) * v;
    if (i.length !== y)
      throw a(`${[f, d, ...o === void 0 ? [] : [o]].join(" × ")} texels of ${l} need ${y} values, received ${i.length}`);
  }
  return {
    data: i,
    width: f,
    height: d,
    depth: o,
    internal: s ? e.SRGB8_ALPHA8 : e[p],
    layout: e[b],
    type: i instanceof Float32Array ? e.FLOAT : _ ? e.HALF_FLOAT : e.UNSIGNED_BYTE,
    filter: r === "linear" ? e.LINEAR : e.NEAREST,
    wrap: h === "clamp" ? e.CLAMP_TO_EDGE : e.REPEAT
  };
}
function j3(e, n = {}, t = q1) {
  const { gl: a } = e, i = Object.keys(n);
  if (!i.length) return { bind() {
  } };
  Se(n);
  const o = a.getParameter(a.MAX_TEXTURE_IMAGE_UNITS) - t;
  if (i.length > o) throw Error(`textures: this GPU has room for ${o} in ${t > q1 ? "a scene with these passes" : "a scene"}, received ${i.length}`);
  const r = i.map((u) => q3(a, u, n[u])), h = a.getError();
  if (h !== a.NO_ERROR) throw Error(`WebGL setup failed (0x${h.toString(16)})`);
  const s = a.getParameter(a.UNPACK_ALIGNMENT);
  a.pixelStorei(a.UNPACK_ALIGNMENT, 1);
  try {
    r.forEach(({ data: u, width: l, height: f, depth: d, internal: c, layout: m, type: v, filter: p, wrap: b }, _) => {
      const E = d === void 0 ? a.TEXTURE_2D : a.TEXTURE_3D;
      a.activeTexture(a.TEXTURE0 + t + _), a.bindTexture(E, e.texture()), a.texParameteri(E, a.TEXTURE_MIN_FILTER, p), a.texParameteri(E, a.TEXTURE_MAG_FILTER, p), a.texParameteri(E, a.TEXTURE_WRAP_S, b), a.texParameteri(E, a.TEXTURE_WRAP_T, b), d === void 0 ? a.texStorage2D(E, 1, c, l, f) : (a.texParameteri(E, a.TEXTURE_WRAP_R, b), a.texStorage3D(E, 1, c, l, f, d));
      let y = a.getError();
      if (y === a.NO_ERROR && (Ve(u) || d === void 0 ? a.texSubImage2D(E, 0, 0, 0, l, f, m, v, u) : a.texSubImage3D(E, 0, 0, 0, 0, l, f, d, m, v, u), y = a.getError()), y !== a.NO_ERROR) {
        const D = y === a.OUT_OF_MEMORY ? "the GPU has no room for it" : "the GPU refused it";
        throw Error(`textures.${i[_]}: ${D} (0x${y.toString(16)})`);
      }
    });
  } finally {
    a.pixelStorei(a.UNPACK_ALIGNMENT, s), a.activeTexture(a.TEXTURE0);
  }
  return {
    bind() {
      const u = a.getParameter(a.CURRENT_PROGRAM);
      i.forEach((l, f) => a.uniform1i(a.getUniformLocation(u, l), t + f));
    }
  };
}
const Z3 = 16, O1 = /* @__PURE__ */ new Map();
function Q3(e, n) {
  for (O1.delete(e), O1.set(e, n); O1.size > Z3; ) O1.delete(O1.keys().next().value);
}
function J3(e, n) {
  var o;
  const t = O1.get(e), a = e.split(`
`), i = /* @__PURE__ */ new Set();
  for (const [, r] of n.matchAll(/\b\d+:(\d+):/g)) {
    const h = Number(r) - 1, s = (o = a[h]) == null ? void 0 : o.trim();
    if (s === void 0) continue;
    const u = t == null ? void 0 : t[h];
    i.add(u ? `  ${u.module}:${u.line}: ${s}` : `  line ${h + 1}: ${s}`);
  }
  return i.size ? `${n.trimEnd()}
${[...i].join(`
`)}` : n;
}
function Ce(e, n, t) {
  const { gl: a } = e, i = e.shader(n);
  if (a.shaderSource(i, t), a.compileShader(i), a.getShaderParameter(i, a.COMPILE_STATUS)) return i;
  const o = a.getShaderInfoLog(i) ?? "";
  throw new Error([`createShader: ${n === a.VERTEX_SHADER ? "VERTEX" : "FRAGMENT"}: ${J3(t, o)}`, ...d3(t, o)].join(`
`));
}
function l1(e, n) {
  const { gl: t } = e, a = e.texture();
  return t.bindTexture(t.TEXTURE_2D, a), t.texImage2D(t.TEXTURE_2D, 0, t.RGBA32F, n.width, n.height, 0, t.RGBA, t.FLOAT, null), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST), t.bindTexture(t.TEXTURE_2D, null), a;
}
function en(e, n) {
  if (n > Math.min(e.getParameter(e.MAX_DRAW_BUFFERS), e.getParameter(e.MAX_COLOR_ATTACHMENTS))) return !1;
  const t = new $1(e);
  try {
    return e.bindFramebuffer(e.FRAMEBUFFER, x1(t, Array.from({ length: n }, () => l1(t, { width: 1, height: 1 })))), e.checkFramebufferStatus(e.FRAMEBUFFER) === e.FRAMEBUFFER_COMPLETE;
  } finally {
    e.bindFramebuffer(e.FRAMEBUFFER, null), t.dispose();
  }
}
function x1(e, n) {
  const { gl: t } = e, a = e.framebuffer();
  return t.bindFramebuffer(t.FRAMEBUFFER, a), n.forEach((i, o) => {
    t.framebufferTexture2D(t.FRAMEBUFFER, t.COLOR_ATTACHMENT0 + o, t.TEXTURE_2D, i, 0);
  }), t.bindFramebuffer(t.FRAMEBUFFER, null), a;
}
function I1(e, n, t, a, i, o = null) {
  const { gl: r } = e, h = Ce(e, r.VERTEX_SHADER, n), s = Ce(e, r.FRAGMENT_SHADER, t), u = e.program();
  if (r.attachShader(u, h), r.attachShader(u, s), r.linkProgram(u), !r.getProgramParameter(u, r.LINK_STATUS))
    throw new Error(`createProgram: ${r.getProgramInfoLog(u)}`);
  r.useProgram(u);
  const l = r.getAttribLocation(u, "aBlock"), f = r.getAttribLocation(u, "aPosition"), d = r.getAttribLocation(u, "aTexcoord"), c = {};
  for (const E of a) c[E] = r.getUniformLocation(u, E);
  const m = e.vertexArray();
  r.bindVertexArray(m);
  const v = e.buffer();
  r.bindBuffer(r.ARRAY_BUFFER, v), l >= 0 ? (r.enableVertexAttribArray(l), r.vertexAttribPointer(l, 4, r.FLOAT, !1, 0, 0)) : (r.bufferData(r.ARRAY_BUFFER, new Float32Array([-1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0]), r.STATIC_DRAW), r.enableVertexAttribArray(f), r.vertexAttribPointer(f, 3, r.FLOAT, !1, 0, 0));
  const p = e.buffer();
  r.bindBuffer(r.ARRAY_BUFFER, p), r.bufferData(r.ARRAY_BUFFER, new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]), r.STATIC_DRAW), d >= 0 && (r.enableVertexAttribArray(d), r.vertexAttribPointer(d, 2, r.FLOAT, !1, 0, 0));
  const b = e.buffer();
  r.bindBuffer(r.ELEMENT_ARRAY_BUFFER, b), r.bufferData(r.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), r.STATIC_DRAW);
  const _ = () => {
    r.bindVertexArray(null), r.bindBuffer(r.ARRAY_BUFFER, null), r.bindBuffer(r.ELEMENT_ARRAY_BUFFER, null), r.bindFramebuffer(r.FRAMEBUFFER, null);
  };
  return _(), {
    ...c,
    prep() {
      r.useProgram(u), r.bindVertexArray(m), r.bindFramebuffer(r.FRAMEBUFFER, o), o && r.drawBuffers(i ?? [r.NONE]);
    },
    draw({ resolution: E, x: y = 0, y: D = 0 }) {
      r.viewport(y, D, E.width, E.height), r.drawElements(r.TRIANGLES, 6, r.UNSIGNED_SHORT, 0);
    },
    setBlocks(E) {
      r.bindBuffer(r.ARRAY_BUFFER, v), r.bufferData(r.ARRAY_BUFFER, E, r.DYNAMIC_DRAW), r.bindBuffer(r.ARRAY_BUFFER, null);
    },
    drawBlocks({ resolution: E, x: y = 0, y: D = 0 }, z, N) {
      r.viewport(y, D, E.width, E.height), r.drawArrays(r.POINTS, z, N);
    },
    drawTriangle({ resolution: E, x: y = 0, y: D = 0 }) {
      r.viewport(y, D, E.width, E.height), r.drawArrays(r.TRIANGLES, 0, 3);
    },
    post: _
  };
}
function nn(e, n) {
  let t = l1(e, n), a = l1(e, n);
  return {
    get input() {
      return t;
    },
    get output() {
      return a;
    },
    swap() {
      [t, a] = [a, t];
    }
  };
}
const tn = ({ resources: e, SHADERS: n, resolution: t, fullResolution: a = t, tileSize: i, keepSweepHistory: o, draws: r = [["beauty"]], keep: h = [], camera: s, stereo: u, textures: l, blockSize: f, tileByTile: d }) => {
  const c = e.gl, m = { width: i, height: i }, v = [n.pass.draw, ...n.pass.moreDraws].map((g, w) => {
    const R = x1(e, []), T = I1(
      e,
      f ? n.vert.blocks : n.vert.quad,
      g,
      [
        "uSlotsAcross",
        "uWholeTile",
        "uCanvasCorner",
        "uSobolDirections",
        "uSample",
        "uResolution",
        "uCanvasResolution",
        "uvOffset",
        "uvScale",
        ...r[w].map(he),
        "uCameraPosition",
        "uCameraLookAt",
        "uFocalLength",
        "uSensorHeight",
        "uApertureRadius",
        "uFocusDistance",
        "uOrthoScale",
        "uViewDistance",
        "uLens",
        "uLensViews",
        "uGrid"
      ],
      r[w].map((C, G) => c.COLOR_ATTACHMENT0 + G),
      R
    );
    T.prep(), w ? c.uniform1i(T.uSobolDirections, ue) : K3(e, T.uSobolDirections), l == null || l.bind();
    const S = r[w].map((C, G) => {
      const B = G ? q1 + G - 1 : 0;
      c.uniform1i(T[he(C)], B);
      const k = o || h.includes(C) || f && !d;
      return {
        name: C,
        unit: B,
        history: nn(e, m),
        // Keep exact running averages between visits. A single tile stays in the ping-pong pair.
        // The same textures hold the passes for reading back.
        whole: k ? l1(e, t) : f ? l1(e, m) : null,
        /** Whether `whole` is only as large as a tile. */
        oneTile: !k
      };
    });
    return T.post(), { program: T, frameBuffer: R, images: S };
  }), p = v.flatMap((g) => g.images), b = (g) => p.find((w) => w.name === g), _ = x1(e, []), E = (g) => {
    c.bindFramebuffer(c.FRAMEBUFFER, _), c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.TEXTURE_2D, g, 0);
  };
  for (const { whole: g } of p)
    if (g) {
      if (E(g), c.checkFramebufferStatus(c.FRAMEBUFFER) !== c.FRAMEBUFFER_COMPLETE)
        throw Error(`Could not allocate ${o ? "progressive preview history" : "the passes"}`);
      c.bindFramebuffer(c.FRAMEBUFFER, null);
    }
  const y = (g, { x: w, y: R, width: T, height: S }) => {
    const C = new Float32Array(T * S * 4);
    return E(g), c.readPixels(w, R, T, S, c.RGBA, c.FLOAT, C), c.bindFramebuffer(c.FRAMEBUFFER, null), C;
  };
  function D(g, { distance: w, spread: R = 0, lens: T, grid: S } = {}) {
    const [C, G, B] = g.position, k = Math.hypot(C - g.lookAt[0], G - g.lookAt[1], B - g.lookAt[2]);
    if (!Number.isFinite(k) || k <= 0 || !(Number.isFinite(g.sensorHeight) && g.sensorHeight > 0) || !(Number.isFinite(g.focalLength) && g.focalLength > 0) || !Number.isFinite(g.fStop))
      throw new Error("Camera requires a finite lens and distinct position and look-at points");
    const { columns: I = 2, views: L = 0 } = T ?? {}, O = w ?? k;
    if (!(I >= 2)) throw new Error(`A lenticular print needs at least two columns of pixels for each lens, received ${I}`);
    const $ = L === 1 ? 0 : R / (1 - 1 / (L || I)), Q = g.sceneUnit ?? 1;
    if (!(Number.isFinite(Q) && Q > 0)) throw new Error("sceneUnit must be a positive length in metres");
    const H = g.orthoScale ?? 0;
    if (!Number.isFinite(H) || H < 0) throw new Error("Invalid orthographic scale");
    const v1 = g.focalLength / (2 * g.fStop) / (1e3 * Q), { focusAt: T1 } = g, i1 = T1 ? T1.reduce((X, f1, h1) => X + (f1 - g.position[h1]) * (g.lookAt[h1] - g.position[h1]), 0) / k : k;
    if (!(i1 > 0 && Number.isFinite(i1))) throw new Error("focusAt must be a point in front of the camera");
    for (const { program: X } of v)
      X.prep(), c.uniform3fv(X.uCameraPosition, g.position), c.uniform3fv(X.uCameraLookAt, g.lookAt), c.uniform1f(X.uFocalLength, g.focalLength), c.uniform1f(X.uSensorHeight, g.sensorHeight), c.uniform1f(X.uApertureRadius, g.fStop <= 0 ? 0 : v1), c.uniform1f(X.uFocusDistance, i1), c.uniform1f(X.uOrthoScale, H), c.uniform1f(X.uViewDistance, O), c.uniform3f(X.uLens, T ? I : 0, (a.width - I) / 2, $), c.uniform1f(X.uLensViews, L), c.uniform4f(X.uGrid, (S == null ? void 0 : S.columns) ?? 0, (S == null ? void 0 : S.rows) ?? 0, (S == null ? void 0 : S.aspect) ?? 0, S && S.columns * S.rows > 1 ? 2 * Math.atan(R / (2 * O)) : 0), X.post();
  }
  D(s, u);
  function z(g, w, R) {
    for (const { program: T } of v)
      T.prep(), c.uniform1i(T.uWholeTile, +R), c.uniform1i(T.uSlotsAcross, i / f), c.uniform2f(T.uCanvasCorner, w.x, w.y), c.uniform2f(T.uResolution, i, i), c.uniform2f(T.uCanvasResolution, a.width, a.height), T.setBlocks(g), T.post();
  }
  function N(g, w) {
    for (const { program: R, images: T } of v)
      R.prep(), T.forEach(({ unit: S, history: C }, G) => {
        c.activeTexture(c.TEXTURE0 + S), c.bindTexture(c.TEXTURE_2D, C.input), c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0 + G, c.TEXTURE_2D, C.output, 0);
      }), c.activeTexture(c.TEXTURE0), c.uniform1i(R.uSample, g), w(R), R.post();
  }
  const A = ({ x: g, y: w }) => ({ width: Math.min(i, t.width - g), height: Math.min(i, t.height - w) });
  return {
    /** Choose the slots to draw, four numbers each as in blocks.vert.glsl. */
    setSlots: (g, w) => z(g, w, !1),
    /** Take sample number `sample` of their own in `count` of the slots, from number `first`. All slots need it before nextSample(). */
    drawSlots: (g, w, R) => N(R, (T) => T.drawBlocks({ resolution: m }, g, w)),
    /** Choose a whole tile to draw instead of slots. With `continues`, it goes on from the samples in the images. */
    setTile(g, w, R) {
      const { x: T, y: S } = g, { width: C, height: G } = A(g);
      if (z(Float32Array.of(-1, -1, T, S, 3, -1, T, S, -1, 3, T, S), w, !0), !!R) {
        c.activeTexture(c.TEXTURE0);
        for (const { whole: B, oneTile: k, history: I } of p)
          E(B), c.bindTexture(c.TEXTURE_2D, I.input), c.copyTexSubImage2D(c.TEXTURE_2D, 0, 0, 0, k ? 0 : T, k ? 0 : S, C, G);
        c.bindFramebuffer(c.FRAMEBUFFER, null);
      }
    },
    /** Take sample number `sample` in every pixel of the tile. */
    drawTile(g, w) {
      const { width: R, height: T } = A(g);
      c.scissor(0, 0, R, T), c.enable(c.SCISSOR_TEST);
      try {
        N(w, (S) => S.drawTriangle({ resolution: m }));
      } finally {
        c.disable(c.SCISSOR_TEST);
      }
    },
    /** Beauty of the slots or the tile that were drawn last. */
    latest: () => p[0].history.input,
    nextSample() {
      for (const { history: g } of p) g.swap();
    },
    /**
     * Bring the slots into a tile of every image. `gather` puts the tile together in a texture of its own, and `onBeauty`
     * takes beauty as it was and as it is now before the tile goes back into the image.
     */
    gatherSlots({ x: g, y: w }, R, T) {
      p.forEach(({ whole: S, oneTile: C, history: G }, B) => {
        const k = { texture: S, x: C ? 0 : g, y: C ? 0 : w }, I = R(k, G.input);
        B || T(k, I), E(I), c.activeTexture(c.TEXTURE0), c.bindTexture(c.TEXTURE_2D, S), c.copyTexSubImage2D(c.TEXTURE_2D, 0, k.x, k.y, 0, 0, Math.min(i, t.width - g), Math.min(i, t.height - w)), c.bindFramebuffer(c.FRAMEBUFFER, null);
      });
    },
    /** Beauty of the whole canvas. */
    beauty: () => p[0].whole,
    beginView: D,
    /** Read a kept image, bottom row first. Tiles without a finished sweep are zero. */
    readKept: (g, w) => y(b(g).whole, w),
    /** With blocks: read a tile that has all its samples. */
    readBlocks(g, { x: w, y: R, width: T, height: S }) {
      const { whole: C, oneTile: G } = b(g);
      return y(C, { x: G ? 0 : w, y: G ? 0 : R, width: T, height: S });
    },
    /** Read the tile that was drawn last, from its lower left corner. */
    readTile: (g, w, R) => y(b(g).history.input, { x: 0, y: 0, width: w, height: R }),
    execute: ({ bucket: g, sample: w, restoreHistory: R, saveHistory: T }) => {
      const { x: S, y: C } = g, G = Math.min(i, t.width - S), B = Math.min(i, t.height - C), k = G < i || B < i;
      for (const { program: I, frameBuffer: L, images: O } of v) {
        if (I.prep(), R) {
          c.activeTexture(c.TEXTURE0);
          for (const { whole: $, history: Q } of O)
            $ && (E($), c.bindTexture(c.TEXTURE_2D, Q.input), c.copyTexSubImage2D(c.TEXTURE_2D, 0, 0, 0, S, C, G, B));
          c.bindFramebuffer(c.FRAMEBUFFER, L);
        }
        O.forEach(({ unit: $, history: Q }, H) => {
          c.activeTexture(c.TEXTURE0 + $), c.bindTexture(c.TEXTURE_2D, Q.input), c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0 + H, c.TEXTURE_2D, Q.output, 0);
        }), c.activeTexture(c.TEXTURE0), c.uniform2fv(I.uvOffset, g.uvOffset), c.uniform2fv(I.uvScale, g.uvScale), c.uniform1i(I.uSample, w), c.uniform2fv(I.uResolution, [g.size, g.size]), c.uniform2fv(I.uCanvasResolution, [a.width, a.height]), k && (c.scissor(0, 0, G, B), c.enable(c.SCISSOR_TEST));
        try {
          if (I.draw({ resolution: m }), T) for (const { whole: $, history: Q } of O)
            $ && (E(Q.output), c.bindTexture(c.TEXTURE_2D, $), c.copyTexSubImage2D(c.TEXTURE_2D, 0, S, C, 0, 0, G, B));
        } finally {
          k && c.disable(c.SCISSOR_TEST), I.post();
        }
        for (const { history: $ } of O) $.swap();
      }
      return p[0].history.input;
    }
  };
};
function an({ resources: e, SHADERS: n, region: t, exposureScale: a, tileSize: i, blockSize: o, largest: r, keepsBeauty: h }) {
  const s = e.gl, u = { width: t.width, height: t.height }, l = i / o, f = { width: i, height: i }, d = l1(e, r), c = l1(e, r), m = l1(e, f), v = l1(e, f), p = h ? l1(e, u) : void 0, b = x1(e, [m]), _ = x1(e, [c]), E = x1(e, [v]), y = x1(e, []), D = [s.COLOR_ATTACHMENT0], { quad: z } = n.vert, N = I1(e, z, n.pass.gatherSlots, ["uTexture", "uSlots", "uTable", "uSlotsAcross", "uFirstBlock", "uCorner"], D, E), A = I1(e, z, n.pass.noise, ["uTexture", "uEarlier", "uCorner", "uEarlierCorner", "uTileSize", "uCanvasCorner", "uPictureSize", "uExposureScale"], D, b), g = I1(e, z, n.pass.noiseBlocks, ["uTexture", "uTable", "uFirstBlock"], D, _), w = e.buffer();
  s.bindBuffer(s.PIXEL_PACK_BUFFER, w), s.bufferData(s.PIXEL_PACK_BUFFER, r.width * r.height * 16, s.STREAM_READ), s.bindBuffer(s.PIXEL_PACK_BUFFER, null);
  const R = s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS), T = R - 1, S = R - 2, C = (L, O) => {
    s.activeTexture(s.TEXTURE0 + L), s.bindTexture(s.TEXTURE_2D, O);
  };
  N.prep(), s.uniform1i(N.uTexture, 0), s.uniform1i(N.uSlots, S), s.uniform1i(N.uTable, T), s.uniform1i(N.uSlotsAcross, l), N.post(), A.prep(), s.uniform1i(A.uTexture, 0), s.uniform1i(A.uEarlier, S), s.uniform1f(A.uExposureScale, a), s.uniform2f(A.uPictureSize, t.fullWidth, t.fullHeight), A.post(), g.prep(), s.uniform1i(g.uTexture, 0), s.uniform1i(g.uTable, T), g.post();
  let G = { x: 0, y: 0 }, B = r;
  const k = ({ x: L, y: O }) => ({ width: Math.min(i, u.width - L), height: Math.min(i, u.height - O) }), I = ({ x: L, y: O }) => ({ x: (L - G.x) / o, y: (O - G.y) / o });
  return {
    /** Slots that fit side by side in one draw. */
    slots: l ** 2,
    /** Choose the part of the canvas that all calls below are about. */
    setPart(L, O) {
      G = L, B = O;
    },
    /** Say which slots belong to which block, in some rows of the table. */
    setTable(L, [O, $] = [0, B.height]) {
      C(T, d), s.texSubImage2D(s.TEXTURE_2D, 0, 0, O, B.width, $ - O, s.RGBA, s.FLOAT, L, 4 * O * B.width), s.activeTexture(s.TEXTURE0);
    },
    /** Put a tile together from the picture and the samples in the slots. The next call reuses the texture. */
    gather(L, O, $) {
      const { x: Q, y: H } = I(L);
      return N.prep(), s.uniform2i(N.uFirstBlock, Q, H), s.uniform2i(N.uCorner, O.x, O.y), C(S, $), C(0, O.texture), N.draw({ resolution: k(L) }), N.post(), v;
    },
    /** Keep a copy of beauty, to compare with later. */
    keepBeauty(L) {
      return s.bindFramebuffer(s.FRAMEBUFFER, y), s.framebufferTexture2D(s.FRAMEBUFFER, s.COLOR_ATTACHMENT0, s.TEXTURE_2D, L, 0), C(0, p), s.copyTexSubImage2D(s.TEXTURE_2D, 0, 0, 0, 0, 0, u.width, u.height), s.bindFramebuffer(s.FRAMEBUFFER, null), p;
    },
    /** Measure the blocks of a tile that the table lists with new samples. */
    compare(L, O, $) {
      const { width: Q, height: H } = k(L), { x: v1, y: T1 } = I(L);
      A.prep(), s.uniform2i(A.uEarlierCorner, O.x, O.y), s.uniform2i(A.uCorner, $.x, $.y), s.uniform2i(A.uTileSize, Q, H), s.uniform2f(A.uCanvasCorner, t.x + L.x, t.y + L.y), C(S, O.texture), C(0, $.texture), A.draw({ resolution: f }), A.post(), g.prep(), s.uniform2i(g.uFirstBlock, v1, T1), C(0, m), g.draw({ resolution: { width: l, height: l }, x: v1, y: T1 }), g.post();
    },
    /** Ask for the measurements of all blocks. Collect them once the GPU has finished everything up to here. */
    request() {
      s.bindFramebuffer(s.FRAMEBUFFER, _), s.bindBuffer(s.PIXEL_PACK_BUFFER, w), s.readPixels(0, 0, B.width, B.height, s.RGBA, s.FLOAT, 0), s.bindBuffer(s.PIXEL_PACK_BUFFER, null), s.bindFramebuffer(s.FRAMEBUFFER, null);
    },
    /** The mean square change of each block, in steps of 255, from the lower left. */
    collect() {
      const L = new Float32Array(B.width * B.height * 4);
      return s.bindBuffer(s.PIXEL_PACK_BUFFER, w), s.getBufferSubData(s.PIXEL_PACK_BUFFER, 0, L), s.bindBuffer(s.PIXEL_PACK_BUFFER, null), Float32Array.from({ length: L.length / 4 }, (O, $) => Math.max(L[4 * $], L[4 * $ + 1]));
    }
  };
}
const Ne = ({ resources: e, SHADERS: n, region: t, exposureScale: a }) => {
  const i = e.gl, o = { width: i.drawingBufferWidth, height: i.drawingBufferHeight }, r = e.texture();
  i.bindTexture(i.TEXTURE_2D, r), i.texStorage2D(i.TEXTURE_2D, 1, i.RGBA8, o.width, o.height), i.texParameteri(i.TEXTURE_2D, i.TEXTURE_MIN_FILTER, i.LINEAR), i.texParameteri(i.TEXTURE_2D, i.TEXTURE_MAG_FILTER, i.LINEAR), i.texParameteri(i.TEXTURE_2D, i.TEXTURE_WRAP_S, i.CLAMP_TO_EDGE), i.texParameteri(i.TEXTURE_2D, i.TEXTURE_WRAP_T, i.CLAMP_TO_EDGE), i.bindTexture(i.TEXTURE_2D, null);
  const h = x1(e, [r]), s = I1(
    e,
    n.vert.quad,
    n.pass.view,
    ["uTexture", "uCanvasResolution", "uCanvasCorner", "uPictureSize", "uExposureScale"],
    [i.COLOR_ATTACHMENT0],
    h
  );
  if (s.prep(), i.checkFramebufferStatus(i.FRAMEBUFFER) !== i.FRAMEBUFFER_COMPLETE)
    throw Error("Could not allocate the post-processing image");
  i.clearColor(0, 0, 0, 1), i.clear(i.COLOR_BUFFER_BIT), s.post();
  const u = I1(e, n.vert.quad, n.pass.post, ["uTexture", "uCanvasCorner", "uPictureSize"]);
  for (const p of [s, u])
    p.prep(), i.uniform2f(p.uCanvasCorner, t.x, t.y), i.uniform2f(p.uPictureSize, t.fullWidth, t.fullHeight), p.post();
  const l = { resolution: o }, f = (p) => {
    u.prep(), i.activeTexture(i.TEXTURE0), i.bindTexture(i.TEXTURE_2D, r), i.uniform1i(u.uTexture, 0), u.draw(p), u.post();
  }, d = (p, b, _) => {
    s.prep(), i.activeTexture(i.TEXTURE0), i.bindTexture(i.TEXTURE_2D, b), i.uniform1i(s.uTexture, 0), i.uniform1f(s.uExposureScale, _), s.uCanvasResolution && i.uniform2f(s.uCanvasResolution, o.width, o.height), s.draw(p), s.post();
  }, c = (p, b, _ = a) => {
    const E = { x: p.x, y: p.y, resolution: { width: p.size, height: p.size } };
    return d(E, b, _), E;
  };
  let m = !1, v;
  return {
    /** Show a beauty pass that the host hands back, one tile at a time as in a render, then post-process it all. */
    showBeauty(p, b, _, E = a) {
      v ?? (v = l1(e, { width: _[0].size, height: _[0].size })), i.enable(i.SCISSOR_TEST), i.pixelStorei(i.UNPACK_ROW_LENGTH, b.width);
      try {
        for (const y of _) {
          const D = Math.max(b.x, y.x), z = Math.min(b.x + b.width, y.x + y.size), N = Math.max(b.y, y.y), A = Math.min(b.y + b.height, y.y + y.size);
          D >= z || N >= A || (i.activeTexture(i.TEXTURE0), i.bindTexture(i.TEXTURE_2D, v), i.texSubImage2D(
            i.TEXTURE_2D,
            0,
            D - y.x,
            N - y.y,
            z - D,
            A - N,
            i.RGBA,
            i.FLOAT,
            p,
            ((N - b.y) * b.width + D - b.x) * 4
          ), i.scissor(D, N, z - D, A - N), c(y, v, E));
        }
      } finally {
        i.pixelStorei(i.UNPACK_ROW_LENGTH, 0), i.disable(i.SCISSOR_TEST);
      }
      f(l), m = !1;
    },
    /** Put a tile of light into the image without showing it yet. */
    develop: c,
    /** The same for the whole canvas. */
    developAll(p) {
      d(l, p, a);
    },
    /** Show the image as it is now. */
    showAll() {
      f(l), m = !1;
    },
    execute: (p, b, _) => {
      const E = c(p, b);
      m = !_, f(_ ? l : E);
    },
    finishPreview: () => {
      m && f(l);
    }
  };
};
function rn({ width: e, height: n }, t, a, i = 1) {
  if (!Number.isSafeInteger(t) || t <= 0) throw Error("Tile size must be a positive integer");
  const o = i * Math.ceil(Math.min(t, Math.max(e, n)) / i), { x: r, y: h, fullWidth: s, fullHeight: u } = a ?? { x: 0, y: 0, fullWidth: e, fullHeight: n }, l = [];
  for (let f = 0; f < e; f += o)
    for (let d = 0; d < n; d += o) {
      const c = (r + f) / s, m = (h + d) / u;
      l.push({ x: f, y: d, size: o, uvOffset: [c, m], uvScale: [(r + f + o) / s - c, (h + d + o) / u - m] });
    }
  return l;
}
const on = o1({
  position: !0,
  lookAt: !0,
  focusAt: !0,
  focalLength: !0,
  sensorHeight: !0,
  fStop: !0,
  sceneUnit: !0,
  orthoScale: !0
});
function sn(e = {}) {
  _1(e, on, "camera.");
  const { position: n = [0, 0, 4], lookAt: t = [0, 0, 0], focalLength: a = 35, sensorHeight: i = 24, fStop: o = 0, ...r } = e;
  return { position: n, lookAt: t, focalLength: a, sensorHeight: i, fStop: o, ...r };
}
var cn = `SDF map(vec3 point) {
    return SDF(sdSphere(point, 1.0), vec3(0.0));
}`, ln = `Material getMaterial(Hit hit) {
    return newMaterial();
}`, fn = `vec3 environment(vec3 direction) {
    vec3 sky = mix(vec3(0.12), vec3(0.35, 0.50, 0.75), 0.5 + 0.5 * direction.y);
    vec3 toSun = normalize(vec3(-0.6, 0.8, 0.75));
    float sun = smoothstep(0.95, 0.98, dot(direction, toSun));
    return sky + vec3(5.0) * sun;
}`;
const hn = o1({
  map: !0,
  disableContactTracing: !0,
  getMaterial: !0,
  environment: !0,
  bounds: !0,
  nextCellWall: !0,
  surfaceNormal: !0,
  aovs: !0,
  textures: !0,
  camera: !0,
  lights: !0,
  samplingTargets: !0,
  fog: !0
});
function Ee(e = {}) {
  B1(e, s3, "scene."), _1(e, hn, "scene.");
  const { map: n = cn, disableContactTracing: t = !1, getMaterial: a = ln, environment: i = fn, lights: o = [], camera: r, ...h } = e;
  return { map: n, disableContactTracing: t, getMaterial: a, environment: i, lights: o, camera: sn(r), ...h };
}
const un = o1({ min: !0, max: !0 }), Oe = 1e9;
function dn(e = {}) {
  _1(e, un, "bounds.");
  const { min: n = [-1 / 0, -1 / 0, -1 / 0], max: t = [1 / 0, 1 / 0, 1 / 0] } = e;
  for (const [i, o] of Object.entries({ min: n, max: t }))
    if (!Array.isArray(o) || o.length !== 3 || !o.every((r) => typeof r == "number" && !Number.isNaN(r)))
      throw Error(`bounds.${i} must be three numbers, which can be Infinity, received ${o}`);
  if (!n.every((i, o) => i < t[o])) throw Error("bounds.min must be below bounds.max on every axis");
  if (![...n, ...t].some(Number.isFinite)) return "";
  const a = (i, o) => `vec3(${i.map((r) => Math.min(Oe, Math.max(-Oe, r + o * 1e-3 * Math.max(1, Math.abs(r)))).toExponential(9)).join(", ")})`;
  return `#define SCENE_HAS_BOUNDS
const vec3 BOUNDS_LOW = ${a(n, -1)}, BOUNDS_HIGH = ${a(t, 1)};`;
}
const mn = o1({ density: !0, color: !0, falloff: !0, ground: !0, forward: !0, maxScatters: !0 });
function pn(e) {
  if (!e) return "";
  _1(e, mn, "fog.");
  const { density: n, color: t = [1, 1, 1], falloff: a = 1, ground: i = 0, forward: o = 0, maxScatters: r = 1 } = e;
  if (!(Number.isFinite(n) && n >= 0)) throw Error(`fog.density must be 0 or more, received ${n}`);
  if (!(Number.isFinite(a) && a >= 0)) throw Error(`fog.falloff must be 0 or more, received ${a}`);
  if (!Number.isFinite(i)) throw Error(`fog.ground must be a number, received ${i}`);
  if (!(o >= -1 && o <= 1)) throw Error(`fog.forward must be from -1 to 1, received ${o}`);
  if (!(Array.isArray(t) && t.length === 3 && t.every((s) => s >= 0 && s <= 1)))
    throw Error("fog.color must be three numbers from 0 to 1");
  if (ce("fog.maxScatters", r), n === 0) return "";
  const h = (s) => s.toExponential(9);
  return `#define FOG
const int FOG_MAX_SCATTERS = ${r};
const float FOG_DENSITY = ${h(n)}, FOG_FALLOFF = ${h(a)}, FOG_GROUND = ${h(i)};
// At exactly 1 or -1, light would never turn aside at all.
const float FOG_FORWARD = ${h(Math.abs(o) < 1e-3 ? 0 : Math.max(-0.99, Math.min(0.99, o)))};
const vec3 FOG_COLOR = vec3(${t.map(h).join(", ")});`;
}
const Me = {
  sun: o1({ type: !0, direction: !0, angle: !0, emission: !0, feather: !0, visible: !0 }),
  sphere: o1({ type: !0, position: !0, radius: !0, emission: !0, feather: !0, visible: !0 }),
  rect: o1({
    type: !0,
    position: !0,
    lookAt: !0,
    width: !0,
    height: !0,
    emission: !0,
    rounded: !0,
    feather: !0,
    spread: !0,
    visible: !0
  }),
  tube: o1({ type: !0, from: !0, to: !0, radius: !0, emission: !0, rounded: !0, feather: !0, spread: !0, visible: !0 }),
  spot: o1({ type: !0, position: !0, radius: !0, lookAt: !0, spread: !0, feather: !0, emission: !0, visible: !0 })
}, z1 = (e) => e.toExponential(9), w1 = (e) => `vec${e.length}(${e.map(z1).join(", ")})`, U1 = [0, 0, 0], be = { focus: 0, gain: 1 };
function vn(e) {
  if (e === 180) return be;
  const n = e * Math.PI / 360, t = 1 / Math.tan(n);
  return { focus: t, gain: 1 / (1 - n * t) };
}
function gn(e, n, t, a) {
  if (e === 180) return be;
  const i = 1e3, o = (s, u) => {
    let l = 0;
    for (let f = 0; f < i; f++) {
      const d = (f + 0.5) / i * s, c = 4 * n * a * Math.cos(d) + Math.PI * a * Math.hypot(a * Math.sin(d), t * Math.cos(d));
      l += Math.max(0, 1 - u * Math.tan(d)) * c * Math.cos(d) * s / i;
    }
    return l;
  }, r = e * Math.PI / 360, h = 1 / Math.tan(r);
  return { focus: h, gain: o(Math.PI / 2, 0) / o(r, h) };
}
const Sn = (e, n) => [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]];
function se(e, n) {
  const t = (f) => {
    throw Error(n + f);
  }, a = (f, d) => Array.isArray(d) && d.length === 3 && d.every(Number.isFinite) ? d : t(`.${f} must be three finite numbers`), i = (f, d) => {
    const c = a(f, d), m = Math.hypot(...c);
    return m > 0 && Number.isFinite(m) ? c.map((v) => v / m) : t(`.${f} must not be zero`);
  }, o = (f, d, c, m, v = "") => typeof d == "number" && Number.isFinite(d) && d > c && d <= m ? d : t(`.${f} must be more than ${c}${m < 1 / 0 ? ` and at most ${m}` : ""}${v}, received ${d}`), r = () => {
    if (e.emission === void 0) return;
    const f = a("emission", e.emission);
    return f.every((d) => d >= 0) ? f : t(".emission must not be negative");
  }, h = (f, d) => {
    const c = a("lookAt", d).map((v, p) => v - f[p]), m = Math.hypot(...c);
    return m > 0 && Number.isFinite(m) ? c.map((v) => v / m) : t(".lookAt must be away from its position");
  };
  B1(e, { ...l3, ...(e == null ? void 0 : e.type) === "rect" && f3, ...(e == null ? void 0 : e.type) === "spot" && h3 }, n + "."), (e == null ? void 0 : e.visible) !== void 0 && (typeof e.visible != "boolean" && t(`.visible must be true or false, received ${e.visible}`), e.emission === void 0 && t(".visible only works with emission, for lights that the renderer draws"));
  const s = (f) => {
    const d = e[f];
    return d === void 0 ? 0 : (typeof d == "number" && d >= 0 && d <= 1 || t(`.${f} must be from 0 to 1, received ${d}`), e.emission === void 0 && t(`.${f} only works with emission, for lights that the renderer draws`), d);
  }, u = () => {
    const { spread: f } = e;
    return f === void 0 ? 180 : (e.emission === void 0 && t(".spread only works with emission, for lights that the renderer draws"), o("spread", f, 0, 180, " degrees"));
  };
  (e == null ? void 0 : e.spread) !== void 0 && (e.type === "sun" || e.type === "sphere") && t(".spread only works on a rect, a tube or a spot");
  const l = (f, d, c, { u: m = U1, v = U1, size: p = 0, beam: b = [10, 11], feather: _ = s("feather"), spread: { focus: E, gain: y } = be }) => `Light(${f}, ${w1(d)}, ${w1(m)}, ${w1(v)}, ${z1(p)}, ${w1(b)}, ${z1(_)}, ${z1(E)}, ${w1((c ?? U1).map((D) => D * y))}, ${e.visible === !0}, ${c !== void 0})`;
  switch (Object.prototype.hasOwnProperty.call(Me, e == null ? void 0 : e.type) && _1(e, Me[e.type], n + ".", `A ${e.type} light`), e == null ? void 0 : e.type) {
    case "sun": {
      const f = i("direction", e.direction), d = r(), { angle: c = d && 0.53 } = e;
      if (c === void 0) return t(".angle is needed for a sun that environment() draws, without emission. It says how wide the sun is there");
      const m = 2 * Math.sin(o("angle", c, 0, 180, " degrees") * Math.PI / 720) ** 2;
      return d ? l("SUN_DISC", f, d, { size: m }) : l("SUN_LOBE", f, d, { size: Math.LN2 / m });
    }
    case "sphere":
      return l("BALL", a("position", e.position), r(), { size: o("radius", e.radius, 0, 1 / 0) });
    case "rect": {
      const f = a("position", e.position), d = h(f, e.lookAt), c = o("width", e.width, 0, 1 / 0), m = o("height", e.height, 0, 1 / 0), v = Math.hypot(d[0], d[2]), p = v > 1e-9 ? [d[2] / v, 0, -d[0] / v] : [1, 0, 0], b = p.map((E) => E * c / 2), _ = Sn(d, p).map((E) => E * m / 2);
      return l("PANEL", f, r(), { u: b, v: _, size: s("rounded"), spread: vn(u()) });
    }
    case "tube": {
      const f = a("from", e.from), d = a("to", e.to), c = o("radius", e.radius, 0, 1 / 0), m = d.map((b, _) => (b - f[_]) / 2), v = Math.hypot(...m);
      v > 0 && Number.isFinite(v) || t(".from and .to must be apart");
      const p = s("rounded") * Math.min(c, v);
      return l("TUBE", f.map((b, _) => b + m[_]), r(), {
        u: m,
        v: [p, 0, 0],
        size: c,
        spread: gn(u(), v - p, p, c)
      });
    }
    case "spot": {
      const f = o("spread", e.spread, 0, 360, " degrees") * Math.PI / 360, d = a("position", e.position);
      return l("BALL", d, r() ?? t(".emission is required for a spot"), {
        u: h(d, e.lookAt),
        size: o("radius", e.radius, 0, 1 / 0),
        // The beam fades instead of the ball's glow. A sliver of fade keeps a hard edge defined.
        beam: [f * (1 - Math.max(s("feather"), 1e-4)), f],
        feather: 0
      });
    }
    default:
      return t(`.type must be 'sun', 'sphere', 'rect', 'tube' or 'spot', received ${JSON.stringify(e == null ? void 0 : e.type)}`);
  }
}
function En(e = [], n = [], t) {
  if (!Array.isArray(n)) throw Error("scene.samplingTargets must be an array");
  const a = e.map((u, l) => se(u, `lights[${l}]`)).filter((u, l) => {
    var f;
    return ((f = e[l].emission) == null ? void 0 : f.every((d) => d === 0)) !== !0;
  });
  n.forEach((u, l) => {
    const f = `samplingTargets[${l}]`;
    if ((u == null ? void 0 : u.type) !== "rect" && (u == null ? void 0 : u.type) !== "sphere" && (u == null ? void 0 : u.type) !== "tube")
      throw Error(`${f}.type must be 'rect', 'sphere' or 'tube'`);
    if (u.emission !== void 0) throw Error(`${f}.emission is not a setting. To add light, use lights instead`);
    a.push(se(u, f));
  });
  const i = Array.isArray(t) ? void 0 : t;
  if (Array.isArray(t) && t.forEach((u, l) => a.push(se(u, `suns[${l}]`))), i && a.push(`Light(WHOLE_SKY, ${w1(U1)}, ${w1(U1)}, ${w1(U1)}, ${z1(i.size)}, ${w1([10, 11])}, 0.0, 0.0, ${w1([i.average, i.average, i.average])}, false, true)`), !a.length) return "";
  const o = a.map((u) => u.endsWith("true)")), r = e.some((u) => (u.type === "rect" || u.type === "tube") && (u.spread ?? 180) < 180), h = r || e.some((u) => u.type !== "sun" && u.feather), s = e.some((u) => u.type === "tube") || n.some((u) => u.type === "tube");
  return `#define LIGHT_COUNT ${a.length}${h ? `
#define FEATHERED_LIGHTS` : ""}${r ? `
#define SPREAD_LIGHTS` : ""}${s ? `
#define TUBE_LIGHTS` : ""}${i ? `
#define SKY_LIGHT` : ""}
const bool ANY_DRAWN = ${o.includes(!0)}, ANY_UNDRAWN = ${o.includes(!1)};
const Light LIGHTS[LIGHT_COUNT] = Light[LIGHT_COUNT](
    ${a.join(`,
    `)});`;
}
var bn = `#version 300 es

precision highp int;
precision highp float;

#include <math>

#define MAX_DISTANCE _MAX_DISTANCE_

#define MAX_STEPS _MAX_STEPS_
#define STEP_SCALE _STEP_SCALE_
#define CELL_WALL_REACH _CELL_WALL_REACH_
#define EPSILON 0.0001
#define NUDGE (EPSILON * 2.0)

#define SSS_MAX_STEPS 1024u
#define SSS_MAX_QUERIES 8192

#define MIN_BOUNCES _MIN_BOUNCES_

#ifdef DEBUG_DRAW_NORMALS
#define MAX_BOUNCES 1
#else
#define MAX_BOUNCES _MAX_BOUNCES_
#endif`, yn = `uniform int uSample; 
uniform vec2 uResolution;
uniform sampler2D uTexture;

uniform vec2 uCanvasCorner;
uniform vec2 uPictureSize;`, Xe = `in vec3 aPosition;
in vec2 aTexcoord;

out vec2 vTexcoord;

void main() {
    gl_Position = vec4(aPosition, 1.0);
    vTexcoord = aTexcoord;
}`, wn = `in vec4 aBlock; 

uniform bool uWholeTile; 

uniform int uSlotsAcross;

flat out vec2 blockShift; 
flat out int blockSamples;

void main() {
    if (uWholeTile) {
        gl_Position = vec4(aBlock.xy, 0.0, 1.0);
        blockShift = uCanvasCorner + aBlock.zw;
        blockSamples = 0;
        return;
    }
    int slot = int(aBlock.x);
    vec2 corner = vec2(slot % uSlotsAcross, slot / uSlotsAcross);
    float across = float(uSlotsAcross);
    gl_Position = vec4((corner + 0.5) / across * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = float(BLOCK_SIZE);
    blockShift = uCanvasCorner + (aBlock.yz - corner) * float(BLOCK_SIZE);
    blockSamples = int(aBlock.w);
}`, xn = `vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + 1.0 * C.xxx;
    vec3 x2 = x0 - i2 + 2.0 * C.xxx;
    vec3 x3 = x0 - 1. + 3.0 * C.xxx;

    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`, _n = `uniform highp usampler2D uSobolDirections;

#ifdef DRAWS_BLOCKS
#define SAMPLE_NUMBER (blockSamples + uSample)
#else
#define SAMPLE_NUMBER uSample
#endif

uint sobolIndex, sobolGray, sobolPixelKey, sobolBounce;

uint sobolHash(uint x) {
    x ^= x >> 16u;
    x *= 0x7feb352du;
    x ^= x >> 15u;
    x *= 0x846ca68bu;
    return x ^ (x >> 16u);
}

uint sobolReverse(uint x) {
    x = ((x >> 1u) & 0x55555555u) | ((x & 0x55555555u) << 1u);
    x = ((x >> 2u) & 0x33333333u) | ((x & 0x33333333u) << 2u);
    x = ((x >> 4u) & 0x0f0f0f0fu) | ((x & 0x0f0f0f0fu) << 4u);
    x = ((x >> 8u) & 0x00ff00ffu) | ((x & 0x00ff00ffu) << 8u);
    return (x >> 16u) | (x << 16u);
}

void startSobol(uvec2 pixel, uint index) {
    sobolIndex = index;
    sobolGray = index ^ (index >> 1u);
    sobolPixelKey = sobolHash(sobolHash(pixel.x) ^ pixel.y);
    sobolBounce = 0u;
}

const uint CAMERA_X = 0u, CAMERA_Y = 1u;
const uint BASE_FACET = 2u, DIFFUSE_DIRECTION = 4u;
const uint LOBE_SELECTION = 258u, PATH_ROULETTE = 259u;
const uint SHEEN_WEIGHT = 389u, COAT_FACET = 391u, SHEEN_DIRECTION = 393u;
const uint FLIGHT_DISTANCE = 773u, FLIGHT_CHANNEL = 774u, PHASE_DIRECTION = 775u;

const uint SOBOL_LAST_ROW = max(SHEEN_DIRECTION + 1u + 6u * 63u, PHASE_DIRECTION + 1u + 4u * 63u + 256u * 3u);
bool sobolCoordinatesExceedTable[SOBOL_LAST_ROW < _SOBOL_ROWS_u ? 1 : -1];

uint sobolScramble(uint value, uint key) {
    value = sobolReverse(value);
    value ^= value * 0x3d20adeau;
    value += key;
    value *= (key >> 16u) | 1u;
    value ^= value * 0x05526c56u;
    value ^= value * 0x53a22864u;
    return sobolReverse(value);
}

float sobolSample(uint row, uint block) {
    uint dimensionKey = sobolHash(row);
    if (block != 0u) dimensionKey = sobolHash(row ^ sobolHash(block));
    uint value = 0u;
    for (uint bit = 0u, gray = sobolGray; gray != 0u; bit++, gray >>= 1u) {
        if ((gray & 1u) == 0u) continue;
        uint column = block == 0u
            ? texelFetch(uSobolDirections, ivec2(int(bit), int(row)), 0).r
            : (sobolHash(dimensionKey + bit) | 1u) << (31u - bit);
        value ^= column;
    }
    return float(sobolScramble(value, sobolHash(sobolPixelKey ^ dimensionKey)) >> 8u) * (1.0 / 16777216.0);
}

const uint LIGHT_POINT = 1u, SCATTER_DISTANCE = 2u, WAVELENGTH = 3u, BUMPS = 4u, WALK_LIGHT = 5u, THROUGH_LIGHT = 6u, LENS_POINT = 7u;

const uint MIST_PATH = 24u;

vec2 shuffledPair(uint purpose) {
    uint key = sobolHash(sobolPixelKey ^ sobolHash(0x51633e2du + 16u * sobolBounce + purpose));
    uint index = sobolScramble(sobolIndex, key);
    uvec2 value = uvec2(sobolReverse(index), 0u);
    for (uint column = 1u << 31u; index != 0u; index >>= 1u, column ^= column >> 1u)
        if ((index & 1u) != 0u) value.y ^= column;
    value = uvec2(sobolScramble(value.x, sobolHash(key ^ 1u)), sobolScramble(value.y, sobolHash(key ^ 2u)));
    return vec2(value >> 8u) * (1.0 / 16777216.0);
}

const uint DEEP_DISTANCE = 200u, DEEP_DIRECTION = 201u;

vec2 randomPair(uint draw) {
    uint key = sobolHash(sobolPixelKey ^ sobolHash(sobolIndex ^ sobolHash(256u * sobolBounce + draw)));
    return vec2(key >> 8u, sobolHash(key + 1u) >> 8u) * (1.0 / 16777216.0);
}

float surfaceSample(uint first, uint stride) {
    return sobolSample(first + stride * (sobolBounce % 64u), sobolBounce / 64u);
}

vec2 surfacePair(uint first, uint stride) {
    return vec2(surfaceSample(first, stride), surfaceSample(first + 1u, stride));
}

float interiorSample(uint first, uint stepIndex) {
    uint row = first + 4u * (sobolBounce % 64u) + 256u * (stepIndex % 4u);
    uint block = sobolBounce / 64u;
    if (stepIndex >= 4u) block = 0x80000000u | (sobolHash(stepIndex / 4u) ^ block);
    return sobolSample(row, block);
}

vec2 sampleHexagonalLens() {
    vec2 u = shuffledPair(LENS_POINT);
    float around = u.x * 6.0, sector = min(floor(around), 5.0);
    float a0 = sector * (TAU / 6.0);
    vec2 v0 = vec2(cos(a0), sin(a0));
    vec2 v1 = vec2(cos(a0 + TAU / 6.0), sin(a0 + TAU / 6.0));
    return sqrt(u.y) * mix(v0, v1, around - sector);
}`, Tn = `void orthonormalBasis(in vec3 n, out vec3 tangent, out vec3 bitTangent) {
    if (n.z < 0.) {
        float a = 1.0 / (1.0 - n.z);
        float b = n.x * n.y * a;
        tangent = vec3(1.0 - n.x * n.x * a, -b, n.x);
        bitTangent = vec3(b, n.y * n.y * a - 1.0, -n.y);
    } else {
        float a = 1.0 / (1.0 + n.z);
        float b = -n.x * n.y * a;
        tangent = vec3(1.0 - n.x * n.x * a, b, -n.x);
        bitTangent = vec3(b, 1.0 - n.y * n.y * a, -n.y);
    }
}

vec3 toWorld(vec3 x, vec3 y, vec3 z, vec3 v) { return v.x * x + v.y * y + v.z * z; }
vec3 toLocal(vec3 x, vec3 y, vec3 z, vec3 v) { return vec3(dot(v, x), dot(v, y), dot(v, z)); }

vec3 cosineSampleHemisphere(vec3 n, vec2 sampleUV) {
    float u = sampleUV.x;
    float v = sampleUV.y;

    float r = sqrt(u);
    float angle = TAU * v;

    vec3 sdir, tdir;
    if (abs(n.x) < 0.5) {
        sdir = normalize(cross(n, vec3(1.0, 0.0, 0.0)));
    } else {
        sdir = normalize(cross(n, vec3(0.0, 1.0, 0.0)));
    }

    tdir = normalize(cross(n, sdir));

    vec3 direction = r * cos(angle) * sdir + r * sin(angle) * tdir + sqrt(1.0 - u) * n;

    float threshold = 1e-4;
    if (abs(dot(direction, n)) < threshold)
        direction = normalize(mix(direction, n, threshold));

    if (dot(direction, n) < 0.0)
        direction = -direction;

    return normalize(direction);
}

vec3 uniformSphere(vec2 sampleUV) {
    float z = 1.0 - 2.0 * sampleUV.x;
    float r = sqrt(max(0.0, 1.0 - z * z));
    float angle = TAU * sampleUV.y;
    return vec3(r * cos(angle), r * sin(angle), z);
}`, An = `uniform vec3 uCameraPosition;
uniform vec3 uCameraLookAt;
uniform float uFocalLength;
uniform float uSensorHeight;
uniform float uApertureRadius;
uniform float uFocusDistance;
uniform float uOrthoScale;
uniform float uViewDistance; 
uniform vec3 uLens; 
uniform float uLensViews; 
uniform vec4 uGrid; 

float stereoOffset = 0.0;

float placeUnderLens(float column, float jitter) {
    if (uLens.x <= 0.0) return column + jitter;
    
    float edge = column - 0.5 - uLens.y, lens = floor(edge / uLens.x), strips = max(uLensViews, 1.0);
    vec2 covers = (edge - lens * uLens.x + vec2(0, 1)) * strips / uLens.x;
    float at = mix(covers.x, covers.y, jitter + 0.5), strip = floor(at), next = floor(strip / strips);
    vec2 part = vec2(max(strip, covers.x), min(strip + 1.0, covers.y));
    
    float across = clamp((at - part.x) / max(part.y - part.x, 1e-6), 0.0, 1.0);
    float view = uLensViews > 0.0 ? strip + 0.5 : 0.5 * (part.x + part.y);
    stereoOffset = (0.5 - view / strips + next) * uLens.z;
    return (lens + next + across) * uLens.x + uLens.y;
}

vec2 placeInView(vec2 pixel, vec2 jitter) {
    if (uGrid.x > 0.0) {
        
        vec2 scale = uGrid.xy / uCanvasResolution, at = pixel * scale, view = floor(at);
        stereoOffset = tan(((view.y * uGrid.x + view.x) / max(uGrid.x * uGrid.y - 1.0, 1.0) - 0.5) * uGrid.w) * uViewDistance;
        return (at - view + jitter * scale - 0.5) * vec2(uGrid.z, 1.0);
    }
    vec2 place = vec2(placeUnderLens(pixel.x, jitter.x), pixel.y + jitter.y);
    return (place - 0.5 * uCanvasResolution) / uCanvasResolution.y;
}

void cameraRayProjection(vec2 uv, out vec3 rayOrigin, out vec3 rayDirection) {
    vec3 forward = normalize(uCameraLookAt - uCameraPosition);
    
    
    vec3 worldUp = (forward.x == 0.0 && forward.z == 0.0) ? vec3(0.0, 0.0, forward.y) : vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(forward, worldUp));
    vec3 up = normalize(cross(right, forward));
    if (uOrthoScale > 0.0) {
        rayOrigin = uCameraPosition + right * uv.x * uOrthoScale + up * uv.y * uOrthoScale;
        rayDirection = normalize(forward);
        if (stereoOffset != 0.0) {
            
            rayOrigin += right * stereoOffset;
            rayDirection = normalize(forward - right * (stereoOffset / uViewDistance));
        }
        return;
    }

    
    vec2 film = uv * (uSensorHeight / uFocalLength);
    
    vec3 eye = uCameraPosition + right * stereoOffset;
    film.x -= stereoOffset / uViewDistance;
    vec3 direction = mat3(right, up, -forward) * normalize(vec3(film, -1.0));
    if (uApertureRadius <= 0.0) {
        rayOrigin = eye;
        rayDirection = direction;
        return;
    }

    vec2 lens = sampleHexagonalLens() * uApertureRadius;
    vec3 apertureOffset = -right * lens.x + up * lens.y;
    rayOrigin = eye + apertureOffset;
    
    vec3 focalPoint = eye + direction * (uFocusDistance / dot(direction, forward));
    rayDirection = normalize(focalPoint - rayOrigin);
}`, Ln = `#ifndef PATH_MARCHER_SDF
#define PATH_MARCHER_SDF

struct SDFBounds {
    bool hasOuterRadius;
    float outerRadius;
    bool hasInnerRadius;
    float innerRadius;
};

#ifdef KEEPS_PIECES

struct SDF {
    float dist;
    vec3 matID;
    int piece; 
};

int pieceCount = 0;
bool inGlass = false; 

SDF newSDF(float dist, vec3 matID) { return SDF(dist, matID, 0); }
#define SDF(dist, matID) newSDF(dist, matID)

bool sameID(vec3 a, vec3 b) { return all(lessThan(abs(a - b), vec3(1e-3))); }
#else
struct SDF {
    float dist;
    vec3 matID;
};
#endif

#include <sdfShapes>
#include <sdfTransforms>
#include <sdfOperations>
#endif`, Rn = `float sdPlane(vec3 p, vec3 n, float h) { return dot(p, n) + h; }

float sdPlane(vec3 p, vec4 v) { return sdPlane(p, v.xyz, v.w); }

float sdSphere(vec3 p, float s) { return length(p) - s; }

float sdTorus(vec3 p, float radius, float tube) {
    return length(vec2(length(p.xz) - radius, p.y)) - tube;
}

float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdCappedCylinder(vec3 p, float h, float r) {
    vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float pmQuadEdge(vec3 edge, vec3 p) {
    vec3 v = edge * clamp(dot(edge, p) / dot(edge, edge), 0.0, 1.0) - p;
    return dot(v, v);
}

float udQuad(in vec3 v1, in vec3 v2, in vec3 v3, in vec3 v4, in vec3 p) {

    if (dot(cross(v2 - v1, v4 - v1), cross(v4 - v3, v2 - v3)) < 0.0) {
        vec3 tmp = v3;
        v3 = v4;
        v4 = tmp;
    }

    vec3 v21 = v2 - v1;
    vec3 p1 = p - v1;
    vec3 v32 = v3 - v2;
    vec3 p2 = p - v2;
    vec3 v43 = v4 - v3;
    vec3 p3 = p - v3;
    vec3 v14 = v1 - v4;
    vec3 p4 = p - v4;
    vec3 nor = cross(v21, v14);

    float sides = sign(dot(cross(v21, nor), p1)) + sign(dot(cross(v32, nor), p2))
                + sign(dot(cross(v43, nor), p3)) + sign(dot(cross(v14, nor), p4));
    return sqrt(sides < 3.0
        ? min(min(pmQuadEdge(v21, p1), pmQuadEdge(v32, p2)), min(pmQuadEdge(v43, p3), pmQuadEdge(v14, p4)))
        : dot(nor, p1) * dot(nor, p1) / dot(nor, nor));
}

float udQuad(vec3 v1, vec3 v2, vec3 v3, vec3 v4, vec3 p, float thickness) {
    return udQuad(v1, v2, v3, v4, p) - thickness;
}`, Dn = `SDF opUnion(SDF a, SDF b) {
#ifdef KEEPS_PIECES
    if (a.piece == 0) a.piece = ++pieceCount;
    if (b.piece == 0) b.piece = ++pieceCount;
    
    
    if (inGlass && a.dist < 0.0) a.dist = max(a.dist, -abs(b.dist));
#endif
    if (a.dist < b.dist) b = a;
    return b;
}

SDF opUnionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 + 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) - k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opIntersection(SDF a, SDF b) {
#ifdef KEEPS_PIECES
    
    a.piece = b.piece = a.piece != 0 ? a.piece : b.piece;
#endif
    if (a.dist > b.dist) b = a;
    return b;
}

SDF opIntersectionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 - 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) + k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opSubtract(SDF a, SDF b) {
    b.dist = -b.dist;
    return opIntersection(a, b);
}

SDF opSubtractSmooth(SDF a, SDF b, float k) {
    b.dist = -b.dist;
    return opIntersectionSmooth(a, b, k);
}`, In = `mat3 rotmat(vec3 axis, float angle) {
    axis = normalize(axis);
    float s = sin(angle);
    float c = cos(angle);
    float oc = 1.0 - c;
    return mat3(oc * axis.x * axis.x + c, oc * axis.x * axis.y - axis.z * s, oc * axis.z * axis.x + axis.y * s, oc * axis.x * axis.y + axis.z * s, oc * axis.y * axis.y + c, oc * axis.y * axis.z - axis.x * s, oc * axis.z * axis.x - axis.y * s, oc * axis.y * axis.z + axis.x * s, oc * axis.z * axis.z + c);
}

vec3 opRotate(in vec3 p, vec3 axis, float angle) {
    mat3 m = rotmat(axis, angle);
    p *= m;
    return p;
}

mat3 rotateX(float theta) {
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(1, 0, 0), vec3(0, c, -s), vec3(0, s, c));
}

mat3 rotateY(float theta) {
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(c, 0, s), vec3(0, 1, 0), vec3(-s, 0, c));
}

mat3 rotateZ(float theta) {
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(c, -s, 0), vec3(s, c, 0), vec3(0, 0, 1));
}

vec2 rotate(vec2 v, float a) {
    float s = sin(a);
    float c = cos(a);
    mat2 m = mat2(c, -s, s, c);
    return m * v;
}

vec2 pMod2(inout vec2 p, vec2 size) {
    vec2 c = floor((p + size * 0.5) / size);
    p = mod(p + size * 0.5, size) - size * 0.5;
    return c;
}

vec2 pModMirror2(inout vec2 p, vec2 size) {
    vec2 halfsize = size * 0.5;
    vec2 c = floor((p + halfsize) / size);
    p = mod(p + halfsize, size) - halfsize;
    p *= mod(c, vec2(2.0)) * 2.0 - vec2(1.0);
    return c;
}`, Fn = `#include <lobes>
#include <glassBumps>
#include <subsurface>
#include <aim>

vec4 sampleLobe(in Lobes s, float rnd, vec2 diffuseUV, out vec3 rayOutgoing, inout Ray ray, inout Trace trace, out bool reflects) {
    vec3 n = s.n;
    reflects = true;

    
    float cdf[6];
    cdf[0] = s.diffuseW;
    cdf[1] = cdf[0] + s.sheenW;
    cdf[2] = cdf[1] + s.subsurfaceW;
    cdf[3] = cdf[2] + s.reflectW;
    cdf[4] = cdf[3] + s.clearcoatW;
    cdf[5] = cdf[4] + s.refractW;

#ifdef SPLITS_LIGHT
    
    bounceMatte = lampMatte = vec3(rnd < cdf[0] || (rnd >= cdf[1] && rnd < cdf[2]));
#endif

    if (rnd < cdf[0]) 
    {
        rayOutgoing = cosineSampleHemisphere(n, diffuseUV);
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        return diffuseLobe(s, rayOutgoing, NoL, NoV);

    } else if (rnd < cdf[1]) 
    {
        
        vec3 facet = D_GGX_VNDF(s.viewLocal, s.sheenRoughness, s.sheenRoughness, surfacePair(SHEEN_DIRECTION, 6u));
        rayOutgoing = normalize(reflect(-s.view, normalize(toWorld(s.t, s.b, n, facet))));
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        return sheenLobe(s, rayOutgoing, NoL, NoV);

    } else if (rnd < cdf[2]) 
    {
        reflects = false;
        vec3 color = boundedReflectance(s.mat.subsurfaceColor == vec3(0.0) ? s.mat.albedo : s.mat.subsurfaceColor);
        float strength = s.baseShare * s.coveredBase * s.subsurfaceStrength;

        
        vec3 entry = cosineSampleHemisphere(n, diffuseUV);
        vec3 point = ray.point - n * NUDGE;
        float clearance = -map(point).dist;
        if (trace.isRefracted || clearance <= 0.0) {
            
            
            rayOutgoing = entry;
            return vec4(strength * color, s.subsurfaceW);
        }

        
        vec3 throughput;
        rayOutgoing = -entry;
#ifdef CHECKS_SUBSURFACE
        KeptPoint kept;
        vec3 start = point;
        bool leaves = subsurfaceWalk(color, s.mat.subsurfaceRadius, point, rayOutgoing, clearance, throughput, kept);
        
        vec3 found = vec3(0.0);
        for (int i = 0; i < 2; i++) {
            bool through = i == 0;
            if (!through && !(kept.weight > 0.0)) break;
            vec3 weight = through ? vec3(1.0) : kept.throughput * (kept.total / kept.weight);
            found += weight * lightFromInside(through ? start : kept.point, through ? -n : vec3(0.0), kept.sigma,
                through ? clearance : kept.clearance, through ? THROUGH_LIGHT : WALK_LIGHT);
        }
        trace.walkLight = strength / s.subsurfaceW * found;
        if (!leaves) return vec4(0.0);
        trace.skyShare = walkShare(kept.last, kept.total > 0.0 ? vec3(0.0) : -n, rayOutgoing);
#else
        if (!subsurfaceWalk(color, s.mat.subsurfaceRadius, point, rayOutgoing, clearance, throughput)) return vec4(0.0);
#endif

        
        vec3 exitNormal = calcNormal(point, rayOutgoing, -1.0);
        ray.normal = dot(exitNormal, rayOutgoing) > 0.0 ? exitNormal : rayOutgoing;
        ray.point = point + ray.normal * NUDGE;
        return vec4(strength * throughput, s.subsurfaceW);

    } else if (rnd < cdf[3]) 
    {
        vec3 facet = s.facet, F = s.F;
        rayOutgoing = normalize(reflect(-s.view, facet));
        if (rnd < cdf[2] + s.reflectW * s.metalSpread) {
            rayOutgoing = cosineSampleHemisphere(n, diffuseUV);
            facet = normalize(s.view + rayOutgoing);
            vec3 F_dielectric;
            baseReflectance(s, clamp(dot(s.view, facet), 0.0, 1.0), F_dielectric, F);
        }
        float NoL, NoV;
        bool lit = litFromAbove(s, rayOutgoing, NoL, NoV);
#ifdef GLASS
        if (s.roughGlass) {
            float escapes = lit ? escapeChance(s, rayOutgoing, true) : 0.0;
            if (bumpPair(0u).x >= escapes)
                return bounceBetweenBumps(s, s.baseShare * s.transmittingDielectric * s.F_dielectric / s.reflectW,
                    s.iorTransmitted, rayOutgoing, trace, reflects);
            vec4 lobe = reflectionLobe(s, rayOutgoing, NoL, NoV, s.facet, s.F, s.reflectW);
            return vec4(lobe.rgb / escapes, lobe.a);
        }
#endif
        if (!lit) return vec4(0.0);
        return reflectionLobe(s, rayOutgoing, NoL, NoV, facet, F, s.reflectW);

    } else if (rnd < cdf[4]) 
    {
        rayOutgoing = normalize(reflect(-s.view, s.coatFacet));
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        float cosHalf = clamp(dot(s.view, s.coatFacet), 0.0, 1.0);
        return clearcoatLobe(s, NoL, NoV, s.coatFacet, s.mat.clearcoat * coatReflectance(trace, cosHalf));

    } else if (rnd < cdf[5]) 
    {
        reflects = false;
        float iorTransmitted = s.iorTransmitted;
        vec3 transmittance = s.transmittingDielectric * (1.0 - s.F_dielectric);
#ifdef DISPERSIVE_GLASS
        
        if ((!trace.isRefracted || meetsNeighbor(trace)) && trace.wavelength == 0.0 && s.mat.dispersion > 0.0 && iorTransmitted != 1.0) {
            transmittance *= pickWavelength(shuffledPair(WAVELENGTH), trace.wavelength);
            iorTransmitted = iorAt(s.mat, trace.wavelength);
        }
#endif
        float eta = s.iorIncident / iorTransmitted;
        rayOutgoing = eta == 1.0 ? -s.view : refract(-s.view, s.facet, eta);
        vec3 carried = s.baseShare * transmittance / s.refractW;
#ifdef GLASS
        if (s.roughGlass && bumpPair(0u).x >= escapeChance(s, rayOutgoing, false))
            return bounceBetweenBumps(s, carried, iorTransmitted, rayOutgoing, trace, reflects);
#endif
        if (dot(n, s.view) <= 0.0 || dot(n, rayOutgoing) >= 0.0)
            return vec4(0.0);

        
        crossSurface(trace, iorTransmitted);
        return vec4(carried * (eta * eta), 1.0);
    }

    
    rayOutgoing = vec3(0.0);
    return vec4(0.0);
}

vec4 BSDF(vec3 rayIncoming, out vec3 rayOutgoing, inout Ray ray, in Material mat, inout Trace trace) {
    trace.hasBeenRefracted = trace.isRefracted;
    Lobes s = prepareLobes(rayIncoming, ray, mat, trace);
    float rnd = surfaceSample(LOBE_SELECTION, 2u);
    vec2 diffuseUV = surfacePair(DIFFUSE_DIRECTION, 4u);
    bool reflects;

#ifdef LIGHT_COUNT
    
    vec3 point = ray.point + ray.normal * (2.0 * surfaceEpsilon(ray.point));
    Aim aim = aimAtLights(s, point);
    if (trace.isRefracted) {
        aim.share = 0.0;
        aim.checks = false;
    }

#ifdef GLASS
    
    bool leaves = trace.isRefracted && !meetsNeighbor(trace) && s.roughGlass && ANY_DRAWN;
    if (leaves) {
        point = ray.point - ray.normal * (2.0 * surfaceEpsilon(ray.point));
        aim = aimThroughGlass(s, point);
    }
    if (s.roughGlass && (aim.checks || aim.share > 0.0)) s.glassLoss = extraBumps(s);
#endif

    
    
    trace.checkFrom = point;
    trace.checkLight = vec3(0.0);
#ifdef CHECKS_SUBSURFACE
    trace.walkLight = vec3(0.0);
#endif
    if (ANY_DRAWN && aim.checks) {
        trace.checkToward = sampleLights(aim, DRAWN, point, shuffledPair(LIGHT_POINT));
        float density = lightsPdf(aim, DRAWN, point, trace.checkToward);
        
#ifdef GLASS
        if (leaves) {
            vec4 lobe = refractionLobe(s, trace.checkToward);
            if (density > 0.0) trace.checkLight = lobe.rgb / (lobe.a + density);
        } else
#endif
        if (density > 0.0) trace.checkLight = evaluateLobes(s, trace.checkToward, 1.0 - aim.share,
            density + (ANY_UNDRAWN ? aim.share * lightsPdf(aim, UNDRAWN, point, trace.checkToward) : 0.0)).rgb;
#ifdef SPLITS_LIGHT
        checkMatte = shareOf(matteLobe, trace.checkLight);
#endif
    }

    
    
    
    
    bool aimed = ANY_UNDRAWN && diffuseUV.x < aim.share;
    vec4 bsdf;
    if (aimed) {
        rayOutgoing = sampleLights(aim, UNDRAWN, point, vec2(diffuseUV.x / aim.share, diffuseUV.y));
        reflects = true;
    } else {
        diffuseUV.x = (diffuseUV.x - aim.share) / (1.0 - aim.share);
        bsdf = sampleLobe(s, rnd, diffuseUV, rayOutgoing, ray, trace, reflects);
#ifdef CHECKS_SUBSURFACE
        trace.walkLight /= 1.0 - aim.share;
#endif
        if (!(bsdf.a > 0.0)) return bsdf;
    }
    float aimedDensity = ANY_UNDRAWN && reflects && aim.share > 0.0 ? aim.share * lightsPdf(aim, UNDRAWN, point, rayOutgoing) : 0.0;
    float checkDensity = ANY_DRAWN && reflects && aim.checks && !trace.hasBeenRefracted ? lightsPdf(aim, DRAWN, point, rayOutgoing) : 0.0;
    if (aimed) {
        if (aimedDensity <= 0.0) return vec4(0.0);
        vec4 all = evaluateLobes(s, rayOutgoing, 1.0 - aim.share, aimedDensity);
#ifdef SPLITS_LIGHT
        bounceMatte = lampMatte = shareOf(matteLobe, all.rgb);
#endif
        if (ANY_DRAWN && checkDensity > 0.0) {
            vec3 fromLamp = evaluateLobes(s, rayOutgoing, 1.0 - aim.share, aimedDensity + checkDensity).rgb;
            trace.lampShare = fromLamp / max(all.rgb, 1e-20);
#ifdef SPLITS_LIGHT
            lampMatte = shareOf(matteLobe, fromLamp);
#endif
        } else trace.lampShare = vec3(1.0);
        trace.facingWeight *= all.a;
        return vec4(all.rgb, all.a > 0.0 ? 1.0 : 0.0);
    }
    float density = (1.0 - aim.share) * bsdf.a + aimedDensity;
    trace.lampShare = vec3(density / (density + checkDensity));
#ifdef GLASS
    if (leaves && aim.checks) {
        float own = trace.isRefracted ? 1.0 : refractionLobe(s, rayOutgoing).a;
        trace.lampShare = vec3(trace.isRefracted ? 1.0 : own / max(own + lightsPdf(aim, DRAWN, point, rayOutgoing), 1e-20));
    }
#endif
#ifdef CHECKS_SUBSURFACE
    trace.lampShare *= trace.skyShare;
#endif
    trace.facingWeight *= bsdf.a / density;
    bsdf.a = density;
    return bsdf;
#else
    return sampleLobe(s, rnd, diffuseUV, rayOutgoing, ray, trace, reflects);
#endif
}`, Cn = `#ifdef DISPERSIVE_GLASS

struct Band { float center, width, share; int channel; };
const Band BANDS[7] = Band[](
    Band(435.2, 8.0, 0.043, 0), Band(435.2, 7.6, 0.303, 2), Band(459.3, 11.8, 0.697, 2), Band(528.1, 14.7, 0.656, 1),
    Band(562.7, 11.8, 0.344, 1), Band(590.6, 10.6, 0.292, 0), Band(616.6, 15.2, 0.665, 0));

vec3 pickWavelength(vec2 random, out float wavelength) {
    float pick = 3.0 * random.x;
    int band = 0;
    while (band < 6 && pick >= BANDS[band].share) pick -= BANDS[band++].share;
    float within = clamp(random.y, 1e-6, 1.0 - 1e-6);
    wavelength = BANDS[band].center + BANDS[band].width * log(within / (1.0 - within));
    vec3 color = vec3(0.0);
    for (int i = 0; i < 7; i++) {
        float fall = exp(-abs(wavelength - BANDS[i].center) / BANDS[i].width);
        color[BANDS[i].channel] += BANDS[i].share * fall / (BANDS[i].width * (1.0 + fall) * (1.0 + fall));
    }
    return 3.0 * color / (color.r + color.g + color.b);
}

float iorAt(in Material mat, float wavelength) {
    const float YELLOW = 1.0 / (0.5876 * 0.5876), BLUE = 1.0 / (0.4861 * 0.4861), RED = 1.0 / (0.6563 * 0.6563);
    float micrometers = clamp(wavelength, 380.0, 750.0) * 1e-3;
    float spread = (mat.ior - 1.0) * max(mat.dispersion, 0.0) / 20.0;
    return mat.ior + spread * (1.0 / (micrometers * micrometers) - YELLOW) / (BLUE - RED);
}
#endif`, Nn = `#include <geometricAttenuation>
#include <normalDistribution>
#include <reflectance>
#include <diffuse>

void materialBasis(vec3 n, vec3 tangent, out vec3 t, out vec3 b) {
    orthonormalBasis(n, t, b);
    if (tangent == vec3(0.0)) return;
    vec3 flattened = tangent - n * dot(n, tangent);
    if (dot(flattened, flattened) <= 1e-8 * dot(tangent, tangent)) return;
    t = normalize(flattened);
    b = cross(n, t);
}

struct Lobes {
    Material mat;                
    float slopeWidthX, slopeWidthY; 
    vec3 view;                   
    vec3 viewLocal;
    vec3 n, t, b;
    vec3 facet, coatFacet;       
    float metallic;
    float opaqueDielectric;      
    float transmittingDielectric;
    float opaqueShare;           
    float iorIncident, iorTransmitted;
    bool fromInside;             
    float metalLoss;             
    float metalSpread;           
#ifdef GLASS
    bool roughGlass;             
    float glassLoss;             
#endif
    vec3 F, F_dielectric;        
    float sheenRoughness, sheenBaseLoss;
    vec3 sheenReflectance;
    float coatWidth;
    float baseShare;             
    float coveredBase;           
    vec3 entersBase;             
    float subsurfaceStrength;
    float diffuseW, sheenW, subsurfaceW, reflectW, clearcoatW, refractW; 
};

float lostBetweenBumps(vec3 view, vec2 widths) {
    widths = min(widths, vec2(1.0));
    float z = clamp(view.z, 0.0, 1.0);
    float c = z / max(length(vec3(widths * view.xy, z)), 1e-6);
    float uneven = abs(widths.x - widths.y) / (widths.x + widths.y);
    float lean = widths.x > widths.y ? view.y * view.y : view.x * view.x; 
    float a = sqrt(0.5 * dot(widths, widths));
    a *= 1.0 + uneven / (uneven + 0.1) * (0.215 * a * lean - 0.08) - 0.24 * uneven * c * lean;
    float a2 = a * a;
    float lost = c * (1.0 - c * c) * (0.2065 + 0.417 * c * c * c)
               + a2 * c * (3.7154 + 1.7817 * a * c) + 7.3878 * a2 * a * z * z;
    return lost / (1.0 + 2.7003 * z * z + a * c * (5.4603 - 3.4162 * c));
}

float baseReflectance(in Lobes s, float cosIncident, out vec3 F_dielectric, out vec3 F) {
    float cosTheta = max(1e-5, cosIncident);
    vec3 F_metal = s.metallic > 0.0 ? F_Schlick(cosTheta, s.mat.albedo) : vec3(0.0);
    F_dielectric = vec3(F_Dielectric(cosIncident, s.iorIncident, s.iorTransmitted));
    
    F = mix(F_dielectric * (s.fromInside ? s.transmittingDielectric / max(1.0 - s.metallic, 1e-6) : 1.0), F_metal, s.metallic);
    float reflectance = clamp(max(F.r, max(F.g, F.b)), 0.0, 1.0);
    
    F += s.metallic * s.metalLoss * F_metal * s.mat.albedo;
    if (!s.fromInside) F -= s.opaqueDielectric * s.sheenBaseLoss * F_dielectric;
    return reflectance;
}

float reflectionChance(in Lobes s, float reflectance, vec3 F_dielectric) {
    float refracted = s.transmittingDielectric * (1.0 - F_dielectric.r);
    return s.baseShare * reflectance / max(s.opaqueShare + reflectance + refracted, 1e-6);
}

float sheenKernel(vec3 n, vec3 view, vec3 light, vec3 facet, float width) {
    float grazing = 1.0 - clamp(dot(view, facet), 0.0, 1.0);
    return grazing * G_Smith(n, view, light, width * width);
}

float coatReflectance(in Trace trace, float cosIncident) {
    return F_Dielectric(cosIncident, meetsNeighbor(trace) ? trace.lastIOR : 1.0, 1.5);
}

float reflectsAway(in Lobes s, vec3 facet, vec2 slopeWidth) {
    return escapeBetweenBumps(normalize(s.viewLocal), toLocal(s.t, s.b, s.n, reflect(-s.view, facet)), slopeWidth);
}

Lobes prepareLobes(vec3 rayIncoming, in Ray ray, in Material mat, in Trace trace) {
    mat.albedo = boundedReflectance(mat.albedo);

    
    
    mat.roughness = clamp(mat.roughness, 0.0, 1.0);
    mat.roughness *= mat.roughness;
    mat.clearcoatRoughness = clamp(mat.clearcoatRoughness, 0.0, 1.0);
    mat.clearcoatRoughness *= mat.clearcoatRoughness;

    
    
    float slopeWidthX = 0.0, slopeWidthY = 0.0;
    if (mat.anisotropy != 0.0) {
        float ani = min(abs(mat.anisotropy), 1.0);
        if (mat.anisotropy > 0.0) {
            slopeWidthX = mix(mat.roughness, 1.0, ani);
            slopeWidthY = mat.roughness;
        } else if (mat.anisotropy < 0.0) {
            slopeWidthX = mat.roughness;
            slopeWidthY = mix(mat.roughness, 1.0, ani);
        }
    } else {
        slopeWidthX = slopeWidthY = mat.roughness;
    }

    
    slopeWidthX = max(slopeWidthX, 1e-4);
    slopeWidthY = max(slopeWidthY, 1e-4);

    vec3 t, b;
    vec3 n = normalize(ray.normal);
    materialBasis(n, mat.tangent, t, b);

    vec3 viewLocal = toLocal(t, b, n, rayIncoming);
    vec3 h = D_GGX_VNDF(viewLocal, slopeWidthX, slopeWidthY, surfacePair(BASE_FACET, 4u));
    if (h.z < 0.0)
        h = -h;
    h = normalize(toWorld(t, b, n, h));

    Lobes s;
    s.slopeWidthX = slopeWidthX;
    s.slopeWidthY = slopeWidthY;
    s.view = normalize(rayIncoming);
    s.viewLocal = viewLocal;
    s.n = n;
    s.t = t;
    s.b = b;
    s.facet = h;

    float sheen = clamp(mat.sheen, 0.0, 1.0);
    s.sheenRoughness = clamp(mat.sheenRoughness, 0.0, 1.0) * (0.2 - 1e-5) + 1e-5;
    s.sheenReflectance = vec3(0.0);
    s.sheenBaseLoss = 0.0;
    float sheenSelectionFactor = 0.0;
    if (sheen > 0.0) {
        vec3 h_sheen = D_GGX_VNDF(viewLocal, s.sheenRoughness, s.sheenRoughness, surfacePair(SHEEN_WEIGHT, 6u));
        if (h_sheen.z < 0.0)
            h_sheen = -h_sheen;
        h_sheen = normalize(toWorld(t, b, n, h_sheen));

        
        
        float cosView = clamp(dot(n, s.view), 0.0, 1.0);
        sheenSelectionFactor = 4.0 * cosView * cosView * (1.0 - cosView) + 0.4 * s.sheenRoughness;
        s.sheenReflectance = boundedReflectance(sheen * mat.sheenColor);
        float peak = max(s.sheenReflectance.r, max(s.sheenReflectance.g, s.sheenReflectance.b));

        
        
        
        vec3 light = reflect(-s.view, h_sheen);
        float pdfWithoutD = pdfGGXVisibleReflection(clamp(dot(n, s.view), 0.0, 1.0), s.sheenRoughness, 1.0);
        float albedoSample = sheenKernel(n, s.view, light, h_sheen, s.sheenRoughness)
                           * max(dot(n, light), 0.0) / pdfWithoutD;
        s.sheenBaseLoss = peak * albedoSample;
    }

    s.coatWidth = max(mat.clearcoatRoughness, 1e-4);
    vec3 h_clearcoat = n;
    if (mat.clearcoat > 0.0) {
        h_clearcoat = D_GGX_VNDF(viewLocal, s.coatWidth, s.coatWidth, surfacePair(COAT_FACET, 6u));
        if (h_clearcoat.z < 0.0)
            h_clearcoat = -h_clearcoat;
        h_clearcoat = normalize(toWorld(t, b, n, h_clearcoat));
    }
    s.coatFacet = h_clearcoat;

    mat.specularColor = boundedReflectance(mat.specularColor);
    mat.clearcoat = clamp(mat.clearcoat, 0.0, 1.0);
    s.mat = mat;

    
    float transmission = clamp(mat.transmission, 0.0, 1.0);
    s.metallic = clamp(mat.metallic, 0.0, 1.0);
    s.opaqueDielectric = (1.0 - s.metallic) * (1.0 - transmission);
    s.transmittingDielectric = (1.0 - s.metallic) * transmission;

    s.metalLoss = s.metallic > 0.0
        ? lostBetweenBumps(normalize(viewLocal), vec2(slopeWidthX, slopeWidthY)) : 0.0;
    
    
    float loss2 = s.metalLoss * s.metalLoss;
    s.metalSpread = s.metallic == 1.0 ? loss2 / (1.0 + loss2) : 0.0;

    
    s.fromInside = trace.isRefracted && !meetsNeighbor(trace);
    s.iorIncident = trace.isRefracted ? trace.lastIOR : 1.0;
    s.iorTransmitted = s.fromInside ? 1.0 : mat.ior;
#ifdef DISPERSIVE_GLASS
    if (!s.fromInside && trace.wavelength > 0.0) s.iorTransmitted = iorAt(mat, trace.wavelength);
#endif
    
    if (meetsNeighbor(trace) && transmission <= 0.0 && mat.ior <= 1.0) s.iorTransmitted = s.iorIncident;
#ifdef GLASS
    s.roughGlass = s.transmittingDielectric > 0.0 && s.iorIncident != s.iorTransmitted
        && max(slopeWidthX, slopeWidthY) > 1e-4;
    s.glassLoss = 0.0;
#endif
    vec3 v = normalize(-rayIncoming);
    float reflectance = baseReflectance(s, clamp(abs(dot(v, h)), 0.0, 1.0), s.F_dielectric, s.F);
    float F_clearcoat = mat.clearcoat > 0.0 ? coatReflectance(trace, clamp(abs(dot(v, h_clearcoat)), 0.0, 1.0))
                                            * reflectsAway(s, h_clearcoat, vec2(s.coatWidth)) : 0.0;

    
    float subsurface = clamp(mat.subsurface, 0.0, 1.0);
    
    s.coveredBase = s.opaqueDielectric * (1.0 - s.sheenBaseLoss);
    s.entersBase = s.fromInside ? vec3(1.0) : 1.0 - s.F_dielectric * reflectsAway(s, h, vec2(slopeWidthX, slopeWidthY));
    s.subsurfaceStrength = subsurface * s.entersBase.r;
    s.diffuseW = (1.0 - subsurface) * clamp(luma(mat.albedo), 0.0, 1.0);
    s.sheenW = sheen * sheenSelectionFactor;
    s.subsurfaceW = s.subsurfaceStrength;

    float sumDiffuseLike = s.diffuseW + s.sheenW + s.subsurfaceW;
    s.opaqueShare = sumDiffuseLike > 0.0 ? s.opaqueDielectric : 0.0;
    if (sumDiffuseLike > 0.0) {
        float scale = s.opaqueDielectric / sumDiffuseLike;
        s.diffuseW *= scale;
        s.sheenW *= scale;
        s.subsurfaceW *= scale;
    }

    
    s.clearcoatW = mat.clearcoat * F_clearcoat;
    s.baseShare = 1.0 - s.clearcoatW;
    s.reflectW = reflectance;
    s.refractW = s.transmittingDielectric * (1.0 - s.F_dielectric.r); 

    float baseSum = s.diffuseW + s.sheenW + s.subsurfaceW + s.reflectW + s.refractW;
    
    float baseScale = s.baseShare / max(baseSum, 1e-6);
    s.diffuseW *= baseScale;
    s.sheenW *= baseScale;
    s.subsurfaceW *= baseScale;
    s.reflectW *= baseScale;
    s.refractW *= baseScale;
    return s;
}

bool litFromAbove(in Lobes s, vec3 light, out float NoL, out float NoV) {
    NoL = min(dot(s.n, light), 1.0);
    NoV = min(dot(s.n, s.view), 1.0);
    return NoL > 0.0 && NoV > 0.0;
}

vec4 diffuseLobe(in Lobes s, vec3 light, float NoL, float NoV) {
    vec3 share = s.baseShare * s.coveredBase * (1.0 - clamp(s.mat.subsurface, 0.0, 1.0)) * s.entersBase;
    vec3 brdf = evaluateEON(s.mat.albedo, clamp(s.mat.roughness, 0.0, 1.0), NoV, NoL, dot(s.view, light));
    return vec4(share * brdf * NoL, s.diffuseW * (NoL / PI));
}

vec4 sheenLobe(in Lobes s, vec3 light, float NoL, float NoV) {
    vec3 halfway = normalize(s.view + light);
    float D = D_GGX_Isotropic(s.n, halfway, s.sheenRoughness);
    float kernel = D * sheenKernel(s.n, s.view, light, halfway, s.sheenRoughness);
    return vec4(s.baseShare * s.opaqueDielectric * s.sheenReflectance * (kernel * NoL),
                s.sheenW * pdfGGXVisibleReflection(NoV, s.sheenRoughness, D));
}

vec4 reflectionLobe(in Lobes s, vec3 light, float NoL, float NoV, vec3 facet, vec3 F, float chance) {
    float D, visibility, density;
    if (s.mat.anisotropy == 0.0) {
        D = D_GGX_Isotropic(s.n, facet, s.slopeWidthX);
        visibility = visibilityGGXCorrelated(NoL, NoV, s.slopeWidthX);
        density = pdfGGXVisibleReflection(NoV, s.slopeWidthX, D);
    } else {
        vec2 slopeWidth = vec2(s.slopeWidthX, s.slopeWidthY);
        vec3 localView = normalize(s.viewLocal);
        D = D_GGX_Anisotropic(toLocal(s.t, s.b, s.n, facet), slopeWidth);
        visibility = visibilityGGXCorrelated(localView, toLocal(s.t, s.b, s.n, light), slopeWidth);
        density = pdfGGXVisibleReflection(localView, slopeWidth, D);
    }
    density = mix(density, NoL / PI, s.metalSpread);
    return vec4(s.baseShare * F * s.mat.specularColor * (D * visibility * NoL), chance * density);
}

vec4 clearcoatLobe(in Lobes s, float NoL, float NoV, vec3 facet, float reflected) {
    float D = D_GGX_Isotropic(s.n, facet, s.coatWidth);
    float visibility = visibilityGGXCorrelated(NoL, NoV, s.coatWidth);
    return vec4(reflected * D * visibility * NoL);
}

vec4 evaluateLobes(in Lobes s, vec3 light, float share, float other) {
    float NoL, NoV;
    if (!litFromAbove(s, light, NoL, NoV)) return vec4(0.0);
    vec3 halfway = normalize(s.view + light);
    float cosHalf = clamp(dot(s.view, halfway), 0.0, 1.0);

    vec4 lobe = diffuseLobe(s, light, NoL, NoV);
    vec4 total = lobe / (share * lobe.a + other);
#ifdef SPLITS_LIGHT
    matteLobe = total.rgb;
#endif
    if (s.sheenW > 0.0) {
        lobe = sheenLobe(s, light, NoL, NoV);
        total += lobe / (share * lobe.a + other);
    }
    vec3 F_dielectric, F;
    float reflectance = baseReflectance(s, cosHalf, F_dielectric, F);
#ifdef GLASS
    F += s.transmittingDielectric * s.glassLoss * F_dielectric;
#endif
    if (reflectance > 0.0) {
        lobe = reflectionLobe(s, light, NoL, NoV, halfway, F, reflectionChance(s, reflectance, F_dielectric));
        total += lobe / (share * lobe.a + other);
    }
    if (s.mat.clearcoat > 0.0) {
        lobe = clearcoatLobe(s, NoL, NoV, halfway, s.mat.clearcoat * F_Dielectric(cosHalf, 1.0, 1.5));
        total += lobe / (share * lobe.a + other);
    }
    return total;
}`, On = `void crossSurface(inout Trace trace, float iorTransmitted) {
    trace.isRefracted = !trace.isRefracted || meetsNeighbor(trace);
    trace.lastIOR = iorTransmitted;
}

#ifdef GLASS

const uint MAX_BUMPS = 32u;

vec2 bumpPair(uint draw) { return draw == 0u ? shuffledPair(BUMPS) : randomPair(draw); }

float escapeChance(in Lobes s, vec3 light, bool reflects) {
    return escapeBetweenBumps(normalize(s.viewLocal), toLocal(s.t, s.b, s.n, reflects ? light : -light),
                              vec2(s.slopeWidthX, s.slopeWidthY));
}

bool tryBump(in Lobes s, uint draw, float iorTransmitted, out vec3 facet, out vec3 light, out bool reflects) {
    facet = D_GGX_VNDF(s.viewLocal, s.slopeWidthX, s.slopeWidthY, bumpPair(2u * draw));
    facet = normalize(toWorld(s.t, s.b, s.n, facet));
    vec2 choice = bumpPair(2u * draw + 1u);
    reflects = choice.x < F_Dielectric(clamp(dot(s.view, facet), 0.0, 1.0), s.iorIncident, iorTransmitted);
    light = reflects ? reflect(-s.view, facet) : refract(-s.view, facet, s.iorIncident / iorTransmitted);
    return choice.y < escapeChance(s, light, reflects);
}

vec4 bounceBetweenBumps(in Lobes s, vec3 carried, float iorTransmitted, out vec3 rayOutgoing, inout Trace trace, out bool reflects) {
    vec3 facet;
    reflects = false;
    rayOutgoing = vec3(0.0);
    if (dot(s.n, s.view) <= 0.0) return vec4(0.0);
    for (uint bump = 1u; bump < MAX_BUMPS; bump++) {
        if (!tryBump(s, bump, iorTransmitted, facet, rayOutgoing, reflects)) continue;
        if (!reflects) {
            crossSurface(trace, iorTransmitted);
            float eta = s.iorIncident / iorTransmitted;
            return vec4(carried * (eta * eta), 1.0);
        }
        
        float NoL, NoV;
        if (!litFromAbove(s, rayOutgoing, NoL, NoV)) return vec4(0.0);
        vec3 F_dielectric, F;
        float reflectance = baseReflectance(s, clamp(dot(s.view, facet), 0.0, 1.0), F_dielectric, F);
        float density = reflectionLobe(s, rayOutgoing, NoL, NoV, facet, F, reflectionChance(s, reflectance, F_dielectric)).a;
        return vec4(carried * s.mat.specularColor * density, density);
    }
    return vec4(0.0);
}

vec4 refractionLobe(in Lobes s, vec3 light) {
    float NoV = min(dot(s.n, s.view), 1.0);
    if (NoV <= 0.0 || dot(s.n, light) >= 0.0) return vec4(0.0);
    vec3 facet = normalize(s.iorIncident * s.view + s.iorTransmitted * light);
    if (dot(facet, s.n) < 0.0) facet = -facet;
    float VoH = dot(s.view, facet), LoH = dot(light, facet);
    if (VoH <= 0.0 || LoH >= 0.0) return vec4(0.0);

    float density;
    if (s.mat.anisotropy == 0.0) {
        density = pdfGGXVisibleReflection(NoV, s.slopeWidthX, D_GGX_Isotropic(s.n, facet, s.slopeWidthX));
    } else {
        vec2 slopeWidth = vec2(s.slopeWidthX, s.slopeWidthY);
        density = pdfGGXVisibleReflection(normalize(s.viewLocal), slopeWidth,
            D_GGX_Anisotropic(toLocal(s.t, s.b, s.n, facet), slopeWidth));
    }
    
    float stretch = s.iorIncident * VoH + s.iorTransmitted * LoH;
    density *= 4.0 * VoH * s.iorTransmitted * s.iorTransmitted * -LoH / (stretch * stretch);

    vec3 F_dielectric, F;
    float reflectance = baseReflectance(s, min(VoH, 1.0), F_dielectric, F);
    float passes = s.transmittingDielectric * (1.0 - F_dielectric.r), eta = s.iorIncident / s.iorTransmitted;
    return vec4(vec3(s.baseShare * passes * eta * eta * escapeChance(s, light, false) * (1.0 + s.glassLoss) * density),
        s.baseShare * passes / max(s.opaqueShare + reflectance + passes, 1e-6) * density);
}

float extraBumps(in Lobes s) {
    vec3 facet, light;
    bool reflects;
    for (uint bump = 0u; bump < MAX_BUMPS; bump++)
        if (tryBump(s, MAX_BUMPS + bump, s.iorTransmitted, facet, light, reflects)) return float(bump);
    return float(MAX_BUMPS);
}
#endif`, Mn = `#ifdef CHECKS_SUBSURFACE

struct KeptPoint {
    vec3 point, throughput, sigma;
    float clearance, weight, total;
    vec3 last; 
};
#endif

bool subsurfaceWalk(vec3 color, vec3 radius, inout vec3 point, inout vec3 direction, float clearance, out vec3 throughput
#ifdef CHECKS_SUBSURFACE
    , out KeptPoint kept
#endif
) {
    vec3 linear = 1.139 + 1.17 * color;
    vec3 s = 2.0 * (1.0 - color) / (linear + sqrt(linear * linear - 0.556 * (1.0 - color)));
    vec3 albedo = 1.0 - s * s;
    vec3 fit = 1.9 - color + 3.5 * (color - 0.8) * (color - 0.8);
    
    vec3 sigma = 1.0 / (max(radius, vec3(10.0 * EPSILON)) * fit);

#ifdef CHECKS_SUBSURFACE
    kept = KeptPoint(point, vec3(0.0), sigma, 0.0, 0.0, 0.0, point);
#endif
    throughput = vec3(1.0);
    int queries = SSS_MAX_QUERIES;
    for (uint walkStep = 0u; walkStep < SSS_MAX_STEPS; walkStep++) {
        
        vec3 channel = throughput / (throughput.r + throughput.g + throughput.b);
        float pick = interiorSample(FLIGHT_CHANNEL, walkStep);
        float sigmaPicked, unused;
        if (pick < channel.r) {
            sigmaPicked = sigma.r;
            unused = pick / channel.r;
        } else if (pick < channel.r + channel.g || channel.b <= 0.0) {
            sigmaPicked = sigma.g;
            unused = (pick - channel.r) / max(channel.g, 1e-30);
        } else {
            sigmaPicked = sigma.b;
            unused = (pick - channel.r - channel.g) / channel.b;
        }
        float flight = -log(max(1.0 - interiorSample(FLIGHT_DISTANCE, walkStep), 1e-30)) / sigmaPicked;

        bool exits;
        flight = interiorMarch(point, direction, flight, clearance, queries, exits);
        point += direction * flight;
        vec3 transmittance = exp(-sigma * flight);
        if (exits) {
            throughput *= transmittance / dot(channel, transmittance);
            return true;
        }
        if (queries <= 0) return false;
        throughput *= albedo * sigma * transmittance / dot(channel, sigma * transmittance);

        float peak = max(throughput.r, max(throughput.g, throughput.b));
        if (!(peak > 0.0)) return false;
#ifndef DISABLE_RUSSIAN_ROULETTE
        
        
        
        float survival = min(1.0, peak);
        if (unused >= survival) return false;
        throughput /= survival;
        unused /= survival;
#endif

#ifdef CHECKS_SUBSURFACE
        
        float weight = dot(throughput, exp(-sigma * clearance));
        kept.total += weight;
        if (unused * kept.total < weight) {
            kept.point = point;
            kept.throughput = throughput;
            kept.clearance = clearance;
            kept.weight = weight;
        }
        kept.last = point;
#endif

        direction = uniformSphere(vec2(interiorSample(PHASE_DIRECTION, walkStep), interiorSample(PHASE_DIRECTION + 1u, walkStep)));
    }
    return false;
}`, Un = `const int WHOLE_SKY = -1; 
const int SUN_LOBE = 0; 
const int SUN_DISC = 1; 
const int BALL = 2;     
const int PANEL = 3;    
const int TUBE = 4;

struct Light {
    int kind;
    vec3 center;    
    vec3 u, v;      
    float size;     
    vec2 beam;      
    float feather;  
    float focus;    
    vec3 radiance;
    bool visible;   
    bool drawn;     
};

#include <lightConstants>
#include <skyLight>

#ifdef LIGHT_COUNT
const float NO_LAMP = 1e30;

float ballDrop(Light light, float distance2) {
    float sin2 = light.size * light.size / distance2;
    return sin2 >= 1.0 ? 2.0 : sin2 / (1.0 + sqrt(1.0 - sin2));
}

float beamBrightness(Light light, float angle) {
    return 1.0 - smoothstep(light.beam.x, light.beam.y, angle);
}

float beamAngle(Light light, vec3 outward) { return acos(clamp(dot(light.u, outward), -1.0, 1.0)); }

float featherBrightness(Light light, float place) {
    return light.feather > 0.0 ? 1.0 - smoothstep(1.0 - light.feather, 1.0, place) : float(place < 1.5);
}

float featherAverage(Light light) { return 1.0 - light.feather + 0.3 * light.feather * light.feather; }

#ifdef SPREAD_LIGHTS

float spreadBrightness(Light light, float slope) { return max(0.0, 1.0 - light.focus * slope); }

float panelSlope(Light light, vec3 direction) {
    vec3 normal = cross(light.u, light.v);
    return length(cross(normal, direction)) / max(abs(dot(normal, direction)), 1e-20);
}
#endif

float panelDistance(Light light, vec3 origin, vec3 direction, out vec2 place) {
    place = vec2(0.0);
    vec3 normal = cross(light.u, light.v);
    float approach = dot(normal, direction);
    if (approach >= 0.0) return -1.0;
    vec3 toCenter = light.center - origin;
    float dist = dot(normal, toCenter) / approach;
    vec3 offset = direction * dist - toCenter;
    float area2 = dot(normal, normal);
    place = vec2(dot(offset, cross(light.v, normal)), dot(offset, cross(normal, light.u))) / area2;
    return dist > 0.0 && max(abs(place.x), abs(place.y)) <= 1.0001 ? dist : -1.0;
}

#ifdef SPREAD_LIGHTS

vec4 panelWindow(Light light, vec3 point, out float whole) {
    vec3 normal = cross(light.u, light.v), offset = point - light.center;
    float area2 = dot(normal, normal);
    vec2 below = vec2(dot(offset, cross(light.v, normal)), dot(offset, cross(normal, light.u))) / area2;
    vec2 reach = max(0.0, dot(offset, normal)) / (area2 * light.focus) * vec2(length(light.v), length(light.u));
    vec4 window = clamp(vec4(below - reach, below + reach), -1.0, 1.0);
    vec2 share = (window.zw - window.xy) / max(2.0 * reach, 1e-20);
    whole = share.x * share.y;
    return window;
}

const float MOSTLY_WHOLE = 0.5;

vec3 sampleSpread(Light light, vec2 sampleUV) {
    vec3 normal = normalize(cross(light.u, light.v)), tangent, bitTangent;
    orthonormalBasis(normal, tangent, bitTangent);
    
    float slope = (0.5 - sin(asin(clamp(1.0 - 2.0 * sampleUV.x, -1.0, 1.0)) / 3.0)) / light.focus;
    float turn = TAU * sampleUV.y;
    return normalize(slope * (cos(turn) * tangent + sin(turn) * bitTangent) - normal);
}

float spreadPdf(Light light, vec3 direction) {
    vec3 normal = normalize(cross(light.u, light.v));
    float cosine = -dot(normal, direction);
    if (cosine <= 0.0) return 0.0;
    return 3.0 * light.focus * light.focus * spreadBrightness(light, panelSlope(light, direction)) / (PI * cosine * cosine * cosine);
}
#endif

float placeFrom(float along2, float across2) { return sqrt(max(0.0, along2 + across2 * (1.0 - along2))); }

float panelPlace(Light light, vec2 place) {
    place = abs(place);
    vec2 halves = vec2(length(light.u), length(light.v));
    if (halves.x < halves.y) {
        halves = halves.yx;
        place = place.yx;
    }
    
    
    float corner = max(0.0, 1.0 - (1.0 - place.x) * halves.x / halves.y);
    corner = min(corner * corner, 0.99999);
    float width2 = (1.0 - corner) / (1.0 - (1.0 - light.size * light.size) * corner);
    float across2 = place.y * place.y / width2;
    return across2 > 1.0003 ? 2.0 : placeFrom(place.x * place.x, across2);
}

#ifdef TUBE_LIGHTS

struct TubeHits { vec2 dist, end; };

vec4 alongTube(Light light, vec3 vector) {
    vec3 axis = normalize(light.u);
    float along = dot(vector, axis);
    return vec4(vector - along * axis, along);
}

vec2 crossUnit(vec4 origin, vec4 direction) {
    float length2 = dot(direction, direction);
    if (length2 < 1e-20) return dot(origin, origin) < 1.0 ? vec2(-1e30, 1e30) : vec2(1e30, -1e30);
    float middle = -dot(origin, direction) / length2;
    vec4 miss = origin + middle * direction;
    float half2 = (1.0 - dot(miss, miss)) / length2;
    return half2 > 0.0 ? middle + vec2(-1.0, 1.0) * sqrt(half2) : vec2(1e30, -1e30);
}

TubeHits crossTube(Light light, vec4 origin, vec4 direction) {
    float curve = light.v.x, straight = length(light.u) - curve;
    vec4 across = vec4(vec3(1.0 / light.size), 0.0);
    vec2 side = crossUnit(origin * across, direction * across);
    vec2 slab = abs(direction.w) > 1e-12
        ? (vec2(-straight, straight) * sign(direction.w) - origin.w) / direction.w
        : (abs(origin.w) <= straight ? vec2(-1e30, 1e30) : vec2(1e30, -1e30));
    TubeHits hits = TubeHits(vec2(max(side.x, slab.x), min(side.y, slab.y)), vec2(slab.x > side.x, slab.y < side.y));
    if (hits.dist.x > hits.dist.y) hits.dist = vec2(1e30, -1e30);
    if (curve > 0.0) {
        
        vec4 shape = vec4(vec3(1.0 / light.size), 1.0 / curve);
        for (float which = -1.0; which < 2.0; which += 2.0) {
            vec2 end = crossUnit((origin - vec4(0.0, 0.0, 0.0, which * straight)) * shape, direction * shape);
            if (end.x > end.y) continue;
            if (end.x < hits.dist.x) { hits.dist.x = end.x; hits.end.x = 1.0; }
            if (end.y > hits.dist.y) { hits.dist.y = end.y; hits.end.y = 1.0; }
        }
    }
    return hits;
}

float tubePlace(Light light, vec4 origin, vec4 direction, float dist) {
    vec4 hit = origin + dist * direction;
    float along = min(1.0, abs(hit.w) / length(light.u));
    
    vec3 beside = cross(direction.xyz, origin.xyz);
    float miss2 = dot(beside, beside) / max(dot(direction.xyz, direction.xyz), 1e-12);
    return placeFrom(along * along, min(1.0, miss2 / max(dot(hit.xyz, hit.xyz), 1e-12)));
}

vec2 tubeWindow(Light light, vec4 origin) {
#ifdef SPREAD_LIGHTS
    if (light.focus > 0.0) return origin.w + vec2(-1.0, 1.0) * (length(origin.xyz) + light.size) / light.focus;
#endif
    return vec2(-1e30, 1e30);
}

vec3 tubeAreas(Light light, vec2 window) {
    float whole = length(light.u), straight = whole - light.v.x;
    vec2 side = clamp(window, -straight, straight);
    bvec2 ends = bvec2(window.x < -straight && window.y > -whole, window.y > straight && window.x < whole);
    return TAU * light.size * vec3(side.y - side.x, 0.5 * (light.size + light.v.x) * vec2(ends));
}

vec3 sampleTube(Light light, vec3 point, vec2 sampleUV) {
    vec2 window = tubeWindow(light, alongTube(light, point - light.center));
    vec3 areas = tubeAreas(light, window);
    float straight = length(light.u) - light.v.x, share = areas.x / max(areas.x + areas.y + areas.z, 1e-30);
    vec3 axis = normalize(light.u), tangent, bitTangent;
    orthonormalBasis(axis, tangent, bitTangent);
    float along, wide = 1.0;
    if (sampleUV.x < share) {
        vec2 side = clamp(window, -straight, straight);
        along = mix(side.x, side.y, sampleUV.x / share);
    } else {
        
        float height = (sampleUV.x - share) / (1.0 - share);
        height = areas.y <= 0.0 ? height : areas.z <= 0.0 ? height - 1.0 : 2.0 * height - 1.0;
        along = sign(height) * straight + height * light.v.x;
        wide = sqrt(max(0.0, 1.0 - height * height));
    }
    float turn = TAU * sampleUV.y;
    vec3 place = axis * along + light.size * wide * (cos(turn) * tangent + sin(turn) * bitTangent);
    return normalize(light.center + place - point);
}

float tubePdf(Light light, vec3 point, vec3 toward) {
    vec4 origin = alongTube(light, point - light.center), direction = alongTube(light, toward);
    TubeHits hits = crossTube(light, origin, direction);
    if (hits.dist.x > hits.dist.y) return 0.0;
    vec2 window = tubeWindow(light, origin);
    vec3 areas = tubeAreas(light, window);
    float total = areas.x + areas.y + areas.z, density = 0.0;
    if (total <= 0.0) return 0.0;
    for (int i = 0; i < 2; i++) {
        float dist = i == 0 ? hits.dist.x : hits.dist.y;
        if (dist <= 0.0) continue;
        vec4 hit = origin + dist * direction;
        vec3 wide = hit.xyz / light.size;
        
        float facing = dot(wide, direction.xyz);
        if ((i == 0 ? hits.end.x : hits.end.y) > 0.5) {
            float area = hit.w < 0.0 ? areas.y : areas.z;
            if (area <= 0.0) continue;
            float height = sqrt(max(0.0, 1.0 - dot(wide, wide)));
            facing = TAU * light.size * (light.v.x * facing + light.size * height * sign(hit.w) * direction.w) / area;
        } else if (hit.w < window.x || hit.w > window.y) continue;
        density += dist * dist / max(abs(facing), 1e-12);
    }
    return density / total;
}
#endif

float lampDistance(Light light, vec3 origin, vec3 direction, out float cover) {
    float dist = -1.0;
    cover = 0.0;
    if (light.kind == PANEL) {
        vec2 place;
        dist = panelDistance(light, origin, direction, place);
        if (dist > 0.0) cover = featherBrightness(light, panelPlace(light, place));
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) cover *= spreadBrightness(light, panelSlope(light, direction));
#endif
#ifdef TUBE_LIGHTS
    } else if (light.kind == TUBE) {
        vec4 start = alongTube(light, origin - light.center), along = alongTube(light, direction);
        vec2 hits = crossTube(light, start, along).dist;
        if (hits.x <= hits.y) dist = hits.x > 0.0 ? hits.x : hits.y;
        if (dist > 0.0) cover = light.feather > 0.0 ? featherBrightness(light, tubePlace(light, start, along, dist)) : 1.0;
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) cover *= spreadBrightness(light, abs(along.w) / max(length(along.xyz), 1e-20));
#endif
#endif
    } else {
        vec3 toCenter = light.center - origin;
        float middle = dot(toCenter, direction);
        vec3 miss = toCenter - middle * direction;
        float half2 = light.size * light.size - dot(miss, miss);
        if (half2 >= 0.0) {
            float reach = sqrt(half2);
            dist = middle > reach ? middle - reach : middle + reach;
            cover = beamBrightness(light, beamAngle(light, -direction)) * featherBrightness(light, length(miss) / light.size);
        }
    }
    return cover > 0.0 ? dist : -1.0;
}

bool isLampFor(Light light, bool fromCamera) { return light.drawn && light.kind >= BALL && (light.visible || !fromCamera); }

float nearestLamp(vec3 origin, vec3 direction, bool fromCamera, out vec3 radiance) {
    float nearest = NO_LAMP;
    radiance = vec3(0.0);
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (!isLampFor(light, fromCamera)) continue;
        float cover, dist = lampDistance(light, origin, direction, cover);
        if (dist > 0.0 && dist < nearest && cover >= 1.0) {
            nearest = dist;
            radiance = light.radiance;
        }
    }
    return nearest;
}

#ifdef FEATHERED_LIGHTS

struct FeatheredLamps {
    vec3 radiance;  
    float through;  
    float farthest; 
};

FeatheredLamps featheredLamps(vec3 origin, vec3 direction, float limit, bool fromCamera, vec3 absorption, bool inFog) {
    FeatheredLamps lamps = FeatheredLamps(vec3(0.0), 1.0, 0.0);
    float dists[LIGHT_COUNT], covers[LIGHT_COUNT];
    for (int i = 0; i < LIGHT_COUNT; i++) {
        dists[i] = -1.0;
        covers[i] = 0.0;
        if (!isLampFor(LIGHTS[i], fromCamera)) continue;
        dists[i] = lampDistance(LIGHTS[i], origin, direction, covers[i]);
        if (covers[i] >= 1.0 || dists[i] >= limit) dists[i] = -1.0;
    }
    for (int i = 0; i < LIGHT_COUNT; i++) {
        if (dists[i] <= 0.0) continue;
        float shows = covers[i];
        for (int j = 0; j < LIGHT_COUNT; j++)
            if (dists[j] > 0.0 && (dists[j] < dists[i] || (dists[j] == dists[i] && j < i))) shows *= 1.0 - covers[j];
        vec3 glow = LIGHTS[i].radiance * shows * exp(-dists[i] * absorption);
#ifdef FOG
        if (inFog) glow *= fogTransmittance(origin, direction, dists[i]);
#endif
        lamps.radiance += glow;
        lamps.through *= 1.0 - covers[i];
        lamps.farthest = max(lamps.farthest, dists[i]);
    }
    return lamps;
}
#endif

vec3 sunDiscs(vec3 direction, bool fromCamera) {
    vec3 radiance = vec3(0.0);
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (light.kind != SUN_DISC || (fromCamera && !light.visible)) continue;
        vec3 offset = direction - light.center;
        float fall = 0.5 * dot(offset, offset);
        if (fall <= light.size) radiance += light.radiance * featherBrightness(light, sqrt(fall / light.size));
    }
    return radiance;
}

vec3 directionAround(vec3 axis, float drop, float turn) {
    float radius = sqrt(max(0.0, drop * (2.0 - drop)));
    vec3 tangent, bitTangent;
    orthonormalBasis(axis, tangent, bitTangent);
    float angle = TAU * turn;
    return normalize(tangent * (radius * cos(angle)) + bitTangent * (radius * sin(angle)) + axis * (1.0 - drop));
}

vec3 sampleLight(Light light, vec3 point, vec2 sampleUV) {
#ifdef SKY_LIGHT
    if (light.kind == WHOLE_SKY) return sampleSky(sampleUV);
#endif
    if (light.kind == PANEL) {
        vec2 place = 2.0 * sampleUV - 1.0;
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) {
            float whole;
            vec4 window = panelWindow(light, point, whole);
            if (whole >= MOSTLY_WHOLE) return sampleSpread(light, sampleUV);
            place = mix(window.xy, window.zw, sampleUV);
        }
#endif
        return normalize(light.center + place.x * light.u + place.y * light.v - point);
    }
#ifdef TUBE_LIGHTS
    if (light.kind == TUBE) return sampleTube(light, point, sampleUV);
#endif
    if (light.kind == BALL) {
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        return directionAround(toCenter / sqrt(distance2), sampleUV.x * ballDrop(light, distance2), sampleUV.y);
    }
    float drop = sampleUV.x * light.size;
    
    if (light.kind == SUN_LOBE)
        drop = min(2.0, -log(max(1.0 - sampleUV.x * (1.0 - exp(-2.0 * light.size)), 1e-30)) / light.size);
    return directionAround(light.center, drop, sampleUV.y);
}

float lightPdf(Light light, vec3 point, vec3 direction) {
#ifdef SKY_LIGHT
    if (light.kind == WHOLE_SKY) return skyPdf(direction);
#endif
    if (light.kind == PANEL) {
        vec2 place;
        float dist = panelDistance(light, point, direction, place), area = 4.0;
#ifdef SPREAD_LIGHTS
        if (light.focus > 0.0) {
            float whole;
            vec4 window = panelWindow(light, point, whole);
            if (whole >= MOSTLY_WHOLE) return spreadPdf(light, direction);
            vec2 sides = window.zw - window.xy;
            area = sides.x * sides.y;
            if (area <= 0.0 || any(greaterThan(vec4(window.xy - place, place - window.zw), vec4(1e-4)))) return 0.0;
        }
#endif
        return dist > 0.0 ? dist * dist / (area * -dot(cross(light.u, light.v), direction)) : 0.0;
    }
#ifdef TUBE_LIGHTS
    if (light.kind == TUBE) return tubePdf(light, point, direction);
#endif
    vec3 axis = light.center;
    float drop = light.size;
    if (light.kind == BALL) {
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        axis = toCenter / sqrt(distance2);
        drop = ballDrop(light, distance2);
    }
    vec3 offset = direction - axis;
    float fall = 0.5 * dot(offset, offset); 
    if (light.kind == SUN_LOBE) return drop / (TAU * (1.0 - exp(-2.0 * drop))) * exp(-drop * fall);
    
    return fall <= drop * 1.001 ? 1.0 / (TAU * drop) : 0.0;
}

struct LightView {
    vec3 toward;
    float solidAngle, above, arriving;
};

#ifdef SPREAD_LIGHTS

bool narrowTo(inout Light light, vec3 point) {
    float slope;
    if (light.kind == PANEL) {
        float whole;
        vec4 window = panelWindow(light, point, whole);
        vec2 halves = 0.5 * (window.zw - window.xy), middle = 0.5 * (window.xy + window.zw);
        if (min(halves.x, halves.y) <= 0.0) return false;
        light.center += middle.x * light.u + middle.y * light.v;
        slope = panelSlope(light, light.center - point);
        light.u *= halves.x;
        light.v *= halves.y;
#ifdef TUBE_LIGHTS
    } else {
        vec4 origin = alongTube(light, point - light.center);
        float whole = length(light.u);
        vec2 window = clamp(tubeWindow(light, origin), -whole, whole);
        if (window.x >= window.y) return false;
        slope = abs(0.5 * (window.x + window.y) - origin.w) / max(length(origin.xyz), 1e-20);
        light.center += 0.5 * (window.x + window.y) / whole * light.u;
        light.u *= 0.5 * (window.y - window.x) / whole;
#endif
    }
    
    light.radiance *= max(0.1, spreadBrightness(light, slope));
    return true;
}
#endif

LightView viewLight(Light light, vec3 point, vec3 normal) {
    LightView view;
#ifdef SKY_LIGHT
    
    if (light.kind == WHOLE_SKY) return LightView(normal == vec3(0.0) ? vec3(0.0, 1.0, 0.0) : normal, light.size, 1.0, luma(light.radiance) * PI);
#endif
    float wide; 
    float glow;
    if (light.kind < BALL) {
        glow = luma(light.radiance) * featherAverage(light);
        view.toward = light.center;
        view.solidAngle = light.kind == SUN_LOBE ? TAU / light.size : TAU * light.size;
        wide = light.kind == SUN_LOBE ? min(1.0, 2.0 / sqrt(light.size)) : sqrt(light.size * (2.0 - light.size));
    } else {
#ifdef SPREAD_LIGHTS
        
        if (light.focus > 0.0 && !narrowTo(light, point)) return LightView(vec3(0.0, 1.0, 0.0), 0.0, 0.0, 0.0);
#endif
        glow = luma(light.radiance) * featherAverage(light);
        vec3 toCenter = light.center - point;
        float distance2 = max(dot(toCenter, toCenter), 1e-20);
        view.toward = toCenter / sqrt(distance2);
        if (light.kind == BALL) {
            view.solidAngle = TAU * ballDrop(light, distance2);
            wide = min(1.0, light.size / sqrt(distance2));
            
            glow *= beamBrightness(light, max(0.0, beamAngle(light, -view.toward) - asin(wide)));
#ifdef TUBE_LIGHTS
        } else if (light.kind == TUBE) {
            float halfLength = length(light.u), dist = sqrt(distance2);
            float end = abs(dot(light.u, view.toward)) / halfLength;
            view.solidAngle = light.size / dist * (4.0 * halfLength * sqrt(max(0.0, 1.0 - end * end)) / sqrt(distance2 + halfLength * halfLength)
                + PI * light.size * end / dist);
            wide = (abs(dot(normal, light.u)) + light.size) / dist;
#endif
        } else {
            vec3 facing = cross(light.u, light.v);
            float height = -dot(facing, toCenter);
            view.solidAngle = 4.0 * max(height, 0.0) / (sqrt(distance2) * (distance2 + length(facing)));
            wide = (abs(dot(normal, light.u)) + abs(dot(normal, light.v))) / sqrt(distance2);
            if (height <= 0.0) glow = view.solidAngle = 0.0;
        }
    }
    if (normal == vec3(0.0)) {
        view.above = 1.0;
        view.arriving = glow * view.solidAngle;
        return view;
    }
    float rise = dot(normal, view.toward);
    view.above = view.solidAngle > 0.0 ? clamp((rise + wide) / max(2.0 * wide, 1e-6), 0.0, 1.0) : 0.0;
    view.arriving = glow * view.solidAngle * clamp(rise + wide, 0.0, 1.0);
    
    if (abs(rise) < wide) view.toward = normalize(view.toward + normal * (0.5 * (wide - rise)));
    return view;
}
#endif`, Pn = `#ifdef SKY_LIGHT
const bool CHECKS_SKY = true;

uniform highp sampler2D uSkyTable;

int pickSkyCell(int row, int count, float random, out float within) {
    int low = 0, high = count - 1;
    while (low < high) {
        int middle = (low + high) / 2;
        if (texelFetch(uSkyTable, ivec2(middle, row), 0).r > random) high = middle;
        else low = middle + 1;
    }
    float before = low > 0 ? texelFetch(uSkyTable, ivec2(low - 1, row), 0).r : 0.0;
    within = clamp((random - before) / max(texelFetch(uSkyTable, ivec2(low, row), 0).r - before, 1e-20), 0.0, 1.0);
    return low;
}

vec3 sampleSky(vec2 sampleUV) {
    ivec2 cells = textureSize(uSkyTable, 0) - ivec2(0, 1);
    vec2 within;
    int row = pickSkyCell(cells.y, cells.y, sampleUV.y, within.y);
    int column = pickSkyCell(row, cells.x, sampleUV.x, within.x);
    float around = ((float(column) + within.x) / float(cells.x) - 0.5) * TAU;
    
    vec2 edges = sin((vec2(row, row + 1) / float(cells.y) - 0.5) * PI);
    float height = mix(edges.x, edges.y, within.y), radius = sqrt(max(0.0, 1.0 - height * height));
    return vec3(radius * sin(around), height, -radius * cos(around));
}

float skyPdf(vec3 direction) {
    ivec2 cells = textureSize(uSkyTable, 0) - ivec2(0, 1);
    return texelFetch(uSkyTable, clamp(ivec2(panoramaPlace(direction) * vec2(cells)), ivec2(0), cells - 1), 0).g;
}
#else
const bool CHECKS_SKY = false;
#endif`, Gn = `#ifdef LIGHT_COUNT

const float AIM_SHARE = 0.5;

const float EVEN_SHARE = 0.25;

struct Aim {
    float share;               
    bool checks;               
    float chance[LIGHT_COUNT]; 
};

void shareChances(inout Aim aim, float brightness, float drawnSeen, float otherSeen) {
    aim.checks = drawnSeen > 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        if (aim.chance[i] <= 0.0) continue;
        aim.chance[i] = LIGHTS[i].drawn ? mix(aim.chance[i] / brightness, 1.0 / drawnSeen, EVEN_SHARE) : 1.0 / otherSeen;
    }
}

Aim aimAtLights(in Lobes s, vec3 point) {
    Aim aim;
    float matte = s.opaqueDielectric * (1.0 - clamp(s.mat.subsurface, 0.0, 1.0));
    float brightness = 0.0, drawnSeen = 0.0, otherSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        aim.chance[i] = 0.0;
        if (matte + s.metallic <= 0.0 && !light.drawn) continue;
        LightView view = viewLight(light, point, s.n);
        if (view.solidAngle <= 0.0 || (light.drawn && view.above <= 0.0)) continue;
#ifdef SKY_LIGHT
        
        if (light.kind == WHOLE_SKY) view.toward = reflect(-s.view, s.n);
#endif
        
        
        float reach = 0.0;
        float NoL, NoV;
        if (matte < 1.0 && litFromAbove(s, view.toward, NoL, NoV)) {
            vec3 halfway = normalize(s.view + view.toward);
            float own = reflectionLobe(s, view.toward, NoL, NoV, halfway, vec3(1.0), 1.0).a;
            if (s.mat.clearcoat > 0.0 && light.drawn)
                own = max(own, clearcoatLobe(s, NoL, NoV, halfway, 1.0).a);
            reach = own / (own + 0.5 / PI) / (1.0 + own * view.solidAngle);
        }
        if (light.drawn) {
            aim.chance[i] = view.arriving * mix(reach, 1.0, matte);
            brightness += aim.chance[i];
            drawnSeen += float(aim.chance[i] > 0.0);
        } else {
            
            
            
            aim.chance[i] = 1.0;
            aim.share += AIM_SHARE * (matte + s.metallic * reach);
            otherSeen += 1.0;
        }
    }
    aim.share /= max(otherSeen, 1.0);
    shareChances(aim, brightness, drawnSeen, otherSeen);
    return aim;
}

#ifdef GLASS

Aim aimThroughGlass(in Lobes s, vec3 point) {
    Aim aim;
    float brightness = 0.0, drawnSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        aim.chance[i] = 0.0;
        if (!light.drawn) continue;
        LightView view = viewLight(light, point, -s.n);
        if (view.solidAngle <= 0.0 || view.above <= 0.0) continue;
        float own = refractionLobe(s, view.toward).a;
        aim.chance[i] = view.arriving * own / (own + 0.5 / PI) / (1.0 + own * view.solidAngle);
        brightness += aim.chance[i];
        drawnSeen += float(aim.chance[i] > 0.0);
    }
    shareChances(aim, brightness, drawnSeen, 0.0);
    return aim;
}
#endif

const int UNDRAWN = 0, DRAWN = 1, EITHER = 2;

bool inGroup(int i, int group) { return group == EITHER || LIGHTS[i].drawn == (group == DRAWN); }

vec3 sampleLights(in Aim aim, int group, vec3 point, vec2 sampleUV) {
    int pick = 0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        if (!inGroup(i, group) || aim.chance[i] <= 0.0) continue;
        pick = i;
        if (sampleUV.x < aim.chance[i]) break;
        sampleUV.x -= aim.chance[i];
    }
    sampleUV.x = clamp(sampleUV.x / max(aim.chance[pick], 1e-6), 0.0, 1.0);
    return sampleLight(LIGHTS[pick], point, sampleUV);
}

float lightsPdf(in Aim aim, int group, vec3 point, vec3 direction) {
    float density = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++)
        if (inGroup(i, group) && aim.chance[i] > 0.0)
            density += aim.chance[i] * lightPdf(LIGHTS[i], point, direction);
    return density;
}

Aim aimFromWithin(vec3 point, vec3 rayIncoming, bool mist) {
    Aim aim;
    float brightness = 0.0, drawnSeen = 0.0, sunsSeen = 0.0;
    aim.share = 0.0;
    for (int i = 0; i < LIGHT_COUNT; i++) {
        Light light = LIGHTS[i];
        if (light.drawn) {
            LightView view = viewLight(light, point, vec3(0.0));
            aim.chance[i] = view.arriving;
#ifdef FOG
            if (mist && FOG_FORWARD != 0.0) aim.chance[i] *= light.kind == WHOLE_SKY ? 0.25 / PI : mistShare(dot(rayIncoming, view.toward));
#endif
            brightness += aim.chance[i];
            drawnSeen += float(aim.chance[i] > 0.0);
        } else {
            aim.chance[i] = float(light.kind == SUN_LOBE);
            sunsSeen += aim.chance[i];
        }
    }
    shareChances(aim, brightness, drawnSeen, sunsSeen);
    
    float seen = drawnSeen + sunsSeen;
    for (int i = 0; i < LIGHT_COUNT; i++) aim.chance[i] *= (LIGHTS[i].drawn ? drawnSeen : sunsSeen) / max(seen, 1.0);
    aim.checks = seen > 0.0;
    return aim;
}

#ifdef CHECKS_SUBSURFACE

float insideShare(vec3 inward, vec3 direction) {
    return inward == vec3(0.0) ? 0.25 / PI : max(0.0, dot(inward, direction)) / PI;
}

vec3 lightFromInside(vec3 point, vec3 inward, vec3 sigma, float clearance, uint purpose) {
    Aim aim = aimFromWithin(point, vec3(0.0), false);
    if (!aim.checks) return vec3(0.0);
    vec3 toward = sampleLights(aim, EITHER, point, shuffledPair(purpose));
    float share = insideShare(inward, toward);
    float density = lightsPdf(aim, EITHER, point, toward);
    if (share <= 0.0 || density <= 0.0) return vec3(0.0);

    
    float longest = 12.0 / min(sigma.r, min(sigma.g, sigma.b));
    int queries = 1024;
    bool exits;
    float dist = interiorMarch(point, toward, longest, clearance, queries, exits);
    if (!exits) return vec3(0.0);
    vec3 exit = point + toward * dist;
    
    float e = surfaceEpsilon(exit);
    vec3 normal = 1e-9 * toward;
    for (int i = 0; i < 3; i++) {
        vec3 axis = vec3(i == 0, i == 1, i == 2);
        normal += axis * (map(exit + axis * e).dist - map(exit - axis * e).dist);
    }
    normal = dot(normal, toward) > 0.0 ? normalize(normal) : toward;
    exit += normal * (NUDGE + 2.0 * e);
    return exp(-sigma * dist) * checkedLight(exit, toward, true) * (share / (share + density));
}

float walkShare(vec3 point, vec3 inward, vec3 direction) {
    float share = insideShare(inward, direction);
    return share / (share + lightsPdf(aimFromWithin(point, vec3(0.0), false), EITHER, point, direction));
}
#endif
#endif`, kn = `#ifdef FOG

float fogDensity(float height) { return FOG_DENSITY * exp(clamp(-FOG_FALLOFF * height, -60.0, 40.0)); }

float fogTransmittance(vec3 origin, vec3 direction, float dist) {
    
    float rise = direction.y * dist;
    float thinning = FOG_FALLOFF * abs(rise);
    
    float average = thinning < 1e-3 ? 1.0 - 0.5 * thinning : (1.0 - exp(-thinning)) / thinning;
    return exp(-fogDensity(origin.y - FOG_GROUND + min(rise, 0.0)) * dist * average);
}

float fogDistance(vec3 origin, vec3 direction, float random) {
    
    float skipped = 0.0, height = origin.y - FOG_GROUND;
    if (direction.y < 0.0 && FOG_FALLOFF * height > 20.0)
        skipped = (FOG_FALLOFF * height - 20.0) / (-FOG_FALLOFF * direction.y);
    float level = -log(max(1.0 - random, 1e-30)) / fogDensity(height + direction.y * skipped); 
    float climb = FOG_FALLOFF * direction.y * level;
    if (climb >= 1.0) return 1e30;
    return skipped + (abs(climb) < 1e-3 ? level * (1.0 + 0.5 * climb) : -log(1.0 - climb) * level / climb);
}

float mistShare(float turn) {
    float side = 1.0 + FOG_FORWARD * FOG_FORWARD - 2.0 * FOG_FORWARD * turn;
    return 0.25 / PI * (1.0 - FOG_FORWARD * FOG_FORWARD) / (side * sqrt(side));
}
#endif`, Bn = `#ifdef FOG

vec3 scatterFrom(vec3 direction, vec2 random) {
    if (FOG_FORWARD == 0.0) return uniformSphere(random);
    float side = (1.0 - FOG_FORWARD * FOG_FORWARD) / (1.0 - FOG_FORWARD + 2.0 * FOG_FORWARD * random.x);
    float turn = clamp((1.0 + FOG_FORWARD * FOG_FORWARD - side * side) / (2.0 * FOG_FORWARD), -1.0, 1.0);
    vec3 t, b;
    orthonormalBasis(direction, t, b);
    float angle = TAU * random.y;
    return normalize(turn * direction + sqrt(1.0 - turn * turn) * (cos(angle) * t + sin(angle) * b));
}

bool stopsScattering(int scatters, out float weight) {
    uint turn = uint(SAMPLE_NUMBER);
    bool endless = FOG_FALLOFF == 0.0, rare = endless && scatters == 8, rarer = endless && scatters == 24;
    weight = rare || rarer ? 4.0 : 1.0;
    return (rare && turn % 4u != 2u) || (rarer && turn % 16u != 10u);
}

vec3 scatterInMist(vec3 point, int bounce, inout Trace trace, inout vec3 rayDirection) {
    vec3 rayIncoming = rayDirection;
    rayDirection = scatterFrom(rayIncoming, surfacePair(DIFFUSE_DIRECTION, 4u));
#ifdef LIGHT_COUNT
    Aim aim = aimFromWithin(point, rayIncoming, true);
    trace.skyShare = 1.0;
    trace.lampShare = vec3(1.0);
    
    if (!aim.checks || bounce + 1 >= MAX_BOUNCES) return vec3(0.0);
    float share = mistShare(dot(rayIncoming, rayDirection));
    trace.skyShare = share / (share + lightsPdf(aim, EITHER, point, rayDirection));
    trace.lampShare = vec3(trace.skyShare);
    vec3 toward = sampleLights(aim, EITHER, point, shuffledPair(LIGHT_POINT));
    float density = lightsPdf(aim, EITHER, point, toward);
    if (density <= 0.0) return vec3(0.0);
    share = mistShare(dot(rayIncoming, toward));
    return FOG_COLOR * share / (share + density) * checkedLight(point, toward, true);
#else
    return vec3(0.0);
#endif
}
#endif`, Hn = `struct Hit {
    vec3 matID;          
    vec3 point;          
    vec3 normal;         
    vec3 rayDirection;   
    float facing;        
    float facingTotal;   
    int bounce;          
    int steps;           
    bool inside;         
};

bool isCameraRay = false;

struct Material {
    vec3 albedo;                 
    vec3 emission;               
    float subsurface;            
    vec3 subsurfaceColor;        
    vec3 subsurfaceRadius;       
    float metallic;              
    float roughness;             
    vec3 specularColor;          
    float anisotropy;            
    vec3 tangent;                
    float clearcoat;             
    float clearcoatRoughness;    
    float sheen;                 
    vec3 sheenColor;             
    float sheenRoughness;        
    float transmission;          
    vec3 transmissionColor;      
    float absorption;            
    float cloudiness;            
    float ior;                   
    float dispersion;            
};

Material newMaterial() {
    Material mat;

    mat.albedo = vec3(0.5);
    mat.emission = vec3(0.0);
    mat.subsurface = 0.0;
    mat.subsurfaceColor = vec3(0.0);
    mat.subsurfaceRadius = vec3(0.1);
    mat.metallic = 0.0;
    mat.roughness = 0.7;
    mat.specularColor = vec3(1.0);
    mat.anisotropy = 0.0;
    mat.tangent = vec3(0.0);
    mat.clearcoat = 0.0;
    mat.clearcoatRoughness = 0.03;
    mat.sheen = 0.0;
    mat.sheenColor = vec3(1.0);
    mat.sheenRoughness = 0.5;
    mat.transmission = 0.0;
    mat.transmissionColor = vec3(1.0);
    mat.absorption = 1.0;
    mat.cloudiness = 0.0;
    mat.ior = 1.5;
    mat.dispersion = 0.0;

    return mat;
}

vec3 boundedReflectance(vec3 color) {
    color = max(color, vec3(0.0));
    float peak = max(color.r, max(color.g, color.b));
    return color / max(1.0, peak);
}`, Wn = `vec4 landedSurface = vec4(0.0); 
vec4 landedAngle = vec4(0.0);   
#ifdef AOVS_IMAGE
vec4 landedAovs = vec4(0.0);
#include <aovs>
#endif

void recordLanding(in Ray ray, in Material mat, in Hit hit) {
    
    vec3 color = boundedReflectance(mat.albedo);
    vec3 below = mat.subsurfaceColor == vec3(0.0) ? color : boundedReflectance(mat.subsurfaceColor);
    vec3 base = mix(mix(color, below, clamp(mat.subsurface, 0.0, 1.0)), vec3(1.0), clamp(mat.transmission, 0.0, 1.0));
    landedSurface = vec4(mix(base, color, clamp(mat.metallic, 0.0, 1.0)), 1.0);
    landedAngle = vec4(ray.normal, dot(ray.point - uCameraPosition, normalize(uCameraLookAt - uCameraPosition)));
#ifdef AOVS_IMAGE
    landedAovs = sceneAovs(hit);
#endif
}

vec4 averageSurface, averageAngle;
#ifdef AOVS_IMAGE
vec4 averageAovs;
#endif

void averageLanding(inout vec4 average, inout vec4 value) {
    if (uSample == 1) average = vec4(0.0);
    value = mix(vec4(0.0), value, lessThan(floatBitsToUint(value) & 0x7f800000u, uvec4(0x7f800000u)));
    average += (value - average) / float(uSample);
    value = vec4(0.0);
}

void averageLanded() {
    averageLanding(averageSurface, landedSurface);
    averageLanding(averageAngle, landedAngle);
#ifdef AOVS_IMAGE
    averageLanding(averageAovs, landedAovs);
#endif
}`, zn = `struct Ray {
    float dist;
    vec3 matID;
    vec3 point;
    vec3 normal;
    float side;
    int steps;
    bool hit;
#ifdef KEEPS_PIECES
    bool touches; 
    bool goesOn;  
#endif
};

Ray newRay() {
    Ray ray;
    ray.dist = float(MAX_DISTANCE);
    ray.matID = vec3(-1.0);
    ray.point = vec3(0.0);
    ray.steps = 0;
    ray.hit = false;
#ifdef KEEPS_PIECES
    ray.touches = ray.goesOn = false;
#endif
    return ray;
}

#include <sdf>

#include <map>
#include <nextCellWall>
#include <sceneBounds>

const bool LONG_RANGE = float(MAX_DISTANCE) > 200.0;

float surfaceEpsilon(vec3 p) { return LONG_RANGE ? max(EPSILON, 5e-7 * vmax(abs(p))) : EPSILON; }

#ifdef SCENE_HAS_SURFACE_NORMAL

vec3 measureNormal(vec3 p, float width) {
    vec2 e = vec2(width, 0.0);
    vec3 plus = vec3(map(p + e.xyy).dist, map(p + e.yxy).dist, map(p + e.yyx).dist);
    vec3 minus = vec3(map(p - e.xyy).dist, map(p - e.yxy).dist, map(p - e.yyx).dist);
    vec3 gradient = plus - minus;
    return dot(gradient, gradient) > 0.0 ? normalize(gradient) : vec3(0.0);
}

#include <surfaceNormal>

bool suppliedNormal(vec3 p, vec3 rayDirection, float startSide, out vec3 normal) {
    normal = surfaceNormal(p);
    
    bool finite = all(lessThan(floatBitsToUint(normal) & 0x7f800000u, uvec3(0x7f800000u)));
    float size = vmax(abs(normal));
    if (!finite || size == 0.0) return false;
    normal = normalize(normal / size);
    
    return (startSide < 0.0 ? 1.0 : -1.0) * dot(normal, rayDirection) > 0.0;
}
#endif

vec3 calcNormal(vec3 p, vec3 rayDirection, float startSide) {
#ifdef SCENE_HAS_SURFACE_NORMAL
    vec3 supplied;
    if (suppliedNormal(p, rayDirection, startSide, supplied)) return supplied;
#endif
    vec2 e = vec2(surfaceEpsilon(p), 0.0);
    vec3 plus = vec3(map(p + e.xyy).dist, map(p + e.yxy).dist, map(p + e.yyx).dist);
    vec3 minus = vec3(map(p - e.xyy).dist, map(p - e.yxy).dist, map(p - e.yyx).dist);
    vec3 gradient = plus - minus;
    if (dot(gradient, gradient) == 0.0) {
        
        
        gradient = sign(rayDirection) * (map(p).dist - minus);
        
        if (dot(gradient, gradient) == 0.0) return startSide < 0.0 ? rayDirection : -rayDirection;
    }
    return normalize(gradient);
}

#ifdef SCENE_HAS_BOUNDS

vec2 crossBounds(vec3 rayOrigin, vec3 rayDirection) {
    vec3 along = mix(rayDirection, vec3(1e-9), lessThan(abs(rayDirection), vec3(1e-9)));
    vec3 toLow = (BOUNDS_LOW - rayOrigin) / along, toHigh = (BOUNDS_HIGH - rayOrigin) / along;
    return vec2(max(0.0, vmax(min(toLow, toHigh))), vmin(max(toLow, toHigh)));
}
#endif

#ifdef KEEPS_PIECES

SDF pieceAt(vec3 p, bool insideGlass) {
    pieceCount = 0;
    inGlass = insideGlass;
    SDF here = map(p);
    inGlass = false;
    return here;
}

SDF pieceAt(vec3 p) { return pieceAt(p, true); }

vec3 glassNormal(vec3 p, SDF here, vec3 rayDirection) {
    float e = 2.0 * surfaceEpsilon(p);
    vec3 gradient = vec3(0.0), readings = vec3(0.0);
    for (int i = 0; i < 6; i++) {
        vec3 axis = vec3(i % 3 == 0, i % 3 == 1, i % 3 == 2) * (i < 3 ? 1.0 : -1.0);
        SDF near = pieceAt(p + e * axis);
        if (near.dist > 0.0 || near.piece == here.piece) {
            gradient += (near.dist - here.dist) * axis;
            readings += abs(axis);
        }
    }
    gradient /= max(readings, vec3(1.0));
    return dot(gradient, rayDirection) > 0.0 ? normalize(gradient) : rayDirection;
}
#endif

#define WALL_TRUST 0.5

struct March {
    float dist;      
    float end;       
    bool over;       
    bool hit;
    int steps;
    float startSide; 
    float lower, upper; 
    float lowerClearance, upperClearance;
#ifdef KEEPS_PIECES
    bool inside;     
    int piece;       
#endif
#ifdef LONGER_STEPS
    float slope;     
#endif
#ifdef SCENE_HAS_CELL_WALLS
    
    float nextFaceDist, beforeFace;
    vec4 cut;        
#endif
};

March startMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool inside) {
    March march;
    march.dist = march.startSide = march.lower = march.lowerClearance = march.upperClearance = 0.0;
    march.upper = -1.0;
    march.end = limit;
    march.over = march.hit = false;
    march.steps = 0;
#ifdef KEEPS_PIECES
    march.inside = inside;
    march.piece = 0;
#endif
#ifdef LONGER_STEPS
    march.slope = -1.0;
#endif
#ifdef SCENE_HAS_CELL_WALLS
    march.nextFaceDist = march.beforeFace = -1.0;
    march.cut = vec4(0.0);
#endif
#ifdef SCENE_HAS_BOUNDS
    
    vec2 box = crossBounds(rayOrigin, rayDirection);
    march.end = min(box.y, limit);
    march.over = box.x >= march.end;
    march.dist = march.lower = march.over ? march.end : box.x;
#endif
    return march;
}

bool marchStep(inout March march, vec3 rayOrigin, vec3 rayDirection, bool shade) {
    if (march.steps >= MAX_STEPS) return false;
    float dist = march.dist;
    vec3 point = rayOrigin + rayDirection * dist;
#ifdef KEEPS_PIECES
    SDF here = pieceAt(point, march.inside);
    float field = here.dist;
    if (march.startSide == 0.0) {
        march.inside = march.inside && field < 0.0;
        march.piece = here.piece;
    }
#else
    float field = map(point).dist;
#endif
    if (march.startSide == 0.0) march.startSide = sign(field);
    if (field == 0.0) {
        march.hit = true;
        return false;
    }

    
    
    float clearance = march.startSide * field;
#ifdef KEEPS_PIECES
    if (march.inside && clearance > 0.0) {
        
        bool ends = here.piece != march.piece;
#ifdef SCENE_HAS_CELL_WALLS
        
        
        if (!ends && (march.upper < 0.0 ? march.beforeFace >= 0.0 : dist - march.lower < 4.0 * surfaceEpsilon(point))) {
            float before = march.upper < 0.0 ? march.beforeFace : march.lower;
            ends = !sameID(here.matID, pieceAt(rayOrigin + rayDirection * before).matID);
            if (!ends && march.upper < 0.0) march.beforeFace = -1.0;
        }
#endif
        if (ends) clearance = -clearance;
    }
#endif
#ifdef LONGER_STEPS
    if (march.upper < 0.0) {
        
        
        float walked = dist - march.lower, plain = max(march.lowerClearance * STEP_SCALE, EPSILON);
        if (march.lower + plain < dist && walked > 1.0001 * STEP_SCALE * (march.lowerClearance + abs(clearance))) {
            march.slope = -1.0;
            march.dist = march.lower + plain;
#ifdef SCENE_HAS_CELL_WALLS
            march.nextFaceDist = march.beforeFace = -1.0;
#endif
            march.steps++;
            return true;
        }
        if (walked > 0.0) march.slope = mix(march.slope, clamp(STEP_SCALE * (clearance - march.lowerClearance) / walked, -1.0, 1.0), 0.3);
    }
#endif
    if (clearance < 0.0) {
        march.upper = dist;
        march.upperClearance = clearance;
    } else {
        march.lower = dist;
        march.lowerClearance = clearance;
    }

    float nextDist;
    if (march.upper >= 0.0) {
        float lower = march.lower, upper = march.upper;
        if (!shade) {
            march.hit = true;
            return false;
        }
        
        nextDist = 0.5 * (lower + upper);
        if (upper - lower <= EPSILON || (LONG_RANGE && (nextDist <= lower || nextDist >= upper))) {
            march.hit = true;
#ifdef SCENE_HAS_CELL_WALLS
            
            
            if (min(march.lowerClearance, -march.upperClearance) > 10.0 * EPSILON) {
                vec4 face = nextCellWall(rayOrigin + rayDirection * lower, rayDirection);
                float incidence = dot(face.xyz, rayDirection);
                if (face.w <= upper - lower + 0.04 * EPSILON && abs(incidence) > 1e-6) {
                    march.dist = clamp(lower + face.w, lower, upper);
                    march.cut = vec4(-sign(incidence) * march.startSide * normalize(face.xyz), march.startSide > 0.0 ? upper : lower);
                    return false;
                }
            }
#endif
            
            march.dist = mix(lower, upper, march.lowerClearance / (march.lowerClearance - march.upperClearance));
            return false;
        }
#ifdef SCENE_HAS_CELL_WALLS
        if (march.beforeFace > lower && march.beforeFace < upper) nextDist = march.beforeFace;
        march.beforeFace = -1.0;
#endif
    } else {
        
        float shortest = LONG_RANGE ? max(EPSILON, 1.2e-7 * dist) : EPSILON;
        float stride = clearance * STEP_SCALE;
#ifdef LONGER_STEPS
        
        
#ifdef SCENE_HAS_CELL_WALLS
        if (clearance <= CELL_WALL_REACH)
#endif
        stride *= 2.0 / (1.0 - min(march.slope, 0.9));
#endif
        nextDist = min(dist + max(stride, shortest), march.end);
#ifdef SCENE_HAS_CELL_WALLS
        if (clearance <= CELL_WALL_REACH) {
            
            if (march.nextFaceDist < dist) {
                march.nextFaceDist = dist + nextCellWall(point, rayDirection).w;
            }
            if (march.nextFaceDist <= nextDist && march.nextFaceDist < march.end) {
                float before = march.nextFaceDist - 0.5 * EPSILON;
                if (before - dist > WALL_TRUST * clearance) {
                    
                    nextDist = before;
                } else {
                    
                    
                    march.beforeFace = before;
#ifdef LONGER_STEPS
                    march.slope = -1.0;
#endif
                    nextDist = min(march.nextFaceDist + 0.5 * EPSILON, march.end);
                    march.nextFaceDist = -1.0;
                }
            }
        } else {
            march.nextFaceDist = -1.0;
        }
#endif
    }
    if (nextDist == dist) return false;
    march.dist = nextDist;
    march.steps++;
    return true;
}

#ifdef KEEPS_PIECES

void leaveGlass(inout Ray ray, March march, vec3 rayOrigin, vec3 rayDirection) {
    float e = 2.0 * surfaceEpsilon(ray.point);
    vec3 within = rayOrigin + rayDirection * march.lower;
    SDF here = pieceAt(within);
    ray.hit = true;
    ray.side = -1.0;
    ray.matID = here.matID;

    
    
    vec3 ahead = rayOrigin + rayDirection * (march.upper < 0.0 ? march.dist + e : march.upper);
    SDF next = pieceAt(ahead);
    ray.touches = ray.goesOn = next.dist < 0.0 && sameID(here.matID, next.matID);
    if (ray.goesOn) {
        ray.point = ahead;
        ray.normal = rayDirection;
        return;
    }

#ifdef SCENE_HAS_CELL_WALLS
    ray.normal = march.cut.xyz;
#endif
    if (ray.normal == vec3(0.0)) ray.normal = glassNormal(within, here, rayDirection);
    
    
    next = pieceAt(ray.point + e * ray.normal);
    ray.touches = next.dist < 0.0;
    if (ray.touches) ray.matID = next.matID;
#ifdef SCENE_HAS_SURFACE_NORMAL
    
    vec3 supplied;
    if (!ray.touches && suppliedNormal(ray.point, rayDirection, -1.0, supplied)) ray.normal = supplied;
#endif
}
#endif

Ray finishMarch(March march, vec3 rayOrigin, vec3 rayDirection, float limit, bool shade) {
#ifdef SCENE_HAS_BOUNDS
    
    if (!march.hit && march.dist >= march.end) march.dist = limit;
#endif
    vec3 point = rayOrigin + rayDirection * march.dist;
    
    
    bool lands = shade && !march.hit && march.steps >= MAX_STEPS && march.dist < march.end && march.lowerClearance < 1e-3 * march.dist;
    Ray ray = newRay();
    ray.dist = march.dist;
    ray.point = point;
    ray.normal = vec3(0.0);
    ray.side = march.startSide;
    ray.steps = march.steps;
    ray.hit = march.hit;
    if ((!march.hit && !lands) || !shade) return ray;
#ifdef KEEPS_PIECES
    if (march.inside) {
        leaveGlass(ray, march, rayOrigin, rayDirection);
        return ray;
    }
#endif
#ifdef SCENE_HAS_CELL_WALLS
    if (march.cut.xyz != vec3(0.0)) {
        SDF beyond = map(rayOrigin + rayDirection * march.cut.w);
        ray.matID = beyond.matID;
        ray.normal = march.cut.xyz;
        ray.side = sign(beyond.dist);
    } else
#endif
    {
        SDF sdf = map(point);
        ray.matID = sdf.matID;
        ray.normal = calcNormal(point, rayDirection, march.startSide);
        ray.side = sign(sdf.dist);
        if (lands) {
            
            ray.hit = march.startSide * dot(ray.normal, rayDirection) < 0.0;
            ray.point -= sdf.dist * ray.normal;
        }
    }
    return ray;
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool shade, bool inside) {
    March march = startMarch(rayOrigin, rayDirection, limit, inside);
    
    if (!march.over) for (int i = 0; i < MAX_STEPS; ++i) {
        if (!marchStep(march, rayOrigin, rayDirection, shade)) break;
    }
    return finishMarch(march, rayOrigin, rayDirection, limit, shade);
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection, float limit, bool shade) {
    return rayMarch(rayOrigin, rayDirection, limit, shade, false);
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection) { return rayMarch(rayOrigin, rayDirection, float(MAX_DISTANCE), true); }

float interiorMarch(vec3 rayOrigin, vec3 rayDirection, float flight, inout float clearance, inout int queries, out bool exits) {
    float lower = 0.0, upper = -1.0;
    float upperClearance = 0.0;
    exits = false;
    while (queries > 0) {
        float dist;
        if (upper >= 0.0) {
            if (upper - lower <= EPSILON) {
                exits = true;
                return mix(lower, upper, clearance / (clearance - upperClearance));
            }
            
            dist = 0.5 * (lower + upper);
        } else {
            if (lower >= flight) return flight;
            dist = min(lower + max(clearance * STEP_SCALE, EPSILON), flight);
        }
        float depth = -map(rayOrigin + rayDirection * dist).dist;
        queries--;
        if (depth > 0.0) {
            lower = dist;
            clearance = depth;
        } else {
            upper = dist;
            upperClearance = depth;
        }
    }
    return lower;
}`, $n = `#ifdef SPLITS_LIGHT

struct SplitLight { vec3 background, emission, volume, diffuse, specular, transmission; };
SplitLight lightSplit;

const int SEES_BACKGROUND = 0, SEES_SURFACE = 1, SEES_THROUGH = 2, SEES_MIST = 3;
int cameraSees;
vec3 matteShare;     
vec3 lampMatteShare; 
int checkSees;       
vec3 checkMatteShare;

vec3 matteLobe; 
vec3 bounceMatte, lampMatte, checkMatte;

vec3 shareOf(vec3 part, vec3 whole) { return clamp(part / max(whole, 1e-30), 0.0, 1.0); }

void clearSplit() { lightSplit = SplitLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)); }

void startSplit() {
    clearSplit();
    cameraSees = checkSees = SEES_BACKGROUND;
    matteShare = lampMatteShare = checkMatteShare = vec3(0.0);
}

void splitAs(int sees, vec3 light, vec3 matte) {
    if (sees == SEES_SURFACE) {
        vec3 part = light * matte;
        lightSplit.diffuse += part;
        lightSplit.specular += light - part;
    } else if (sees == SEES_THROUGH) lightSplit.transmission += light;
    else if (sees == SEES_MIST) lightSplit.volume += light;
    else lightSplit.background += light;
}

void splitPath(vec3 light, vec3 matte) { splitAs(cameraSees, light, matte); }
void splitCheck(vec3 light) { splitAs(checkSees, light, checkMatteShare); }

void splitHit(vec3 emitted, vec3 walked, bool refracted) {
    if (cameraSees == SEES_BACKGROUND) {
        lightSplit.emission += emitted;
        lightSplit.diffuse += walked;
        cameraSees = refracted ? SEES_THROUGH : SEES_SURFACE;
        matteShare = bounceMatte;
        lampMatteShare = lampMatte;
        checkSees = SEES_SURFACE;
        checkMatteShare = checkMatte;
    } else {
        splitPath(emitted + walked, matteShare);
        lampMatteShare = checkMatteShare = matteShare;
        checkSees = cameraSees;
    }
}

void averageLight(inout vec4 average, vec3 light) {
    if (uSample == 1) average = vec4(0.0);
    average += (vec4(light, 0.0) - average) / float(uSample);
}

#include <splitImages>
#endif`, Vn = `#include <sceneDefines>
#include <fogConstants>
#include <fog>
#include <lights>

#if defined(SUBSURFACE) && defined(LIGHT_COUNT)
#define CHECKS_SUBSURFACE
#endif

#if defined(LIGHT_COUNT) && (defined(FOG) || defined(CHECKS_SUBSURFACE))
#define SHARES_SKY
#endif

struct Trace {
    bool isRefracted;
    bool hasBeenRefracted;
    float lastIOR;
#ifdef KEEPS_PIECES
    bool touches; 
#endif
#ifdef DISPERSIVE_GLASS
    float wavelength; 
#endif
    float facingWeight; 
#ifdef LIGHT_COUNT
    vec3 checkFrom;   
    vec3 checkToward; 
    vec3 checkLight;  
    vec3 lampShare;   
#ifdef SHARES_SKY
    float skyShare;   
#endif
#ifdef CHECKS_SUBSURFACE
    vec3 walkLight;   
#endif
#endif
};

Trace newTrace() {
    Trace trace;
    trace.isRefracted = trace.hasBeenRefracted = false;
    trace.lastIOR = trace.facingWeight = 1.0;
#ifdef KEEPS_PIECES
    trace.touches = false;
#endif
#ifdef DISPERSIVE_GLASS
    trace.wavelength = 0.0;
#endif
#ifdef LIGHT_COUNT
    trace.checkFrom = trace.checkToward = trace.checkLight = vec3(0.0);
    trace.lampShare = vec3(1.0);
#ifdef SHARES_SKY
    trace.skyShare = 1.0;
#endif
#ifdef CHECKS_SUBSURFACE
    trace.walkLight = vec3(0.0);
#endif
#endif
    return trace;
}

bool meetsNeighbor(in Trace trace) {
#ifdef KEEPS_PIECES
    return trace.touches;
#else
    return false;
#endif
}

#include <rayMarch>
#ifdef RECORDS_LANDING
#include <landing>
#endif
#include <splitLight>

#ifdef LIGHT_COUNT

struct LightCheck {
    vec3 point, toward;
    float limit;    
    vec3 radiance;  
#ifdef FEATHERED_LIGHTS
    FeatheredLamps lamps;
#endif
};

bool startCheck(out LightCheck check, vec3 point, vec3 toward, bool sky) {
    check.point = point;
    check.toward = toward;
    float lampDist = nearestLamp(point, toward, false, check.radiance);
    if (lampDist == NO_LAMP) check.radiance = sunDiscs(toward, false) + (sky || CHECKS_SKY ? environment(toward) : vec3(0.0));
    check.limit = min(lampDist - 2.0 * EPSILON, float(MAX_DISTANCE));
#ifdef FEATHERED_LIGHTS
    check.lamps = featheredLamps(point, toward, check.limit, false, vec3(0.0), true);
    if (check.radiance == vec3(0.0)) check.limit = check.lamps.farthest;
    return check.limit > 0.0;
#else
    return check.radiance != vec3(0.0);
#endif
}

vec3 finishCheck(LightCheck check, Ray ray) {
    bool blocked = ray.hit || (ray.steps >= MAX_STEPS && ray.dist < check.limit);
#ifdef FEATHERED_LIGHTS
    if (blocked) return featheredLamps(check.point, check.toward, ray.dist + 2.0 * EPSILON, false, vec3(0.0), true).radiance;
#else
    if (blocked) return vec3(0.0);
#endif
    vec3 radiance = check.radiance;
#ifdef FOG
    radiance *= fogTransmittance(check.point, check.toward, check.limit);
#endif
#ifdef FEATHERED_LIGHTS
    radiance = check.lamps.radiance + check.lamps.through * radiance;
#endif
    return radiance;
}

vec3 checkedLight(vec3 point, vec3 toward, bool sky) {
    LightCheck check;
    if (!startCheck(check, point, toward, sky)) return check.radiance;
    return finishCheck(check, rayMarch(point, toward, check.limit, false));
}
#endif

#include <dispersion>
#include <bsdf>

#include <fogLight>

#ifdef CLOUDY_GLASS

const int MAX_GLASS_EVENTS = 1024;

const int EVEN_GLASS_EVENTS = 4;

const float THINS_AFTER = 256.0, HALVES_EVERY = 128.0;
#endif

#ifdef KEEPS_PIECES

const int MAX_GLASS_CROSSINGS = 1024;

bool goesStraightInto(in Material mat, in Trace trace) {
    float ior = mat.ior;
#ifdef DISPERSIVE_GLASS
    if (trace.wavelength > 0.0) ior = iorAt(mat, trace.wavelength);
    else if (mat.dispersion > 0.0) return false;
#endif
    return ior == trace.lastIOR && mat.transmission >= 1.0 && mat.metallic <= 0.0 && mat.clearcoat <= 0.0 && mat.emission == vec3(0.0);
}
#endif

#ifndef DISABLE_RUSSIAN_ROULETTE

bool endsPath(inout vec3 throughput, inout Trace trace) {
    float peak = max(throughput.r, max(throughput.g, throughput.b));
    
    
    float etaScale = trace.isRefracted ? trace.lastIOR * trace.lastIOR : 1.0;
    float survival = min(1.0, peak * etaScale);
#ifdef LIGHT_COUNT
    
    
    trace.facingWeight = min(trace.facingWeight, peak * etaScale) / survival;
#endif
    if (survival < 1.0) {
        if (surfaceSample(PATH_ROULETTE, 2u) >= survival) return true;
        throughput /= survival;
    }
    return false;
}
#endif

struct Path {
    vec3 origin, direction; 
    float limit;            
    vec3 light;             
    vec3 throughput;        
    Trace trace;
    int bounce, steps;
    float facingRatio, facingAlpha;
    vec3 mediumAbsorption;
#ifdef KEEPS_PIECES
    int crossings;          
#endif
#ifdef LIGHT_COUNT
    float lampDist;         
    vec3 lampRadiance;
    vec3 checkWeight;       
#endif
#ifdef CLOUDY_GLASS
    float mediumCloudiness, scatterDist;
    int glassEvents;
#endif
#ifdef FOG
    
    
    
    bool meetsMist, fromMist;
    vec3 mistPoint, mistDirection;
    float mistDist;
    float mistThrough;      
    int scatters;
#endif
#ifdef DEBUG_DRAW_STEPS
    int marched;
#endif
};

void aimPath(inout Path path) {
    sobolBounce = uint(path.bounce);
#ifdef FOG
    if (path.fromMist) sobolBounce += MIST_PATH;
#endif
#ifdef CLOUDY_GLASS
    sobolBounce += uint(path.glassEvents);
    bool even = path.glassEvents < EVEN_GLASS_EVENTS;
#endif
#ifdef LIGHT_COUNT
    
    path.lampDist = ANY_DRAWN ? nearestLamp(path.origin, path.direction, path.bounce == 0, path.lampRadiance) : NO_LAMP;
    path.limit = min(path.lampDist, float(MAX_DISTANCE));
#else
    path.limit = float(MAX_DISTANCE);
#endif
#ifdef CLOUDY_GLASS
    
    path.scatterDist = 1e30;
    if (path.trace.isRefracted && path.mediumCloudiness > 0.0)
        path.scatterDist = -log(1.0 - (even ? shuffledPair(SCATTER_DISTANCE) : randomPair(DEEP_DISTANCE)).x) / path.mediumCloudiness
            * exp2(max(float(path.glassEvents) - THINS_AFTER, 0.0) / HALVES_EVERY);
    path.limit = min(path.limit, path.scatterDist);
#endif
#ifdef FOG
    
    
    path.mistDist = path.bounce == 0 || path.trace.isRefracted ? 1e30
        : fogDistance(path.origin, path.direction, shuffledPair(SCATTER_DISTANCE).x);
    path.limit = min(path.limit, path.mistDist);
#endif
}

Path startPath(vec3 rayOrigin, vec3 rayDirection) {
    Path path;
    path.origin = rayOrigin;
    path.direction = rayDirection;
    path.light = path.mediumAbsorption = vec3(0.0);
    path.throughput = vec3(1.0);
    path.trace = newTrace();
#ifdef SPLITS_LIGHT
    startSplit();
#endif
    path.bounce = path.steps = 0;
    path.facingRatio = path.facingAlpha = 0.0;
#ifdef KEEPS_PIECES
    path.crossings = 0;
#endif
#ifdef LIGHT_COUNT
    path.lampRadiance = path.checkWeight = vec3(0.0);
#endif
#ifdef CLOUDY_GLASS
    path.mediumCloudiness = 0.0;
    path.glassEvents = 0;
#endif
#ifdef FOG
    path.meetsMist = path.fromMist = false;
    path.mistPoint = path.mistDirection = vec3(0.0);
    path.mistThrough = 1.0;
    path.scatters = 0;
#endif
#ifdef DEBUG_DRAW_STEPS
    path.marched = 0;
#endif
    return path;
}

void enterMedium(inout Path path, in Material mat) {
    vec3 color = boundedReflectance(mat.transmissionColor);
    
    vec3 perUnit = mix(-log(max(color, 1e-30)), vec3(1e18), lessThanEqual(color, vec3(0.0)));
    path.mediumAbsorption = min(perUnit * max(mat.absorption, 0.0), 1e30);
#ifdef CLOUDY_GLASS
    path.mediumCloudiness = mat.cloudiness;
#endif
}

vec3 skyAlong(in Path path) {
    isCameraRay = path.bounce == 0;
    vec3 sky = environment(path.direction);
    isCameraRay = false;
    return sky;
}

bool turnPath(inout Path path, Ray ray) {
#ifdef CLOUDY_GLASS
    bool even = path.glassEvents < EVEN_GLASS_EVENTS;
#endif
#ifdef LIGHT_COUNT
    
    if (ray.dist > path.lampDist - 2.0 * EPSILON) ray.hit = false;
#endif
#ifdef FOG
    bool cameraRay = path.bounce == 0;
    if (cameraRay) {
        
        
        
        float mist = 1.0 - fogTransmittance(path.origin, path.direction, ray.dist);
        float chance = min(1.0, 2.0 * sqrt(mist)), random = shuffledPair(SCATTER_DISTANCE).x;
        path.meetsMist = random < chance;
        if (path.meetsMist) {
            path.mistDist = min(ray.dist, fogDistance(path.origin, path.direction, random / chance * mist));
            path.mistThrough = mist / chance;
        }
    }
#endif
#ifdef FEATHERED_LIGHTS
#ifdef FOG
    
    if (cameraRay) path.mistThrough *= featheredLamps(path.origin, path.direction, path.mistDist, true, vec3(0.0), false).through;
#else
    const bool cameraRay = false;
#endif
    FeatheredLamps lamps = featheredLamps(path.origin, path.direction, ray.dist + 2.0 * EPSILON, path.bounce == 0,
        path.trace.isRefracted ? path.mediumAbsorption : vec3(0.0), cameraRay);
    vec3 lampLight = path.throughput * path.trace.lampShare * lamps.radiance;
    path.light += lampLight;
#ifdef SPLITS_LIGHT
    splitPath(lampLight, lampMatteShare);
#endif
    path.throughput *= lamps.through;
#endif
#ifdef DEBUG_DRAW_STEPS
    path.marched += ray.steps;
#endif

    
    if (path.trace.isRefracted)
        path.throughput *= exp(-ray.dist * path.mediumAbsorption);

#ifdef CLOUDY_GLASS
    if (!ray.hit && ray.dist >= path.scatterDist) {
        
        path.steps += ray.steps;
        path.origin += path.direction * path.scatterDist;
        path.direction = uniformSphere(even ? surfacePair(DIFFUSE_DIRECTION, 4u) : randomPair(DEEP_DIRECTION));
#ifdef LIGHT_COUNT
        path.trace.lampShare = vec3(1.0);
#endif
        if (++path.glassEvents >= MAX_GLASS_EVENTS) return false;
#ifndef DISABLE_RUSSIAN_ROULETTE
        if (!even && endsPath(path.throughput, path.trace)) return false;
#endif
        path.bounce--;
        return true;
    }
#endif

#ifdef FOG
    
    if (cameraRay) {
        path.mistPoint = path.origin + path.direction * path.mistDist;
        path.mistDirection = path.direction;
        path.throughput *= fogTransmittance(path.origin, path.direction, ray.dist);
    } else if (!ray.hit && path.mistDist <= path.limit && ray.dist >= path.limit) {
        
        if (path.scatters >= FOG_MAX_SCATTERS) return false;
        path.steps += ray.steps;
        path.origin += path.direction * path.mistDist;
        vec3 found = path.throughput * scatterInMist(path.origin, path.bounce, path.trace, path.direction);
        path.light += found;
#ifdef SPLITS_LIGHT
        splitPath(found, matteShare);
        lampMatteShare = matteShare;
#endif
        
        float brightest = max(FOG_COLOR.r, max(FOG_COLOR.g, FOG_COLOR.b));
        if (surfaceSample(PATH_ROULETTE, 2u) >= brightest) return false;
        float weight;
        if (stopsScattering(++path.scatters, weight)) return false;
        path.throughput *= FOG_COLOR / brightest * weight;
        path.trace.facingWeight *= weight;
        return true;
    }
#endif

#ifdef STOPS_AT_LANDING
    if (!ray.hit) return false;
#endif
    if (!ray.hit) {
        
        
        bool exhausted = ray.steps >= MAX_STEPS && ray.dist < path.limit;
#ifdef DEBUG_DRAW_EXHAUSTED
        if (exhausted) path.light = vec3(1.0, 0.0, 1.0);
#endif
#ifdef LIGHT_COUNT
#ifdef SHARES_SKY
        float skyShare = path.trace.skyShare;
#else
        const float skyShare = 1.0;
#endif
        if (!exhausted) {
            vec3 sky = vec3(0.0), lamp;
            if (path.lampDist < NO_LAMP) lamp = path.trace.lampShare * path.lampRadiance;
            else {
                sky = (CHECKS_SKY ? path.trace.lampShare : vec3(skyShare)) * skyAlong(path);
                lamp = ANY_DRAWN ? path.trace.lampShare * sunDiscs(path.direction, path.bounce == 0) : vec3(0.0);
            }
            path.light += path.throughput * (sky + lamp);
#ifdef SPLITS_LIGHT
            splitPath(path.throughput * sky, CHECKS_SKY ? lampMatteShare : matteShare);
            splitPath(path.throughput * lamp, lampMatteShare);
#endif
        }
#else
        if (!exhausted) {
            vec3 sky = skyAlong(path) * path.throughput;
            path.light += sky;
#ifdef SPLITS_LIGHT
            splitPath(sky, matteShare);
#endif
        }
#endif
        return false;
    }

    float facing = dot(-path.direction, ray.normal);
    path.facingRatio += facing;
    path.facingAlpha += path.trace.facingWeight * facing;

#ifdef DEBUG_DRAW_NORMALS
    path.light = pow((ray.normal + 1.0) * 0.5, vec3(2.2));
    return false;
#endif

#ifdef DEBUG_DRAW_FACING
    path.light = vec3(path.facingRatio);
    return false;
#endif

    if (path.trace.isRefracted)
        ray.normal = -ray.normal;

    Material mat = getMaterial(Hit(ray.matID, ray.point, ray.normal, path.direction,
        clamp(dot(-path.direction, ray.normal), 0.0, 1.0), path.facingRatio, path.bounce, path.steps + ray.steps, path.trace.isRefracted));
#ifdef RECORDS_LANDING
    if (path.bounce == 0) recordLanding(ray, mat, Hit(ray.matID, ray.point, ray.normal, path.direction,
        clamp(dot(-path.direction, ray.normal), 0.0, 1.0), path.facingRatio, path.bounce, path.steps + ray.steps, path.trace.isRefracted));
#endif
#ifdef STOPS_AT_LANDING
    return false; 
#endif

#ifdef DEBUG_DRAW_MATIDS
    path.light = ray.matID;
    return false;
#endif

#ifdef KEEPS_PIECES
    path.trace.touches = ray.touches;
    if (ray.touches) {
        if (ray.goesOn || goesStraightInto(mat, path.trace)) {
            
            path.facingRatio -= facing;
            path.facingAlpha -= path.trace.facingWeight * facing;
            path.steps += ray.steps;
            path.origin = ray.point;
            if (!ray.goesOn) {
                path.origin -= ray.normal * (2.0 * surfaceEpsilon(ray.point));
                enterMedium(path, mat);
            }
#ifdef CLOUDY_GLASS
            path.glassEvents++; 
#endif
            path.bounce--;
            return ++path.crossings < MAX_GLASS_CROSSINGS;
        }
        
        mat.emission *= path.trace.lastIOR * path.trace.lastIOR;
    }
#endif

    
    vec3 outDirection;
#ifdef SHARES_SKY
    path.trace.skyShare = 1.0;
#endif
    vec4 bsdf = BSDF(-path.direction, outDirection, ray, mat, path.trace);

    
    vec3 emitted = mat.emission * path.throughput, walked = vec3(0.0);
    path.light += emitted;

#ifdef LIGHT_COUNT
    
    if (ANY_DRAWN && path.bounce + 1 < MAX_BOUNCES) path.checkWeight = path.throughput * path.trace.checkLight;
#ifdef CHECKS_SUBSURFACE
    if (path.bounce + 1 < MAX_BOUNCES) {
        walked = path.throughput * path.trace.walkLight;
        path.light += walked;
    }
#endif
#endif
#ifdef SPLITS_LIGHT
    splitHit(emitted, walked, path.trace.isRefracted);
#endif

    
    if (!(bsdf.a > 0.0)) return false;
    path.throughput *= bsdf.rgb / bsdf.a;

    
    bool enters = path.trace.isRefracted && !path.trace.hasBeenRefracted;
    if (meetsNeighbor(path.trace)) enters = dot(outDirection, ray.normal) < 0.0;
    if (enters) enterMedium(path, mat);

    
    path.direction = outDirection;
    vec3 offsetNormal = dot(path.direction, ray.normal) >= 0.0 ? ray.normal : -ray.normal;
    path.origin = ray.point + offsetNormal * (2.0 * surfaceEpsilon(ray.point));

    path.steps += ray.steps;

#ifndef DISABLE_RUSSIAN_ROULETTE
    float peak = max(path.throughput.r, max(path.throughput.g, path.throughput.b));
    if (!(peak > 0.0)) return false;
    int surfaceHits = path.bounce + 1;
    if (surfaceHits >= MIN_BOUNCES && surfaceHits < MAX_BOUNCES && endsPath(path.throughput, path.trace)) return false;
#endif

#ifdef CLOUDY_GLASS
    
    if (path.mediumCloudiness > 0.0 && path.trace.isRefracted && path.trace.hasBeenRefracted) {
        if (++path.glassEvents >= MAX_GLASS_EVENTS) return false;
        path.bounce--;
    }
#endif
    return true;
}

#ifdef FOG

bool startMist(inout Path path) {
#if defined(DEBUG_DRAW_NORMALS) || defined(DEBUG_DRAW_FACING) || defined(DEBUG_DRAW_MATIDS) || defined(STOPS_AT_LANDING)
    return false; 
#endif
    if (path.fromMist || !path.meetsMist) return false;
    path.fromMist = true;
    path.trace = newTrace();
    path.trace.facingWeight = 0.0; 
    path.facingRatio = 0.0;
    path.steps = 0;
    path.bounce = 1;
    sobolBounce = MIST_PATH;
    path.origin = path.mistPoint;
    path.direction = path.mistDirection;
    vec3 found = path.mistThrough * scatterInMist(path.origin, 0, path.trace, path.direction);
    path.light += found;
#ifdef SPLITS_LIGHT
    cameraSees = SEES_MIST;
    lightSplit.volume += found;
#endif
    path.throughput = path.mistThrough * FOG_COLOR;
    path.scatters = 1;
    return path.bounce < MAX_BOUNCES;
}
#endif

bool followPath(inout Path path, Ray ray) {
    return turnPath(path, ray) && ++path.bounce < MAX_BOUNCES;
}

vec4 pathResult(Path path) {
#ifdef DEBUG_DRAW_STEPS
    path.light = vec3(min(float(path.marched) / 400.0, 1.0));
#endif
    return vec4(path.light, path.facingAlpha);
}

#ifdef LIGHT_COUNT

void checkLights(inout Path path) {
    if (!ANY_DRAWN || path.checkWeight == vec3(0.0)) return;
    vec3 checked = path.checkWeight * checkedLight(path.trace.checkFrom, path.trace.checkToward, false);
    path.light += checked;
#ifdef SPLITS_LIGHT
    splitCheck(checked);
#endif
    path.checkWeight = vec3(0.0);
}
#endif

vec4 pathTrace(vec3 rayOrigin, vec3 rayDirection) {
    Path path = startPath(rayOrigin, rayDirection);
    
    for (int turn = 0; turn < 0x7fffffff; ++turn) {
        aimPath(path);
        bool goesOn = followPath(path, rayMarch(path.origin, path.direction, path.limit, true, path.trace.isRefracted));
#ifdef LIGHT_COUNT
        checkLights(path);
#endif
#ifdef FOG
        if (!goesOn) goesOn = startMist(path);
#endif
        if (!goesOn) break;
    }
    return pathResult(path);
}`, Xn = `#include <sdf>

#include <materials>
#include <getMaterial>

#include <random>

#include <vectors>

#include <camera>

#include <environment>

#include <pathTrace>

vec4 finiteSample(vec4 value) {
    bvec4 finite = lessThan(floatBitsToUint(value) & 0x7f800000u, uvec4(0x7f800000u));
    return vec4(all(finite.rgb) ? value.rgb : vec3(0.0), finite.a ? value.a : 0.0);
}

vec2 sampleCameraPixel(uvec2 pixel, uint index) {
    startSobol(pixel, index);
    return vec2(sobolSample(CAMERA_X, 0u), sobolSample(CAMERA_Y, 0u)) - 0.5;
}

void startSample(out vec2 uv, out vec3 rayOrigin, out vec3 rayDirection) {
#ifdef DRAWS_BLOCKS
    vec2 globalPixel = blockShift + gl_FragCoord.xy;
#else
    vec2 tileOrigin = round(uvOffset * uCanvasResolution);
    vec2 globalPixel = tileOrigin + gl_FragCoord.xy;
#endif
    uvec2 pixelIndex = uvec2(globalPixel);
    vec2 subPixelJitter = sampleCameraPixel(pixelIndex, uint(SAMPLE_NUMBER - 1));
    uv = placeInView(globalPixel, subPixelJitter);
    cameraRayProjection(uv, rayOrigin, rayDirection);
}

void finishSample(vec4 result, inout vec4 average) {
#ifdef SPLITS_LIGHT
    
    if (any(equal(floatBitsToUint(result.rgb) & 0x7f800000u, uvec3(0x7f800000u)))) clearSplit();
    averageSplit();
#endif
    average += (finiteSample(result) - average) / float(uSample);
#ifdef RECORDS_LANDING
    averageLanded();
#endif
}

vec4 render(in vec4 average) {
    vec2 uv;
    vec3 rayOrigin, rayDirection;
    startSample(uv, rayOrigin, rayDirection);
    finishSample(pathTrace(rayOrigin, rayDirection), average);
    return average;
}`, Kn = `#define PI 3.1415926535897932384626433832795
#define TAU 6.283185307179586476925286766559
#define RECIPROCAL_PI (1.0 / PI)

float vmax(vec2 v) { return max(v.x, v.y); }
float vmax(vec3 v) { return max(max(v.x, v.y), v.z); }
float vmax(vec4 v) { return max(max(v.x, v.y), max(v.z, v.w)); }
float vmin(vec2 v) { return min(v.x, v.y); }
float vmin(vec3 v) { return min(min(v.x, v.y), v.z); }
float vmin(vec4 v) { return min(min(v.x, v.y), min(v.z, v.w)); }`, Yn = "float luma(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }", qn = `vec2 panoramaPlace(vec3 direction) {
    
    float around = direction.z == 0.0 ? 0.25 * sign(direction.x) : atan(direction.x, -direction.z) / TAU;
    float horizontal = length(direction.xz);
    float up = horizontal == 0.0 ? 0.5 * sign(direction.y) : atan(direction.y, horizontal) / PI;
    return vec2(around, up) + 0.5;
}

vec3 readPanorama(in highp sampler2D photo, vec3 direction) {
    ivec2 size = textureSize(photo, 0);
    vec2 place = panoramaPlace(direction) * vec2(size) - 0.5;
    ivec2 low = ivec2(floor(place));
    vec2 part = place - vec2(low);
    ivec2 x = (ivec2(low.x, low.x + 1) + size.x) % size.x, y = clamp(ivec2(low.y, low.y + 1), 0, size.y - 1);
    vec3 below = mix(texelFetch(photo, ivec2(x.x, y.x), 0).rgb, texelFetch(photo, ivec2(x.y, y.x), 0).rgb, part.x);
    vec3 above = mix(texelFetch(photo, ivec2(x.x, y.y), 0).rgb, texelFetch(photo, ivec2(x.y, y.y), 0).rgb, part.x);
    return mix(below, above, part.y);
}`, jn = `#ifndef VERTEX_SHADER

vec2 imageUV() { return (uCanvasCorner + gl_FragCoord.xy) / uPictureSize; }
#endif`, Zn = `const float EON_C1 = 0.5 - 2.0 / (3.0 * PI);
const float EON_C2 = 2.0 / 3.0 - 28.0 / (15.0 * PI);

float eonDeficitFactor(float cosine) {
    float sine = sqrt(max(0.0, 1.0 - cosine * cosine));
    float g = sine * (acos(cosine) - sine * cosine)
            + (2.0 / 3.0) * (sine * cosine * (1.0 + sine + sine * sine) / (1.0 + sine) - sine);
    return max(0.0, EON_C1 - g * RECIPROCAL_PI);
}

vec3 evaluateEON(vec3 albedo, float roughness, float NoL, float NoV, float lightDotView) {
    if (roughness == 0.0) return albedo * RECIPROCAL_PI;

    float A = 1.0 / (1.0 + roughness * EON_C1);
    float B = roughness * A;
    float s = lightDotView - NoL * NoV;
    float single = A + B * (s > 0.0 ? s / max(NoL, NoV) : s);

    
    
    float averageDeficit = B * (EON_C1 - EON_C2);
    vec3 multipleAlbedo = albedo * albedo * (1.0 - averageDeficit) / (1.0 - albedo * averageDeficit);
    float compensation = B * eonDeficitFactor(NoL) * eonDeficitFactor(NoV) / (EON_C1 - EON_C2);
    return (albedo * single + multipleAlbedo * compensation) * RECIPROCAL_PI;
}`, Qn = `float F_Dielectric(float cosIncident, float iorIncident, float iorTransmitted) {
    if (iorIncident == iorTransmitted) return 0.0;

    float eta = iorIncident / iorTransmitted;
    float sinTransmitted2 = eta * eta * (1.0 - cosIncident) * (1.0 + cosIncident);
    if (sinTransmitted2 >= 1.0) return 1.0;

    float cosTransmitted = sqrt(1.0 - sinTransmitted2);
    float rs = (iorIncident * cosIncident - iorTransmitted * cosTransmitted)
             / (iorIncident * cosIncident + iorTransmitted * cosTransmitted);
    float rp = (iorTransmitted * cosIncident - iorIncident * cosTransmitted)
             / (iorTransmitted * cosIncident + iorIncident * cosTransmitted);
    return 0.5 * (rs * rs + rp * rp);
}

vec3 F_Schlick(float cosTheta, vec3 F0) {
    return F0 + (vec3(1.0) - F0) * pow(1.0 - clamp(cosTheta, 0.0, 1.0), 5.0); 
}`, Jn = `vec3 D_GGX_VNDF(vec3 viewLocal, float roughnessX, float roughnessY, vec2 sampleUV) {
    vec3 v = normalize(vec3(viewLocal.x * roughnessX, viewLocal.y * roughnessY, viewLocal.z));
    float phi = 2.0 * PI * sampleUV.y;
    float z = (1.0 - sampleUV.x) * (1.0 + v.z) - v.z;
    float sinTheta = sqrt(clamp(1.0 - z * z, 0.0, 1.0));
    vec3 h = vec3(sinTheta * cos(phi), sinTheta * sin(phi), z) + v;
    return normalize(vec3(roughnessX * h.x, roughnessY * h.y, max(0.0, h.z)));
}

float D_GGX_Isotropic(vec3 n, vec3 h, float slopeWidth) {
    float width2 = slopeWidth * slopeWidth;
    vec3 tangentComponent = cross(n, h);
    float cosHalf = dot(n, h);
    float denom = dot(tangentComponent, tangentComponent) + width2 * cosHalf * cosHalf;
    return width2 / (PI * denom * denom);
}

float pdfGGXVisibleReflection(float cosView, float slopeWidth, float density) {
    float width2 = slopeWidth * slopeWidth;
    
    float cosView2 = cosView * cosView;
    return density / (2.0 * (cosView + sqrt(cosView2 + width2 * (1.0 - cosView2))));
}

float D_GGX_Anisotropic(vec3 halfLocal, vec2 slopeWidth) {
    vec3 scaledHalf = vec3(halfLocal.xy / slopeWidth, halfLocal.z);
    float halfNorm2 = dot(scaledHalf, scaledHalf);
    return 1.0 / (PI * slopeWidth.x * slopeWidth.y * halfNorm2 * halfNorm2);
}

float ggxVisibleNormalPdfFactor(vec3 viewLocal, vec2 slopeWidth) {
    vec3 stretchedView = vec3(viewLocal.xy * slopeWidth, viewLocal.z);
    return 2.0 / (viewLocal.z + length(stretchedView));
}

float pdfGGXVisibleReflection(vec3 viewLocal, vec2 slopeWidth, float density) {
    return 0.25 * density * ggxVisibleNormalPdfFactor(viewLocal, slopeWidth);
}`, et = `float G_SchlickGGX(float cosTheta, float alpha) {
    float k = (alpha + 1.0) * (alpha + 1.0) / 8.0;
    return cosTheta / (cosTheta * (1.0 - k) + k);
}

float G_Smith(vec3 n, vec3 v, vec3 l, float alpha) {
    float NoV = max(dot(n, v), 0.0);
    float NoL = max(dot(n, l), 0.0);
    return G_SchlickGGX(NoV, alpha) * G_SchlickGGX(NoL, alpha);
}

float visibilityGGXCorrelated(float NoV, float NoL, float slopeWidth) {
    float width2 = slopeWidth * slopeWidth;
    float viewRoot = sqrt(NoV * NoV + width2 * (1.0 - NoV * NoV));
    float lightRoot = sqrt(NoL * NoL + width2 * (1.0 - NoL * NoL));
    return 0.5 / (NoL * viewRoot + NoV * lightRoot);
}

float escapeBetweenBumps(vec3 view, vec3 light, vec2 slopeWidth) {
    if (light.z <= 0.0 || view.z <= 0.0) return 0.0;
    float viewRoot = length(vec3(view.xy * slopeWidth, view.z));
    float lightRoot = length(vec3(light.xy * slopeWidth, light.z));
    return light.z * (viewRoot + view.z) / (light.z * viewRoot + view.z * lightRoot);
}

float visibilityGGXCorrelated(vec3 viewLocal, vec3 lightLocal, vec2 slopeWidth) {
    float viewRoot = length(vec3(viewLocal.xy * slopeWidth, viewLocal.z));
    float lightRoot = length(vec3(lightLocal.xy * slopeWidth, lightLocal.z));
    return 0.5 / (lightLocal.z * viewRoot + viewLocal.z * lightRoot);
}`, nt = `uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;

#ifdef DRAWS_BLOCKS

flat in vec2 blockShift;
flat in int blockSamples;
#define vTexcoord (gl_FragCoord.xy / uResolution)
#else
in vec2 vTexcoord;
#endif

#ifndef SKIPS_BEAUTY
layout(location = 0) out vec4 out_rgba;
#endif
#ifdef SURFACE_IMAGE
layout(location = SURFACE_IMAGE) out vec4 out_surface;
uniform sampler2D uSurfaceHistory;
#endif
#ifdef ANGLE_IMAGE
layout(location = ANGLE_IMAGE) out vec4 out_angle;
uniform sampler2D uAngleHistory;
#endif
#ifdef AOVS_IMAGE
layout(location = AOVS_IMAGE) out vec4 out_aovs;
uniform sampler2D uAovsHistory;
#endif

#include <noise>

#include <render>

void main() {
#ifdef SURFACE_IMAGE
    averageSurface = texture(uSurfaceHistory, vTexcoord);
#endif
#ifdef ANGLE_IMAGE
    averageAngle = texture(uAngleHistory, vTexcoord);
#endif
#ifdef AOVS_IMAGE
    averageAovs = texture(uAovsHistory, vTexcoord);
#endif
#ifdef SPLITS_LIGHT
    readSplit();
#endif
#ifdef SKIPS_BEAUTY
    render(vec4(0.0));
#else
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
    out_rgba = render(history);
#endif
#ifdef SURFACE_IMAGE
    out_surface = averageSurface;
#endif
#ifdef ANGLE_IMAGE
    out_angle = averageAngle;
#endif
#ifdef AOVS_IMAGE
    out_aovs = averageAovs;
#endif
#ifdef SPLITS_LIGHT
    writeSplit();
#endif
}`, tt = `in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#ifdef DEBUG_DRAW_TILES
uniform vec2 uCanvasResolution;
#endif

#include <display>

float blendSteps() {
    float noise = fract(52.9829189 * fract(dot(uCanvasCorner + floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    return (noise - 0.5) * 0.99 / 255.0;
}

void main() {

#ifdef DEBUG_DRAW_TILES
    vec2 margin = max(0.005 * uCanvasResolution, vec2(1.0)) / vec2(textureSize(uTexture, 0));
    if (any(lessThan(vTexcoord, margin)) || vTexcoord.x >= 1.0 - margin.x || vTexcoord.y > 1.0 - margin.y) {
        out_rgba = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
#endif
    out_rgba = vec4(displayWithExposure(texture(uTexture, vTexcoord)) + blendSteps(), 1.0);
}`, it = `layout(location = 0) out vec4 out_rgba;

void main() {
    out_rgba = texelFetch(uTexture, ivec2(gl_FragCoord.xy), 0);
}`, at = `layout(location = 0) out vec4 out_rgba;

uniform sampler2D uSlots;
uniform sampler2D uTable; 
uniform int uSlotsAcross;
uniform ivec2 uFirstBlock;
uniform ivec2 uCorner; 

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy), block = pixel / BLOCK_SIZE, inside = pixel - block * BLOCK_SIZE;
    ivec4 entry = ivec4(texelFetch(uTable, uFirstBlock + block, 0));
    out_rgba = texelFetch(uTexture, uCorner + pixel, 0);
    if (entry.y == 0) return;
    vec4 sum = vec4(0.0);
    for (int slot = entry.x; slot < entry.x + entry.y; slot++) sum += texelFetch(uSlots, ivec2(slot % uSlotsAcross, slot / uSlotsAcross) * BLOCK_SIZE + inside, 0);
    float added = float(entry.y * entry.w);
    out_rgba += (sum / float(entry.y) - out_rgba) * (added / (float(entry.z) + added));
}`, rt = `layout(location = 0) out vec4 out_rgba;

uniform sampler2D uEarlier;
uniform ivec2 uCorner; 
uniform ivec2 uEarlierCorner;
uniform ivec2 uTileSize; 

#include <display>

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    if (any(greaterThanEqual(pixel, uTileSize))) {
        out_rgba = vec4(0.0);
        return;
    }
    vec3 now = clamp(displayWithExposure(texelFetch(uTexture, uCorner + pixel, 0)), 0.0, 1.0);
    vec3 earlier = clamp(displayWithExposure(texelFetch(uEarlier, uEarlierCorner + pixel, 0)), 0.0, 1.0);
    vec3 change = (now - earlier) * 255.0;
    float square = dot(change, change) / 3.0;
    out_rgba = vec4(square, 1.0, square * square, 0.0);
}`, ot = `layout(location = 0) out vec4 out_rgba;

uniform sampler2D uTable;
uniform ivec2 uFirstBlock;

void main() {
    ivec2 block = ivec2(gl_FragCoord.xy);
    if (texelFetch(uTable, block, 0).y == 0.0) discard;
    ivec2 corner = (block - uFirstBlock) * BLOCK_SIZE;
    vec3 sum = vec3(0.0);
    for (int y = 0; y < BLOCK_SIZE; y++) for (int x = 0; x < BLOCK_SIZE; x++) sum += texelFetch(uTexture, corner + ivec2(x, y), 0).xyz;
    float count = max(sum.y, 1.0);
    
    
    out_rgba = vec4(sum.x / count, sqrt(sum.z / count / 3.0), 0.0, 0.0);
}`, st = `uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;
#include <noise>
#include <sdf>
#include <materials>
#include <getMaterial>
#include <random>
#include <vectors>
#include <camera>
#include <environment>

out vec4 out_rgba;

#ifdef SKY_TABLE

void main() {
    const int FINE = 4;
    float light = 0.0;
    for (int i = 0; i < FINE * FINE; i++) {
        vec2 angles = ((floor(gl_FragCoord.xy) + (vec2(i % FINE, i / FINE) + 0.5) / float(FINE)) / vec2(SKY_TABLE) - 0.5) * vec2(TAU, PI);
        light += max(0.0, luma(environment(vec3(cos(angles.y) * sin(angles.x), sin(angles.y), -cos(angles.y) * cos(angles.x)))));
    }
    out_rgba = vec4(light / float(FINE * FINE), 0.0, 0.0, 1.0);
}
#else

void main() {
    const int FINE = 16;
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    float cell = 2.0 / float(SKY_CELLS);
    int face = pixel.x / SKY_CELLS;
    vec2 corner = vec2(pixel.x % SKY_CELLS, pixel.y) * cell - 1.0;
    vec4 total = vec4(0.0);
    for (int i = 0; i < FINE * FINE; i++) {
        vec2 place = corner + (vec2(i % FINE, i / FINE) + 0.5) * cell / float(FINE);
        vec3 toward = vec3(place, face < 3 ? 1.0 : -1.0);
        toward = face % 3 == 0 ? toward.zxy : face % 3 == 1 ? toward.yzx : toward;
        float reach2 = dot(toward, toward);
        toward *= inversesqrt(reach2);
        float light = max(0.0, luma(environment(toward)));
        
        light *= inversesqrt(reach2) / reach2;
        total += light * vec4(toward, 1.0);
    }
    out_rgba = total * (cell * cell / float(FINE * FINE));
}
#endif`, ct = `vec3 displayLinearToSRGB(vec3 rgb) {
    rgb = clamp(rgb, 0., 1.);
    return mix(pow(rgb, vec3(1. / 2.4)) * 1.055 - .055, rgb * 12.92, lessThan(rgb, vec3(0.0031308)));
}

#include <displayTransform>

uniform float uExposureScale;

vec3 displayWithExposure(vec4 hdr) {
    hdr.rgb *= uExposureScale;
    return displayTransform(hdr);
}`, Ke = `vec3 displayTransform(vec4 hdr) {
    vec3 radiance = max(hdr.rgb, vec3(0.0));
    return displayLinearToSRGB(radiance / (1.0 + radiance));
}`;
const { map: lt, getMaterial: ft, environment: ht } = Ee(), ut = {
  math: Kn,
  sdfShapes: Rn,
  sdfOperations: Dn,
  sdfTransforms: In,
  render: Xn,
  random: _n,
  noise: xn,
  vectors: Tn,
  camera: An,
  materials: Hn,
  environment: ht,
  pathTrace: Vn,
  rayMarch: zn,
  landing: Wn,
  sdf: Ln,
  bsdf: Fn,
  dispersion: Cn,
  lobes: Nn,
  glassBumps: On,
  subsurface: Mn,
  lights: Un,
  skyLight: Pn,
  aim: Gn,
  lightConstants: "",
  fog: kn,
  fogLight: Bn,
  fogConstants: "",
  diffuse: Zn,
  reflectance: Qn,
  normalDistribution: Jn,
  geometricAttenuation: et,
  map: lt,
  getMaterial: ft,
  nextCellWall: "",
  sceneBounds: "",
  surfaceNormal: "",
  aovs: "",
  splitLight: $n,
  splitImages: "",
  sceneDefines: "",
  display: ct,
  displayTransform: Ke
}, de = (e) => ({ ...e, VERTEX_SHADER: !0 });
function dt(e = {}) {
  const n = [];
  for (const [t, a] of Object.entries(e)) {
    if (!/^[A-Za-z_]\w*$/.test(t)) throw Error(`defines: invalid macro name "${t}"`);
    if (a !== !1) {
      if (typeof a == "string" && /[\r\n]/.test(a)) throw Error(`defines.${t} must be a single line`);
      if (typeof a == "number" && !Number.isFinite(a)) throw Error(`defines.${t} must be finite`);
      n.push(a === !0 ? `#define ${t}` : `#define ${t} ${a}`);
    }
  }
  return n.join(`
`);
}
function P1(e, n, t) {
  const a = e.split(`
`).length;
  return { text: e, origins: Array.from({ length: a }, (i, o) => ({ module: n, line: t + o })) };
}
function C1(e, n) {
  const a = e.text.slice(e.text.lastIndexOf(`
`) + 1).trim() ? e.origins[e.origins.length - 1] : n.origins[0];
  return { text: e.text + n.text, origins: [...e.origins.slice(0, -1), a, ...n.origins.slice(1)] };
}
function me(e, n, t, a = 0, i = 1) {
  if (a > 32) throw Error(`Shader includes nest too deeply at ${n}`);
  let o = P1("", n, i), r = i, h = 0;
  for (const s of e.matchAll(/#include <(\w+)>/g)) {
    const u = s[1];
    if (!Object.prototype.hasOwnProperty.call(t, u)) continue;
    const l = e.slice(h, s.index);
    o = C1(o, P1(l, n, r)), r += l.split(`
`).length - 1, o = C1(o, me(t[u], u, t, a + 1)), h = s.index + s[0].length;
  }
  return C1(o, P1(e.slice(h), n, r));
}
const Z1 = (e) => e.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, " "), mt = (e, n = "") => /\breadPanorama\b/.test(Z1(e + n)), pt = { subsurface: "SUBSURFACE", transmission: "GLASS", cloudiness: "CLOUDY_GLASS", dispersion: "DISPERSIVE_GLASS" };
function vt(e) {
  const n = Z1(e);
  return Object.entries(pt).filter(([t]) => new RegExp(`\\b${t}\\b`).test(n)).map(([, t]) => `#define ${t}
`).join("");
}
function gt({ map: e, getMaterial: n, surfaceNormal: t, nextCellWall: a, fog: i }, o = "") {
  const r = Z1([e, n, t, a, o].join(`
`)), h = (s) => new RegExp(`\\b${s}\\b|\\bMaterial\\s*\\(`).test(r);
  return [...i != null && i.density ? [] : ["volume"], ...["emission", "transmission"].filter((s) => !h(s))];
}
function y1(e, n = {}) {
  const { minBounces: t, maxBounces: a } = a3(n), { maxSteps: i, maxDistance: o, stepScale: r, cellWallReach: h, longerSteps: s } = _3(n), u = bn.replaceAll("_MIN_BOUNCES_", String(t)).replaceAll("_MAX_BOUNCES_", String(a)).replaceAll("_MAX_STEPS_", String(i)).replaceAll("_MAX_DISTANCE_", o.toExponential()).replaceAll("_STEP_SCALE_", r.toExponential()).replaceAll("_CELL_WALL_REACH_", h.toExponential()), l = { ...ut, ...n.modules };
  s && (l.sceneBounds += `
#define LONGER_STEPS
`), l.surfaceNormal && (l.sceneDefines += `#define SCENE_HAS_SURFACE_NORMAL
`);
  const f = [e, n.library ?? "", ...Object.values(n.modules ?? {})].join(`
`), d = vt(f);
  l.sceneDefines += d;
  const c = !n.disableContactTracing && d.includes(`#define GLASS
`) && /\bopUnion\b/.test(Z1(f)), m = [["uniforms", yn], ["color", Yn], ["panorama", qn], ["image", jn]];
  n.library && m.push(["library", n.library]), n.textures && m.push(["textures", n.textures]), m.push([n.name ?? "shader", e]);
  const v = u.indexOf(`
`);
  let p = P1(u.slice(0, v + 1), "header", 1);
  const b = dt({ ...n.defines, ...c && { KEEPS_PIECES: !0 } });
  b && (p = C1(p, P1(`${b}
`, "defines", 1))), p = C1(p, me(u.slice(v + 1), "header", l, 0, 2));
  for (const [E, y] of m)
    p = C1(p, P1(`

`, E, 0)), p = C1(p, me(y, E, l));
  const _ = p.text.replaceAll("_SOBOL_ROWS_", String(V3));
  return Q3(_, p.origins), _;
}
function Ye(e, n, t = "", a = {}) {
  return {
    vert: y1(Xe, { name: "quad", defines: de(a) }),
    frag: y1(st, {
      library: t,
      defines: { ...a, ...n },
      name: "sky-scan",
      textures: Se(e.textures),
      modules: { getMaterial: e.getMaterial, environment: e.environment }
    })
  };
}
function St(e = {}, n = {}, { displayTransform: t = Ke, postShader: a = it } = {}, i = "", o = {}, r = We(), h, s) {
  const { map: u, disableContactTracing: l, getMaterial: f, environment: d, bounds: c, nextCellWall: m, surfaceNormal: v = "", aovs: p, textures: b } = Ee(e), [_, ...E] = r.draws.map((y) => y1(nt, {
    ...n,
    library: i,
    disableContactTracing: l,
    defines: { ...o, ...F3(y), ...s && { DRAWS_BLOCKS: !0 } },
    name: "draw",
    textures: Se(b),
    modules: {
      map: u,
      getMaterial: f,
      environment: d,
      nextCellWall: m ? `#define SCENE_HAS_CELL_WALLS
${m}` : "",
      sceneBounds: dn(c),
      surfaceNormal: v,
      splitImages: C3(y),
      ...y.includes("aovs") && { aovs: N3(r, p) },
      lightConstants: En(e.lights, e.samplingTargets, h),
      fogConstants: pn(e.fog)
    }
  }));
  return {
    vert: {
      quad: y1(Xe, { name: "quad", defines: de(o) }),
      blocks: y1(wn, { name: "blocks", defines: { ...de(o), BLOCK_SIZE: s ?? 0 } })
    },
    pass: {
      draw: _,
      moreDraws: E,
      view: y1(tt, { library: i, defines: o, name: "view", modules: { displayTransform: t } }),
      post: y1(a, { library: i, defines: o, name: "post" }),
      noise: y1(rt, { library: i, defines: o, name: "noise", modules: { displayTransform: t } }),
      gatherSlots: y1(at, { defines: { ...o, BLOCK_SIZE: s ?? 0 }, name: "gather-slots" }),
      noiseBlocks: y1(ot, { defines: { ...o, BLOCK_SIZE: s ?? 0 }, name: "noise-blocks" })
    }
  };
}
const r1 = 1024, c1 = 512;
function Et(e) {
  const n = new Float32Array(r1 * (c1 + 1) * 2), t = new Float64Array(c1), a = t.map((l, f) => 2 * Math.PI / r1 * (Math.sin(((f + 1) / c1 - 0.5) * Math.PI) - Math.sin((f / c1 - 0.5) * Math.PI)));
  let i = 0;
  for (let l = 0; l < c1; l++) for (let f = 0; f < r1; f++) i += e[4 * (l * r1 + f)] * a[l] / (4 * Math.PI);
  const o = (l, f) => Math.max(0, e[4 * (f * r1 + l)] - i);
  for (let l = 0; l < c1; l++) for (let f = 0; f < r1; f++) t[l] += o(f, l) * a[l];
  const r = t.reduce((l, f) => l + f, 0);
  if (!(r > 1e-3 * i && Number.isFinite(r))) return;
  const h = (l, f) => f > 0 ? l >= f * (1 - 1e-9) ? 1 : l / f : 0;
  let s = 0, u = 0;
  for (let l = 0; l < c1; l++) {
    let f = 0;
    for (let d = 0; d < r1; d++) {
      const c = 2 * (l * r1 + d), m = o(d, l) / r;
      n[c] = h(f += o(d, l) * a[l], t[l]), n[c + 1] = m, u += m ** 2 * a[l];
    }
    n[2 * (c1 * r1 + l)] = h(s += t[l], r);
  }
  return { table: n, average: i, size: 1 / u };
}
function bt(e, n, t, a, i, o) {
  const { gl: r } = e;
  if (n >= r.getParameter(r.MAX_TEXTURE_IMAGE_UNITS)) return;
  const h = new Float32Array(r1 * c1 * 4), s = new $1(r);
  try {
    const { vert: c, frag: m } = Ye(t, { SKY_TABLE: `${r1}, ${c1}` }, a, i), v = l1(s, { width: r1, height: c1 }), p = I1(s, c, m, [], [r.COLOR_ATTACHMENT0], x1(s, [v]));
    p.prep(), o == null || o.bind(), p.draw({ resolution: { width: r1, height: c1 } }), r.readPixels(0, 0, r1, c1, r.RGBA, r.FLOAT, h), p.post();
  } catch {
    return;
  } finally {
    s.dispose();
  }
  const u = Et(h);
  if (!u) return;
  const { table: l, average: f, size: d } = u;
  return r.activeTexture(r.TEXTURE0 + n), r.bindTexture(r.TEXTURE_2D, e.texture()), r.texStorage2D(r.TEXTURE_2D, 1, r.RG32F, r1, c1 + 1), r.texSubImage2D(r.TEXTURE_2D, 0, 0, 0, r1, c1 + 1, r.RG, r.FLOAT, l), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_MIN_FILTER, r.NEAREST), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_MAG_FILTER, r.NEAREST), r.activeTexture(r.TEXTURE0), {
    light: { average: f, size: d },
    bind() {
      o == null || o.bind(), r.uniform1i(r.getUniformLocation(r.getParameter(r.CURRENT_PROGRAM), "uSkyTable"), n);
    }
  };
}
const b1 = 32, yt = 3, Ue = 0.5, wt = 0.8, qe = (e, n) => e[0] * n[0] + e[1] * n[1] + e[2] * n[2], ye = ({ toward: e, tight: n }, t) => n / (2 * Math.PI * (1 - Math.exp(-2 * n))) * Math.exp(-n * (1 - qe(e, t)));
function xt(e, n, t) {
  let a = t;
  for (let i = 0, o = 1 / 0; i < 60 && o > 1e-3; i++) {
    const r = Math.max(0, 1 - a.reduce((s, { share: u }) => s + u, 0)) / (4 * Math.PI), h = a.map(() => ({ light: 0, along: [0, 0, 0] }));
    for (const { light: s, toward: u, along: l } of e) {
      const f = a.map((c) => c.share * ye(c, u)), d = f.reduce((c, m) => c + m, r);
      d > 0 && f.forEach((c, m) => {
        h[m].light += s * c / d;
        for (let v = 0; v < 3; v++) h[m].along[v] += l[v] * c / d;
      });
    }
    o = 0, a = a.map((s, u) => {
      const { light: l, along: f } = h[u], d = Math.hypot(...f);
      if (!(d > 0)) return { ...s, share: 0 };
      const c = Math.min(d / l, 1 - 1e-9), m = c * (3 - c ** 2) / (1 - c ** 2), v = {
        toward: f.map((p) => p / d),
        // No wider than a sun can be, and no tighter than the scan can see.
        tight: Math.min(Math.max(m, Math.LN2), 6e4),
        share: l / n
      };
      return o = Math.max(o, Math.abs(v.tight / s.tight - 1), Math.abs(v.share - s.share)), v;
    });
  }
  return a;
}
function Pe(e, n, t) {
  return t.reduce((a, i) => {
    let o = 0, r = 0;
    for (const { light: h, toward: s, area: u } of e) {
      const l = Math.max(0, qe(i, s)) / Math.PI;
      if (!(l > 0 && h > 0)) continue;
      const f = n.reduce((c, m) => c + Math.min(ye(m, s), 1 / u), 0), d = n.length ? (1 - Ue) * l + Ue * f / n.length : l;
      o += (h * l) ** 2 / (u * d), r += h * l;
    }
    return a + (r > 0 ? o / r ** 2 - 1 : 0);
  }, 0);
}
function _t(e) {
  const n = e.reduce((a, { light: i }) => a + i, 0);
  let t = [];
  if (!(n > 0 && Number.isFinite(n))) return t;
  for (; t.length < yt; ) {
    const a = Math.max(0, 1 - t.reduce((s, { share: u }) => s + u, 0)) / (4 * Math.PI);
    let i = e[0], o = 0;
    for (const s of e) {
      const u = t.reduce((f, d) => f + d.share * ye(d, s.toward), a), l = s.light / n / s.area - u;
      l > o && ([i, o] = [s, l]);
    }
    if (!(o > 0)) break;
    const r = xt(e, n, [...t, { toward: i.toward, tight: 10, share: 0.2 }]), h = r.map(({ toward: s }) => s);
    if (!(Pe(e, r, h) < wt * Pe(e, t, h))) break;
    t = r;
  }
  return t;
}
function Tt(e, n, t, a, i) {
  var u;
  if ((u = n.lights) != null && u.some(({ type: l }) => l === "sun")) return [];
  const o = 6 * b1, r = new Float32Array(o * b1 * 4), h = new $1(e);
  try {
    const { vert: l, frag: f } = Ye(n, { SKY_CELLS: b1 }, t, a), d = l1(h, { width: o, height: b1 }), c = I1(h, l, f, [], [e.COLOR_ATTACHMENT0], x1(h, [d]));
    c.prep(), i == null || i.bind(), c.draw({ resolution: { width: o, height: b1 } }), e.readPixels(0, 0, o, b1, e.RGBA, e.FLOAT, r), c.post();
  } catch {
    return [];
  } finally {
    h.dispose();
  }
  const s = [];
  for (let l = 0; l < r.length; l += 4) {
    const [f, d, c, m] = r.subarray(l, l + 4), v = Math.hypot(f, d, c), p = l / 4, b = (p % b1 + 0.5) / b1 * 2 - 1, _ = (Math.floor(p / o) + 0.5) / b1 * 2 - 1, E = (2 / b1) ** 2 / (1 + b ** 2 + _ ** 2) ** 1.5;
    if (!Number.isFinite(v + m)) return [];
    v > 0 && s.push({ light: m, toward: [f / v, d / v, c / v], along: [f, d, c], area: E });
  }
  return _t(s).map(({ toward: l, tight: f }) => ({
    type: "sun",
    direction: l.map((d) => Number(d.toFixed(3))),
    angle: Number((2 * Math.acos(1 - Math.LN2 / f) * 180 / Math.PI).toPrecision(2))
  }));
}
const At = 8, Lt = [1, 2, 4];
function je(e, n, t, a) {
  const i = (r) => r * (Math.floor(e / r) + 1), o = t ? Lt.find((r) => r > e) ?? i(At) : n;
  return Math.min(o, i(a), n);
}
const Rt = (e, n, t = e) => je(0, e, n, t) === e;
function* Dt(e, n, t, a = n) {
  let i = 0;
  for (; i < n; ) {
    const o = je(i, n, t, a);
    for (const [r, h] of e.entries())
      for (let s = i + 1; s <= o; s++) {
        const u = s === o;
        yield {
          bucket: h,
          sample: s,
          present: u,
          tileIndex: r,
          first: i === 0,
          final: u && o === n && r === e.length - 1,
          restoreHistory: i > 0 && s === i + 1,
          saveHistory: u && o < n,
          /** Samples that all tiles have taken with this one, together. */
          taken: i * e.length + (o - i) * r + s - i
        };
      }
    i = o;
  }
}
const It = 2, K1 = {
  normals: "DEBUG_DRAW_NORMALS",
  matIDs: "DEBUG_DRAW_MATIDS",
  facing: "DEBUG_DRAW_FACING",
  steps: "DEBUG_DRAW_STEPS",
  exhausted: "DEBUG_DRAW_EXHAUSTED",
  tiles: "DEBUG_DRAW_TILES"
}, Ft = o1({
  scene: !0,
  maxSamples: !0,
  minSamples: !0,
  noiseThreshold: !0,
  tileSize: !0,
  progressive: !0,
  stereo: !0,
  rayMarching: !0,
  minBounces: !0,
  maxBounces: !0,
  exposure: !0,
  displayTransform: !0,
  postShader: !0,
  glslLibrary: !0,
  defines: !0,
  debugView: !0,
  onProgress: !0,
  passes: !0,
  onTile: !0,
  exportEvery: !0,
  onExport: !0,
  region: !0
});
function Ge(e, n) {
  if (!Number.isFinite(e)) throw Error(`exposure must be a finite number, received ${String(e)}`);
  return n ? 1 : 2 ** e;
}
function Ct(e) {
  var t;
  if (typeof (e == null ? void 0 : e.getContext) != "function") throw Error("createRenderer needs a canvas. It makes the WebGL context itself");
  const n = e.getContext("webgl2", r3);
  if (!n) throw Error("Rendering requires WebGL 2, and a canvas without another kind of context");
  if (((t = n.getContextAttributes()) == null ? void 0 : t.preserveDrawingBuffer) === !1)
    throw Error("The canvas already has a WebGL context without preserveDrawingBuffer, which could lose the finished picture. Pass a canvas without a context");
  if (!n.getExtension("EXT_color_buffer_float")) throw Error("Rendering requires floating-point color buffers");
  return n;
}
function Nt({ defines: e = {}, debugView: n }) {
  for (const [t, a] of Object.entries(K1))
    if (e[a] !== void 0 && e[a] !== !1) throw Error(`defines.${a} is now debugView: '${t}'`);
  if (n === void 0) return e;
  if (!Object.keys(K1).includes(n)) throw Error(`debugView must be ${Object.keys(K1).join(", ")}, received ${n}`);
  return { ...e, [K1[n]]: !0 };
}
const Ot = () => new Promise((e) => {
  const { port1: n, port2: t } = new MessageChannel();
  n.onmessage = () => {
    n.close(), e();
  }, t.postMessage(0);
});
function Mt(e) {
  const { gl: n } = e, t = e.framebuffer(), a = e.renderbuffer(), i = new Uint8Array(4);
  return n.bindRenderbuffer(n.RENDERBUFFER, a), n.renderbufferStorage(n.RENDERBUFFER, n.RGBA8, 1, 1), n.bindRenderbuffer(n.RENDERBUFFER, null), n.bindFramebuffer(n.FRAMEBUFFER, t), n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.RENDERBUFFER, a), n.bindFramebuffer(n.FRAMEBUFFER, null), () => {
    n.bindFramebuffer(n.FRAMEBUFFER, t), n.clear(n.COLOR_BUFFER_BIT), n.readPixels(0, 0, 1, 1, n.RGBA, n.UNSIGNED_BYTE, i), n.bindFramebuffer(n.FRAMEBUFFER, null);
  };
}
function Ut(e) {
  let n;
  return () => typeof document < "u" && document.visibilityState === "hidden" ? (e.gl.isContextLost() || (n ?? (n = Mt(e)))(), Ot()) : new Promise((t) => {
    if (typeof requestAnimationFrame != "function") return void setTimeout(t);
    const a = () => {
      clearTimeout(i), cancelAnimationFrame(o), t();
    }, i = setTimeout(a, 100), o = requestAnimationFrame(a);
  });
}
function Bt(e, n = {}) {
  B1(n, o3), _1(n, Ft, "", "createRenderer"), x3(n.rayMarching);
  const {
    maxSamples: t = 1024,
    minSamples: a = 64,
    noiseThreshold: i = 1,
    tileSize: o = 512,
    progressive: r = !0,
    region: h,
    stereo: s,
    minBounces: u,
    maxBounces: l,
    rayMarching: f,
    exposure: d = 0,
    displayTransform: c,
    postShader: m,
    glslLibrary: v,
    debugView: p,
    onProgress: b,
    passes: _ = [],
    onTile: E,
    exportEvery: y,
    onExport: D
  } = n;
  if (!Number.isSafeInteger(t) || t < 1 || t > G1)
    throw Error(`maxSamples must be an integer from 1 to ${G1}, received ${t}`);
  if (!Number.isSafeInteger(a) || a < 1) throw Error(`minSamples must be a positive integer, received ${a}`);
  if (!(i >= 0 && Number.isFinite(i))) throw Error(`noiseThreshold must be 0 or more, received ${i}`);
  const z = Ge(d, p);
  if (E && !_.length) throw Error("onTile needs passes to hand over, such as passes: ['beauty']");
  if (y !== void 0 && (!Number.isSafeInteger(y) || y < 1)) throw Error(`exportEvery must be a positive integer, received ${y}`);
  if (!y != !D) throw Error("exportEvery and onExport need each other: one says how often to export, the other takes the passes");
  if (y && !_.length) throw Error("exportEvery needs passes to export, such as passes: ['beauty']");
  if (y && E) throw Error("exportEvery and onTile cannot be combined, because onTile keeps no passes of the whole image");
  const N = Nt(n), A = Ee(n.scene), g = H3(a), w = i > 0 && t > g, R = !r && !y;
  h && A3(h);
  const T = h ?? (s && He(s)), S = Ct(e);
  T && (e.width !== T.width || e.height !== T.height) && Object.assign(e, { width: T.width, height: T.height });
  const C = We(_, A.aovs, { absent: gt(A, v), fits: (x) => en(S, x) }), { images: G, draws: B } = C, k = E ? [] : G.filter((x) => x !== "beauty" || _.includes("beauty")), I = { width: S.drawingBufferWidth, height: S.drawingBufferHeight };
  if (I.width < e.width || I.height < e.height)
    throw Error(`The canvas is ${e.width}×${e.height} pixels, but the browser only gave it a drawing buffer of ${I.width}×${I.height}. Use a smaller canvas, or render the picture in regions.`);
  const L = h ?? { x: 0, y: 0, ...I, fullWidth: I.width, fullHeight: I.height }, O = { width: L.fullWidth, height: L.fullHeight }, { camera: $, view: Q } = s ? E3(s, A.camera, O) : { camera: A.camera, view: void 0 }, H = rn(I, o, L, w ? a1 : 1);
  if (!H.length) throw Error("Invalid tile count");
  const { parts: v1, largest: T1 } = z3(I, H, R), i1 = new $1(S);
  let X, f1, h1, L1;
  try {
    const x = q1 + B[0].length - 1, F = j3(i1, A.textures, x), P = mt(A.environment, v) ? bt(i1, x + Object.keys(A.textures ?? {}).length, A, v, N, F) : void 0, V = (P == null ? void 0 : P.light) ?? Tt(S, A, v, N, F);
    X = St(A, { minBounces: u, maxBounces: l, ...f }, { displayTransform: c, postShader: m }, v, N, C, V, w ? a1 : void 0), f1 = tn({
      textures: P ?? F,
      resources: i1,
      SHADERS: X,
      resolution: I,
      fullResolution: O,
      camera: $,
      stereo: Q,
      tileSize: H[0].size,
      keepSweepHistory: !w && H.length > 1 && !Rt(t, r, y),
      draws: B,
      keep: k,
      blockSize: w ? a1 : void 0,
      tileByTile: R
    }), h1 = Ne({ resources: i1, SHADERS: X, region: L, exposureScale: z }), w && (L1 = an({ resources: i1, SHADERS: X, region: L, exposureScale: z, tileSize: H[0].size, blockSize: a1, largest: T1, keepsBeauty: !!y }));
    const q = S.getError();
    if (q !== S.NO_ERROR) throw Error(`WebGL setup failed (0x${q.toString(16)})`);
  } catch (x) {
    i1.dispose();
    const F = [];
    for (let P = S.getError(); P !== S.NO_ERROR; P = S.getError())
      F.push(`0x${P.toString(16)}`);
    if (F.length) {
      const P = x instanceof Error ? x.message : String(x);
      throw Error(`${P} (WebGL ${F.join(", ")})`);
    }
    throw x;
  }
  const A1 = Dt(H, t, r, y), s1 = [], N1 = H.map(() => 0);
  let F1 = !1, H1 = !1, m1 = "no", R1, M = () => {
  }, U = !1, j, Y = !1;
  const W = L1 && $3({
    draw: f1,
    view: h1,
    blocks: L1,
    buckets: H,
    parts: v1,
    canvas: I,
    corner: L,
    settings: { samples: t, least: g, noiseThreshold: i, tileByTile: R, exportEvery: y, handsOver: !!E }
  });
  let K = !1, Z = 0;
  function J({ done: x, sweeps: F }) {
    Z = x, b == null || b({ done: x, sweeps: F });
  }
  function e1({ steps: x, progress: F }) {
    const P = x.next();
    if (P.done) {
      F1 = !0, Z < 1 && J(F);
      return;
    }
    const { work: V, waits: q, exports: t1, finishedTile: D1 } = P.value, g1 = S.fenceSync(S.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!g1) throw Error("Could not fence the draw");
    s1.push({ fence: g1, final: !1, count: V, queued: performance.now() }), S.flush(), K = !!q, t1 && (m1 = "due"), J(F), D1 !== void 0 && !U && n1(D1, (S1, E1) => f1.readBlocks(S1, E1));
  }
  function n1(x, F) {
    const { x: P, y: V, size: q } = H[x], t1 = { x: P, y: V, width: Math.min(q, I.width - P), height: Math.min(q, I.height - V) }, D1 = Ie(C, (E1) => F(E1, t1));
    ne("read a tile");
    const g1 = { ...t1, x: L.x + P, y: L.y + V }, S1 = p1(x);
    E({ ...g1, samples: S1, tiles: [{ ...g1, samples: S1 }], ...D1 });
  }
  const p1 = (x) => W ? W.reached(x) : N1[x];
  function u1() {
    return S.drawingBufferWidth === I.width && S.drawingBufferHeight === I.height;
  }
  function d1() {
    if (!U) {
      U = !0, M();
      try {
        !S.isContextLost() && u1() && h1.finishPreview();
      } finally {
        for (const { fence: x } of s1) S.deleteSync(x);
        i1.dispose();
      }
    }
  }
  function Q1() {
    const x = A1.next();
    if (x.done) throw Error("Render schedule ended without a completed GPU fence");
    const { bucket: F, present: P, sample: V, tileIndex: q, first: t1, restoreHistory: D1, saveHistory: g1, taken: S1, final: E1 } = x.value, V1 = f1.execute({ bucket: F, sample: V, restoreHistory: D1, saveHistory: g1 || k.length > 0 && P });
    P && (N1[q] = V, t1 && q === 0 && (S.clearColor(0, 0, 0, 1), S.clear(S.COLOR_BUFFER_BIT)), h1.execute(F, V1, q === H.length - 1));
    const W1 = S.fenceSync(S.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!W1) throw Error("Could not fence tile draw");
    s1.push({ fence: W1, final: E1, count: 1, queued: performance.now() }), F1 = E1, y && P && q === H.length - 1 && (E1 || V % y === 0) && (m1 = "due"), S.flush(), J({ done: S1 / (t * H.length), sweeps: Math.floor(S1 / H.length) }), E && !U && V === t && n1(q, (X1, { width: e3, height: n3 }) => f1.readTile(X1, e3, n3));
  }
  function J1() {
    if (Y) throw Error("render() has finished and cleaned up. It returns the passes, as in const {beauty} = await renderer.render()");
    if (U) throw Error("Renderer has been disposed");
    if (S.isContextLost())
      throw Error("WebGL context lost during render. A long tile draw can trigger a GPU reset; try a smaller tileSize.");
    if (!u1()) {
      const x = `Drawing buffer resized from ${I.width}×${I.height} to ${S.drawingBufferWidth}×${S.drawingBufferHeight} during render`;
      throw d1(), Error(x);
    }
  }
  const ee = (x) => ({ ...x, x: x.x - L.x, y: x.y - L.y });
  function ne(x) {
    const F = S.getError();
    if (F !== S.NO_ERROR) throw Error(`Could not ${x} (WebGL 0x${F.toString(16)})`);
  }
  function we(x) {
    if (J1(), E) throw Error("Nothing to read. onTile takes the passes as each tile finishes, so none are kept");
    if (!k.length) throw Error("Nothing to read. List what to keep when creating the renderer, such as passes: ['beauty']");
    return xe(ae("readPasses", L, x));
  }
  function xe(x) {
    const F = H.flatMap((t1, D1) => {
      const g1 = L.x + t1.x, S1 = L.y + t1.y, E1 = Math.max(x.x, g1), V1 = Math.max(x.y, S1), W1 = Math.min(x.x + x.width, g1 + t1.size) - E1, X1 = Math.min(x.y + x.height, S1 + t1.size) - V1;
      return W1 > 0 && X1 > 0 ? [{ x: E1, y: V1, width: W1, height: X1, samples: p1(D1) }] : [];
    }), P = k.length ? Ie(C, (t1) => f1.readKept(t1, ee(x))) : { aovs: {} };
    ne("read the passes");
    const V = F.map((t1) => t1.samples), q = W && !V.includes(0) ? Math.max(...V) : Math.min(...V);
    return { ...x, samples: q, tiles: F, ...P };
  }
  function Ze() {
    m1 = "busy";
    const x = () => {
      m1 = "no", M();
    };
    try {
      const F = D(we());
      if (typeof (F == null ? void 0 : F.then) != "function") return x();
      F.then(x, (P) => {
        if (R1 = { error: P }, M(), U) throw P;
      });
    } catch (F) {
      throw R1 = { error: F }, F;
    }
  }
  function _e() {
    if (J1(), H1) return !0;
    if (R1) throw R1.error;
    if (m1 === "busy") return !1;
    const x = [];
    for (; s1.length; ) {
      const { fence: F, final: P } = s1[0], V = S.clientWaitSync(F, 0, 0);
      if (V === S.TIMEOUT_EXPIRED) break;
      if (V !== S.ALREADY_SIGNALED && V !== S.CONDITION_SATISFIED)
        throw Error(P ? "Could not verify final canvas draw" : "Could not verify tile draw");
      S.deleteSync(F), x.push(s1.shift());
    }
    for (W == null || W.pacer.finished(x, performance.now()), s1.length || (K = !1), m1 === "due" && !s1.length && Ze(); !U && !F1 && !K && m1 === "no" && s1.length < It; )
      W ? e1(W) : Q1();
    return H1 = !U && F1 && m1 === "no" && !s1.length, H1;
  }
  function Qe(x, F, P) {
    if (F.width !== L.width || F.height !== L.height) throw Error("present: after render(), pass the light of the whole canvas");
    if (S.isContextLost() || !u1()) throw Error("present: the canvas has lost the picture, or has another size now");
    const V = new $1(S);
    try {
      Ne({ resources: V, SHADERS: X, region: L, exposureScale: P }).showBeauty(x, ee(F), H);
    } finally {
      V.dispose();
    }
  }
  async function Je() {
    const x = Ut(i1);
    try {
      for (; !_e(); )
        if (await (m1 === "busy" ? new Promise((P) => {
          M = P;
        }) : x()), U) throw Object.assign(Error("dispose() stopped the render"), { name: "AbortError" });
      const F = xe(ae("render", L));
      return Y = !0, F;
    } finally {
      d1();
    }
  }
  return {
    renders: D3(C),
    render: () => j ?? (j = Je()),
    step: _e,
    readPasses: we,
    readNoise() {
      return W && { blockSize: a1, columns: W.grid.width, rows: W.grid.height, samples: W.samples.slice(), noise: W.noise.slice() };
    },
    present(x, F = {}) {
      Y || J1();
      const { exposure: P = d } = F, V = Ge(P, p), q = ae("present", L, F), t1 = q.width * q.height * 4;
      if (!(x instanceof Float32Array) || x.length !== t1)
        throw Error(`present: ${q.width} × ${q.height} pixels need a Float32Array of ${t1} values, received ${x == null ? void 0 : x.length}`);
      Y ? Qe(x, q, V) : h1.showBeauty(x, ee(q), H, V), W == null || W.cover(), ne("present the picture");
    },
    dispose: d1
  };
}
export {
  Bt as createRenderer,
  Gt as createStereoFile,
  kt as listRegions,
  He as stereoSize
};
