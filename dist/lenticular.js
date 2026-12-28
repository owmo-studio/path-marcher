function l(e, t) {
  for (const r of t) if (!(Number.isFinite(e[r]) && e[r] > 0)) throw Error(`${r} must be above 0, received ${e[r]}`);
}
function y({ lpi: e, angle: t, distance: r, tested: o }) {
  if (o) return o;
  if (l({ lpi: e, angle: t, distance: r }, ["lpi", "angle", "distance"]), t >= 180) throw Error(`angle must be below 180 degrees, received ${t}`);
  const i = 0.5 / e / Math.tan(t * Math.PI / 360);
  return e / (1 + i / r);
}
function k(e) {
  const { width: t, height: r, dpi: o, distance: i, spread: n = 1 / 6, views: s, keepCamera: p = !1 } = e;
  if (l({ ...e }, ["width", "height", "dpi", "distance"]), !(n >= 0 && Number.isFinite(n))) throw Error(`spread must be 0 or above, received ${n}`);
  if (e.camera.orthoScale) throw Error("A lenticular print needs a camera with perspective, without orthoScale");
  let { camera: a } = e;
  if (!p) {
    const { position: h, lookAt: c, focalLength: b, sensorHeight: d } = a, m = Math.hypot(...h.map((f, u) => f - c[u])), v = m * d / b, g = i * v / r / m;
    a = {
      ...a,
      position: h.map((f, u) => c[u] + (f - c[u]) * g),
      focalLength: d * i / r
    };
  }
  const w = Math.hypot(...a.position.map((h, c) => h - a.lookAt[c]));
  return {
    width: Math.round(t * o),
    height: Math.round(r * o),
    camera: a,
    printView: { offset: 0, distance: w, lens: { columns: o / y(e), spread: n * w, ...s !== void 0 && { views: s } } }
  };
}
function M(e) {
  let t = 4294967295;
  for (const r of e) {
    t ^= r;
    for (let o = 0; o < 8; o++) t = t & 1 ? t >>> 1 ^ 3988292384 : t >>> 1;
  }
  return ~t >>> 0;
}
async function E(e, { dpi: t }) {
  l({ dpi: t }, ["dpi"]);
  const r = "convertToBlob" in e ? await e.convertToBlob() : await new Promise((s) => e.toBlob(s));
  if (!r) throw Error("The browser could not save the canvas");
  const o = new Uint8Array(21), i = new DataView(o.buffer), n = Math.round(t / 0.0254);
  return i.setUint32(0, 9), o.set([112, 72, 89, 115], 4), i.setUint32(8, n), i.setUint32(12, n), o[16] = 1, i.setUint32(17, M(o.subarray(4, 17))), new Blob([r.slice(0, 33), o, r.slice(33)], { type: "image/png" });
}
export {
  E as createPrintFile,
  k as lenticular,
  y as printPitch
};
