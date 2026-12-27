const D = ["background", "emission", "volume", "diffuse", "specular", "transmission"], H = { 1: ["Y"], 2: ["X", "Y", "Z"], 3: ["R", "G", "B"], 4: ["R", "G", "B", "A"] };
function I(o, r) {
  const i = [], t = (e, s, c, l = !1, h = 0) => {
    c(o) && e.forEach((n, a) => i.push({ name: n, half: l, values: c, stride: s, offset: h + a }));
  }, f = (e, s) => s.map((c) => `${e}.${c}`);
  t(["R", "G", "B"], 4, (e) => e.beauty, r), t(["A"], 1, (e) => e.alpha);
  for (const e of D) t(f(e, ["R", "G", "B"]), 4, (s) => s[e], r);
  t(f("albedo", ["R", "G", "B"]), 4, (e) => e.albedo, r), t(f("normal", ["X", "Y", "Z"]), 4, (e) => e.normal), t(f("averageDepth", ["Z"]), 1, (e) => e.averageDepth);
  for (const [e, s] of Object.entries(o.aovs)) {
    const c = s.length / (o.width * o.height);
    t(f(e, H[c]), c, (l) => l.aovs[e]);
  }
  return i.sort((e, s) => e.name < s.name ? -1 : 1);
}
const E = new Float32Array(1), V = new Uint32Array(E.buffer);
function Y(o) {
  if (Number.isNaN(o)) return 32256;
  E[0] = Math.max(-65504, Math.min(65504, o));
  const r = V[0], i = r >>> 16 & 32768, t = r & 2147483647;
  if (t < 947912704) return i | Math.round(Math.abs(E[0]) * 2 ** 24);
  const f = t - 939524096 + 4095 + (t >>> 13 & 1);
  return i | f >>> 13;
}
async function Z(o) {
  const r = new Uint8Array(o.length), i = o.length + 1 >> 1;
  for (let e = 0; e < o.length; e++) r[(e & 1 ? i : 0) + (e >> 1)] = o[e];
  for (let e = o.length - 1; e > 0; e--) r[e] = r[e] - r[e - 1] + 128;
  const t = new Blob([r]).stream().pipeThrough(new CompressionStream("deflate")), f = await new Response(t).blob();
  return f.size < o.length ? f : new Blob([o]);
}
function S(o, r, i) {
  const t = [], f = (n) => {
    t.push(...new TextEncoder().encode(n), 0);
  }, e = (n) => [0, 8, 16, 24].map((a) => n >>> a & 255), s = (n) => {
    t.push(...e(n));
  }, c = (n) => {
    t.push(...new Uint8Array(new Float32Array([n]).buffer));
  }, l = (n, a, u) => {
    f(n), f(a);
    const d = t.length;
    u(), t.splice(d, 0, ...e(t.length - d));
  }, h = () => [0, 0, r - 1, i - 1].forEach((n) => s(n));
  return s(20000630), s(514 | (o.some(({ name: n }) => n.length > 31) ? 1024 : 0)), l("channels", "chlist", () => {
    for (const { name: n, half: a } of o)
      f(n), [a ? 1 : 2, 0, 1, 1].forEach((u) => s(u));
    t.push(0);
  }), l("chromaticities", "chromaticities", () => [0.64, 0.33, 0.3, 0.6, 0.15, 0.06, 0.3127, 0.329].forEach((n) => c(n))), l("compression", "compression", () => t.push(3)), l("dataWindow", "box2i", h), l("displayWindow", "box2i", h), l("lineOrder", "lineOrder", () => t.push(0)), l("pixelAspectRatio", "float", () => c(1)), l("screenWindowCenter", "v2f", () => [0, 0].forEach((n) => c(n))), l("screenWindowWidth", "float", () => c(1)), l("tiles", "tiledesc", () => {
    s(64), s(64), t.push(0);
  }), t.push(0), new Uint8Array(t);
}
function X({ width: o, height: r, colorBits: i = 32 }) {
  if (![o, r].every((h) => Number.isInteger(h) && h > 0)) throw Error(`createPassFile: width and height must be whole numbers above 0, received ${o} × ${r}`);
  if (i !== 16 && i !== 32) throw Error(`createPassFile: colorBits must be 16 or 32, received ${i}`);
  const t = Math.ceil(o / 64), f = Math.ceil(r / 64), e = /* @__PURE__ */ new Map(), s = [];
  let c, l = 0;
  return {
    add(h) {
      const n = I(h, i === 16);
      if (!n.length) throw Error("createPassFile: there are no passes to add");
      if (c && c.map(({ name: m }) => m).join() !== n.map(({ name: m }) => m).join())
        throw Error("createPassFile: every tile needs the same passes");
      c = n, l = n.reduce((m, { half: p }) => m + (p ? 2 : 4), 0);
      const { x: a, y: u, width: d, height: w } = h;
      if (a < 0 || u < 0 || a + d > o || u + w > r) throw Error(`createPassFile: ${d} × ${w} pixels at ${a}, ${u} don't fit in ${o} × ${r}`);
      const b = r - u - w;
      for (let m = Math.floor(b / 64); m * 64 < b + w; m++)
        for (let p = Math.floor(a / 64); p * 64 < a + d; p++) {
          const O = p * 64, x = m * 64, g = m * t + p, B = Math.min(64, o - O), M = Math.min(64, r - x);
          let y = e.get(g);
          if (!y) {
            if (g in s) throw Error(`createPassFile: the pixels at ${a}, ${u} arrived twice`);
            y = { view: new DataView(new ArrayBuffer(B * M * l)), missing: B * M }, e.set(g, y);
          }
          const { view: C } = y, A = Math.max(O, a), K = Math.min(O + B, a + d), $ = Math.max(x, b), F = Math.min(x + M, b + w);
          for (let L = $; L < F; L++) {
            const W = (r - 1 - L - u) * d - a;
            let k = (L - x) * B * l;
            for (const { half: R, values: T, stride: U, offset: P } of c) {
              const z = T(h), j = R ? 2 : 4;
              for (let v = A; P < U && v < K; v++) {
                const G = z[(W + v) * U + P], N = k + (v - O) * j;
                R ? C.setUint16(N, Y(G), !0) : C.setFloat32(N, G, !0);
              }
              k += B * j;
            }
          }
          y.missing -= (K - A) * (F - $), !(y.missing > 0) && (e.delete(g), s[g] = Z(new Uint8Array(C.buffer)));
        }
    },
    async finish() {
      if (!c || e.size || Object.keys(s).length !== t * f) throw Error("createPassFile: some pixels have not arrived yet");
      const h = await Promise.all(s), n = S(c, o, r), a = new DataView(new ArrayBuffer(h.length * 8));
      let u = n.length + a.byteLength;
      const d = h.flatMap((w, b) => (a.setBigUint64(b * 8, BigInt(u), !0), u += 20 + w.size, [new Int32Array([b % t, Math.floor(b / t), 0, 0, w.size]), w]));
      return new Blob([n, a, ...d], { type: "image/x-exr" });
    }
  };
}
function q(o, r) {
  const i = document.createElement("a");
  i.href = URL.createObjectURL(o), i.download = r, i.click(), setTimeout(() => URL.revokeObjectURL(i.href), 6e4);
}
export {
  X as createPassFile,
  q as downloadFile
};
