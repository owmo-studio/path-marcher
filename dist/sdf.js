const J = /* @__PURE__ */ new WeakMap(), it = (t) => J.has(t);
function A(t) {
  const n = J.get(t);
  if (!n) throw Error("Expected SDF geometry");
  return n;
}
function j(t) {
  "child" in t && A(t.child);
  const n = Object.freeze({});
  return J.set(n, t), n;
}
const O = [0, 0, 0];
function E(t, n, e = !1) {
  if (!Number.isFinite(t) || !Number.isFinite(Math.fround(t)) || e && Math.fround(t) <= 0)
    throw Error(n + ": expected a finite " + (e ? "positive " : "") + "float");
  return Math.fround(t);
}
function tt(t, n, e) {
  if (!Array.isArray(t) || t.length !== e) throw Error(n + ": expected vec" + e);
  return Array.from(t, (i) => E(i, n));
}
const q = (t, n) => tt(t, n, 3);
function C(t, { position: n = O, rotation: e = O }, i, r, a) {
  return j({
    kind: "leaf",
    name: t,
    values: i,
    radii: r,
    definition: a,
    position: q(n, "position"),
    rotation: q(e, "rotation")
  });
}
function rt(t) {
  if (!t) return;
  const n = E(t.outerRadius, "outerRadius", !0);
  if (t.innerRadius === void 0) return { outerRadius: n };
  const e = E(t.innerRadius, "innerRadius");
  if (e < 0 || e > n) throw Error("innerRadius must be between 0 and outerRadius");
  return { outerRadius: n, innerRadius: e };
}
function nt(t) {
  if (typeof t != "string" || !/^[a-zA-Z_]\w*$/.test(t) || /^gl_|__/.test(t))
    throw Error("Invalid GLSL name: " + t);
}
function ot(t, n, e) {
  if (nt(t), typeof n != "string" || !n.trim()) throw Error(t + ": missing glsl");
  const i = Object.entries(e);
  if (!i.length) return { name: t, fields: i, source: n };
  for (const [d, p] of i)
    if (nt(d), ["position", "rotation"].includes(d) || !["float", "vec2", "vec3", "vec4", "SDF"].includes(p))
      throw Error(t + ": invalid parameter " + d);
  const r = t[0].toUpperCase() + t.slice(1) + "Params", a = "struct " + r + " { " + i.map(([d, p]) => p + " " + d + ";").join(" ") + ` };
` + n;
  return { name: t, fields: i, source: a, struct: r };
}
function kt(t) {
  const { name: n, glsl: e, params: i, type: r = "sdf" } = t, a = ot(n, e, i);
  function d(g) {
    return a.fields.map(([f, M]) => {
      const $ = n + "." + f, x = g[f];
      return M === "SDF" ? (A(x), x) : M === "float" ? E(x, $) : tt(x, $, Number(M[3]));
    });
  }
  if (r === "transform") return (g, f) => j({ kind: "warp", child: g, definition: a, values: d(f) });
  if (r !== "sdf") throw Error("Unknown definition type: " + r);
  const { bounds: p } = t;
  return (g) => {
    const f = d(g), M = typeof p == "function" ? p(g) : p;
    return C(n, g, f, rt(M), a);
  };
}
const _ = ({ matID: t = O }) => q(t, "matID");
function ht(t) {
  const n = E(t.radius, "radius", !0);
  return C("sphere", t, [n, _(t)], { outerRadius: n, innerRadius: n });
}
function pt(t) {
  const n = q(t.halfSize, "halfSize");
  if (Math.min(...n) <= 0) throw Error("halfSize must be positive");
  return C("box", t, [n, _(t)], { outerRadius: Math.hypot(...n), innerRadius: Math.min(...n) });
}
function mt(t) {
  const n = E(t.radius, "radius", !0), e = E(t.halfHeight, "halfHeight", !0);
  return C("cylinder", t, [e, n, _(t)], { outerRadius: Math.hypot(n, e), innerRadius: Math.min(n, e) });
}
function gt(t) {
  const n = E(t.radius, "radius", !0), e = E(t.tube, "tube", !0);
  return C("torus", t, [n, e, _(t)], { outerRadius: n + e });
}
function bt(t = {}) {
  return C("plane", t, [_(t)]);
}
function yt(t) {
  const n = E(t.halfThickness, "halfThickness", !0), e = Array.from(t.vertices, (a) => tt(a, "vertices", 2));
  if (e.length !== 4) throw Error("quad requires four vertices");
  const i = e.map(([a, d], p) => {
    const [g, f] = e[(p + 1) % 4], [M, $] = e[(p + 2) % 4];
    return Math.sign((g - a) * ($ - d) - (f - d) * (M - a));
  });
  if (!i[0] || i.some((a) => a !== i[0])) throw Error("quad requires convex perimeter order");
  const r = Math.max(...e.map((a) => Math.hypot(...a))) + n;
  return C("quad", t, [...e, n, _(t)], { outerRadius: r });
}
function vt(t) {
  return C(t.name, t, [], rt(t.bounds), ot(t.name, t.glsl, {}));
}
const $t = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  box: pt,
  custom: vt,
  cylinder: mt,
  plane: bt,
  quad: yt,
  sphere: ht,
  torus: gt
}, Symbol.toStringTag, { value: "Module" }));
function St(t, n) {
  return j({ kind: "translate", child: t, by: q(n, "translation") });
}
function Et(t, n, { pivot: e = O } = {}) {
  return j({ kind: "rotate", child: t, angles: q(n, "rotation"), pivot: q(e, "pivot") });
}
function Dt(t, n, { pivot: e = O } = {}) {
  return j({ kind: "scale", child: t, factor: E(n, "scale", !0), pivot: q(e, "pivot") });
}
function at({ axis: t, offset: n }) {
  if (typeof t == "string") {
    if (!["x", "y", "z"].includes(t)) throw Error("Unknown axis");
    const a = [0, 0, 0];
    return a["xyz".indexOf(t)] = 1, { normal: a, offset: E(n ?? 0, "offset") };
  }
  if (n !== void 0) throw Error("Use axis.point instead of offset with a custom plane");
  const e = q(t.normal, "normal"), i = Math.hypot(...e);
  if (!i) throw Error("Expected nonzero plane normal");
  const r = e.map((a) => a / i);
  return { normal: r, offset: E(q(t.point, "point").reduce((a, d, p) => a + d * r[p], 0), "point") };
}
function Ft(t, n) {
  const { keep: e = "positive", clip: i = !1, spacing: r = 0 } = n;
  if (E(r, "spacing") < 0) throw Error("Negative mirror spacing");
  if (e !== "positive" && e !== "negative") throw Error("Unknown side to keep");
  return j({ kind: "mirror", child: t, ...at(n), clip: i, spacing: r, side: i && e === "negative" ? -1 : 1 });
}
function It(t, n) {
  const { range: e = [-1 / 0, 1 / 0], mirror: i = !1, clip: r = !1 } = n, a = (d) => Number.isInteger(d) && Math.abs(d) < 2 ** 24;
  if (e.length !== 2 || !(a(e[0]) || e[0] === -1 / 0) || !(a(e[1]) || e[1] === 1 / 0) || e[0] > e[1])
    throw Error("Invalid repeat range: expected ordered cell indices");
  return j({
    kind: "repeat",
    child: t,
    ...at(n),
    mirror: i,
    clip: r,
    range: [...e],
    spacing: E(n.spacing, "spacing", !0)
  });
}
function L(t, n, e, { material: i = "surface" } = {}, r) {
  if (A(n), A(e), Array.isArray(i)) i = q(i, "material");
  else if (!["surface", "a", "b"].includes(i)) throw Error("Expected material: surface, a, b or vec3");
  return j({ kind: "binary", op: t, a: n, b: e, material: i, width: r });
}
function zt(...t) {
  if (!t.length) throw Error("Empty union");
  const n = t[t.length - 1];
  if (t.length === 3 && !it(n))
    return L("union", t[0], t[1], n);
  const e = t;
  return e.forEach(A), e.length === 1 ? e[0] : j({ kind: "union", items: e });
}
const qt = (t, n, e) => L("subtract", t, n, e), jt = (t, n, e) => L("intersect", t, n, e), At = (t, n, e, i) => L("union", t, n, i, E(e, "width", !0)), Ut = (t, n, e, i) => L("subtract", t, n, i, E(e, "width", !0)), Gt = (t, n, e, i) => L("intersect", t, n, i, E(e, "width", !0)), Ct = (t, n) => j({ kind: "material", child: t, id: q(n, "matID") }), Nt = (t) => j({ kind: "optimization", child: t, enabled: !0 }), _t = (t) => j({ kind: "optimization", child: t, enabled: !1 });
function z(t) {
  const n = String(Math.fround(t));
  return /[e.]/i.test(n) ? n : n + ".0";
}
const N = (t) => typeof t == "number" ? z(t) : "vec" + t.length + "(" + t.map(z).join(", ") + ")";
function et(t, n) {
  return [..."XYZ"].map((e, i) => n[i] ? "rotate" + e + "(" + z(n[i]) + ") * " : "").join("") + t;
}
function st(t, n, e, i) {
  const r = t.struct ? ", " + t.struct + "(" + e.join(", ") + ")" : "";
  return t.name + "(" + n + r + (i ? ", " + i : "") + ")";
}
function ct(t, n, e) {
  if (t.definition) return st(t.definition, n, e);
  const [i, r, a, d, p] = e, g = e[e.length - 1];
  let f;
  switch (t.name) {
    case "sphere":
      f = "sdSphere(" + n + ", " + i + ")";
      break;
    case "box":
      f = "sdBox(" + n + ", " + i + ")";
      break;
    case "cylinder":
      f = "sdCappedCylinder(" + n + ", " + i + ", " + r + ")";
      break;
    case "torus":
      f = "sdTorus(" + n + ", " + i + ", " + r + ")";
      break;
    case "plane":
      f = "(" + n + ").y";
      break;
    case "quad":
      f = "udQuad(" + [i, r, a, d].map((M) => "vec3(" + M + ", 0.0)").join(", ") + ", " + n + ", " + p + ")";
      break;
    default:
      throw Error("Unknown shape: " + t.name);
  }
  return "SDF(" + f + ", " + g + ")";
}
function wt(t, n) {
  const e = [1 / 0, 1 / 0, 1 / 0], i = e.map(() => -1 / 0);
  let r = 0;
  for (const { leaf: { position: s, radii: m } } of t) {
    if (!m) return;
    const v = m.outerRadius;
    r = Math.max(r, v);
    for (let h = 0; h < 3; ++h)
      e[h] = Math.min(e[h], s[h] - v), i[h] = Math.max(i[h], s[h] + v);
  }
  const a = i.map((s, m) => s - e[m]), d = Math.max(...a);
  if (d > 128 || d < 1e-3 || e.some((s) => Math.abs(s) > 256)) return;
  const p = t.length, g = Math.min(48, Math.max(16, Math.ceil(Math.sqrt(p) * 1.5)), Math.floor(Math.sqrt(1e7 / p))), f = a.map((s) => Math.max(1, Math.ceil(g * s / d))), M = f[0] * f[1] * f[2];
  if (M * p > 15e6 || M > 5e4 || Math.min(...a) < 1e-4) return;
  const $ = f.map((s, m) => s / a[m]), x = 0.5 * Math.hypot(...$.map((s) => 1 / s)) + 2e-3, I = new Float64Array(p), b = [], y = [];
  for (let s = 0; s < M; ++s) {
    const m = y.length, v = e[0] + (s % f[0] + 0.5) / $[0], h = e[1] + (Math.floor(s / f[0]) % f[1] + 0.5) / $[1], k = e[2] + (Math.floor(s / (f[0] * f[1])) + 0.5) / $[2];
    let l = 1 / 0, w = 1 / 0;
    for (let u = 0; u < p; ++u) {
      const { leaf: { position: D, radii: S }, width: U } = t[u], P = v - D[0], T = h - D[1], B = k - D[2], H = Math.sqrt(P * P + T * T + B * B);
      I[u] = H - S.outerRadius - x, n && I[u] <= l + U && y.push(u), w = Math.min(w, I[u]), S.innerRadius !== void 0 && (l = Math.min(l, H + x - S.innerRadius));
    }
    const o = !n && l === 1 / 0, c = o ? Math.fround(w + 2 * (x + r)) : l;
    if (!n)
      for (let u = 0; u < p; ++u) I[u] <= c && y.push(u);
    if (y.length > 6e5 || y.length === m) return;
    b.push(m, y.length - m, o ? c : 0, Number(o));
  }
  if (!(y.length > M * p * 0.55))
    return { min: e, scale: $, dim: f, cells: b, indices: y };
}
const V = 48, K = 1024, X = K * 2048;
function Y(t) {
  const n = A(t);
  if (n.kind === "leaf" && n.radii && !n.rotation.some(Boolean) && !n.values.some(it)) return n;
}
function xt(t, n, e) {
  let i = "pmRecords";
  for (let b = 1; t && i in t; b++) i = "pmRecords" + b;
  const r = [], a = [];
  let d = 0, p = 0;
  const g = () => r.length / 4, f = "vec4 pmRead(int i) { return texelFetch(" + i + ", ivec2(i % 1024, i / 1024), 0); }";
  function M(b, y, s, m) {
    const v = /* @__PURE__ */ new Map();
    for (const { leaf: R } of b)
      R.definition && n(R.definition), v.set((R.definition ? "user:" : "") + R.name, R);
    const h = [...v.values()];
    if (h.length > 4) return;
    const k = Math.ceil(Math.max(...h.map((R) => R.values.flat().length + 4)) / 4);
    if (g() + d + 3 + k * b.length > X) return;
    n({ name: "pmRead", source: f, fields: [] });
    const l = g();
    r.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const w = (R) => h.findIndex((F) => F.name === R.name && !!F.definition == !!R.definition);
    for (const { leaf: R, width: F } of b) {
      const W = R.values.flat();
      for (r.push(...R.position, F, ...W); r.length % 4 !== 0 || (g() - l - 3) % k !== 0; ) r.push(0);
    }
    const o = h.length > 1, c = g();
    if (o && m) {
      if (g() + d + b.length > X) {
        r.length = l * 4;
        return;
      }
      for (const { leaf: R } of b) r.push(w(R), 0, 0, 0);
    }
    o && !m && b.forEach(({ leaf: R }, F) => {
      r[(l + 3 + F * k) * 4 + 3] = w(R);
    });
    const u = y ? wt(b, m) : void 0, D = u ? u.cells.length / 4 + Math.ceil(u.indices.length / 4) : 0, S = !!u && g() + d + D <= X;
    S && (d += D, a.push({ header: l, grid: u }));
    const U = "pmRun" + p++;
    e.push({
      geometry: (m ? "smooth union" : "union") + " #" + p + ": " + h.map((R) => R.name).join(", "),
      instances: b.length,
      method: S ? "Spatial grid" : "Direct",
      reason: y ? S ? "Ordered candidates; exhaustive outside the grid" : "Insufficient separation or index budget" : "Disabled"
    });
    function P(R) {
      let F = 0;
      const W = () => "v" + Math.floor(F / 4) + "." + "xyzw"[F++ % 4], lt = R.values.map((Q) => Array.isArray(Q) ? "vec" + Q.length + "(" + Q.map(W).join(",") + ")" : W());
      return ct(R, "(p - pos.xyz)", lt);
    }
    const T = Array.from({ length: k - 1 }, (R, F) => "vec4 v" + F + " = pmRead(base + " + (F + 1) + ");"), B = m ? "int(pmRead(" + c + " + id).x)" : "int(pos.w)", H = h.map((R, F) => (F ? "else " : "") + (F === h.length - 1 ? "" : "if (kind == " + F + ") ") + "b = " + P(R) + ";").join(`
            `), dt = m ? "opUnionSmooth(a, b, pos.w)" : "opUnion(a, b)", ft = `SDF ${U}(vec3 p${s ? ", SDF previous" : ""}) {
    vec4 dims = pmRead(${l});
    vec4 low = pmRead(${l + 1});
    vec3 cell = floor((p - low.xyz) * pmRead(${l + 2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    SDF a;
    for (int attempt = 0; attempt < 2; ++attempt) {
        a = ${s ? "previous" : "SDF(0.0, vec3(0.0))"};
        int total = useGrid ? int(span.y) : ${b.length};
        for (int i = 0; i < total; ++i) {
            int id = i;
            if (useGrid) {
                int index = int(span.x) + i;
                id = int(pmRead(int(low.w) + index / 4)[index % 4]);
            }
            int base = ${l + 3} + id * ${k};
            vec4 pos = pmRead(base);
            ${T.join(`
            `)}
            ${o ? "int kind = " + B + ";" : ""}
            SDF b;
            ${H}
            ${s ? "" : "if (i == 0) a = b; else "}a = ${dt};
        }
        if (!useGrid || span.w == 0.0 || a.dist <= span.z) break;
        useGrid = false;
    }
    return a;
}`;
    return n({ name: U, source: ft, fields: [] }), U;
  }
  function $(b, y, s) {
    if (b.length - y < V) return;
    const m = [];
    for (let h = y; h < b.length; ++h) {
      const k = Y(b[h]);
      if (!k) break;
      m.push({ leaf: k, width: 0 });
    }
    if (m.length < V) return;
    const v = M(m, s, y > 0, !1);
    if (v) return { name: v, length: m.length };
  }
  function x(b, y) {
    let s = b;
    const m = [];
    for (; ; ) {
      const h = A(s);
      if (h.kind !== "binary" || h.op !== "union" || h.material !== "surface" || !h.width) break;
      const k = Y(h.b);
      if (!k) return;
      m.push({ leaf: k, width: h.width }), s = h.a;
    }
    const v = Y(s);
    if (!(!v || m.length + 1 < V))
      return m.push({ leaf: v, width: 0 }), M(m.reverse(), y, !1, !0);
  }
  function I() {
    if (!r.length) return t;
    for (const { header: s, grid: { dim: m, min: v, scale: h, cells: k, indices: l } } of a) {
      const w = g();
      r.splice(s * 4, 12, ...m, w, ...v, w + k.length / 4, ...h, 0);
      for (const o of k) r.push(o);
      for (const o of l) r.push(o);
      for (; r.length % 4; ) r.push(0);
    }
    const b = Math.ceil(g() / K), y = new Float32Array(K * b * 4);
    return y.set(r), { ...t, [i]: { width: K, height: b, format: "rgba32f", filter: "nearest", data: y } };
  }
  return { union: $, smoothUnion: x, finish: I };
}
function Z(t, n) {
  if (!t) return;
  const { outerRadius: e, innerRadius: i } = t;
  return {
    outerRadius: e + n,
    innerRadius: i !== void 0 && i >= n ? i - n : void 0
  };
}
function G(t) {
  const n = A(t);
  switch (n.kind) {
    case "leaf":
      return Z(n.radii, Math.hypot(...n.position));
    case "material":
    case "optimization":
      return G(n.child);
    case "translate":
      return Z(G(n.child), Math.hypot(...n.by));
    case "rotate":
      return Z(G(n.child), 2 * Math.hypot(...n.pivot));
    case "scale": {
      const e = G(n.child);
      return e && Z(
        {
          outerRadius: e.outerRadius * n.factor,
          innerRadius: e.innerRadius === void 0 ? void 0 : e.innerRadius * n.factor
        },
        Math.abs(1 - n.factor) * Math.hypot(...n.pivot)
      );
    }
    case "union": {
      let e = 0, i = -1;
      for (const r of n.items) {
        const a = G(r);
        if (!a) return;
        e = Math.max(e, a.outerRadius), i = Math.max(i, a.innerRadius ?? -1);
      }
      return { outerRadius: e, innerRadius: i < 0 ? void 0 : i };
    }
    case "binary": {
      const e = G(n.a);
      if (n.op !== "union") return e && { outerRadius: e.outerRadius };
      const i = G(n.b);
      if (!e || !i) return;
      const r = Math.max(e.innerRadius ?? -1, i.innerRadius ?? -1);
      return {
        outerRadius: Math.max(e.outerRadius, i.outerRadius) + (n.width ?? 0) / 4,
        innerRadius: r < 0 ? void 0 : r
      };
    }
    case "mirror":
    case "repeat": {
      const e = G(n.child);
      if (!e) return;
      const i = n.kind === "mirror" ? 0.5 * n.spacing : n.spacing * Math.max(...n.range.map(Math.abs));
      if (Number.isFinite(i)) return { outerRadius: e.outerRadius + i + 2 * Math.abs(n.offset) };
    }
  }
}
function ut(t, n) {
  var i;
  const e = A(t);
  return (e.kind === "repeat" || e.kind === "mirror") && e.normal.every((r, a) => !r || !n[a]) ? ut(e.child, n) : (i = G(t)) == null ? void 0 : i.outerRadius;
}
function Rt(t, n) {
  const e = "vec3 axis = " + N(t.normal) + `;
    float d = dot(p, axis) - ` + z(t.offset) + ";", i = z(t.spacing / 2);
  if (t.kind === "mirror")
    return t.clip ? `${e}
    float side = abs(d) - ${i};
    SDF a = ${n}(p + axis * (${z(t.side)} * side - d));
    ${t.spacing ? "a.dist = max(a.dist, -side);" : ""}
    return a;` : `${e}
    SDF a = ${n}(p - axis * ${i});
    SDF b = ${n}(p - axis * (2.0 * d + ${i}));
    return opUnion(a, b);`;
  const [r, a] = t.range, d = z(t.spacing), p = Number.isFinite(r), g = Number.isFinite(a), f = ($) => `float shift = ${d} * float(${$});
        vec3 q = p - axis * shift;
        ${t.mirror ? "if ((" + $ + " & 1) != 0) q -= axis * (2.0 * (d - shift));" : ""}
        SDF b = ${n}(q);
        ${t.clip ? "b.dist = max(b.dist, abs(d - shift) - " + i + ");" : ""}`;
  let M = `int lo = ${r}, hi = ${a};`;
  if (!p || !g) {
    const $ = t.clip ? t.spacing / 2 : ut(t.child, t.normal);
    if ($ === void 0) throw Error("Open repeat needs a bounded field, clip: true or a finite range");
    const x = $ + (t.clip ? 0 : Math.abs(t.offset));
    M = `int nearCell = int(floor(d / ${d} + 0.5));
    ${p ? "nearCell = max(nearCell, " + r + ");" : ""}
    ${g ? "nearCell = min(nearCell, " + a + ");" : ""}
    float reach;
    {
        ${f("nearCell")}
        reach = max(0.0, b.dist + ${z(x)});
    }
    int lo = int(floor((d - reach) / ${d}));
    int hi = int(ceil((d + reach) / ${d}));
    ${p ? "lo = max(lo, " + r + ");" : ""}
    ${g ? "hi = min(hi, " + a + ");" : ""}`;
  }
  return `${e}
    ${M}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${f("i")}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}
const Mt = { union: "opUnion", subtract: "opSubtract", intersect: "opIntersection" };
function Lt({ geometry: t, optimizeMap: n = !0, onOptimizationReport: e, ...i }) {
  if ("map" in i) throw Error("sdf.compile takes geometry instead of map");
  const r = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), d = [];
  let p = 0;
  function g({ name: x, source: I, struct: b }) {
    if (r.get(x) !== I) {
      if (r.has(x) || x === "map" || b && a.has(b))
        throw Error("Conflicting GLSL definition: " + x);
      b && a.add(b), r.set(x, I);
    }
  }
  const f = xt(i.textures, g, d);
  function M(x, I, b) {
    const y = [];
    function s(k, l = "SDF") {
      const w = "pmValue" + p++;
      return y.push(l + " " + w + " = " + k + ";"), w;
    }
    function m(k, l, w) {
      return k.map((o) => typeof o == "number" || Array.isArray(o) ? N(o) : v(o, l, w));
    }
    function v(k, l, w) {
      const o = A(k);
      switch (o.kind) {
        case "optimization":
          return v(o.child, l, o.enabled);
        case "leaf": {
          o.definition && g(o.definition);
          const c = o.position.some(Boolean) ? "(" + l + " - " + N(o.position) + ")" : l, u = et(c, o.rotation);
          return s(ct(o, u, m(o.values, u, w)));
        }
        case "union": {
          let c = "";
          for (let u = 0; u < o.items.length; ) {
            const D = f.union(o.items, u, w);
            if (D)
              c = s(D.name + "(" + l + (c ? ", " + c : "") + ")"), u += D.length;
            else {
              const S = v(o.items[u++], l, w);
              c ? y.push(c + " = opUnion(" + c + ", " + S + ");") : c = S;
            }
          }
          return c;
        }
        case "binary": {
          if (o.op === "union" && o.width) {
            const U = f.smoothUnion(k, w);
            if (U) return s(U + "(" + l + ")");
          }
          const c = v(o.a, l, w), u = v(o.b, l, w), D = Mt[o.op] + (o.width ? "Smooth" : ""), S = s(D + "(" + c + ", " + u + (o.width ? ", " + z(o.width) : "") + ")");
          if (o.material !== "surface") {
            const U = Array.isArray(o.material) ? N(o.material) : (o.material === "a" ? c : u) + ".matID";
            y.push(S + ".matID = " + U + ";");
          }
          return S;
        }
        case "material": {
          const c = v(o.child, l, w);
          return y.push(c + ".matID = " + N(o.id) + ";"), c;
        }
        case "translate":
          return v(o.child, s(l + " - " + N(o.by), "vec3"), w);
        case "rotate":
        case "scale": {
          const c = N(o.pivot), u = "(" + l + " - " + c + ")", D = o.kind === "rotate" ? et(u, o.angles) : u + " / " + z(o.factor), S = v(o.child, s(c + " + " + D, "vec3"), w);
          return o.kind === "scale" && y.push(S + ".dist *= " + z(o.factor) + ";"), S;
        }
        case "warp": {
          g(o.definition);
          const c = G(o.child), u = "SDFBounds(" + [!!c, z((c == null ? void 0 : c.outerRadius) ?? 0), (c == null ? void 0 : c.innerRadius) !== void 0, z((c == null ? void 0 : c.innerRadius) ?? 0)].join(", ") + ")", D = s(st(o.definition, l, m(o.values, l, w), u), "vec4"), S = v(o.child, D + ".xyz", w);
          return y.push(S + ".dist *= " + D + ".w;"), S;
        }
        case "mirror":
        case "repeat": {
          const c = "pmChild" + p++, u = "pmPattern" + p++;
          return M(o.child, c, w), g({ name: u, source: "SDF " + u + `(vec3 p) {
    ` + Rt(o, c) + `
}` }), s(u + "(" + l + ")");
        }
      }
    }
    const h = v(x, "p", b);
    if (y.push("return " + h + ";"), r.has(I)) throw Error("Conflicting GLSL definition: " + I);
    r.set(I, "SDF " + I + `(vec3 p) {
    ` + y.join(`
    `) + `
}`);
  }
  M(t, "map", n);
  const $ = f.finish();
  if ($ && (i.textures = $), !d.length) {
    const x = A(t);
    d.push({
      geometry: x.kind === "leaf" ? x.name : x.kind,
      instances: x.kind === "union" ? x.items.length : 1,
      method: "Direct",
      reason: n ? "No large compatible bounded run" : "Disabled"
    });
  }
  return e == null || e(d), { ...i, map: [...r.values()].join(`
`) };
}
export {
  Lt as compile,
  kt as define,
  _t as disableMapOptimization,
  Nt as enableMapOptimization,
  jt as intersect,
  Ft as mirror,
  It as repeat,
  Et as rotate,
  Dt as scale,
  $t as shape,
  Gt as smoothIntersect,
  Ut as smoothSubtract,
  At as smoothUnion,
  qt as subtract,
  St as translate,
  zt as union,
  Ct as withMaterial
};
