const ot = /* @__PURE__ */ new WeakMap(), lt = (t) => ot.has(t);
function C(t) {
  const n = ot.get(t);
  if (!n) throw Error("Expected SDF geometry");
  return n;
}
function N(t) {
  "child" in t && C(t.child);
  const n = Object.freeze({});
  return ot.set(n, t), n;
}
const X = [0, 0, 0];
function F(t, n, e = !1) {
  if (!Number.isFinite(t) || !Number.isFinite(Math.fround(t)) || e && Math.fround(t) <= 0)
    throw Error(n + ": expected a finite " + (e ? "positive " : "") + "float");
  return Math.fround(t);
}
function at(t, n, e) {
  if (!Array.isArray(t) || t.length !== e) throw Error(n + ": expected vec" + e);
  return Array.from(t, (i) => F(i, n));
}
const G = (t, n) => at(t, n, 3);
function L(t, { position: n = X, rotation: e = X }, i, o, a) {
  return N({
    kind: "leaf",
    name: t,
    values: i,
    radii: o,
    definition: a,
    position: G(n, "position"),
    rotation: G(e, "rotation")
  });
}
function ht(t) {
  if (!t) return;
  const n = F(t.outerRadius, "outerRadius", !0);
  if (t.innerRadius === void 0) return { outerRadius: n };
  const e = F(t.innerRadius, "innerRadius");
  if (e < 0 || e > n) throw Error("innerRadius must be between 0 and outerRadius");
  return { outerRadius: n, innerRadius: e };
}
function st(t) {
  if (typeof t != "string" || !/^[a-zA-Z_]\w*$/.test(t) || /^gl_|__/.test(t))
    throw Error("Invalid GLSL name: " + t);
}
function pt(t, n, e) {
  if (st(t), typeof n != "string" || !n.trim()) throw Error(t + ": missing glsl");
  const i = Object.entries(e);
  if (!i.length) return { name: t, fields: i, source: n };
  for (const [h, b] of i)
    if (st(h), ["position", "rotation"].includes(h) || !["float", "vec2", "vec3", "vec4", "SDF"].includes(b))
      throw Error(t + ": invalid parameter " + h);
  const o = t[0].toUpperCase() + t.slice(1) + "Params", a = "struct " + o + " { " + i.map(([h, b]) => b + " " + h + ";").join(" ") + ` };
` + n;
  return { name: t, fields: i, source: a, struct: o };
}
function At(t) {
  const { name: n, glsl: e, params: i, type: o = "sdf" } = t, a = pt(n, e, i);
  function h(y) {
    return a.fields.map(([m, x]) => {
      const I = n + "." + m, u = y[m];
      return x === "SDF" ? (C(u), u) : x === "float" ? F(u, I) : at(u, I, Number(x[3]));
    });
  }
  if (o === "transform") return (y, m) => N({ kind: "warp", child: y, definition: a, values: h(m) });
  if (o !== "sdf") throw Error("Unknown definition type: " + o);
  const { bounds: b } = t;
  return (y) => {
    const m = h(y), x = typeof b == "function" ? b(y) : b;
    return L(n, y, m, ht(x), a);
  };
}
const H = ({ matID: t = X }) => G(t, "matID");
function vt(t) {
  const n = F(t.radius, "radius", !0);
  return L("sphere", t, [n, H(t)], { outerRadius: n, innerRadius: n });
}
function kt(t) {
  const n = G(t.halfSize, "halfSize");
  if (Math.min(...n) <= 0) throw Error("halfSize must be positive");
  return L("box", t, [n, H(t)], { outerRadius: Math.hypot(...n), innerRadius: Math.min(...n) });
}
function xt(t) {
  const n = F(t.radius, "radius", !0), e = F(t.halfHeight, "halfHeight", !0);
  return L("cylinder", t, [e, n, H(t)], { outerRadius: Math.hypot(n, e), innerRadius: Math.min(n, e) });
}
function Mt(t) {
  const n = F(t.radius, "radius", !0), e = F(t.tube, "tube", !0);
  return L("torus", t, [n, e, H(t)], { outerRadius: n + e });
}
function wt(t = {}) {
  return L("plane", t, [H(t)]);
}
function $t(t) {
  const n = F(t.halfThickness, "halfThickness", !0), e = Array.from(t.vertices, (a) => at(a, "vertices", 2));
  if (e.length !== 4) throw Error("quad requires four vertices");
  const i = e.map(([a, h], b) => {
    const [y, m] = e[(b + 1) % 4], [x, I] = e[(b + 2) % 4];
    return Math.sign((y - a) * (I - h) - (m - h) * (x - a));
  });
  if (!i[0] || i.some((a) => a !== i[0])) throw Error("quad requires convex perimeter order");
  const o = Math.max(...e.map((a) => Math.hypot(...a))) + n;
  return L("quad", t, [...e, n, H(t)], { outerRadius: o });
}
function Rt(t) {
  return L(t.name, t, [], ht(t.bounds), pt(t.name, t.glsl, {}));
}
const qt = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  box: kt,
  custom: Rt,
  cylinder: xt,
  plane: wt,
  quad: $t,
  sphere: vt,
  torus: Mt
}, Symbol.toStringTag, { value: "Module" }));
function Pt(t, n) {
  return N({ kind: "translate", child: t, by: G(n, "translation") });
}
function Ut(t, n, { pivot: e = X } = {}) {
  return N({ kind: "rotate", child: t, angles: G(n, "rotation"), pivot: G(e, "pivot") });
}
function _t(t, n, { pivot: e = X } = {}) {
  return N({ kind: "scale", child: t, factor: F(n, "scale", !0), pivot: G(e, "pivot") });
}
function mt({ axis: t, offset: n }) {
  if (typeof t == "string") {
    if (!["x", "y", "z"].includes(t)) throw Error("Unknown axis");
    const a = [0, 0, 0];
    return a["xyz".indexOf(t)] = 1, { normal: a, offset: F(n ?? 0, "offset") };
  }
  if (n !== void 0) throw Error("Use axis.point instead of offset with a custom plane");
  const e = G(t.normal, "normal"), i = Math.hypot(...e);
  if (!i) throw Error("Expected nonzero plane normal");
  const o = e.map((a) => a / i);
  return { normal: o, offset: F(G(t.point, "point").reduce((a, h, b) => a + h * o[b], 0), "point") };
}
function Gt(t, n) {
  const { keep: e = "positive", clip: i = !1, spacing: o = 0 } = n;
  if (F(o, "spacing") < 0) throw Error("Negative mirror spacing");
  if (e !== "positive" && e !== "negative") throw Error("Unknown side to keep");
  return N({ kind: "mirror", child: t, ...mt(n), clip: i, spacing: o, side: i && e === "negative" ? -1 : 1 });
}
function Nt(t, n) {
  const { range: e = [-1 / 0, 1 / 0], mirror: i = !1, clip: o = !1 } = n, a = (h) => Number.isInteger(h) && Math.abs(h) < 2 ** 24;
  if (e.length !== 2 || !(a(e[0]) || e[0] === -1 / 0) || !(a(e[1]) || e[1] === 1 / 0) || e[0] > e[1])
    throw Error("Invalid repeat range: expected ordered cell indices");
  return N({
    kind: "repeat",
    child: t,
    ...mt(n),
    mirror: i,
    clip: o,
    range: [...e],
    spacing: F(n.spacing, "spacing", !0)
  });
}
function V(t, n, e, { material: i = "surface" } = {}, o) {
  if (C(n), C(e), Array.isArray(i)) i = G(i, "material");
  else if (!["surface", "a", "b"].includes(i)) throw Error("Expected material: surface, a, b or vec3");
  return N({ kind: "binary", op: t, a: n, b: e, material: i, width: o });
}
function Tt(...t) {
  if (!t.length) throw Error("Empty union");
  const n = t[t.length - 1];
  if (t.length === 3 && !lt(n))
    return V("union", t[0], t[1], n);
  const e = t;
  return e.forEach(C), e.length === 1 ? e[0] : N({ kind: "union", items: e });
}
const Kt = (t, n, e) => V("subtract", t, n, e), Lt = (t, n, e) => V("intersect", t, n, e), Ot = (t, n, e, i) => V("union", t, n, i, F(e, "width", !0)), Bt = (t, n, e, i) => V("subtract", t, n, i, F(e, "width", !0)), Wt = (t, n, e, i) => V("intersect", t, n, i, F(e, "width", !0)), Ht = (t, n) => N({ kind: "material", child: t, id: G(n, "matID") }), Vt = (t) => N({ kind: "optimization", child: t, enabled: !0 }), Zt = (t) => N({ kind: "optimization", child: t, enabled: !1 });
function P(t) {
  const n = String(Math.fround(t));
  return /[e.]/i.test(n) ? n : n + ".0";
}
const U = (t) => typeof t == "number" ? P(t) : "vec" + t.length + "(" + t.map(P).join(", ") + ")";
function ct(t, n) {
  return [..."XYZ"].map((e, i) => n[i] ? "rotate" + e + "(" + P(n[i]) + ") * " : "").join("") + t;
}
function gt(t, n, e, i) {
  const o = t.struct ? ", " + t.struct + "(" + e.join(", ") + ")" : "";
  return t.name + "(" + n + o + (i ? ", " + i : "") + ")";
}
function et(t, n, e) {
  if (t.definition) return gt(t.definition, n, e);
  const [i, o, a, h, b] = e, y = e[e.length - 1];
  let m;
  switch (t.name) {
    case "sphere":
      m = "sdSphere(" + n + ", " + i + ")";
      break;
    case "box":
      m = "sdBox(" + n + ", " + i + ")";
      break;
    case "cylinder":
      m = "sdCappedCylinder(" + n + ", " + i + ", " + o + ")";
      break;
    case "torus":
      m = "sdTorus(" + n + ", " + i + ", " + o + ")";
      break;
    case "plane":
      m = "(" + n + ").y";
      break;
    case "quad":
      m = "udQuad(" + [i, o, a, h].map((x) => "vec3(" + x + ", 0.0)").join(", ") + ", " + n + ", " + b + ")";
      break;
    default:
      throw Error("Unknown shape: " + t.name);
  }
  return "SDF(" + m + ", " + y + ")";
}
function Et(t, n, e) {
  const i = t[0].leaf;
  if (i.definition) return;
  const o = i.values.map((u) => U(u));
  if (t.some(({ leaf: u }) => u.definition || u.name !== i.name || u.values.some((k, v) => U(k) !== o[v]))) return;
  const a = i.position, h = (u) => t[u].leaf.position.map((k, v) => k - a[v]), b = h(1), y = (u) => Math.fround(u) === u;
  if (!b.every(y)) return;
  const m = t.findIndex(({ leaf: u }, k) => u.position.some((v, z) => v !== a[z] + k * b[z])), x = m < 0 ? t.length : m, I = m < 0 ? [0, 0, 0] : h(m);
  if (!(x < 2 || t.length % x || !I.every(y))) {
    for (let u = 0; u < t.length; ++u)
      for (let k = 0; k < 3; ++k) {
        const v = u % x * b[k], z = Math.floor(u / x) * I[k];
        if (!y(v) || !y(z) || !y(a[k] + v) || a[k] + v + z !== t[u].leaf.position[k]) return;
      }
    return `SDF ${n}(vec3 p${e ? ", SDF a" : ""}) {
    ${e ? "" : "SDF a = " + et(i, "(p - " + U(a) + ")", o) + ";"}
    for (int i = ${e ? 0 : 1}; i < ${t.length}; ++i) {
        vec3 center = ${U(a)} + float(i % ${x}) * ${U(b)}
            + float(i / ${x}) * ${U(I)};
        a = opUnion(a, ${et(i, "(p - center)", o)});
    }
    return a;
}`;
  }
}
function St(t, n, e) {
  var $, f;
  const i = [1 / 0, 1 / 0, 1 / 0], o = i.map(() => -1 / 0), h = t.map((r) => r.leaf.radii.outerRadius).sort((r, l) => r - l)[Math.floor(t.length / 2)] * 2;
  for (const { leaf: { position: r, radii: l } } of t) {
    if (!l) return;
    const s = Math.min(h, l.outerRadius);
    for (let c = 0; c < 3; ++c)
      i[c] = Math.min(i[c], r[c] - s), o[c] = Math.max(o[c], r[c] + s);
  }
  const b = Math.max(...o.map((r, l) => r - i[l]));
  for (let r = 0; r < 3; ++r) {
    const l = Math.min(b * 0.25, 1.5 * (o[r] - i[r])), s = (($ = e == null ? void 0 : e.min) == null ? void 0 : $[r]) ?? -1 / 0, c = ((f = e == null ? void 0 : e.max) == null ? void 0 : f[r]) ?? 1 / 0;
    i[r] -= Math.min(l, Math.max(0, i[r] - s) + b * 5e-3), o[r] += Math.min(l, Math.max(0, c - o[r]) + b * 5e-3);
  }
  const y = o.map((r, l) => r - i[l]), m = Math.max(...y);
  if (m > 256 || m < 1e-3 || i.some((r) => Math.abs(r) > 256)) return;
  const x = t.length;
  if (Math.min(...y) < 1e-4) return;
  const I = (r) => y.map((l) => Math.max(1, Math.ceil(r * l / m))), u = Math.min(5e4, Math.floor(15e6 / x));
  let k = Math.min(n ? 16 : 48, Math.max(16, Math.ceil(Math.sqrt(x) * 1.5))), v = I(k);
  for (; v[0] * v[1] * v[2] > u; ) {
    if (--k < 2) return;
    v = I(k);
  }
  const z = v[0] * v[1] * v[2], p = v.map((r, l) => r / y[l]), D = 0.5 * Math.hypot(...p.map((r) => 1 / r)) + 2e-3, R = new Float64Array(x), M = [], w = [];
  for (let r = 0; r < z; ++r) {
    const l = w.length, s = i[0] + (r % v[0] + 0.5) / p[0], c = i[1] + (Math.floor(r / v[0]) % v[1] + 0.5) / p[1], d = i[2] + (Math.floor(r / (v[0] * v[1])) + 0.5) / p[2];
    let g = 1 / 0, E = 1 / 0, A = 1 / 0;
    for (let j = 0; j < x; ++j) {
      const { leaf: { position: Q, radii: W }, width: O } = t[j], J = s - Q[0], S = c - Q[1], q = d - Q[2], K = Math.sqrt(J * J + S * S + q * q);
      R[j] = K - W.outerRadius - D;
      const B = W.innerRadius === void 0 ? 1 / 0 : K + D - W.innerRadius;
      if (n) {
        if (R[j] > E + O) continue;
        B < g - O && (w.length = l), w.push(j);
        const T = Math.max(0, O - Math.abs(g - R[j]));
        g = Math.min(g, R[j]) - (T ? T * T / (4 * O) : 0);
      }
      A = Math.min(A, K + D + W.outerRadius), E = Math.min(E, B);
    }
    const Z = !n && A < E, Y = Z ? Math.fround(A) : E;
    if (!n)
      for (let j = 0; j < x; ++j) R[j] <= Y && w.push(j);
    if (w.length > 6e5 || w.length === l) return;
    M.push(l, w.length - l, Z ? Y : 0, Number(Z));
  }
  if (!(w.length > z * x * 0.55))
    return { min: i, scale: p, dim: v, cells: M, indices: w };
}
const it = 48, ut = 8, dt = (t) => (t.definition ? "user:" : "") + t.name, nt = 1024, ft = nt * 2048;
function rt(t) {
  const n = C(t);
  if (n.kind === "leaf" && n.radii && !n.rotation.some(Boolean) && !n.values.some(lt)) return n;
}
function It(t, n, e, i) {
  let o = "pmRecords";
  for (let p = 1; t && o in t; p++) o = "pmRecords" + p;
  const a = [], h = [];
  let b = 0, y = 0;
  const m = () => a.length / 4, x = "vec4 pmRead(int i) { return texelFetch(" + o + ", ivec2(i % 1024, i / 1024), 0); }";
  function I(p, D, R, M) {
    const w = "pmRun" + y, $ = !M && Et(p, w, R);
    if ($)
      return n({ name: w, source: $, fields: [] }), e.push({
        geometry: "union #" + ++y + ": " + p[0].leaf.name,
        instances: p.length,
        method: "Direct",
        reason: "Regular array; no data texture needed"
      }), w;
    const f = /* @__PURE__ */ new Map();
    for (const { leaf: S } of p)
      S.definition && n(S.definition), f.set(dt(S), S);
    const r = [...f.values()];
    if (r.length > ut) return;
    const l = r.length > 1, s = Number(l && M), c = Math.ceil(Math.max(...r.map((S) => S.values.flat().length + 4 + s)) / 4);
    if (m() + b + 3 + c * p.length > ft) return;
    n({ name: "pmRead", source: x, fields: [] });
    const d = m();
    a.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (const { leaf: S, width: q } of p) {
      const K = r.findIndex((T) => T.name === S.name && !!T.definition == !!S.definition), B = a.length + c * 4;
      for (a.push(...S.position, M ? q : K, ...S.values.flat()); a.length < B; ) a.push(0);
      s && (a[B - 1] = K);
    }
    const g = D ? St(p, M, i) : void 0, E = g ? g.cells.length / 4 + g.indices.length * c : 0, A = !!g && m() + b + E <= ft;
    A && (b += E, h.push({ header: d, stride: c, grid: g })), ++y, e.push({
      geometry: (M ? "smooth union" : "union") + " #" + y + ": " + r.map((S) => S.name).join(", "),
      instances: p.length,
      method: A ? "Spatial grid" : "Direct",
      reason: D ? A ? "Ordered candidates; exhaustive outside the grid" : "Insufficient separation or index budget" : "Disabled"
    });
    function Z(S) {
      let q = 0;
      const K = () => "v" + Math.floor(q / 4) + "." + "xyzw"[q++ % 4], B = S.values.map((T) => Array.isArray(T) ? "vec" + T.length + "(" + T.map(K).join(",") + ")" : K());
      return et(S, "(p - pos.xyz)", B);
    }
    const Y = Array.from({ length: c - 1 }, (S, q) => "vec4 v" + q + " = pmRead(base + " + (q + 1) + ");"), j = M ? "int(v" + (c - 2) + ".w)" : "int(pos.w)", Q = r.map((S, q) => (q ? "else " : "") + (q === r.length - 1 ? "" : "if (kind == " + q + ") ") + "b = " + Z(S) + ";").join(`
            `), W = M ? "opUnionSmooth(a, b, pos.w)" : "opUnion(a, b)", O = !M && p.some((S) => S.leaf.radii.innerRadius === void 0), J = `SDF ${w}(vec3 p${R ? ", SDF previous" : ""}) {
    vec4 dims = pmRead(${d});
    vec4 low = pmRead(${d + 1});
    vec3 cell = floor((p - low.xyz) * pmRead(${d + 2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0, ${p.length}, 0, 0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    int start = useGrid ? int(low.w) + int(span.x) * ${c} : ${d + 3};
    SDF a;
    ${O ? "for (int attempt = 0; attempt < 2; ++attempt)" : ""} {
        a = ${R ? "previous" : "SDF(0.0, vec3(0.0))"};
        for (int i = 0; i < int(span.y); ++i) {
            int base = start + i * ${c};
            vec4 pos = pmRead(base);
            ${Y.join(`
            `)}
            ${l ? "int kind = " + j + ";" : ""}
            SDF b;
            ${Q}
            ${R ? "" : "if (i == 0) a = b; else "}a = ${W};
        }
        ${O ? `if (span.w == 0.0 || a.dist <= span.z) break;
        start = ${d + 3};
        span = vec4(0, ${p.length}, 0, 0);` : ""}
    }
    return a;
}`;
    return n({ name: w, source: J, fields: [] }), w;
  }
  function u(p, D, R) {
    if (p.length - D < it) return;
    const M = [], w = /* @__PURE__ */ new Set();
    for (let f = D; f < p.length; ++f) {
      const r = rt(p[f]);
      if (!r || w.add(dt(r)).size > ut) break;
      M.push({ leaf: r, width: 0 });
    }
    if (M.length < it) return;
    const $ = I(M, R, D > 0, !1);
    if ($) return { name: $, length: M.length };
  }
  const k = /* @__PURE__ */ new WeakSet();
  function v(p, D) {
    if (k.has(p)) return;
    const R = [];
    let M = p;
    const w = [];
    for (; ; ) {
      const f = C(M);
      if (f.kind !== "binary" || f.op !== "union" || f.material !== "surface" || !f.width) break;
      R.push(M);
      const r = rt(f.b);
      if (!r) {
        R.forEach((l) => k.add(l));
        return;
      }
      w.push({ leaf: r, width: f.width }), M = f.a;
    }
    const $ = rt(M);
    if (!$ || w.length + 1 < it) {
      R.forEach((f) => k.add(f));
      return;
    }
    return w.push({ leaf: $, width: 0 }), I(w.reverse(), D, !1, !0);
  }
  function z() {
    if (!a.length) return t;
    const p = Math.ceil((m() + b) / nt), D = new Float32Array(nt * p * 4);
    D.set(a);
    let R = m();
    for (const { header: M, stride: w, grid: { dim: $, min: f, scale: r, cells: l, indices: s } } of h) {
      D.set([...$, R, ...f, R + l.length / 4, ...r, 0], M * 4), D.set(l, R * 4), R += l.length / 4;
      for (const c of s) {
        const d = (M + 3 + c * w) * 4;
        D.copyWithin(R * 4, d, d + w * 4), R += w;
      }
    }
    return { ...t, [o]: { width: nt, height: p, format: "rgba32f", filter: "nearest", data: D } };
  }
  return { union: u, smoothUnion: v, finish: z };
}
function tt(t, n) {
  if (!t) return;
  const { outerRadius: e, innerRadius: i } = t;
  return {
    outerRadius: e + n,
    innerRadius: i !== void 0 && i >= n ? i - n : void 0
  };
}
const _ = /* @__PURE__ */ new WeakMap();
function bt(t) {
  const n = [t];
  for (; n.length; ) {
    const e = n[n.length - 1];
    if (_.has(e)) {
      n.pop();
      continue;
    }
    const i = C(e), o = i.kind === "union" ? i.items : i.kind === "binary" ? [i.a, i.b] : i.kind === "leaf" || i.kind === "warp" ? [] : [i.child], a = n.length;
    for (const h of o) _.has(h) || n.push(h);
    n.length === a && (_.set(e, Dt(e)), n.pop());
  }
  return _.get(t);
}
function Dt(t) {
  const n = C(t);
  switch (n.kind) {
    case "leaf":
      return tt(n.radii, Math.hypot(...n.position));
    case "material":
    case "optimization":
      return _.get(n.child);
    case "translate":
      return tt(_.get(n.child), Math.hypot(...n.by));
    case "rotate":
      return tt(_.get(n.child), 2 * Math.hypot(...n.pivot));
    case "scale": {
      const e = _.get(n.child);
      return e && tt(
        {
          outerRadius: e.outerRadius * n.factor,
          innerRadius: e.innerRadius === void 0 ? void 0 : e.innerRadius * n.factor
        },
        Math.abs(1 - n.factor) * Math.hypot(...n.pivot)
      );
    }
    case "union": {
      let e = 0, i = -1;
      for (const o of n.items) {
        const a = _.get(o);
        if (!a) return;
        e = Math.max(e, a.outerRadius), i = Math.max(i, a.innerRadius ?? -1);
      }
      return { outerRadius: e, innerRadius: i < 0 ? void 0 : i };
    }
    case "binary": {
      const e = _.get(n.a);
      if (n.op !== "union") return e && { outerRadius: e.outerRadius };
      const i = _.get(n.b);
      if (!e || !i) return;
      const o = Math.max(e.innerRadius ?? -1, i.innerRadius ?? -1);
      return {
        outerRadius: Math.max(e.outerRadius, i.outerRadius) + (n.width ?? 0) / 4,
        innerRadius: o < 0 ? void 0 : o
      };
    }
    case "mirror":
    case "repeat": {
      const e = _.get(n.child);
      if (!e) return;
      const i = n.kind === "mirror" ? 0.5 * n.spacing : n.spacing * Math.max(...n.range.map(Math.abs));
      if (Number.isFinite(i)) return { outerRadius: e.outerRadius + i + 2 * Math.abs(n.offset) };
    }
  }
}
function yt(t, n) {
  var i;
  const e = C(t);
  return (e.kind === "repeat" || e.kind === "mirror") && e.normal.every((o, a) => !o || !n[a]) ? yt(e.child, n) : (i = bt(t)) == null ? void 0 : i.outerRadius;
}
function Ft(t, n) {
  const e = "vec3 axis = " + U(t.normal) + `;
    float d = dot(p, axis) - ` + P(t.offset) + ";", i = P(t.spacing / 2);
  if (t.kind === "mirror")
    return t.clip ? `${e}
    float side = abs(d) - ${i};
    SDF a = ${n}(p + axis * (${P(t.side)} * side - d));
    ${t.spacing ? "a.dist = max(a.dist, -side);" : ""}
    return a;` : `${e}
    SDF a = ${n}(p - axis * ${i});
    SDF b = ${n}(p - axis * (2.0 * d + ${i}));
    return opUnion(a, b);`;
  const [o, a] = t.range, h = P(t.spacing), b = Number.isFinite(o), y = Number.isFinite(a), m = (u) => `float shift = ${h} * float(${u});
        vec3 q = p - axis * shift;
        ${t.mirror ? "if ((" + u + " & 1) != 0) q -= axis * (2.0 * (d - shift));" : ""}
        SDF b = ${n}(q);
        ${t.clip ? "b.dist = max(b.dist, abs(d - shift) - " + i + ");" : ""}`;
  let x = `int lo = ${o}, hi = ${a};`;
  const I = !b || !y;
  if (I) {
    const u = t.clip ? t.spacing / 2 : yt(t.child, t.normal);
    if (u === void 0) throw Error("Open repeat needs a bounded field, clip: true or a finite range");
    const k = u + (t.clip ? 0 : Math.abs(t.offset));
    x = `
#ifdef KEEPS_PIECES
    int group = ++pieceCount;
#endif
    int nearCell = int(floor(d / ${h} + 0.5));
    ${b ? "nearCell = max(nearCell, " + o + ");" : ""}
    ${y ? "nearCell = min(nearCell, " + a + ");" : ""}
    float reach;
    {
        ${m("nearCell")}
        float limit = b.dist;
#ifdef KEEPS_PIECES
        // Inside a solid a non-winning operand can still introduce a contact.
        // The deepest possible negative reading is -extent.
        if (inGlass) limit = max(limit, ${P(k)});
#endif
        reach = max(0.0, limit + ${P(k)}) + 0.0001;
    }
    int lo = int(floor((d - reach) / ${h}));
    int hi = int(ceil((d + reach) / ${h}));
    ${b ? "lo = max(lo, " + o + ");" : ""}
    ${y ? "hi = min(hi, " + a + ");" : ""}`;
  }
  return `${e}
    ${x}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${I ? zt : ""}
        ${m("i")}
        ${I ? Ct : ""}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}
const zt = `
#ifdef KEEPS_PIECES
        pieceCount = group;
#endif`, Ct = `
#ifdef KEEPS_PIECES
        uint key = uint(group) * 2246822519u + uint(i) * 2654435761u + uint(b.piece) * 3266489917u;
        b.piece = int(key | 0x80000000u);
        pieceCount = group;
#endif`, jt = { union: "opUnion", subtract: "opSubtract", intersect: "opIntersection" };
function Qt({ geometry: t, optimizeMap: n = !0, onOptimizationReport: e, ...i }) {
  if ("map" in i) throw Error("sdf.compile takes geometry instead of map");
  const o = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), h = [];
  let b = 0;
  function y({ name: u, source: k, struct: v }) {
    if (o.get(u) !== k) {
      if (o.has(u) || u === "map" || v && a.has(v))
        throw Error("Conflicting GLSL definition: " + u);
      v && a.add(v), o.set(u, k);
    }
  }
  const m = It(i.textures, y, h, i.bounds);
  function x(u, k, v) {
    const z = [];
    function p($, f = "SDF") {
      const r = "pmValue" + b++;
      return z.push(f + " " + r + " = " + $ + ";"), r;
    }
    function D($, f, r) {
      return $.map((l) => typeof l == "number" || Array.isArray(l) ? U(l) : M(l, f, r));
    }
    function R($, f, r) {
      const l = [];
      let s = "";
      for (; ; ) {
        const c = C($);
        if (c.kind === "binary") {
          if (c.op === "union" && c.width) {
            const d = m.smoothUnion($, r);
            if (d) {
              s = p(d + "(" + f + ")");
              break;
            }
          }
          l.push(c), $ = c.a;
        } else if (c.kind === "union") {
          const d = [];
          let g = c, E = C(g.items[0]);
          for (; E.kind === "union"; ) {
            for (let A = g.items.length - 1; A > 0; --A) d.push(g.items[A]);
            g = E, E = C(g.items[0]);
          }
          if (l.push(d.length ? g.items.concat(d.reverse()) : g.items), E.kind !== "binary") break;
          $ = g.items[0];
        } else {
          s = M($, f, r);
          break;
        }
      }
      for (const c of l.reverse())
        if (Array.isArray(c))
          for (let d = s ? 1 : 0; d < c.length; ) {
            const g = m.union(c, d, r);
            if (g)
              s = p(g.name + "(" + f + (s ? ", " + s : "") + ")"), d += g.length;
            else {
              const E = M(c[d++], f, r);
              s ? z.push(s + " = opUnion(" + s + ", " + E + ");") : s = E;
            }
          }
        else {
          const d = M(c.b, f, r), g = jt[c.op] + (c.width ? "Smooth" : ""), E = p(g + "(" + s + ", " + d + (c.width ? ", " + P(c.width) : "") + ")");
          if (c.material !== "surface") {
            const A = Array.isArray(c.material) ? U(c.material) : (c.material === "a" ? s : d) + ".matID";
            z.push(E + ".matID = " + A + ";");
          }
          s = E;
        }
      return s;
    }
    function M($, f, r) {
      const l = [];
      let s = C($);
      for (; "child" in s && s.kind !== "mirror" && s.kind !== "repeat"; ) {
        switch (s.kind) {
          case "optimization":
            r = s.enabled;
            break;
          case "material":
            l.push(".matID = " + U(s.id));
            break;
          case "translate":
            f = p(f + " - " + U(s.by), "vec3");
            break;
          case "rotate":
          case "scale": {
            const d = U(s.pivot), g = "(" + f + " - " + d + ")", E = s.kind === "rotate" ? ct(g, s.angles) : g + " / " + P(s.factor);
            f = p(d + " + " + E, "vec3"), s.kind === "scale" && l.push(".dist *= " + P(s.factor));
            break;
          }
          case "warp": {
            y(s.definition);
            const d = bt(s.child), g = "SDFBounds(" + [!!d, P((d == null ? void 0 : d.outerRadius) ?? 0), (d == null ? void 0 : d.innerRadius) !== void 0, P((d == null ? void 0 : d.innerRadius) ?? 0)].join(", ") + ")", E = p(gt(s.definition, f, D(s.values, f, r), g), "vec4");
            f = E + ".xyz", l.push(".dist *= " + E + ".w");
            break;
          }
        }
        $ = s.child, s = C($);
      }
      let c;
      switch (s.kind) {
        case "leaf": {
          s.definition && y(s.definition);
          const d = s.position.some(Boolean) ? "(" + f + " - " + U(s.position) + ")" : f, g = ct(d, s.rotation);
          c = p(et(s, g, D(s.values, g, r)));
          break;
        }
        case "union":
        case "binary":
          c = R($, f, r);
          break;
        case "mirror":
        case "repeat": {
          const d = "pmChild" + b++, g = "pmPattern" + b++;
          x(s.child, d, r), y({ name: g, source: "SDF " + g + `(vec3 p) {
    ` + Ft(s, d) + `
}` }), c = p(g + "(" + f + ")");
        }
      }
      for (const d of l.reverse()) z.push(c + d + ";");
      return c;
    }
    const w = M(u, "p", v);
    if (z.push("return " + w + ";"), o.has(k)) throw Error("Conflicting GLSL definition: " + k);
    o.set(k, "SDF " + k + `(vec3 p) {
    ` + z.join(`
    `) + `
}`);
  }
  x(t, "map", n);
  const I = m.finish();
  if (I && (i.textures = I), !h.length) {
    const u = C(t);
    h.push({
      geometry: u.kind === "leaf" ? u.name : u.kind,
      instances: u.kind === "union" ? u.items.length : 1,
      method: "Direct",
      reason: n ? "No large compatible bounded run" : "Disabled"
    });
  }
  return e == null || e(h), { ...i, map: [...o.values()].join(`
`) };
}
export {
  Qt as compile,
  At as define,
  Zt as disableMapOptimization,
  Vt as enableMapOptimization,
  Lt as intersect,
  Gt as mirror,
  Nt as repeat,
  Ut as rotate,
  _t as scale,
  qt as shape,
  Wt as smoothIntersect,
  Bt as smoothSubtract,
  Ot as smoothUnion,
  Kt as subtract,
  Pt as translate,
  Tt as union,
  Ht as withMaterial
};
