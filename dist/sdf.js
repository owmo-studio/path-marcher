const U = /* @__PURE__ */ new WeakMap(), V = (t) => U.has(t);
function E(t) {
  const r = U.get(t);
  if (!r) throw Error("Expected SDF geometry");
  return r;
}
function g(t) {
  "child" in t && E(t.child);
  const r = Object.freeze({});
  return U.set(r, t), r;
}
const j = [0, 0, 0];
function p(t, r, e = !1) {
  if (!Number.isFinite(t) || !Number.isFinite(Math.fround(t)) || e && Math.fround(t) <= 0)
    throw Error(r + ": expected a finite " + (e ? "positive " : "") + "float");
  return Math.fround(t);
}
function N(t, r, e) {
  if (!Array.isArray(t) || t.length !== e) throw Error(r + ": expected vec" + e);
  return Array.from(t, (n) => p(n, r));
}
const w = (t, r) => N(t, r, 3);
function S(t, { position: r = j, rotation: e = j }, n, i, a) {
  return g({
    kind: "leaf",
    name: t,
    values: n,
    radii: i,
    definition: a,
    position: w(r, "position"),
    rotation: w(e, "rotation")
  });
}
function B(t) {
  if (!t) return;
  const r = p(t.outerRadius, "outerRadius", !0);
  if (t.innerRadius === void 0) return { outerRadius: r };
  const e = p(t.innerRadius, "innerRadius");
  if (e < 0 || e > r) throw Error("innerRadius must be between 0 and outerRadius");
  return { outerRadius: r, innerRadius: e };
}
function L(t) {
  if (typeof t != "string" || !/^[a-zA-Z_]\w*$/.test(t) || /^gl_|__/.test(t))
    throw Error("Invalid GLSL name: " + t);
}
function G(t, r, e) {
  if (L(t), typeof r != "string" || !r.trim()) throw Error(t + ": missing glsl");
  const n = Object.entries(e);
  if (!n.length) return { name: t, fields: n, source: r };
  for (const [c, u] of n)
    if (L(c), ["position", "rotation"].includes(c) || !["float", "vec2", "vec3", "vec4", "SDF"].includes(u))
      throw Error(t + ": invalid parameter " + c);
  const i = t[0].toUpperCase() + t.slice(1) + "Params", a = "struct " + i + " { " + n.map(([c, u]) => u + " " + c + ";").join(" ") + ` };
` + r;
  return { name: t, fields: n, source: a, struct: i };
}
function ot(t) {
  const { name: r, glsl: e, params: n, type: i = "sdf" } = t, a = G(r, e, n);
  function c(l) {
    return a.fields.map(([d, f]) => {
      const h = r + "." + d, y = l[d];
      return f === "SDF" ? (E(y), y) : f === "float" ? p(y, h) : N(y, h, Number(f[3]));
    });
  }
  if (i === "transform") return (l, d) => g({ kind: "warp", child: l, definition: a, values: c(d) });
  if (i !== "sdf") throw Error("Unknown definition type: " + i);
  const { bounds: u } = t;
  return (l) => {
    const d = c(l), f = typeof u == "function" ? u(l) : u;
    return S(r, l, d, B(f), a);
  };
}
const q = ({ matID: t = j }) => w(t, "matID");
function W(t) {
  const r = p(t.radius, "radius", !0);
  return S("sphere", t, [r, q(t)], { outerRadius: r, innerRadius: r });
}
function X(t) {
  const r = w(t.halfSize, "halfSize");
  if (Math.min(...r) <= 0) throw Error("halfSize must be positive");
  return S("box", t, [r, q(t)], { outerRadius: Math.hypot(...r), innerRadius: Math.min(...r) });
}
function Y(t) {
  const r = p(t.radius, "radius", !0), e = p(t.halfHeight, "halfHeight", !0);
  return S("cylinder", t, [e, r, q(t)], { outerRadius: Math.hypot(r, e), innerRadius: Math.min(r, e) });
}
function J(t) {
  const r = p(t.radius, "radius", !0), e = p(t.tube, "tube", !0);
  return S("torus", t, [r, e, q(t)], { outerRadius: r + e });
}
function K(t = {}) {
  return S("plane", t, [q(t)]);
}
function tt(t) {
  const r = p(t.halfThickness, "halfThickness", !0), e = Array.from(t.vertices, (a) => N(a, "vertices", 2));
  if (e.length !== 4) throw Error("quad requires four vertices");
  const n = e.map(([a, c], u) => {
    const [l, d] = e[(u + 1) % 4], [f, h] = e[(u + 2) % 4];
    return Math.sign((l - a) * (h - c) - (d - c) * (f - a));
  });
  if (!n[0] || n.some((a) => a !== n[0])) throw Error("quad requires convex perimeter order");
  const i = Math.max(...e.map((a) => Math.hypot(...a))) + r;
  return S("quad", t, [...e, r, q(t)], { outerRadius: i });
}
function rt(t) {
  return S(t.name, t, [], B(t.bounds), G(t.name, t.glsl, {}));
}
const at = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  box: X,
  custom: rt,
  cylinder: Y,
  plane: K,
  quad: tt,
  sphere: W,
  torus: J
}, Symbol.toStringTag, { value: "Module" }));
function st(t, r) {
  return g({ kind: "translate", child: t, by: w(r, "translation") });
}
function ct(t, r, { pivot: e = j } = {}) {
  return g({ kind: "rotate", child: t, angles: w(r, "rotation"), pivot: w(e, "pivot") });
}
function ut(t, r, { pivot: e = j } = {}) {
  return g({ kind: "scale", child: t, factor: p(r, "scale", !0), pivot: w(e, "pivot") });
}
function P({ axis: t, offset: r }) {
  if (typeof t == "string") {
    if (!["x", "y", "z"].includes(t)) throw Error("Unknown axis");
    const a = [0, 0, 0];
    return a["xyz".indexOf(t)] = 1, { normal: a, offset: p(r ?? 0, "offset") };
  }
  if (r !== void 0) throw Error("Use axis.point instead of offset with a custom plane");
  const e = w(t.normal, "normal"), n = Math.hypot(...e);
  if (!n) throw Error("Expected nonzero plane normal");
  const i = e.map((a) => a / n);
  return { normal: i, offset: p(w(t.point, "point").reduce((a, c, u) => a + c * i[u], 0), "point") };
}
function dt(t, r) {
  const { keep: e = "positive", clip: n = !1, spacing: i = 0 } = r;
  if (p(i, "spacing") < 0) throw Error("Negative mirror spacing");
  if (e !== "positive" && e !== "negative") throw Error("Unknown side to keep");
  return g({ kind: "mirror", child: t, ...P(r), clip: n, spacing: i, side: n && e === "negative" ? -1 : 1 });
}
function ft(t, r) {
  const { range: e = [-1 / 0, 1 / 0], mirror: n = !1, clip: i = !1 } = r, a = (c) => Number.isInteger(c) && Math.abs(c) < 2 ** 24;
  if (e.length !== 2 || !(a(e[0]) || e[0] === -1 / 0) || !(a(e[1]) || e[1] === 1 / 0) || e[0] > e[1])
    throw Error("Invalid repeat range: expected ordered cell indices");
  return g({
    kind: "repeat",
    child: t,
    ...P(r),
    mirror: n,
    clip: i,
    range: [...e],
    spacing: p(r.spacing, "spacing", !0)
  });
}
function I(t, r, e, { material: n = "surface" } = {}, i) {
  if (E(r), E(e), Array.isArray(n)) n = w(n, "material");
  else if (!["surface", "a", "b"].includes(n)) throw Error("Expected material: surface, a, b or vec3");
  return g({ kind: "binary", op: t, a: r, b: e, material: n, width: i });
}
function lt(...t) {
  if (!t.length) throw Error("Empty union");
  const r = t[t.length - 1];
  if (t.length === 3 && !V(r))
    return I("union", t[0], t[1], r);
  const e = t;
  return e.forEach(E), e.length === 1 ? e[0] : g({ kind: "union", items: e });
}
const ht = (t, r, e) => I("subtract", t, r, e), pt = (t, r, e) => I("intersect", t, r, e), mt = (t, r, e, n) => I("union", t, r, n, p(e, "width", !0)), bt = (t, r, e, n) => I("subtract", t, r, n, p(e, "width", !0)), vt = (t, r, e, n) => I("intersect", t, r, n, p(e, "width", !0)), yt = (t, r) => g({ kind: "material", child: t, id: w(r, "matID") }), wt = (t) => g({ kind: "optimization", child: t, enabled: !0 }), gt = (t) => g({ kind: "optimization", child: t, enabled: !1 });
function A(t, r) {
  if (!t) return;
  const { outerRadius: e, innerRadius: n } = t;
  return {
    outerRadius: e + r,
    innerRadius: n !== void 0 && n >= r ? n - r : void 0
  };
}
function k(t) {
  const r = E(t);
  switch (r.kind) {
    case "leaf":
      return A(r.radii, Math.hypot(...r.position));
    case "material":
    case "optimization":
      return k(r.child);
    case "translate":
      return A(k(r.child), Math.hypot(...r.by));
    case "rotate":
      return A(k(r.child), 2 * Math.hypot(...r.pivot));
    case "scale": {
      const e = k(r.child);
      return e && A(
        {
          outerRadius: e.outerRadius * r.factor,
          innerRadius: e.innerRadius === void 0 ? void 0 : e.innerRadius * r.factor
        },
        Math.abs(1 - r.factor) * Math.hypot(...r.pivot)
      );
    }
    case "union": {
      let e = 0, n = -1;
      for (const i of r.items) {
        const a = k(i);
        if (!a) return;
        e = Math.max(e, a.outerRadius), n = Math.max(n, a.innerRadius ?? -1);
      }
      return { outerRadius: e, innerRadius: n < 0 ? void 0 : n };
    }
    case "binary": {
      const e = k(r.a);
      if (r.op !== "union") return e && { outerRadius: e.outerRadius };
      const n = k(r.b);
      if (!e || !n) return;
      const i = Math.max(e.innerRadius ?? -1, n.innerRadius ?? -1);
      return {
        outerRadius: Math.max(e.outerRadius, n.outerRadius) + (r.width ?? 0) / 4,
        innerRadius: i < 0 ? void 0 : i
      };
    }
    case "mirror":
    case "repeat": {
      const e = k(r.child);
      if (!e) return;
      const n = r.kind === "mirror" ? 0.5 * r.spacing : r.spacing * Math.max(...r.range.map(Math.abs));
      if (Number.isFinite(n)) return { outerRadius: e.outerRadius + n + 2 * Math.abs(r.offset) };
    }
  }
}
function T(t, r) {
  var n;
  const e = E(t);
  return (e.kind === "repeat" || e.kind === "mirror") && e.normal.every((i, a) => !i || !r[a]) ? T(e.child, r) : (n = k(t)) == null ? void 0 : n.outerRadius;
}
function v(t) {
  const r = String(Math.fround(t));
  return /[e.]/i.test(r) ? r : r + ".0";
}
const D = (t) => typeof t == "number" ? v(t) : "vec" + t.length + "(" + t.map(v).join(", ") + ")";
function O(t, r) {
  return [..."XYZ"].map((e, n) => r[n] ? "rotate" + e + "(" + v(r[n]) + ") * " : "").join("") + t;
}
function H(t, r, e, n) {
  const i = t.struct ? ", " + t.struct + "(" + e.join(", ") + ")" : "";
  return t.name + "(" + r + i + (n ? ", " + n : "") + ")";
}
function et(t, r, e) {
  if (t.definition) return H(t.definition, r, e);
  const [n, i, a, c, u] = e, l = e[e.length - 1];
  let d;
  switch (t.name) {
    case "sphere":
      d = "sdSphere(" + r + ", " + n + ")";
      break;
    case "box":
      d = "sdBox(" + r + ", " + n + ")";
      break;
    case "cylinder":
      d = "sdCappedCylinder(" + r + ", " + n + ", " + i + ")";
      break;
    case "torus":
      d = "sdTorus(" + r + ", " + n + ", " + i + ")";
      break;
    case "plane":
      d = "(" + r + ").y";
      break;
    case "quad":
      d = "udQuad(" + [n, i, a, c].map((f) => "vec3(" + f + ", 0.0)").join(", ") + ", " + r + ", " + u + ")";
      break;
    default:
      throw Error("Unknown shape: " + t.name);
  }
  return "SDF(" + d + ", " + l + ")";
}
function nt(t, r) {
  const e = "vec3 axis = " + D(t.normal) + `;
    float d = dot(p, axis) - ` + v(t.offset) + ";", n = v(t.spacing / 2);
  if (t.kind === "mirror")
    return t.clip ? `${e}
    float side = abs(d) - ${n};
    SDF a = ${r}(p + axis * (${v(t.side)} * side - d));
    ${t.spacing ? "a.dist = max(a.dist, -side);" : ""}
    return a;` : `${e}
    SDF a = ${r}(p - axis * ${n});
    SDF b = ${r}(p - axis * (2.0 * d + ${n}));
    return opUnion(a, b);`;
  const [i, a] = t.range, c = v(t.spacing), u = Number.isFinite(i), l = Number.isFinite(a), d = (h) => `float shift = ${c} * float(${h});
        vec3 q = p - axis * shift;
        ${t.mirror ? "if ((" + h + " & 1) != 0) q -= axis * (2.0 * (d - shift));" : ""}
        SDF b = ${r}(q);
        ${t.clip ? "b.dist = max(b.dist, abs(d - shift) - " + n + ");" : ""}`;
  let f = `int lo = ${i}, hi = ${a};`;
  if (!u || !l) {
    const h = t.clip ? t.spacing / 2 : T(t.child, t.normal);
    if (h === void 0) throw Error("Open repeat needs a bounded field, clip: true or a finite range");
    const y = h + (t.clip ? 0 : Math.abs(t.offset));
    f = `int nearCell = int(floor(d / ${c} + 0.5));
    ${u ? "nearCell = max(nearCell, " + i + ");" : ""}
    ${l ? "nearCell = min(nearCell, " + a + ");" : ""}
    float reach;
    {
        ${d("nearCell")}
        reach = max(0.0, b.dist + ${v(y)});
    }
    int lo = int(floor((d - reach) / ${c}));
    int hi = int(ceil((d + reach) / ${c}));
    ${u ? "lo = max(lo, " + i + ");" : ""}
    ${l ? "hi = min(hi, " + a + ");" : ""}`;
  }
  return `${e}
    ${f}
    SDF a = SDF(0.0, vec3(0.0));
    for (int i = lo; i <= hi; ++i) {
        ${d("i")}
        if (i == lo) a = b;
        else a = opUnion(a, b);
    }
    return a;`;
}
const it = { union: "opUnion", subtract: "opSubtract", intersect: "opIntersection" };
function Rt({ geometry: t, optimizeMap: r = !0, onOptimizationReport: e, ...n }) {
  if ("map" in n) throw Error("sdf.compile takes geometry instead of map");
  const i = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Set(), c = [];
  let u = 0;
  function l({ name: f, source: h, struct: y }) {
    if (i.get(f) !== h) {
      if (i.has(f) || f === "map" || y && a.has(y))
        throw Error("Conflicting GLSL definition: " + f);
      y && a.add(y), i.set(f, h);
    }
  }
  function d(f, h, y) {
    const M = [];
    function F(z, m = "SDF") {
      const C = "pmValue" + u++;
      return M.push(m + " " + C + " = " + z + ";"), C;
    }
    function _(z, m, C) {
      return z.map((o) => typeof o == "number" || Array.isArray(o) ? D(o) : R(o, m));
    }
    function R(z, m, C) {
      const o = E(z);
      switch (o.kind) {
        case "optimization":
          return R(o.child, m, o.enabled);
        case "leaf": {
          o.definition && l(o.definition);
          const s = o.position.some(Boolean) ? "(" + m + " - " + D(o.position) + ")" : m, b = O(s, o.rotation);
          return F(et(o, b, _(o.values, b)));
        }
        case "union": {
          const s = R(o.items[0], m);
          for (const b of o.items.slice(1)) {
            const x = R(b, m);
            M.push(s + " = opUnion(" + s + ", " + x + ");");
          }
          return s;
        }
        case "binary": {
          const s = R(o.a, m), b = R(o.b, m), x = it[o.op] + (o.width ? "Smooth" : ""), $ = F(x + "(" + s + ", " + b + (o.width ? ", " + v(o.width) : "") + ")");
          if (o.material !== "surface") {
            const Q = Array.isArray(o.material) ? D(o.material) : (o.material === "a" ? s : b) + ".matID";
            M.push($ + ".matID = " + Q + ";");
          }
          return $;
        }
        case "material": {
          const s = R(o.child, m);
          return M.push(s + ".matID = " + D(o.id) + ";"), s;
        }
        case "translate":
          return R(o.child, F(m + " - " + D(o.by), "vec3"));
        case "rotate":
        case "scale": {
          const s = D(o.pivot), b = "(" + m + " - " + s + ")", x = o.kind === "rotate" ? O(b, o.angles) : b + " / " + v(o.factor), $ = R(o.child, F(s + " + " + x, "vec3"));
          return o.kind === "scale" && M.push($ + ".dist *= " + v(o.factor) + ";"), $;
        }
        case "warp": {
          l(o.definition);
          const s = k(o.child), b = "SDFBounds(" + [!!s, v((s == null ? void 0 : s.outerRadius) ?? 0), (s == null ? void 0 : s.innerRadius) !== void 0, v((s == null ? void 0 : s.innerRadius) ?? 0)].join(", ") + ")", x = F(H(o.definition, m, _(o.values, m), b), "vec4"), $ = R(o.child, x + ".xyz");
          return M.push($ + ".dist *= " + x + ".w;"), $;
        }
        case "mirror":
        case "repeat": {
          const s = "pmChild" + u++, b = "pmPattern" + u++;
          return d(o.child, s), l({ name: b, source: "SDF " + b + `(vec3 p) {
    ` + nt(o, s) + `
}` }), F(b + "(" + m + ")");
        }
      }
    }
    const Z = R(f, "p");
    if (M.push("return " + Z + ";"), i.has(h)) throw Error("Conflicting GLSL definition: " + h);
    i.set(h, "SDF " + h + `(vec3 p) {
    ` + M.join(`
    `) + `
}`);
  }
  return d(t, "map"), e == null || e(c), { ...n, map: [...i.values()].join(`
`) };
}
export {
  Rt as compile,
  ot as define,
  gt as disableMapOptimization,
  wt as enableMapOptimization,
  pt as intersect,
  dt as mirror,
  ft as repeat,
  ct as rotate,
  ut as scale,
  at as shape,
  vt as smoothIntersect,
  bt as smoothSubtract,
  mt as smoothUnion,
  ht as subtract,
  st as translate,
  lt as union,
  yt as withMaterial
};
