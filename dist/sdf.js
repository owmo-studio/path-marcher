const rt = /* @__PURE__ */ new WeakMap(), lt = (t) => rt.has(t);
function A(t) {
  const n = rt.get(t);
  if (!n) throw Error("Expected SDF geometry");
  return n;
}
function N(t) {
  "child" in t && A(t.child);
  const n = Object.freeze({});
  return rt.set(n, t), n;
}
const Z = [0, 0, 0];
function z(t, n, e = !1) {
  if (!Number.isFinite(t) || !Number.isFinite(Math.fround(t)) || e && Math.fround(t) <= 0)
    throw Error(n + ": expected a finite " + (e ? "positive " : "") + "float");
  return Math.fround(t);
}
function ot(t, n, e) {
  if (!Array.isArray(t) || t.length !== e) throw Error(n + ": expected vec" + e);
  return Array.from(t, (i) => z(i, n));
}
const G = (t, n) => ot(t, n, 3);
function L(t, { position: n = Z, rotation: e = Z }, i, o, a) {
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
  const n = z(t.outerRadius, "outerRadius", !0);
  if (t.innerRadius === void 0) return { outerRadius: n };
  const e = z(t.innerRadius, "innerRadius");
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
  for (const [m, g] of i)
    if (st(m), ["position", "rotation"].includes(m) || !["float", "vec2", "vec3", "vec4", "SDF"].includes(g))
      throw Error(t + ": invalid parameter " + m);
  const o = t[0].toUpperCase() + t.slice(1) + "Params", a = "struct " + o + " { " + i.map(([m, g]) => g + " " + m + ";").join(" ") + ` };
` + n;
  return { name: t, fields: i, source: a, struct: o };
}
function At(t) {
  const { name: n, glsl: e, params: i, type: o = "sdf" } = t, a = pt(n, e, i);
  function m(b) {
    return a.fields.map(([v, x]) => {
      const D = n + "." + v, u = b[v];
      return x === "SDF" ? (A(u), u) : x === "float" ? z(u, D) : ot(u, D, Number(x[3]));
    });
  }
  if (o === "transform") return (b, v) => N({ kind: "warp", child: b, definition: a, values: m(v) });
  if (o !== "sdf") throw Error("Unknown definition type: " + o);
  const { bounds: g } = t;
  return (b) => {
    const v = m(b), x = typeof g == "function" ? g(b) : g;
    return L(n, b, v, ht(x), a);
  };
}
const B = ({ matID: t = Z }) => G(t, "matID");
function vt(t) {
  const n = z(t.radius, "radius", !0);
  return L("sphere", t, [n, B(t)], { outerRadius: n, innerRadius: n });
}
function kt(t) {
  const n = G(t.halfSize, "halfSize");
  if (Math.min(...n) <= 0) throw Error("halfSize must be positive");
  return L("box", t, [n, B(t)], { outerRadius: Math.hypot(...n), innerRadius: Math.min(...n) });
}
function xt(t) {
  const n = z(t.radius, "radius", !0), e = z(t.halfHeight, "halfHeight", !0);
  return L("cylinder", t, [e, n, B(t)], { outerRadius: Math.hypot(n, e), innerRadius: Math.min(n, e) });
}
function Mt(t) {
  const n = z(t.radius, "radius", !0), e = z(t.tube, "tube", !0);
  return L("torus", t, [n, e, B(t)], { outerRadius: n + e });
}
function wt(t = {}) {
  return L("plane", t, [B(t)]);
}
function $t(t) {
  const n = z(t.halfThickness, "halfThickness", !0), e = Array.from(t.vertices, (a) => ot(a, "vertices", 2));
  if (e.length !== 4) throw Error("quad requires four vertices");
  const i = e.map(([a, m], g) => {
    const [b, v] = e[(g + 1) % 4], [x, D] = e[(g + 2) % 4];
    return Math.sign((b - a) * (D - m) - (v - m) * (x - a));
  });
  if (!i[0] || i.some((a) => a !== i[0])) throw Error("quad requires convex perimeter order");
  const o = Math.max(...e.map((a) => Math.hypot(...a))) + n;
  return L("quad", t, [...e, n, B(t)], { outerRadius: o });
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
function Ut(t, n, { pivot: e = Z } = {}) {
  return N({ kind: "rotate", child: t, angles: G(n, "rotation"), pivot: G(e, "pivot") });
}
function _t(t, n, { pivot: e = Z } = {}) {
  return N({ kind: "scale", child: t, factor: z(n, "scale", !0), pivot: G(e, "pivot") });
}
function mt({ axis: t, offset: n }) {
  if (typeof t == "string") {
    if (!["x", "y", "z"].includes(t)) throw Error("Unknown axis");
    const a = [0, 0, 0];
    return a["xyz".indexOf(t)] = 1, { normal: a, offset: z(n ?? 0, "offset") };
  }
  if (n !== void 0) throw Error("Use axis.point instead of offset with a custom plane");
  const e = G(t.normal, "normal"), i = Math.hypot(...e);
  if (!i) throw Error("Expected nonzero plane normal");
  const o = e.map((a) => a / i);
  return { normal: o, offset: z(G(t.point, "point").reduce((a, m, g) => a + m * o[g], 0), "point") };
}
function Gt(t, n) {
  const { keep: e = "positive", clip: i = !1, spacing: o = 0 } = n;
  if (z(o, "spacing") < 0) throw Error("Negative mirror spacing");
  if (e !== "positive" && e !== "negative") throw Error("Unknown side to keep");
  return N({ kind: "mirror", child: t, ...mt(n), clip: i, spacing: o, side: i && e === "negative" ? -1 : 1 });
}
function Nt(t, n) {
  const { range: e = [-1 / 0, 1 / 0], mirror: i = !1, clip: o = !1 } = n, a = (m) => Number.isInteger(m) && Math.abs(m) < 2 ** 24;
  if (e.length !== 2 || !(a(e[0]) || e[0] === -1 / 0) || !(a(e[1]) || e[1] === 1 / 0) || e[0] > e[1])
    throw Error("Invalid repeat range: expected ordered cell indices");
  return N({
    kind: "repeat",
    child: t,
    ...mt(n),
    mirror: i,
    clip: o,
    range: [...e],
    spacing: z(n.spacing, "spacing", !0)
  });
}
function W(t, n, e, { material: i = "surface" } = {}, o) {
  if (A(n), A(e), Array.isArray(i)) i = G(i, "material");
  else if (!["surface", "a", "b"].includes(i)) throw Error("Expected material: surface, a, b or vec3");
  return N({ kind: "binary", op: t, a: n, b: e, material: i, width: o });
}
function Tt(...t) {
  if (!t.length) throw Error("Empty union");
  const n = t[t.length - 1];
  if (t.length === 3 && !lt(n))
    return W("union", t[0], t[1], n);
  const e = t;
  return e.forEach(A), e.length === 1 ? e[0] : N({ kind: "union", items: e });
}
const Kt = (t, n, e) => W("subtract", t, n, e), Lt = (t, n, e) => W("intersect", t, n, e), Ot = (t, n, e, i) => W("union", t, n, i, z(e, "width", !0)), Bt = (t, n, e, i) => W("subtract", t, n, i, z(e, "width", !0)), Wt = (t, n, e, i) => W("intersect", t, n, i, z(e, "width", !0)), Ht = (t, n) => N({ kind: "material", child: t, id: G(n, "matID") }), Vt = (t) => N({ kind: "optimization", child: t, enabled: !0 }), Zt = (t) => N({ kind: "optimization", child: t, enabled: !1 });
function q(t) {
  const n = String(Math.fround(t));
  return /[e.]/i.test(n) ? n : n + ".0";
}
const P = (t) => typeof t == "number" ? q(t) : "vec" + t.length + "(" + t.map(q).join(", ") + ")";
function ct(t, n) {
  return [..."XYZ"].map((e, i) => n[i] ? "rotate" + e + "(" + q(n[i]) + ") * " : "").join("") + t;
}
function gt(t, n, e, i) {
  const o = t.struct ? ", " + t.struct + "(" + e.join(", ") + ")" : "";
  return t.name + "(" + n + o + (i ? ", " + i : "") + ")";
}
function J(t, n, e) {
  if (t.definition) return gt(t.definition, n, e);
  const [i, o, a, m, g] = e, b = e[e.length - 1];
  let v;
  switch (t.name) {
    case "sphere":
      v = "sdSphere(" + n + ", " + i + ")";
      break;
    case "box":
      v = "sdBox(" + n + ", " + i + ")";
      break;
    case "cylinder":
      v = "sdCappedCylinder(" + n + ", " + i + ", " + o + ")";
      break;
    case "torus":
      v = "sdTorus(" + n + ", " + i + ", " + o + ")";
      break;
    case "plane":
      v = "(" + n + ").y";
      break;
    case "quad":
      v = "udQuad(" + [i, o, a, m].map((x) => "vec3(" + x + ", 0.0)").join(", ") + ", " + n + ", " + g + ")";
      break;
    default:
      throw Error("Unknown shape: " + t.name);
  }
  return "SDF(" + v + ", " + b + ")";
}
function Et(t, n, e) {
  const i = t[0].leaf;
  if (i.definition) return;
  const o = i.values.map((u) => P(u));
  if (t.some(({ leaf: u }) => u.definition || u.name !== i.name || u.values.some((w, k) => P(w) !== o[k]))) return;
  const a = i.position, m = (u) => t[u].leaf.position.map((w, k) => w - a[k]), g = m(1), b = (u) => Math.fround(u) === u;
  if (!g.every(b)) return;
  const v = t.findIndex(({ leaf: u }, w) => u.position.some((k, h) => k !== a[h] + w * g[h])), x = v < 0 ? t.length : v, D = v < 0 ? [0, 0, 0] : m(v);
  if (!(x < 2 || t.length % x || !D.every(b))) {
    for (let u = 0; u < t.length; ++u)
      for (let w = 0; w < 3; ++w) {
        const k = u % x * g[w], h = Math.floor(u / x) * D[w];
        if (!b(k) || !b(h) || !b(a[w] + k) || a[w] + k + h !== t[u].leaf.position[w]) return;
      }
    return `SDF ${n}(vec3 p${e ? ", SDF a" : ""}) {
    ${e ? "" : "SDF a = " + J(i, "(p - " + P(a) + ")", o) + ";"}
    for (int i = ${e ? 0 : 1}; i < ${t.length}; ++i) {
        vec3 center = ${P(a)} + float(i % ${x}) * ${P(g)}
            + float(i / ${x}) * ${P(D)};
        a = opUnion(a, ${J(i, "(p - center)", o)});
    }
    return a;
}`;
  }
}
function St(t, n, e) {
  var p, d;
  const i = [1 / 0, 1 / 0, 1 / 0], o = i.map(() => -1 / 0), m = t.map((s) => s.leaf.radii.outerRadius).sort((s, f) => s - f)[Math.floor(t.length / 2)] * 2;
  for (const { leaf: { position: s, radii: f } } of t) {
    if (!f) return;
    const r = Math.min(m, f.outerRadius);
    for (let c = 0; c < 3; ++c)
      i[c] = Math.min(i[c], s[c] - r), o[c] = Math.max(o[c], s[c] + r);
  }
  const g = Math.max(...o.map((s, f) => s - i[f]));
  for (let s = 0; s < 3; ++s) {
    const f = Math.min(g * 0.25, 1.5 * (o[s] - i[s])), r = ((p = e == null ? void 0 : e.min) == null ? void 0 : p[s]) ?? -1 / 0, c = ((d = e == null ? void 0 : e.max) == null ? void 0 : d[s]) ?? 1 / 0;
    i[s] -= Math.min(f, Math.max(0, i[s] - r) + g * 5e-3), o[s] += Math.min(f, Math.max(0, c - o[s]) + g * 5e-3);
  }
  const b = o.map((s, f) => s - i[f]), v = Math.max(...b);
  if (v > 256 || v < 1e-3 || i.some((s) => Math.abs(s) > 256)) return;
  const x = t.length;
  if (Math.min(...b) < 1e-4) return;
  const D = (s) => b.map((f) => Math.max(1, Math.ceil(s * f / v))), u = Math.min(5e4, Math.floor(15e6 / x));
  let w = Math.min(n ? 16 : 48, Math.max(16, Math.ceil(Math.sqrt(x) * 1.5))), k = D(w);
  for (; k[0] * k[1] * k[2] > u; ) {
    if (--w < 2) return;
    k = D(w);
  }
  const h = k[0] * k[1] * k[2], R = k.map((s, f) => s / b[f]), F = 0.5 * Math.hypot(...R.map((s) => 1 / s)) + 2e-3, M = new Float64Array(x), $ = [], S = [];
  for (let s = 0; s < h; ++s) {
    const f = S.length, r = i[0] + (s % k[0] + 0.5) / R[0], c = i[1] + (Math.floor(s / k[0]) % k[1] + 0.5) / R[1], l = i[2] + (Math.floor(s / (k[0] * k[1])) + 0.5) / R[2];
    let y = 1 / 0, I = 1 / 0, U = 1 / 0;
    for (let C = 0; C < x; ++C) {
      const { leaf: { position: V, radii: E }, width: j } = t[C], K = r - V[0], O = c - V[1], T = l - V[2], tt = Math.sqrt(K * K + O * O + T * T);
      M[C] = tt - E.outerRadius - F;
      const at = E.innerRadius === void 0 ? 1 / 0 : tt + F - E.innerRadius;
      if (n) {
        if (M[C] > I + j) continue;
        at < y - j && (S.length = f), S.push(C);
        const nt = Math.max(0, j - Math.abs(y - M[C]));
        y = Math.min(y, M[C]) - (nt ? nt * nt / (4 * j) : 0);
      }
      U = Math.min(U, tt + F + E.outerRadius), I = Math.min(I, at);
    }
    const H = !n && U < I, Q = H ? Math.fround(U) : I;
    if (!n)
      for (let C = 0; C < x; ++C) M[C] <= Q && S.push(C);
    if (S.length > 6e5 || S.length === f) return;
    $.push(f, S.length - f, H ? Q : 0, Number(H));
  }
  if (!(S.length > h * x * 0.55))
    return { min: i, scale: R, dim: k, cells: $, indices: S };
}
const et = 48, ut = 8, dt = (t) => (t.definition ? "user:" : "") + t.name, Y = 1024, ft = Y * 2048;
function it(t) {
  const n = A(t);
  if (n.kind === "leaf" && n.radii && !n.rotation.some(Boolean) && !n.values.some(lt)) return n;
}
function It(t, n, e, i) {
  let o = "pmRecords";
  for (let h = 1; t && o in t; h++) o = "pmRecords" + h;
  const a = [], m = [];
  let g = 0;
  const b = () => a.length / 4, v = "vec4 pmRead(int i) { return texelFetch(" + o + ", ivec2(i % 1024, i / 1024), 0); }";
  function x(h, R, F, M) {
    const $ = "pmRun" + g, S = !M && Et(h, $, F);
    if (S)
      return n({ name: $, source: S, fields: [] }), e.push({
        geometry: "union #" + ++g + ": " + h[0].leaf.name,
        instances: h.length,
        method: "Direct",
        reason: "Regular array; no data texture needed"
      }), $;
    const p = /* @__PURE__ */ new Map();
    for (const { leaf: E } of h)
      E.definition && n(E.definition), p.set(dt(E), E);
    const d = [...p.values()];
    if (d.length > ut) return;
    const s = d.length > 1, f = Number(s && M), r = Math.ceil(Math.max(...d.map((E) => E.values.flat().length + 4 + f)) / 4);
    if (b() + 3 + r * h.length > ft) return;
    n({ name: "pmRead", source: v, fields: [] });
    const c = b();
    a.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (const { leaf: E, width: j } of h) {
      const K = d.findIndex((T) => T.name === E.name && !!T.definition == !!E.definition), O = a.length + r * 4;
      for (a.push(...E.position, M ? j : K, ...E.values.flat()); a.length < O; ) a.push(0);
      f && (a[O - 1] = K);
    }
    ++g;
    const l = {
      geometry: (M ? "smooth union" : "union") + " #" + g + ": " + d.map((E) => E.name).join(", "),
      instances: h.length,
      method: "Direct",
      reason: R ? "Insufficient separation or index budget" : "Disabled"
    };
    e.push(l), R && m.push({ header: c, stride: r, rows: h, smooth: M, decision: l });
    function y(E) {
      let j = 0;
      const K = () => "v" + Math.floor(j / 4) + "." + "xyzw"[j++ % 4], O = E.values.map((T) => Array.isArray(T) ? "vec" + T.length + "(" + T.map(K).join(",") + ")" : K());
      return J(E, "(p - pos.xyz)", O);
    }
    const I = Array.from({ length: r - 1 }, (E, j) => "vec4 v" + j + " = pmRead(base + " + (j + 1) + ");"), U = M ? "int(v" + (r - 2) + ".w)" : "int(pos.w)", H = d.map((E, j) => (j ? "else " : "") + (j === d.length - 1 ? "" : "if (kind == " + j + ") ") + "b = " + y(E) + ";").join(`
            `), Q = M ? "opUnionSmooth(a, b, pos.w)" : "opUnion(a, b)", C = !M && h.some((E) => E.leaf.radii.innerRadius === void 0), V = `SDF ${$}(vec3 p${F ? ", SDF previous" : ""}) {
    vec4 dims = pmRead(${c});
    vec4 low = pmRead(${c + 1});
    vec3 cell = floor((p - low.xyz) * pmRead(${c + 2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0, ${h.length}, 0, 0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    int start = useGrid ? int(low.w) + int(span.x) * ${r} : ${c + 3};
    SDF a;
    ${C ? "for (int attempt = 0; attempt < 2; ++attempt)" : ""} {
        a = ${F ? "previous" : "SDF(0.0, vec3(0.0))"};
        for (int i = 0; i < int(span.y); ++i) {
            int base = start + i * ${r};
            vec4 pos = pmRead(base);
            ${I.join(`
            `)}
            ${s ? "int kind = " + U + ";" : ""}
            SDF b;
            ${H}
            ${F ? "" : "if (i == 0) a = b; else "}a = ${Q};
        }
        ${C ? `if (span.w == 0.0 || a.dist <= span.z) break;
        start = ${c + 3};
        span = vec4(0, ${h.length}, 0, 0);` : ""}
    }
    return a;
}`;
    return n({ name: $, source: V, fields: [] }), $;
  }
  function D(h, R, F) {
    if (h.length - R < et) return;
    const M = [], $ = /* @__PURE__ */ new Set();
    for (let p = R; p < h.length; ++p) {
      const d = it(h[p]);
      if (!d || $.add(dt(d)).size > ut) break;
      M.push({ leaf: d, width: 0 });
    }
    if (M.length < et) return;
    const S = x(M, F, R > 0, !1);
    if (S) return { name: S, length: M.length };
  }
  const u = /* @__PURE__ */ new WeakSet();
  function w(h, R) {
    if (u.has(h)) return;
    const F = [];
    let M = h;
    const $ = [];
    for (; ; ) {
      const p = A(M);
      if (p.kind !== "binary" || p.op !== "union" || p.material !== "surface" || !p.width) break;
      F.push(M);
      const d = it(p.b);
      if (!d) {
        F.forEach((s) => u.add(s));
        return;
      }
      $.push({ leaf: d, width: p.width }), M = p.a;
    }
    const S = it(M);
    if (!S || $.length + 1 < et) {
      F.forEach((p) => u.add(p));
      return;
    }
    return $.push({ leaf: S, width: 0 }), x($.reverse(), R, !1, !0);
  }
  function k() {
    if (!a.length) return t;
    let h = b();
    const R = [];
    for (const { header: S, stride: p, rows: d, smooth: s, decision: f } of m) {
      const r = St(d, s, i);
      if (!r) continue;
      const c = r.cells.length / 4 + r.indices.length * p;
      if (h + c > ft) {
        f.reason = "Index would exceed texture capacity";
        continue;
      }
      h += c, R.push({ header: S, stride: p, grid: r }), f.method = "Spatial grid", f.reason = "Ordered candidates; exhaustive outside the grid";
    }
    const F = Math.ceil(h / Y), M = new Float32Array(Y * F * 4);
    M.set(a);
    let $ = b();
    for (const { header: S, stride: p, grid: { dim: d, min: s, scale: f, cells: r, indices: c } } of R) {
      M.set([...d, $, ...s, $ + r.length / 4, ...f, 0], S * 4), M.set(r, $ * 4), $ += r.length / 4;
      for (const l of c) {
        const y = (S + 3 + l * p) * 4;
        M.copyWithin($ * 4, y, y + p * 4), $ += p;
      }
    }
    return { ...t, [o]: { width: Y, height: F, format: "rgba32f", filter: "nearest", data: M } };
  }
  return { union: D, smoothUnion: w, finish: k };
}
function X(t, n) {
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
    const i = A(e), o = i.kind === "union" ? i.items : i.kind === "binary" ? [i.a, i.b] : i.kind === "leaf" || i.kind === "warp" ? [] : [i.child], a = n.length;
    for (const m of o) _.has(m) || n.push(m);
    n.length === a && (_.set(e, Dt(e)), n.pop());
  }
  return _.get(t);
}
function Dt(t) {
  const n = A(t);
  switch (n.kind) {
    case "leaf":
      return X(n.radii, Math.hypot(...n.position));
    case "material":
    case "optimization":
      return _.get(n.child);
    case "translate":
      return X(_.get(n.child), Math.hypot(...n.by));
    case "rotate":
      return X(_.get(n.child), 2 * Math.hypot(...n.pivot));
    case "scale": {
      const e = _.get(n.child);
      return e && X(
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
  const e = A(t);
  return (e.kind === "repeat" || e.kind === "mirror") && e.normal.every((o, a) => !o || !n[a]) ? yt(e.child, n) : (i = bt(t)) == null ? void 0 : i.outerRadius;
}
function Ft(t, n) {
  const e = "vec3 axis = " + P(t.normal) + `;
    float d = dot(p, axis) - ` + q(t.offset) + ";", i = q(t.spacing / 2);
  if (t.kind === "mirror")
    return t.clip ? `${e}
    float side = abs(d) - ${i};
    SDF a = ${n}(p + axis * (${q(t.side)} * side - d));
    ${t.spacing ? "a.dist = max(a.dist, -side);" : ""}
    return a;` : `${e}
    SDF a = ${n}(p - axis * ${i});
    SDF b = ${n}(p - axis * (2.0 * d + ${i}));
    return opUnion(a, b);`;
  const [o, a] = t.range, m = q(t.spacing), g = Number.isFinite(o), b = Number.isFinite(a), v = (u) => `float shift = ${m} * float(${u});
        vec3 q = p - axis * shift;
        ${t.mirror ? "if ((" + u + " & 1) != 0) q -= axis * (2.0 * (d - shift));" : ""}
        SDF b = ${n}(q);
        ${t.clip ? "b.dist = max(b.dist, abs(d - shift) - " + i + ");" : ""}`;
  let x = `int lo = ${o}, hi = ${a};`;
  const D = !g || !b;
  if (D) {
    const u = t.clip ? t.spacing / 2 : yt(t.child, t.normal);
    if (u === void 0) throw Error("Open repeat needs a bounded field, clip: true or a finite range");
    const w = u + (t.clip ? 0 : Math.abs(t.offset));
    x = `
#ifdef KEEPS_PIECES
    int group = ++pieceCount;
#endif
    int nearCell = int(floor(d / ${m} + 0.5));
    ${g ? "nearCell = max(nearCell, " + o + ");" : ""}
    ${b ? "nearCell = min(nearCell, " + a + ");" : ""}
    float reach;
    {
        ${v("nearCell")}
        float limit = b.dist;
#ifdef KEEPS_PIECES
        // Inside a solid a non-winning operand can still introduce a contact.
        // The deepest possible negative reading is -extent.
        if (inGlass) limit = max(limit, ${q(w)});
#endif
        reach = max(0.0, limit + ${q(w)}) + 0.0001;
    }
    int lo = int(floor((d - reach) / ${m}));
    int hi = int(ceil((d + reach) / ${m}));
    ${g ? "lo = max(lo, " + o + ");" : ""}
    ${b ? "hi = min(hi, " + a + ");" : ""}`;
  }
  return `${e}
    ${x}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${D ? zt : ""}
        ${v("i")}
        ${D ? Ct : ""}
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
  const o = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), m = [];
  let g = 0;
  function b({ name: u, source: w, struct: k }) {
    if (o.get(u) !== w) {
      if (o.has(u) || u === "map" || k && a.has(k))
        throw Error("Conflicting GLSL definition: " + u);
      k && a.add(k), o.set(u, w);
    }
  }
  const v = It(i.textures, b, m, i.bounds);
  function x(u, w, k) {
    const h = [];
    function R(p, d = "SDF") {
      const s = "pmValue" + g++;
      return h.push(d + " " + s + " = " + p + ";"), s;
    }
    function F(p, d, s) {
      return p.map((f) => typeof f == "number" || Array.isArray(f) ? P(f) : $(f, d, s));
    }
    function M(p, d, s) {
      const f = [];
      let r = "";
      for (; ; ) {
        const c = A(p);
        if (c.kind === "binary") {
          if (c.op === "union" && c.width) {
            const l = v.smoothUnion(p, s);
            if (l) {
              r = R(l + "(" + d + ")");
              break;
            }
          }
          f.push(c), p = c.a;
        } else if (c.kind === "union") {
          const l = [];
          let y = c, I = A(y.items[0]);
          for (; I.kind === "union"; ) {
            for (let U = y.items.length - 1; U > 0; --U) l.push(y.items[U]);
            y = I, I = A(y.items[0]);
          }
          if (f.push(l.length ? y.items.concat(l.reverse()) : y.items), I.kind !== "binary") break;
          p = y.items[0];
        } else {
          r = $(p, d, s);
          break;
        }
      }
      for (const c of f.reverse())
        if (Array.isArray(c))
          for (let l = r ? 1 : 0; l < c.length; ) {
            const y = v.union(c, l, s);
            if (y)
              r = R(y.name + "(" + d + (r ? ", " + r : "") + ")"), l += y.length;
            else {
              const I = $(c[l++], d, s);
              r ? h.push(r + " = opUnion(" + r + ", " + I + ");") : r = I;
            }
          }
        else {
          const l = $(c.b, d, s), y = jt[c.op] + (c.width ? "Smooth" : ""), I = R(y + "(" + r + ", " + l + (c.width ? ", " + q(c.width) : "") + ")");
          if (c.material !== "surface") {
            const U = Array.isArray(c.material) ? P(c.material) : (c.material === "a" ? r : l) + ".matID";
            h.push(I + ".matID = " + U + ";");
          }
          r = I;
        }
      return r;
    }
    function $(p, d, s) {
      const f = [];
      let r = A(p);
      for (; "child" in r && r.kind !== "mirror" && r.kind !== "repeat"; ) {
        switch (r.kind) {
          case "optimization":
            s = r.enabled;
            break;
          case "material":
            f.push(".matID = " + P(r.id));
            break;
          case "translate":
            d = R(d + " - " + P(r.by), "vec3");
            break;
          case "rotate":
          case "scale": {
            const l = P(r.pivot), y = "(" + d + " - " + l + ")", I = r.kind === "rotate" ? ct(y, r.angles) : y + " / " + q(r.factor);
            d = R(l + " + " + I, "vec3"), r.kind === "scale" && f.push(".dist *= " + q(r.factor));
            break;
          }
          case "warp": {
            b(r.definition);
            const l = bt(r.child), y = "SDFBounds(" + [!!l, q((l == null ? void 0 : l.outerRadius) ?? 0), (l == null ? void 0 : l.innerRadius) !== void 0, q((l == null ? void 0 : l.innerRadius) ?? 0)].join(", ") + ")", I = R(gt(r.definition, d, F(r.values, d, s), y), "vec4");
            d = I + ".xyz", f.push(".dist *= " + I + ".w");
            break;
          }
        }
        p = r.child, r = A(p);
      }
      let c;
      switch (r.kind) {
        case "leaf": {
          r.definition && b(r.definition);
          const l = r.position.some(Boolean) ? "(" + d + " - " + P(r.position) + ")" : d, y = ct(l, r.rotation);
          c = R(J(r, y, F(r.values, y, s)));
          break;
        }
        case "union":
        case "binary":
          c = M(p, d, s);
          break;
        case "mirror":
        case "repeat": {
          const l = "pmChild" + g++, y = "pmPattern" + g++;
          x(r.child, l, s), b({ name: y, source: "SDF " + y + `(vec3 p) {
    ` + Ft(r, l) + `
}` }), c = R(y + "(" + d + ")");
        }
      }
      for (const l of f.reverse()) h.push(c + l + ";");
      return c;
    }
    const S = $(u, "p", k);
    if (h.push("return " + S + ";"), o.has(w)) throw Error("Conflicting GLSL definition: " + w);
    o.set(w, "SDF " + w + `(vec3 p) {
    ` + h.join(`
    `) + `
}`);
  }
  x(t, "map", n);
  const D = v.finish();
  if (D && (i.textures = D), !m.length) {
    const u = A(t);
    m.push({
      geometry: u.kind === "leaf" ? u.name : u.kind,
      instances: u.kind === "union" ? u.items.length : 1,
      method: "Direct",
      reason: n ? "No large compatible bounded run" : "Disabled"
    });
  }
  return e == null || e(m), { ...i, map: [...o.values()].join(`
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
