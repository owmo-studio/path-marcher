const rt = /* @__PURE__ */ new WeakMap(), ut = (t) => rt.has(t);
function P(t) {
  const n = rt.get(t);
  if (!n) throw Error("Expected SDF geometry");
  return n;
}
function _(t) {
  "child" in t && P(t.child);
  const n = Object.freeze({});
  return rt.set(n, t), n;
}
const X = [0, 0, 0];
function z(t, n, e = !1) {
  if (!Number.isFinite(t) || !Number.isFinite(Math.fround(t)) || e && Math.fround(t) <= 0)
    throw Error(n + ": expected a finite " + (e ? "positive " : "") + "float");
  return Math.fround(t);
}
function ot(t, n, e) {
  if (!Array.isArray(t) || t.length !== e) throw Error(n + ": expected vec" + e);
  return Array.from(t, (i) => z(i, n));
}
const U = (t, n) => ot(t, n, 3);
function O(t, { position: n = X, rotation: e = X }, i, o, a) {
  return _({
    kind: "leaf",
    name: t,
    values: i,
    radii: o,
    definition: a,
    position: U(n, "position"),
    rotation: U(e, "rotation")
  });
}
function dt(t) {
  if (!t) return;
  const n = z(t.outerRadius, "outerRadius", !0);
  if (t.innerRadius === void 0) return { outerRadius: n };
  const e = z(t.innerRadius, "innerRadius");
  if (e < 0 || e > n) throw Error("innerRadius must be between 0 and outerRadius");
  return { outerRadius: n, innerRadius: e };
}
function at(t) {
  if (typeof t != "string" || !/^[a-zA-Z_]\w*$/.test(t) || /^gl_|__/.test(t))
    throw Error("Invalid GLSL name: " + t);
}
function lt(t, n, e) {
  if (at(t), typeof n != "string" || !n.trim()) throw Error(t + ": missing glsl");
  const i = Object.entries(e);
  if (!i.length) return { name: t, fields: i, source: n };
  for (const [p, m] of i)
    if (at(p), ["position", "rotation"].includes(p) || !["float", "vec2", "vec3", "vec4", "SDF"].includes(m))
      throw Error(t + ": invalid parameter " + p);
  const o = t[0].toUpperCase() + t.slice(1) + "Params", a = "struct " + o + " { " + i.map(([p, m]) => m + " " + p + ";").join(" ") + ` };
` + n;
  return { name: t, fields: i, source: a, struct: o };
}
function Dt(t) {
  const { name: n, glsl: e, params: i, type: o = "sdf" } = t, a = lt(n, e, i);
  function p(g) {
    return a.fields.map(([h, y]) => {
      const D = n + "." + h, c = g[h];
      return y === "SDF" ? (P(c), c) : y === "float" ? z(c, D) : ot(c, D, Number(y[3]));
    });
  }
  if (o === "transform") return (g, h) => _({ kind: "warp", child: g, definition: a, values: p(h) });
  if (o !== "sdf") throw Error("Unknown definition type: " + o);
  const { bounds: m } = t;
  return (g) => {
    const h = p(g), y = typeof m == "function" ? m(g) : m;
    return O(n, g, h, dt(y), a);
  };
}
const H = ({ matID: t = X }) => U(t, "matID");
function mt(t) {
  const n = z(t.radius, "radius", !0);
  return O("sphere", t, [n, H(t)], { outerRadius: n, innerRadius: n });
}
function gt(t) {
  const n = U(t.halfSize, "halfSize");
  if (Math.min(...n) <= 0) throw Error("halfSize must be positive");
  return O("box", t, [n, H(t)], { outerRadius: Math.hypot(...n), innerRadius: Math.min(...n) });
}
function bt(t) {
  const n = z(t.radius, "radius", !0), e = z(t.halfHeight, "halfHeight", !0);
  return O("cylinder", t, [e, n, H(t)], { outerRadius: Math.hypot(n, e), innerRadius: Math.min(n, e) });
}
function yt(t) {
  const n = z(t.radius, "radius", !0), e = z(t.tube, "tube", !0);
  return O("torus", t, [n, e, H(t)], { outerRadius: n + e });
}
function vt(t = {}) {
  return O("plane", t, [H(t)]);
}
function xt(t) {
  const n = z(t.halfThickness, "halfThickness", !0), e = Array.from(t.vertices, (a) => ot(a, "vertices", 2));
  if (e.length !== 4) throw Error("quad requires four vertices");
  const i = e.map(([a, p], m) => {
    const [g, h] = e[(m + 1) % 4], [y, D] = e[(m + 2) % 4];
    return Math.sign((g - a) * (D - p) - (h - p) * (y - a));
  });
  if (!i[0] || i.some((a) => a !== i[0])) throw Error("quad requires convex perimeter order");
  const o = Math.max(...e.map((a) => Math.hypot(...a))) + n;
  return O("quad", t, [...e, n, H(t)], { outerRadius: o });
}
function Mt(t) {
  return O(t.name, t, [], dt(t.bounds), lt(t.name, t.glsl, {}));
}
const Ft = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  box: gt,
  custom: Mt,
  cylinder: bt,
  plane: vt,
  quad: xt,
  sphere: mt,
  torus: yt
}, Symbol.toStringTag, { value: "Module" }));
function zt(t, n) {
  return _({ kind: "translate", child: t, by: U(n, "translation") });
}
function Ct(t, n, { pivot: e = X } = {}) {
  return _({ kind: "rotate", child: t, angles: U(n, "rotation"), pivot: U(e, "pivot") });
}
function jt(t, n, { pivot: e = X } = {}) {
  return _({ kind: "scale", child: t, factor: z(n, "scale", !0), pivot: U(e, "pivot") });
}
function ft({ axis: t, offset: n }) {
  if (typeof t == "string") {
    if (!["x", "y", "z"].includes(t)) throw Error("Unknown axis");
    const a = [0, 0, 0];
    return a["xyz".indexOf(t)] = 1, { normal: a, offset: z(n ?? 0, "offset") };
  }
  if (n !== void 0) throw Error("Use axis.point instead of offset with a custom plane");
  const e = U(t.normal, "normal"), i = Math.hypot(...e);
  if (!i) throw Error("Expected nonzero plane normal");
  const o = e.map((a) => a / i);
  return { normal: o, offset: z(U(t.point, "point").reduce((a, p, m) => a + p * o[m], 0), "point") };
}
function qt(t, n) {
  const { keep: e = "positive", clip: i = !1, spacing: o = 0 } = n;
  if (z(o, "spacing") < 0) throw Error("Negative mirror spacing");
  if (e !== "positive" && e !== "negative") throw Error("Unknown side to keep");
  return _({ kind: "mirror", child: t, ...ft(n), clip: i, spacing: o, side: i && e === "negative" ? -1 : 1 });
}
function At(t, n) {
  const { range: e = [-1 / 0, 1 / 0], mirror: i = !1, clip: o = !1 } = n, a = (p) => Number.isInteger(p) && Math.abs(p) < 2 ** 24;
  if (e.length !== 2 || !(a(e[0]) || e[0] === -1 / 0) || !(a(e[1]) || e[1] === 1 / 0) || e[0] > e[1])
    throw Error("Invalid repeat range: expected ordered cell indices");
  return _({
    kind: "repeat",
    child: t,
    ...ft(n),
    mirror: i,
    clip: o,
    range: [...e],
    spacing: z(n.spacing, "spacing", !0)
  });
}
function Z(t, n, e, { material: i = "surface" } = {}, o) {
  if (P(n), P(e), Array.isArray(i)) i = U(i, "material");
  else if (!["surface", "a", "b"].includes(i)) throw Error("Expected material: surface, a, b or vec3");
  return _({ kind: "binary", op: t, a: n, b: e, material: i, width: o });
}
function Pt(...t) {
  if (!t.length) throw Error("Empty union");
  const n = t[t.length - 1];
  if (t.length === 3 && !ut(n))
    return Z("union", t[0], t[1], n);
  const e = t;
  return e.forEach(P), e.length === 1 ? e[0] : _({ kind: "union", items: e });
}
const Ut = (t, n, e) => Z("subtract", t, n, e), _t = (t, n, e) => Z("intersect", t, n, e), Gt = (t, n, e, i) => Z("union", t, n, i, z(e, "width", !0)), Nt = (t, n, e, i) => Z("subtract", t, n, i, z(e, "width", !0)), Tt = (t, n, e, i) => Z("intersect", t, n, i, z(e, "width", !0)), Lt = (t, n) => _({ kind: "material", child: t, id: U(n, "matID") }), Ot = (t) => _({ kind: "optimization", child: t, enabled: !0 }), Bt = (t) => _({ kind: "optimization", child: t, enabled: !1 });
function q(t) {
  const n = String(Math.fround(t));
  return /[e.]/i.test(n) ? n : n + ".0";
}
const A = (t) => typeof t == "number" ? q(t) : "vec" + t.length + "(" + t.map(q).join(", ") + ")";
function st(t, n) {
  return [..."XYZ"].map((e, i) => n[i] ? "rotate" + e + "(" + q(n[i]) + ") * " : "").join("") + t;
}
function ht(t, n, e, i) {
  const o = t.struct ? ", " + t.struct + "(" + e.join(", ") + ")" : "";
  return t.name + "(" + n + o + (i ? ", " + i : "") + ")";
}
function nt(t, n, e) {
  if (t.definition) return ht(t.definition, n, e);
  const [i, o, a, p, m] = e, g = e[e.length - 1];
  let h;
  switch (t.name) {
    case "sphere":
      h = "sdSphere(" + n + ", " + i + ")";
      break;
    case "box":
      h = "sdBox(" + n + ", " + i + ")";
      break;
    case "cylinder":
      h = "sdCappedCylinder(" + n + ", " + i + ", " + o + ")";
      break;
    case "torus":
      h = "sdTorus(" + n + ", " + i + ", " + o + ")";
      break;
    case "plane":
      h = "(" + n + ").y";
      break;
    case "quad":
      h = "udQuad(" + [i, o, a, p].map((y) => "vec3(" + y + ", 0.0)").join(", ") + ", " + n + ", " + m + ")";
      break;
    default:
      throw Error("Unknown shape: " + t.name);
  }
  return "SDF(" + h + ", " + g + ")";
}
function $t(t, n, e) {
  const i = t[0].leaf;
  if (i.definition) return;
  const o = i.values.map((c) => A(c));
  if (t.some(({ leaf: c }) => c.definition || c.name !== i.name || c.values.some((v, w) => A(v) !== o[w]))) return;
  const a = i.position, p = (c) => t[c].leaf.position.map((v, w) => v - a[w]), m = p(1), g = (c) => Math.fround(c) === c;
  if (!m.every(g)) return;
  const h = t.findIndex(({ leaf: c }, v) => c.position.some((w, l) => w !== a[l] + v * m[l])), y = h < 0 ? t.length : h, D = h < 0 ? [0, 0, 0] : p(h);
  if (!(y < 2 || t.length % y || !D.every(g))) {
    for (let c = 0; c < t.length; ++c)
      for (let v = 0; v < 3; ++v) {
        const w = c % y * m[v], l = Math.floor(c / y) * D[v];
        if (!g(w) || !g(l) || !g(a[v] + w) || a[v] + w + l !== t[c].leaf.position[v]) return;
      }
    return `SDF ${n}(vec3 p${e ? ", SDF a" : ""}) {
    ${e ? "" : "SDF a = " + nt(i, "(p - " + A(a) + ")", o) + ";"}
    for (int i = ${e ? 0 : 1}; i < ${t.length}; ++i) {
        vec3 center = ${A(a)} + float(i % ${y}) * ${A(m)}
            + float(i / ${y}) * ${A(D)};
        a = opUnion(a, ${nt(i, "(p - center)", o)});
    }
    return a;
}`;
  }
}
function Rt(t, n, e) {
  var S, M;
  const i = [1 / 0, 1 / 0, 1 / 0], o = i.map(() => -1 / 0), p = t.map((r) => r.leaf.radii.outerRadius).sort((r, u) => r - u)[Math.floor(t.length / 2)] * 2;
  for (const { leaf: { position: r, radii: u } } of t) {
    if (!u) return;
    const s = Math.min(p, u.outerRadius);
    for (let d = 0; d < 3; ++d)
      i[d] = Math.min(i[d], r[d] - s), o[d] = Math.max(o[d], r[d] + s);
  }
  const m = Math.max(...o.map((r, u) => r - i[u]));
  for (let r = 0; r < 3; ++r) {
    const u = Math.min(m * 0.25, 1.5 * (o[r] - i[r])), s = ((S = e == null ? void 0 : e.min) == null ? void 0 : S[r]) ?? -1 / 0, d = ((M = e == null ? void 0 : e.max) == null ? void 0 : M[r]) ?? 1 / 0;
    i[r] -= Math.min(u, Math.max(0, i[r] - s) + m * 5e-3), o[r] += Math.min(u, Math.max(0, d - o[r]) + m * 5e-3);
  }
  const g = o.map((r, u) => r - i[u]), h = Math.max(...g);
  if (h > 256 || h < 1e-3 || i.some((r) => Math.abs(r) > 256)) return;
  const y = t.length, D = Math.min(n ? 16 : 48, Math.max(16, Math.ceil(Math.sqrt(y) * 1.5)), Math.floor(Math.sqrt(1e7 / y))), c = g.map((r) => Math.max(1, Math.ceil(D * r / h))), v = c[0] * c[1] * c[2];
  if (v * y > 15e6 || v > 5e4 || Math.min(...g) < 1e-4) return;
  const w = c.map((r, u) => r / g[u]), l = 0.5 * Math.hypot(...w.map((r) => 1 / r)) + 2e-3, x = new Float64Array(y), E = [], f = [];
  for (let r = 0; r < v; ++r) {
    const u = f.length, s = i[0] + (r % c[0] + 0.5) / w[0], d = i[1] + (Math.floor(r / c[0]) % c[1] + 0.5) / w[1], b = i[2] + (Math.floor(r / (c[0] * c[1])) + 0.5) / w[2];
    let $ = 1 / 0, k = 1 / 0, I = 1 / 0;
    for (let F = 0; F < y; ++F) {
      const { leaf: { position: Q, radii: B }, width: K } = t[F], V = s - Q[0], Y = d - Q[1], R = b - Q[2], j = Math.sqrt(V * V + Y * Y + R * R);
      x[F] = j - B.outerRadius - l;
      const T = B.innerRadius === void 0 ? 1 / 0 : j + l - B.innerRadius;
      if (n) {
        if (x[F] > k + K) continue;
        T < $ - K && (f.length = u), f.push(F);
        const L = Math.max(0, K - Math.abs($ - x[F]));
        $ = Math.min($, x[F]) - (L ? L * L / (4 * K) : 0);
      }
      I = Math.min(I, j + l + B.outerRadius), k = Math.min(k, T);
    }
    const C = !n && I < k, N = C ? Math.fround(I) : k;
    if (!n)
      for (let F = 0; F < y; ++F) x[F] <= N && f.push(F);
    if (f.length > 6e5 || f.length === u) return;
    E.push(u, f.length - u, C ? N : 0, Number(C));
  }
  if (!(f.length > v * y * 0.55))
    return { min: i, scale: w, dim: c, cells: E, indices: f };
}
const et = 48, tt = 1024, ct = tt * 2048;
function it(t) {
  const n = P(t);
  if (n.kind === "leaf" && n.radii && !n.rotation.some(Boolean) && !n.values.some(ut)) return n;
}
function wt(t, n, e, i) {
  let o = "pmRecords";
  for (let l = 1; t && o in t; l++) o = "pmRecords" + l;
  const a = [], p = [];
  let m = 0, g = 0;
  const h = () => a.length / 4, y = "vec4 pmRead(int i) { return texelFetch(" + o + ", ivec2(i % 1024, i / 1024), 0); }";
  function D(l, x, E, f) {
    const S = "pmRun" + g, M = !f && $t(l, S, E);
    if (M)
      return n({ name: S, source: M, fields: [] }), e.push({
        geometry: "union #" + ++g + ": " + l[0].leaf.name,
        instances: l.length,
        method: "Direct",
        reason: "Regular array; no data texture needed"
      }), S;
    const r = /* @__PURE__ */ new Map();
    for (const { leaf: R } of l)
      R.definition && n(R.definition), r.set((R.definition ? "user:" : "") + R.name, R);
    const u = [...r.values()];
    if (u.length > 4) return;
    const s = u.length > 1, d = Number(s && f), b = Math.ceil(Math.max(...u.map((R) => R.values.flat().length + 4 + d)) / 4);
    if (h() + m + 3 + b * l.length > ct) return;
    n({ name: "pmRead", source: y, fields: [] });
    const $ = h();
    a.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (const { leaf: R, width: j } of l) {
      const T = u.findIndex((W) => W.name === R.name && !!W.definition == !!R.definition), L = a.length + b * 4;
      for (a.push(...R.position, f ? j : T, ...R.values.flat()); a.length < L; ) a.push(0);
      d && (a[L - 1] = T);
    }
    const k = x ? Rt(l, f, i) : void 0, I = k ? k.cells.length / 4 + k.indices.length * b : 0, C = !!k && h() + m + I <= ct;
    C && (m += I, p.push({ header: $, stride: b, grid: k })), ++g, e.push({
      geometry: (f ? "smooth union" : "union") + " #" + g + ": " + u.map((R) => R.name).join(", "),
      instances: l.length,
      method: C ? "Spatial grid" : "Direct",
      reason: x ? C ? "Ordered candidates; exhaustive outside the grid" : "Insufficient separation or index budget" : "Disabled"
    });
    function N(R) {
      let j = 0;
      const T = () => "v" + Math.floor(j / 4) + "." + "xyzw"[j++ % 4], L = R.values.map((W) => Array.isArray(W) ? "vec" + W.length + "(" + W.map(T).join(",") + ")" : T());
      return nt(R, "(p - pos.xyz)", L);
    }
    const F = Array.from({ length: b - 1 }, (R, j) => "vec4 v" + j + " = pmRead(base + " + (j + 1) + ");"), Q = f ? "int(v" + (b - 2) + ".w)" : "int(pos.w)", B = u.map((R, j) => (j ? "else " : "") + (j === u.length - 1 ? "" : "if (kind == " + j + ") ") + "b = " + N(R) + ";").join(`
            `), K = f ? "opUnionSmooth(a, b, pos.w)" : "opUnion(a, b)", V = !f && l.some((R) => R.leaf.radii.innerRadius === void 0), Y = `SDF ${S}(vec3 p${E ? ", SDF previous" : ""}) {
    vec4 dims = pmRead(${$});
    vec4 low = pmRead(${$ + 1});
    vec3 cell = floor((p - low.xyz) * pmRead(${$ + 2}).xyz);
    bool useGrid = all(greaterThanEqual(cell, vec3(0))) && all(lessThan(cell, dims.xyz));
#ifdef KEEPS_PIECES
    useGrid = useGrid && !inGlass;
#endif
    vec4 span = vec4(0, ${l.length}, 0, 0);
    if (useGrid) span = pmRead(int(dims.w + cell.x + dims.x * (cell.y + dims.y * cell.z)));
    int start = useGrid ? int(low.w) + int(span.x) * ${b} : ${$ + 3};
    SDF a;
    ${V ? "for (int attempt = 0; attempt < 2; ++attempt)" : ""} {
        a = ${E ? "previous" : "SDF(0.0, vec3(0.0))"};
        for (int i = 0; i < int(span.y); ++i) {
            int base = start + i * ${b};
            vec4 pos = pmRead(base);
            ${F.join(`
            `)}
            ${s ? "int kind = " + Q + ";" : ""}
            SDF b;
            ${B}
            ${E ? "" : "if (i == 0) a = b; else "}a = ${K};
        }
        ${V ? `if (span.w == 0.0 || a.dist <= span.z) break;
        start = ${$ + 3};
        span = vec4(0, ${l.length}, 0, 0);` : ""}
    }
    return a;
}`;
    return n({ name: S, source: Y, fields: [] }), S;
  }
  function c(l, x, E) {
    if (l.length - x < et) return;
    const f = [];
    for (let M = x; M < l.length; ++M) {
      const r = it(l[M]);
      if (!r) break;
      f.push({ leaf: r, width: 0 });
    }
    if (f.length < et) return;
    const S = D(f, E, x > 0, !1);
    if (S) return { name: S, length: f.length };
  }
  function v(l, x) {
    let E = l;
    const f = [];
    for (; ; ) {
      const M = P(E);
      if (M.kind !== "binary" || M.op !== "union" || M.material !== "surface" || !M.width) break;
      const r = it(M.b);
      if (!r) return;
      f.push({ leaf: r, width: M.width }), E = M.a;
    }
    const S = it(E);
    if (!(!S || f.length + 1 < et))
      return f.push({ leaf: S, width: 0 }), D(f.reverse(), x, !1, !0);
  }
  function w() {
    if (!a.length) return t;
    const l = Math.ceil((h() + m) / tt), x = new Float32Array(tt * l * 4);
    x.set(a);
    let E = h();
    for (const { header: f, stride: S, grid: { dim: M, min: r, scale: u, cells: s, indices: d } } of p) {
      x.set([...M, E, ...r, E + s.length / 4, ...u, 0], f * 4), x.set(s, E * 4), E += s.length / 4;
      for (const b of d) {
        const $ = (f + 3 + b * S) * 4;
        x.copyWithin(E * 4, $, $ + S * 4), E += S;
      }
    }
    return { ...t, [o]: { width: tt, height: l, format: "rgba32f", filter: "nearest", data: x } };
  }
  return { union: c, smoothUnion: v, finish: w };
}
function J(t, n) {
  if (!t) return;
  const { outerRadius: e, innerRadius: i } = t;
  return {
    outerRadius: e + n,
    innerRadius: i !== void 0 && i >= n ? i - n : void 0
  };
}
function G(t) {
  const n = P(t);
  switch (n.kind) {
    case "leaf":
      return J(n.radii, Math.hypot(...n.position));
    case "material":
    case "optimization":
      return G(n.child);
    case "translate":
      return J(G(n.child), Math.hypot(...n.by));
    case "rotate":
      return J(G(n.child), 2 * Math.hypot(...n.pivot));
    case "scale": {
      const e = G(n.child);
      return e && J(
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
        const a = G(o);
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
      const o = Math.max(e.innerRadius ?? -1, i.innerRadius ?? -1);
      return {
        outerRadius: Math.max(e.outerRadius, i.outerRadius) + (n.width ?? 0) / 4,
        innerRadius: o < 0 ? void 0 : o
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
function pt(t, n) {
  var i;
  const e = P(t);
  return (e.kind === "repeat" || e.kind === "mirror") && e.normal.every((o, a) => !o || !n[a]) ? pt(e.child, n) : (i = G(t)) == null ? void 0 : i.outerRadius;
}
function kt(t, n) {
  const e = "vec3 axis = " + A(t.normal) + `;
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
  const [o, a] = t.range, p = q(t.spacing), m = Number.isFinite(o), g = Number.isFinite(a), h = (c) => `float shift = ${p} * float(${c});
        vec3 q = p - axis * shift;
        ${t.mirror ? "if ((" + c + " & 1) != 0) q -= axis * (2.0 * (d - shift));" : ""}
        SDF b = ${n}(q);
        ${t.clip ? "b.dist = max(b.dist, abs(d - shift) - " + i + ");" : ""}`;
  let y = `int lo = ${o}, hi = ${a};`;
  const D = !m || !g;
  if (D) {
    const c = t.clip ? t.spacing / 2 : pt(t.child, t.normal);
    if (c === void 0) throw Error("Open repeat needs a bounded field, clip: true or a finite range");
    const v = c + (t.clip ? 0 : Math.abs(t.offset));
    y = `
#ifdef KEEPS_PIECES
    int group = ++pieceCount;
#endif
    int nearCell = int(floor(d / ${p} + 0.5));
    ${m ? "nearCell = max(nearCell, " + o + ");" : ""}
    ${g ? "nearCell = min(nearCell, " + a + ");" : ""}
    float reach;
    {
        ${h("nearCell")}
        float limit = b.dist;
#ifdef KEEPS_PIECES
        // Inside a solid a non-winning operand can still introduce a contact.
        // The deepest possible negative reading is -extent.
        if (inGlass) limit = max(limit, ${q(v)});
#endif
        reach = max(0.0, limit + ${q(v)}) + 0.0001;
    }
    int lo = int(floor((d - reach) / ${p}));
    int hi = int(ceil((d + reach) / ${p}));
    ${m ? "lo = max(lo, " + o + ");" : ""}
    ${g ? "hi = min(hi, " + a + ");" : ""}`;
  }
  return `${e}
    ${y}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${D ? Et : ""}
        ${h("i")}
        ${D ? St : ""}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}
const Et = `
#ifdef KEEPS_PIECES
        pieceCount = group;
#endif`, St = `
#ifdef KEEPS_PIECES
        uint key = uint(group) * 2246822519u + uint(i) * 2654435761u + uint(b.piece) * 3266489917u;
        b.piece = int(key | 0x80000000u);
        pieceCount = group;
#endif`, It = { union: "opUnion", subtract: "opSubtract", intersect: "opIntersection" };
function Kt({ geometry: t, optimizeMap: n = !0, onOptimizationReport: e, ...i }) {
  if ("map" in i) throw Error("sdf.compile takes geometry instead of map");
  const o = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), p = [];
  let m = 0;
  function g({ name: c, source: v, struct: w }) {
    if (o.get(c) !== v) {
      if (o.has(c) || c === "map" || w && a.has(w))
        throw Error("Conflicting GLSL definition: " + c);
      w && a.add(w), o.set(c, v);
    }
  }
  const h = wt(i.textures, g, p, i.bounds);
  function y(c, v, w) {
    const l = [];
    function x(M, r = "SDF") {
      const u = "pmValue" + m++;
      return l.push(r + " " + u + " = " + M + ";"), u;
    }
    function E(M, r, u) {
      return M.map((s) => typeof s == "number" || Array.isArray(s) ? A(s) : f(s, r, u));
    }
    function f(M, r, u) {
      const s = P(M);
      switch (s.kind) {
        case "optimization":
          return f(s.child, r, s.enabled);
        case "leaf": {
          s.definition && g(s.definition);
          const d = s.position.some(Boolean) ? "(" + r + " - " + A(s.position) + ")" : r, b = st(d, s.rotation);
          return x(nt(s, b, E(s.values, b, u)));
        }
        case "union": {
          const d = [];
          let b = s, $ = P(b.items[0]);
          for (; $.kind === "union"; ) {
            for (let C = b.items.length - 1; C > 0; --C) d.push(b.items[C]);
            b = $, $ = P(b.items[0]);
          }
          const k = d.length ? b.items.concat(d.reverse()) : b.items;
          let I = "";
          for (let C = 0; C < k.length; ) {
            const N = h.union(k, C, u);
            if (N)
              I = x(N.name + "(" + r + (I ? ", " + I : "") + ")"), C += N.length;
            else {
              const F = f(k[C++], r, u);
              I ? l.push(I + " = opUnion(" + I + ", " + F + ");") : I = F;
            }
          }
          return I;
        }
        case "binary": {
          if (s.op === "union" && s.width) {
            const I = h.smoothUnion(M, u);
            if (I) return x(I + "(" + r + ")");
          }
          const d = f(s.a, r, u), b = f(s.b, r, u), $ = It[s.op] + (s.width ? "Smooth" : ""), k = x($ + "(" + d + ", " + b + (s.width ? ", " + q(s.width) : "") + ")");
          if (s.material !== "surface") {
            const I = Array.isArray(s.material) ? A(s.material) : (s.material === "a" ? d : b) + ".matID";
            l.push(k + ".matID = " + I + ";");
          }
          return k;
        }
        case "material": {
          const d = f(s.child, r, u);
          return l.push(d + ".matID = " + A(s.id) + ";"), d;
        }
        case "translate":
          return f(s.child, x(r + " - " + A(s.by), "vec3"), u);
        case "rotate":
        case "scale": {
          const d = A(s.pivot), b = "(" + r + " - " + d + ")", $ = s.kind === "rotate" ? st(b, s.angles) : b + " / " + q(s.factor), k = f(s.child, x(d + " + " + $, "vec3"), u);
          return s.kind === "scale" && l.push(k + ".dist *= " + q(s.factor) + ";"), k;
        }
        case "warp": {
          g(s.definition);
          const d = G(s.child), b = "SDFBounds(" + [!!d, q((d == null ? void 0 : d.outerRadius) ?? 0), (d == null ? void 0 : d.innerRadius) !== void 0, q((d == null ? void 0 : d.innerRadius) ?? 0)].join(", ") + ")", $ = x(ht(s.definition, r, E(s.values, r, u), b), "vec4"), k = f(s.child, $ + ".xyz", u);
          return l.push(k + ".dist *= " + $ + ".w;"), k;
        }
        case "mirror":
        case "repeat": {
          const d = "pmChild" + m++, b = "pmPattern" + m++;
          return y(s.child, d, u), g({ name: b, source: "SDF " + b + `(vec3 p) {
    ` + kt(s, d) + `
}` }), x(b + "(" + r + ")");
        }
      }
    }
    const S = f(c, "p", w);
    if (l.push("return " + S + ";"), o.has(v)) throw Error("Conflicting GLSL definition: " + v);
    o.set(v, "SDF " + v + `(vec3 p) {
    ` + l.join(`
    `) + `
}`);
  }
  y(t, "map", n);
  const D = h.finish();
  if (D && (i.textures = D), !p.length) {
    const c = P(t);
    p.push({
      geometry: c.kind === "leaf" ? c.name : c.kind,
      instances: c.kind === "union" ? c.items.length : 1,
      method: "Direct",
      reason: n ? "No large compatible bounded run" : "Disabled"
    });
  }
  return e == null || e(p), { ...i, map: [...o.values()].join(`
`) };
}
export {
  Kt as compile,
  Dt as define,
  Bt as disableMapOptimization,
  Ot as enableMapOptimization,
  _t as intersect,
  qt as mirror,
  At as repeat,
  Ct as rotate,
  jt as scale,
  Ft as shape,
  Tt as smoothIntersect,
  Nt as smoothSubtract,
  Gt as smoothUnion,
  Ut as subtract,
  zt as translate,
  Pt as union,
  Lt as withMaterial
};
