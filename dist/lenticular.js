function d(e, t) {
  for (const r of t) if (!(Number.isFinite(e[r]) && e[r] > 0)) throw Error(`${r} must be above 0, received ${e[r]}`);
}
function M({ lpi: e, angle: t, distance: r }) {
  if (d({ lpi: e, angle: t, distance: r }, ["lpi", "angle", "distance"]), t >= 180) throw Error(`angle must be below 180 degrees, received ${t}`);
  const i = 0.5 / e / Math.tan(t * Math.PI / 360);
  return e / (1 + i / r);
}
function k(e) {
  const { width: t, height: r, dpi: i, distance: o, spread: n = 1 / 6, views: h, keepCamera: m = !1 } = e;
  d({ ...e }, ["width", "height", "dpi", "distance", ...e.opticalPitch === void 0 ? [] : ["opticalPitch"]]);
  const b = e.opticalPitch ?? M(e);
  if (!(n >= 0 && Number.isFinite(n))) throw Error(`spread must be 0 or above, received ${n}`);
  if (e.camera.orthoScale) throw Error("A lenticular print needs a camera with perspective, without orthoScale");
  let { camera: a } = e;
  if (!m) {
    const { position: s, lookAt: c, focalLength: v, sensorHeight: w } = a, p = Math.hypot(...s.map((l, u) => l - c[u])), g = p * w / v, y = o * g / r / p;
    a = {
      ...a,
      position: s.map((l, u) => c[u] + (l - c[u]) * y),
      focalLength: w * o / r
    };
  }
  const f = Math.hypot(...a.position.map((s, c) => s - a.lookAt[c]));
  return {
    width: Math.round(t * i),
    height: Math.round(r * i),
    camera: a,
    printView: { offset: 0, distance: f, lens: { columns: i / b, spread: n * f, ...h !== void 0 && { views: h } } }
  };
}
function P(e) {
  let t = 4294967295;
  for (const r of e) {
    t ^= r;
    for (let i = 0; i < 8; i++) t = t & 1 ? t >>> 1 ^ 3988292384 : t >>> 1;
  }
  return ~t >>> 0;
}
async function E(e, { dpi: t }) {
  d({ dpi: t }, ["dpi"]);
  const r = "convertToBlob" in e ? await e.convertToBlob() : await new Promise((h) => e.toBlob(h));
  if (!r) throw Error("The browser could not save the canvas");
  const i = new Uint8Array(21), o = new DataView(i.buffer), n = Math.round(t / 0.0254);
  return o.setUint32(0, 9), i.set([112, 72, 89, 115], 4), o.setUint32(8, n), o.setUint32(12, n), i[16] = 1, o.setUint32(17, P(i.subarray(4, 17))), new Blob([r.slice(0, 33), i, r.slice(33)], { type: "image/png" });
}
export {
  E as createPrintFile,
  k as lenticular,
  M as opticalPitch
};
