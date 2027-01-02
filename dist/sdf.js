const ot = /* @__PURE__ */ new WeakMap(), lt = (t) => ot.has(t);
function C(t) {
  const n = ot.get(t);
  if (!n) throw Error("Expected SDF geometry");
  return n;
}
function B(t) {
  "child" in t && C(t.child);
  const n = Object.freeze({});
  return ot.set(n, t), n;
}
const Y = [0, 0, 0];
function P(t, n, e = !1) {
  if (!Number.isFinite(t) || !Number.isFinite(Math.fround(t)) || e && Math.fround(t) <= 0)
    throw Error(n + ": expected a finite " + (e ? "positive " : "") + "float");
  return Math.fround(t);
}
function at(t, n, e) {
  if (!Array.isArray(t) || t.length !== e) throw Error(n + ": expected vec" + e);
  return Array.from(t, (i) => P(i, n));
}
const N = (t, n) => at(t, n, 3);
function T(t, { position: n = Y, rotation: e = Y }, i, s, r) {
  return B({
    kind: "leaf",
    name: t,
    values: i,
    radii: s,
    definition: r,
    position: N(n, "position"),
    rotation: N(e, "rotation")
  });
}
function ht(t) {
  if (!t) return;
  const n = P(t.outerRadius, "outerRadius", !0);
  if (t.innerRadius === void 0) return { outerRadius: n };
  const e = P(t.innerRadius, "innerRadius");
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
  for (const [u, f] of i)
    if (st(u), ["position", "rotation"].includes(u) || !["float", "vec2", "vec3", "vec4", "SDF"].includes(f))
      throw Error(t + ": invalid parameter " + u);
  const s = t[0].toUpperCase() + t.slice(1) + "Params", r = "struct " + s + " { " + i.map(([u, f]) => f + " " + u + ";").join(" ") + ` };
` + n;
  return { name: t, fields: i, source: r, struct: s };
}
function At(t) {
  const { name: n, glsl: e, params: i, type: s = "sdf" } = t, r = pt(n, e, i);
  function u(g) {
    return r.fields.map(([y, k]) => {
      const z = n + "." + y, c = g[y];
      return k === "SDF" ? (C(c), c) : k === "float" ? P(c, z) : at(c, z, Number(k[3]));
    });
  }
  if (s === "transform") return (g, y) => B({ kind: "warp", child: g, definition: r, values: u(y) });
  if (s !== "sdf") throw Error("Unknown definition type: " + s);
  const { bounds: f } = t;
  return (g) => {
    const y = u(g), k = typeof f == "function" ? f(g) : f;
    return T(n, g, y, ht(k), r);
  };
}
const Z = ({ matID: t = Y }) => N(t, "matID");
function vt(t) {
  const n = P(t.radius, "radius", !0);
  return T("sphere", t, [n, Z(t)], { outerRadius: n, innerRadius: n });
}
function xt(t) {
  const n = N(t.halfSize, "halfSize");
  if (Math.min(...n) <= 0) throw Error("halfSize must be positive");
  return T("box", t, [n, Z(t)], { outerRadius: Math.hypot(...n), innerRadius: Math.min(...n) });
}
function kt(t) {
  const n = P(t.radius, "radius", !0), e = P(t.halfHeight, "halfHeight", !0);
  return T("cylinder", t, [e, n, Z(t)], { outerRadius: Math.hypot(n, e), innerRadius: Math.min(n, e) });
}
function Mt(t) {
  const n = P(t.radius, "radius", !0), e = P(t.tube, "tube", !0);
  return T("torus", t, [n, e, Z(t)], { outerRadius: n + e });
}
function wt(t = {}) {
  return T("plane", t, [Z(t)]);
}
function $t(t) {
  const n = P(t.halfThickness, "halfThickness", !0), e = Array.from(t.vertices, (r) => at(r, "vertices", 2));
  if (e.length !== 4) throw Error("quad requires four vertices");
  const i = e.map(([r, u], f) => {
    const [g, y] = e[(f + 1) % 4], [k, z] = e[(f + 2) % 4];
    return Math.sign((g - r) * (z - u) - (y - u) * (k - r));
  });
  if (!i[0] || i.some((r) => r !== i[0])) throw Error("quad requires convex perimeter order");
  const s = Math.max(...e.map((r) => Math.hypot(...r))) + n;
  return T("quad", t, [...e, n, Z(t)], { outerRadius: s });
}
function Rt(t) {
  return T(t.name, t, [], ht(t.bounds), pt(t.name, t.glsl, {}));
}
const qt = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  box: xt,
  custom: Rt,
  cylinder: kt,
  plane: wt,
  quad: $t,
  sphere: vt,
  torus: Mt
}, Symbol.toStringTag, { value: "Module" }));
function Ut(t, n) {
  return B({ kind: "translate", child: t, by: N(n, "translation") });
}
function _t(t, n, { pivot: e = Y } = {}) {
  return B({ kind: "rotate", child: t, angles: N(n, "rotation"), pivot: N(e, "pivot") });
}
function Gt(t, n, { pivot: e = Y } = {}) {
  return B({ kind: "scale", child: t, factor: P(n, "scale", !0), pivot: N(e, "pivot") });
}
function mt({ axis: t, offset: n }) {
  if (typeof t == "string") {
    if (!["x", "y", "z"].includes(t)) throw Error("Unknown axis");
    const r = [0, 0, 0];
    return r["xyz".indexOf(t)] = 1, { normal: r, offset: P(n ?? 0, "offset") };
  }
  if (n !== void 0) throw Error("Use axis.point instead of offset with a custom plane");
  const e = N(t.normal, "normal"), i = Math.hypot(...e);
  if (!i) throw Error("Expected nonzero plane normal");
  const s = e.map((r) => r / i);
  return { normal: s, offset: P(N(t.point, "point").reduce((r, u, f) => r + u * s[f], 0), "point") };
}
function Nt(t, n) {
  const { keep: e = "positive", clip: i = !1, spacing: s = 0 } = n;
  if (P(s, "spacing") < 0) throw Error("Negative mirror spacing");
  if (e !== "positive" && e !== "negative") throw Error("Unknown side to keep");
  return B({ kind: "mirror", child: t, ...mt(n), clip: i, spacing: s, side: i && e === "negative" ? -1 : 1 });
}
function Bt(t, n) {
  const { range: e = [-1 / 0, 1 / 0], mirror: i = !1, clip: s = !1 } = n, r = (u) => Number.isInteger(u) && Math.abs(u) < 2 ** 24;
  if (e.length !== 2 || !(r(e[0]) || e[0] === -1 / 0) || !(r(e[1]) || e[1] === 1 / 0) || e[0] > e[1])
    throw Error("Invalid repeat range: expected ordered cell indices");
  return B({
    kind: "repeat",
    child: t,
    ...mt(n),
    mirror: i,
    clip: s,
    range: [...e],
    spacing: P(n.spacing, "spacing", !0)
  });
}
function Q(t, n, e, { material: i = "surface" } = {}, s) {
  if (C(n), C(e), Array.isArray(i)) i = N(i, "material");
  else if (!["surface", "a", "b"].includes(i)) throw Error("Expected material: surface, a, b or vec3");
  return B({ kind: "binary", op: t, a: n, b: e, material: i, width: s });
}
function Kt(...t) {
  if (!t.length) throw Error("Empty union");
  const n = t[t.length - 1];
  if (t.length === 3 && !lt(n))
    return Q("union", t[0], t[1], n);
  const e = t;
  return e.forEach(C), e.length === 1 ? e[0] : B({ kind: "union", items: e });
}
const Ot = (t, n, e) => Q("subtract", t, n, e), Tt = (t, n, e) => Q("intersect", t, n, e), Lt = (t, n, e, i) => Q("union", t, n, i, P(e, "width", !0)), Wt = (t, n, e, i) => Q("subtract", t, n, i, P(e, "width", !0)), Ht = (t, n, e, i) => Q("intersect", t, n, i, P(e, "width", !0)), Vt = (t, n) => B({ kind: "material", child: t, id: N(n, "matID") }), Zt = (t) => B({ kind: "optimization", child: t, enabled: !0 }), Qt = (t) => B({ kind: "optimization", child: t, enabled: !1 });
function _(t) {
  const n = String(Math.fround(t));
  return /[e.]/i.test(n) ? n : n + ".0";
}
const q = (t) => typeof t == "number" ? _(t) : "vec" + t.length + "(" + t.map(_).join(", ") + ")";
function ct(t, n) {
  return [..."XYZ"].map((e, i) => n[i] ? "rotate" + e + "(" + _(n[i]) + ") * " : "").join("") + t;
}
function gt(t, n, e, i) {
  const s = t.struct ? ", " + t.struct + "(" + e.join(", ") + ")" : "";
  return t.name + "(" + n + s + (i ? ", " + i : "") + ")";
}
function et(t, n, e) {
  if (t.definition) return gt(t.definition, n, e);
  const [i, s, r, u, f] = e, g = e[e.length - 1];
  let y;
  switch (t.name) {
    case "sphere":
      y = "sdSphere(" + n + ", " + i + ")";
      break;
    case "box":
      y = "sdBox(" + n + ", " + i + ")";
      break;
    case "cylinder":
      y = "sdCappedCylinder(" + n + ", " + i + ", " + s + ")";
      break;
    case "torus":
      y = "sdTorus(" + n + ", " + i + ", " + s + ")";
      break;
    case "plane":
      y = "(" + n + ").y";
      break;
    case "quad":
      y = "udQuad(" + [i, s, r, u].map((k) => "vec3(" + k + ", 0.0)").join(", ") + ", " + n + ", " + f + ")";
      break;
    default:
      throw Error("Unknown shape: " + t.name);
  }
  return "SDF(" + y + ", " + g + ")";
}
function Et(t, n, e) {
  const i = t[0].leaf;
  if (i.definition) return;
  const s = i.values.map((c) => q(c));
  if (t.some(({ leaf: c }) => c.definition || c.name !== i.name || c.values.some((M, v) => q(M) !== s[v]))) return;
  const r = i.position, u = (c) => t[c].leaf.position.map((M, v) => M - r[v]), f = u(1), g = (c) => Math.fround(c) === c;
  if (!f.every(g)) return;
  const y = t.findIndex(({ leaf: c }, M) => c.position.some((v, p) => v !== r[p] + M * f[p])), k = y < 0 ? t.length : y, z = y < 0 ? [0, 0, 0] : u(y);
  if (!(k < 2 || t.length % k || !z.every(g))) {
    for (let c = 0; c < t.length; ++c)
      for (let M = 0; M < 3; ++M) {
        const v = c % k * f[M], p = Math.floor(c / k) * z[M];
        if (!g(v) || !g(p) || !g(r[M] + v) || r[M] + v + p !== t[c].leaf.position[M]) return;
      }
    return `SDF ${n}(vec3 p${e ? ", SDF a" : ""}) {
    ${e ? "" : "SDF a = " + et(i, "(p - " + q(r) + ")", s) + ";"}
    for (int i = ${e ? 0 : 1}; i < ${t.length}; ++i) {
        vec3 center = ${q(r)} + float(i % ${k}) * ${q(f)}
            + float(i / ${k}) * ${q(z)};
        a = opUnion(a, ${et(i, "(p - center)", s)});
    }
    return a;
}`;
  }
}
function St(t, n, e) {
  var x, l;
  const i = [1 / 0, 1 / 0, 1 / 0], s = i.map(() => -1 / 0), u = t.map((a) => a.leaf.radii.outerRadius).sort((a, m) => a - m)[Math.floor(t.length / 2)] * 2;
  for (const { leaf: { position: a, radii: m } } of t) {
    if (!m) return;
    const E = Math.min(u, m.outerRadius);
    for (let o = 0; o < 3; ++o)
      i[o] = Math.min(i[o], a[o] - E), s[o] = Math.max(s[o], a[o] + E);
  }
  const f = Math.max(...s.map((a, m) => a - i[m]));
  for (let a = 0; a < 3; ++a) {
    const m = Math.min(f * 0.25, 1.5 * (s[a] - i[a])), E = ((x = e == null ? void 0 : e.min) == null ? void 0 : x[a]) ?? -1 / 0, o = ((l = e == null ? void 0 : e.max) == null ? void 0 : l[a]) ?? 1 / 0;
    i[a] -= Math.min(m, Math.max(0, i[a] - E) + f * 5e-3), s[a] += Math.min(m, Math.max(0, o - s[a]) + f * 5e-3);
  }
  const g = s.map((a, m) => a - i[m]), y = Math.max(...g);
  if (y > 256 || y < 1e-3 || i.some((a) => Math.abs(a) > 256)) return;
  const k = t.length;
  if (Math.min(...g) < 1e-4) return;
  const z = (a) => g.map((m) => Math.max(1, Math.ceil(a * m / y))), c = Math.min(5e4, Math.floor(15e6 / k));
  let M = Math.min(n ? 16 : 48, Math.max(16, Math.ceil(Math.sqrt(k) * 1.5))), v = z(M);
  for (; v[0] * v[1] * v[2] > c; ) {
    if (--M < 2) return;
    v = z(M);
  }
  const p = v[0] * v[1] * v[2], S = v.map((a, m) => a / g[m]), F = 0.5 * Math.hypot(...S.map((a) => 1 / a)) + 2e-3, w = new Float64Array(k), $ = [], R = [];
  for (let a = 0; a < p; ++a) {
    const m = R.length, E = i[0] + (a % v[0] + 0.5) / S[0], o = i[1] + (Math.floor(a / v[0]) % v[1] + 0.5) / S[1], h = i[2] + (Math.floor(a / (v[0] * v[1])) + 0.5) / S[2];
    let d = 1 / 0, b = 1 / 0, I = 1 / 0;
    for (let A = 0; A < k; ++A) {
      const { leaf: { position: X, radii: V }, width: L } = t[A], J = E - X[0], D = o - X[1], U = h - X[2], O = Math.sqrt(J * J + D * D + U * U);
      w[A] = O - V.outerRadius - F;
      const W = V.innerRadius === void 0 ? 1 / 0 : O + F - V.innerRadius;
      if (n) {
        if (w[A] > b + L) continue;
        W < d - L && (R.length = m), R.push(A);
        const K = Math.max(0, L - Math.abs(d - w[A]));
        d = Math.min(d, w[A]) - (K ? K * K / (4 * L) : 0);
      }
      I = Math.min(I, O + F + V.outerRadius), b = Math.min(b, W);
    }
    const j = !n && I < b, H = j ? Math.fround(I) : b;
    if (!n)
      for (let A = 0; A < k; ++A) w[A] <= H && R.push(A);
    if (R.length > 6e5 || R.length === m) return;
    $.push(m, R.length - m, j ? H : 0, Number(j));
  }
  if (!(R.length > p * k * 0.55))
    return { min: i, scale: S, dim: v, cells: $, indices: R };
}
const it = 48, ut = 8, dt = (t) => (t.definition ? "user:" : "") + t.name, nt = 1024, ft = nt * 2048;
function rt(t) {
  const n = C(t);
  if (n.kind === "leaf" && n.radii && !n.rotation.some(Boolean) && !n.values.some(lt)) return n;
}
function It(t) {
  const n = [1 / 0, 1 / 0, 1 / 0], e = n.map(() => -1 / 0);
  for (const { leaf: r } of t) {
    if (r.definition) return;
    const u = r.radii.outerRadius;
    for (let f = 0; f < 3; ++f)
      n[f] = Math.min(n[f], r.position[f] - u), e[f] = Math.max(e[f], r.position[f] + u);
  }
  const i = n.map((r, u) => (r + e[u]) / 2), s = n.map((r, u) => (e[u] - r) / 2 + 1e-5 * Math.max(1, Math.abs(r), Math.abs(e[u])));
  if ([...i, ...s].every((r) => Number.isFinite(Math.fround(r))))
    return "sdBox(p - " + q(i) + ", " + q(s) + ")";
}
function Dt(t, n, e, i) {
  let s = "pmRecords";
  for (let p = 1; t && s in t; p++) s = "pmRecords" + p;
  const r = [], u = [];
  let f = 0;
  const g = () => r.length / 4, y = "vec4 pmRead(int i) { return texelFetch(" + s + ", ivec2(i % 1024, i / 1024), 0); }";
  function k(p, S, F, w, $ = !1) {
    const R = "pmRun" + f, x = !w && Et(p, R, F);
    if (x)
      return n({ name: R, source: x, fields: [] }), e.push({
        geometry: "union #" + ++f + ": " + p[0].leaf.name,
        instances: p.length,
        method: "Direct",
        reason: "Regular array; no data texture needed"
      }), { name: R, takesPrevious: F };
    const l = /* @__PURE__ */ new Map();
    for (const { leaf: D } of p)
      D.definition && n(D.definition), l.set(dt(D), D);
    const a = [...l.values()];
    if (a.length > ut) return;
    const m = a.length > 1, E = Number(m && w), o = Math.ceil(Math.max(...a.map((D) => D.values.flat().length + 4 + E)) / 4);
    if (g() + 3 + o * p.length > ft) return;
    n({ name: "pmRead", source: y, fields: [] });
    const h = g();
    r.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (const { leaf: D, width: U } of p) {
      const O = a.findIndex((K) => K.name === D.name && !!K.definition == !!D.definition), W = r.length + o * 4;
      for (r.push(...D.position, w ? U : O, ...D.values.flat()); r.length < W; ) r.push(0);
      E && (r[W - 1] = O);
    }
    ++f;
    const d = {
      geometry: (w ? "smooth union" : "union") + " #" + f + ": " + a.map((D) => D.name).join(", "),
      instances: p.length,
      method: "Direct",
      reason: S ? "Insufficient separation or index budget" : "Disabled"
    };
    e.push(d);
    const b = !w && (F || $) ? It(p) : void 0, I = F || !!b;
    S && u.push({ header: h, stride: o, rows: p, smooth: w, guarded: !!b, decision: d });
    function j(D) {
      let U = 0;
      const O = () => "v" + Math.floor(U / 4) + "." + "xyzw"[U++ % 4], W = D.values.map((K) => Array.isArray(K) ? "vec" + K.length + "(" + K.map(O).join(",") + ")" : O());
      return et(D, "(p - pos.xyz)", W);
    }
    const H = Array.from({ length: o - 1 }, (D, U) => "vec4 v" + U + " = pmRead(base + " + (U + 1) + ");"), A = w ? "int(v" + (o - 2) + ".w)" : "int(pos.w)", X = a.map((D, U) => (U ? "else " : "") + (U === a.length - 1 ? "" : "if (kind == " + U + ") ") + "b = " + j(D) + ";").join(`
            `), V = w ? `if (i == 0 || a.dist - b.dist >= pos.w) a = SDF(b.dist, b.matID);
            else if (b.dist - a.dist < pos.w) a = opUnionSmooth(a, b, pos.w);` : (F ? "" : "if (i == 0) a = b; else ") + "a = opUnion(a, b);", L = !w && p.some((D) => D.leaf.radii.innerRadius === void 0), J = `SDF ${R}(vec3 p${I ? ", SDF previous" : ""}) {
    vec4 dims = pmRead(${h});${b ? `
#ifndef KEEPS_PIECES
    float lower = ${b};
    if (dims.x > 0.0 && lower > previous.dist + 0.001 + 1e-5 * abs(lower)) return previous;
#endif` : ""}
    vec4 low = pmRead(${h + 1});
    vec3 cell = floor((p - low.xyz) * pmRead(${h + 2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0, ${p.length}, 0, 0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    int start = useGrid ? int(low.w) + int(span.x) * ${o} : ${h + 3};
    SDF a;
    ${L ? "for (int attempt = 0; attempt < 2; ++attempt)" : ""} {
        a = ${F ? "previous" : "SDF(0.0, vec3(0.0))"};
        for (int i = 0; i < int(span.y); ++i) {
            int base = start + i * ${o};
            vec4 pos = pmRead(base);
            ${H.join(`
            `)}
            ${m ? "int kind = " + A + ";" : ""}
            SDF b;
            ${X}
            ${V}
        }
        ${L ? `if (span.w == 0.0 || a.dist <= span.z) break;
        start = ${h + 3};
        span = vec4(0, ${p.length}, 0, 0);` : ""}
    }
    return a;
}`;
    return n({ name: R, source: J, fields: [] }), { name: R, takesPrevious: I };
  }
  function z(p, S, F, w) {
    if (p.length - S < it) return;
    const $ = [], R = /* @__PURE__ */ new Set();
    for (let l = S; l < p.length; ++l) {
      const a = rt(p[l]);
      if (!a || R.add(dt(a)).size > ut) break;
      $.push({ leaf: a, width: 0 });
    }
    if ($.length < it) return;
    const x = k($, F, S > 0, !1, w && $.length === p.length);
    if (x) return { ...x, length: $.length };
  }
  const c = /* @__PURE__ */ new WeakSet();
  function M(p, S) {
    var x;
    if (c.has(p)) return;
    const F = [];
    let w = p;
    const $ = [];
    for (; ; ) {
      const l = C(w);
      if (l.kind !== "binary" || l.op !== "union" || l.material !== "surface" || !l.width) break;
      F.push(w);
      const a = rt(l.b);
      if (!a) {
        F.forEach((m) => c.add(m));
        return;
      }
      $.push({ leaf: a, width: l.width }), w = l.a;
    }
    const R = rt(w);
    if (!R || $.length + 1 < it) {
      F.forEach((l) => c.add(l));
      return;
    }
    return $.push({ leaf: R, width: 0 }), (x = k($.reverse(), S, !1, !0)) == null ? void 0 : x.name;
  }
  function v() {
    if (!r.length) return t;
    let p = g();
    const S = [];
    for (const { header: R, stride: x, rows: l, smooth: a, guarded: m, decision: E } of u) {
      const o = St(l, a, i);
      if (!o) continue;
      const h = o.cells.length / 4 + o.indices.length * x;
      if (p + h > ft) {
        E.reason = "Index would exceed texture capacity";
        continue;
      }
      p += h, S.push({ header: R, stride: x, grid: o }), E.method = "Spatial grid", E.reason = m ? "Ordered candidates; enclosing box can reject the whole group" : "Ordered candidates; exhaustive outside the grid";
    }
    const F = Math.ceil(p / nt), w = new Float32Array(nt * F * 4);
    w.set(r);
    let $ = g();
    for (const { header: R, stride: x, grid: { dim: l, min: a, scale: m, cells: E, indices: o } } of S) {
      w.set([...l, $, ...a, $ + E.length / 4, ...m, 0], R * 4), w.set(E, $ * 4), $ += E.length / 4;
      for (const h of o) {
        const d = (R + 3 + h * x) * 4;
        w.copyWithin($ * 4, d, d + x * 4), $ += x;
      }
    }
    return { ...t, [s]: { width: nt, height: F, format: "rgba32f", filter: "nearest", data: w } };
  }
  return { union: z, smoothUnion: M, finish: v };
}
function tt(t, n) {
  if (!t) return;
  const { outerRadius: e, innerRadius: i } = t;
  return {
    outerRadius: e + n,
    innerRadius: i !== void 0 && i >= n ? i - n : void 0
  };
}
const G = /* @__PURE__ */ new WeakMap();
function bt(t) {
  const n = [t];
  for (; n.length; ) {
    const e = n[n.length - 1];
    if (G.has(e)) {
      n.pop();
      continue;
    }
    const i = C(e), s = i.kind === "union" ? i.items : i.kind === "binary" ? [i.a, i.b] : i.kind === "leaf" || i.kind === "warp" ? [] : [i.child], r = n.length;
    for (const u of s) G.has(u) || n.push(u);
    n.length === r && (G.set(e, Ft(e)), n.pop());
  }
  return G.get(t);
}
function Ft(t) {
  const n = C(t);
  switch (n.kind) {
    case "leaf":
      return tt(n.radii, Math.hypot(...n.position));
    case "material":
    case "optimization":
      return G.get(n.child);
    case "translate":
      return tt(G.get(n.child), Math.hypot(...n.by));
    case "rotate":
      return tt(G.get(n.child), 2 * Math.hypot(...n.pivot));
    case "scale": {
      const e = G.get(n.child);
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
      for (const s of n.items) {
        const r = G.get(s);
        if (!r) return;
        e = Math.max(e, r.outerRadius), i = Math.max(i, r.innerRadius ?? -1);
      }
      return { outerRadius: e, innerRadius: i < 0 ? void 0 : i };
    }
    case "binary": {
      const e = G.get(n.a);
      if (n.op !== "union") return e && { outerRadius: e.outerRadius };
      const i = G.get(n.b);
      if (!e || !i) return;
      const s = Math.max(e.innerRadius ?? -1, i.innerRadius ?? -1);
      return {
        outerRadius: Math.max(e.outerRadius, i.outerRadius) + (n.width ?? 0) / 4,
        innerRadius: s < 0 ? void 0 : s
      };
    }
    case "mirror":
    case "repeat": {
      const e = G.get(n.child);
      if (!e) return;
      const i = n.kind === "mirror" ? 0.5 * n.spacing : n.spacing * Math.max(...n.range.map(Math.abs));
      if (Number.isFinite(i)) return { outerRadius: e.outerRadius + i + 2 * Math.abs(n.offset) };
    }
  }
}
function yt(t, n) {
  var i;
  const e = C(t);
  return (e.kind === "repeat" || e.kind === "mirror") && e.normal.every((s, r) => !s || !n[r]) ? yt(e.child, n) : (i = bt(t)) == null ? void 0 : i.outerRadius;
}
function zt(t, n) {
  const e = "vec3 axis = " + q(t.normal) + `;
    float d = dot(p, axis) - ` + _(t.offset) + ";", i = _(t.spacing / 2);
  if (t.kind === "mirror")
    return t.clip ? `${e}
    float side = abs(d) - ${i};
    SDF a = ${n}(p + axis * (${_(t.side)} * side - d));
    ${t.spacing ? "a.dist = max(a.dist, -side);" : ""}
    return a;` : `${e}
    SDF a = ${n}(p - axis * ${i});
    SDF b = ${n}(p - axis * (2.0 * d + ${i}));
    return opUnion(a, b);`;
  const [s, r] = t.range, u = _(t.spacing), f = Number.isFinite(s), g = Number.isFinite(r), y = (c) => `float shift = ${u} * float(${c});
        vec3 q = p - axis * shift;
        ${t.mirror ? "if ((" + c + " & 1) != 0) q -= axis * (2.0 * (d - shift));" : ""}
        SDF b = ${n}(q);
        ${t.clip ? "b.dist = max(b.dist, abs(d - shift) - " + i + ");" : ""}`;
  let k = `int lo = ${s}, hi = ${r};`;
  const z = !f || !g;
  if (z) {
    const c = t.clip ? t.spacing / 2 : yt(t.child, t.normal);
    if (c === void 0) throw Error("Open repeat needs a bounded field, clip: true or a finite range");
    const M = c + (t.clip ? 0 : Math.abs(t.offset));
    k = `
#ifdef KEEPS_PIECES
    int group = ++pieceCount;
#endif
    int nearCell = int(floor(d / ${u} + 0.5));
    ${f ? "nearCell = max(nearCell, " + s + ");" : ""}
    ${g ? "nearCell = min(nearCell, " + r + ");" : ""}
    float reach;
    {
        ${y("nearCell")}
        float limit = b.dist;
#ifdef KEEPS_PIECES
        // Inside a solid a non-winning operand can still introduce a contact.
        // The deepest possible negative reading is -extent.
        if (inGlass) limit = max(limit, ${_(M)});
#endif
        reach = max(0.0, limit + ${_(M)}) + 0.0001;
    }
    int lo = int(floor((d - reach) / ${u}));
    int hi = int(ceil((d + reach) / ${u}));
    ${f ? "lo = max(lo, " + s + ");" : ""}
    ${g ? "hi = min(hi, " + r + ");" : ""}`;
  }
  return `${e}
    ${k}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${z ? Pt : ""}
        ${y("i")}
        ${z ? Ct : ""}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}
const Pt = `
#ifdef KEEPS_PIECES
        pieceCount = group;
#endif`, Ct = `
#ifdef KEEPS_PIECES
        uint key = uint(group) * 2246822519u + uint(i) * 2654435761u + uint(b.piece) * 3266489917u;
        b.piece = int(key | 0x80000000u);
        pieceCount = group;
#endif`, jt = { union: "opUnion", subtract: "opSubtract", intersect: "opIntersection" };
function Xt({ geometry: t, optimizeMap: n = !0, onOptimizationReport: e, ...i }) {
  if ("map" in i) throw Error("sdf.compile takes geometry instead of map");
  const s = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Set(), u = [];
  let f = 0;
  function g({ name: c, source: M, struct: v }) {
    if (s.get(c) !== M) {
      if (s.has(c) || c === "map" || v && r.has(v))
        throw Error("Conflicting GLSL definition: " + c);
      v && r.add(v), s.set(c, M);
    }
  }
  const y = Dt(i.textures, g, u, i.bounds);
  function k(c, M, v) {
    const p = [];
    function S(x, l = "SDF") {
      const a = "pmValue" + f++;
      return p.push(l + " " + a + " = " + x + ";"), a;
    }
    function F(x, l, a) {
      return x.map((m) => typeof m == "number" || Array.isArray(m) ? q(m) : $(m, l, a));
    }
    function w(x, l, a, m) {
      const E = [];
      let o = "";
      for (; ; ) {
        const h = C(x);
        if (h.kind === "binary") {
          if (h.op === "union" && h.width) {
            const d = y.smoothUnion(x, a);
            if (d) {
              o = S(d + "(" + l + ")");
              break;
            }
          }
          E.push(h), x = h.a;
        } else if (h.kind === "union") {
          const d = [];
          let b = h, I = C(b.items[0]);
          for (; I.kind === "union"; ) {
            for (let j = b.items.length - 1; j > 0; --j) d.push(b.items[j]);
            b = I, I = C(b.items[0]);
          }
          if (E.push(d.length ? b.items.concat(d.reverse()) : b.items), I.kind !== "binary") break;
          x = b.items[0];
        } else {
          o = $(x, l, a);
          break;
        }
      }
      for (const h of E.reverse())
        if (Array.isArray(h))
          for (let d = o ? 1 : 0; d < h.length; ) {
            const b = !!m && E.length === 1 && d === 0, I = y.union(h, d, a, b);
            if (I)
              o = S(I.name + "(" + l + (I.takesPrevious ? ", " + (o || m) : "") + ")"), d += I.length;
            else {
              const j = $(h[d++], l, a, o);
              o ? p.push(o + " = opUnion(" + o + ", " + j + ");") : o = j;
            }
          }
        else {
          const d = h.op === "union" && !h.width && h.material !== "b", b = $(h.b, l, a, d ? o : ""), I = jt[h.op] + (h.width ? "Smooth" : ""), j = S(I + "(" + o + ", " + b + (h.width ? ", " + _(h.width) : "") + ")");
          if (h.material !== "surface") {
            const H = Array.isArray(h.material) ? q(h.material) : (h.material === "a" ? o : b) + ".matID";
            p.push(j + ".matID = " + H + ";");
          }
          o = j;
        }
      return o;
    }
    function $(x, l, a, m = "") {
      const E = [];
      let o = C(x);
      for (; "child" in o && o.kind !== "mirror" && o.kind !== "repeat"; ) {
        switch (o.kind !== "optimization" && (m = ""), o.kind) {
          case "optimization":
            a = o.enabled;
            break;
          case "material":
            E.push(".matID = " + q(o.id));
            break;
          case "translate":
            l = S(l + " - " + q(o.by), "vec3");
            break;
          case "rotate":
          case "scale": {
            const d = q(o.pivot), b = "(" + l + " - " + d + ")", I = o.kind === "rotate" ? ct(b, o.angles) : b + " / " + _(o.factor);
            l = S(d + " + " + I, "vec3"), o.kind === "scale" && E.push(".dist *= " + _(o.factor));
            break;
          }
          case "warp": {
            g(o.definition);
            const d = bt(o.child), b = "SDFBounds(" + [!!d, _((d == null ? void 0 : d.outerRadius) ?? 0), (d == null ? void 0 : d.innerRadius) !== void 0, _((d == null ? void 0 : d.innerRadius) ?? 0)].join(", ") + ")", I = S(gt(o.definition, l, F(o.values, l, a), b), "vec4");
            l = I + ".xyz", E.push(".dist *= " + I + ".w");
            break;
          }
        }
        x = o.child, o = C(x);
      }
      let h;
      switch (o.kind) {
        case "leaf": {
          o.definition && g(o.definition);
          const d = o.position.some(Boolean) ? "(" + l + " - " + q(o.position) + ")" : l, b = ct(d, o.rotation);
          h = S(et(o, b, F(o.values, b, a)));
          break;
        }
        case "union":
        case "binary":
          h = w(x, l, a, m);
          break;
        case "mirror":
        case "repeat": {
          const d = "pmChild" + f++, b = "pmPattern" + f++;
          k(o.child, d, a), g({ name: b, source: "SDF " + b + `(vec3 p) {
    ` + zt(o, d) + `
}` }), h = S(b + "(" + l + ")");
        }
      }
      for (const d of E.reverse()) p.push(h + d + ";");
      return h;
    }
    const R = $(c, "p", v);
    if (p.push("return " + R + ";"), s.has(M)) throw Error("Conflicting GLSL definition: " + M);
    s.set(M, "SDF " + M + `(vec3 p) {
    ` + p.join(`
    `) + `
}`);
  }
  k(t, "map", n);
  const z = y.finish();
  if (z && (i.textures = z), !u.length) {
    const c = C(t);
    u.push({
      geometry: c.kind === "leaf" ? c.name : c.kind,
      instances: c.kind === "union" ? c.items.length : 1,
      method: "Direct",
      reason: n ? "No large compatible bounded run" : "Disabled"
    });
  }
  return e == null || e(u), { ...i, map: [...s.values()].join(`
`) };
}
export {
  Xt as compile,
  At as define,
  Qt as disableMapOptimization,
  Zt as enableMapOptimization,
  Tt as intersect,
  Nt as mirror,
  Bt as repeat,
  _t as rotate,
  Gt as scale,
  qt as shape,
  Ht as smoothIntersect,
  Wt as smoothSubtract,
  Lt as smoothUnion,
  Ot as subtract,
  Ut as translate,
  Kt as union,
  Vt as withMaterial
};
