var k = Object.defineProperty;
var q = (t, a, e) => a in t ? k(t, a, { enumerable: !0, configurable: !0, writable: !0, value: e }) : t[a] = e;
var O = (t, a, e) => q(t, typeof a != "symbol" ? a + "" : a, e);
class Y {
  constructor(a) {
    O(this, "releases", []);
    this.gl = a;
  }
  own(a, e, r) {
    if (!a) throw Error(`Could not create a WebGL ${r}`);
    return this.releases.push(() => e.call(this.gl, a)), a;
  }
  texture() {
    return this.own(this.gl.createTexture(), this.gl.deleteTexture, "texture");
  }
  framebuffer() {
    return this.own(this.gl.createFramebuffer(), this.gl.deleteFramebuffer, "framebuffer");
  }
  shader(a) {
    return this.own(this.gl.createShader(a), this.gl.deleteShader, "shader");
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
    for (let a = this.releases.length - 1; a >= 0; a--) this.releases[a]();
    this.releases.length = 0;
  }
}
const z = (t, a, e) => {
  const { gl: r } = t, o = t.shader(a);
  if (r.shaderSource(o, e), r.compileShader(o), r.getShaderParameter(o, r.COMPILE_STATUS))
    return o;
  const d = r.getShaderInfoLog(o);
  throw new Error(`createShader: ${a === r.VERTEX_SHADER ? "VERTEX" : "FRAGMENT"}: ${d}`);
}, C = (t, a) => {
  const { gl: e } = t, r = t.texture();
  return e.bindTexture(e.TEXTURE_2D, r), e.texImage2D(e.TEXTURE_2D, 0, e.RGBA32F, a.width, a.height, 0, e.RGBA, e.FLOAT, null), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MIN_FILTER, e.NEAREST), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MAG_FILTER, e.NEAREST), e.bindTexture(e.TEXTURE_2D, null), r;
}, P = (t, a) => {
  const { gl: e } = t, r = t.framebuffer();
  return e.bindFramebuffer(e.FRAMEBUFFER, r), a.forEach((o, s) => {
    e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0 + s, e.TEXTURE_2D, o, 0);
  }), e.bindFramebuffer(e.FRAMEBUFFER, null), r;
}, A = (t, a, e, r, o, s, d = null) => {
  const { gl: n } = t, l = z(t, n.VERTEX_SHADER, a), i = z(t, n.FRAGMENT_SHADER, e), m = t.program();
  if (n.attachShader(m, l), n.attachShader(m, i), n.linkProgram(m), !n.getProgramParameter(m, n.LINK_STATUS)) {
    const f = n.getProgramInfoLog(m);
    throw new Error(`createProgram: ${f}`);
  }
  const u = (f) => n.useProgram(m);
  u();
  const h = {};
  r.forEach((f) => {
    h[f] = n.getAttribLocation(m, f);
  });
  const c = {};
  o.forEach((f) => {
    c[f] = n.getUniformLocation(m, f);
  });
  const v = t.vertexArray();
  n.bindVertexArray(v);
  const T = t.buffer();
  n.bindBuffer(n.ARRAY_BUFFER, T), n.bufferData(n.ARRAY_BUFFER, new Float32Array([-1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0]), n.STATIC_DRAW), n.enableVertexAttribArray(h.aPosition), n.vertexAttribPointer(h.aPosition, 3, n.FLOAT, !1, 0, 0);
  const E = t.buffer();
  n.bindBuffer(n.ARRAY_BUFFER, E), n.bufferData(n.ARRAY_BUFFER, new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]), n.STATIC_DRAW), h.aTexcoord >= 0 && (n.enableVertexAttribArray(h.aTexcoord), n.vertexAttribPointer(h.aTexcoord, 2, n.FLOAT, !1, 0, 0));
  const p = t.buffer();
  n.bindBuffer(n.ELEMENT_ARRAY_BUFFER, p), n.bufferData(n.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), n.STATIC_DRAW);
  const _ = (f) => {
    u(), n.bindVertexArray(v), n.bindFramebuffer(n.FRAMEBUFFER, d), d && n.drawBuffers(s ?? [n.NONE]);
  }, x = ({ resolution: f, x: S = 0, y: b = 0 }) => {
    n.viewport(S, b, f.width, f.height), n.drawElements(n.TRIANGLES, 6, n.UNSIGNED_SHORT, 0), n.finish();
  }, y = (f) => {
    n.bindVertexArray(null), n.bindBuffer(n.ARRAY_BUFFER, null), n.bindBuffer(n.ELEMENT_ARRAY_BUFFER, null), n.bindFramebuffer(n.FRAMEBUFFER, null);
  };
  return y(), {
    ...h,
    ...c,
    prep: _,
    draw: x,
    post: y
  };
};
function $(t, a) {
  let e = C(t, a), r = C(t, a);
  return {
    get input() {
      return e;
    },
    get output() {
      return r;
    },
    swap() {
      const o = e;
      e = r, r = o;
    }
  };
}
const j = ({ resources: t, SHADERS: a, resolution: e, tileSize: r, keepSweepHistory: o, camera: s, printView: d }) => {
  const n = t.gl, l = P(t, []), i = A(
    t,
    a.vert.quad,
    a.pass.draw,
    ["aPosition", "aTexcoord"],
    [
      "uSample",
      "uTime",
      "uResolution",
      "uTexture",
      "uCanvasResolution",
      "uvOffset",
      "uvScale",
      "uCameraPosition",
      "uCameraLookAt",
      "uFocalLength",
      "uSensorHeight",
      "uApertureRadius",
      "uFocusDistance",
      "uOrthoScale",
      "uViewOffset",
      "uFilmShift"
    ],
    [n.COLOR_ATTACHMENT0],
    l
  ), m = { width: r, height: r }, g = $(t, m), u = o ? C(t, e) : null;
  if (o) {
    if (n.bindFramebuffer(n.FRAMEBUFFER, l), n.framebufferTexture2D(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, u, 0), !u || n.checkFramebufferStatus(n.FRAMEBUFFER) !== n.FRAMEBUFFER_COMPLETE)
      throw Error("Could not allocate progressive preview history");
    n.bindFramebuffer(n.FRAMEBUFFER, null);
  }
  function h(c, v) {
    const T = (v == null ? void 0 : v.offset) ?? 0, [E, p, _] = c.position, x = Math.hypot(E - c.lookAt[0], p - c.lookAt[1], _ - c.lookAt[2]), y = (v == null ? void 0 : v.distance) ?? x;
    if (!Number.isFinite(x) || x <= 0 || !(Number.isFinite(c.sensorHeight) && c.sensorHeight > 0) || !(Number.isFinite(c.focalLength) && c.focalLength > 0) || !Number.isFinite(c.fStop))
      throw new Error("Camera requires a finite lens and distinct position and look-at points");
    const f = c.orthoScale ?? 0;
    if (!Number.isFinite(f) || f < 0) throw new Error("Invalid orthographic scale");
    if (v && (!Number.isFinite(T) || !(y > 0 && Number.isFinite(y)) || f > 0))
      throw new Error("Print views require a perspective camera, finite offset and positive registration distance");
    i.prep(), n.uniform3fv(i.uCameraPosition, c.position), n.uniform3fv(i.uCameraLookAt, c.lookAt), n.uniform1f(i.uFocalLength, c.focalLength), n.uniform1f(i.uSensorHeight, c.sensorHeight), n.uniform1f(i.uApertureRadius, v || c.fStop <= 0 ? 0 : c.focalLength / (2 * c.fStop)), n.uniform1f(i.uFocusDistance, x), n.uniform1f(i.uOrthoScale, f), n.uniform1f(i.uViewOffset, T), n.uniform1f(i.uFilmShift, T === 0 ? 0 : -T / y), i.post();
  }
  return h(s, d), {
    beginView: h,
    execute: ({ bucket: c, sample: v, elapsedTime: T, restoreHistory: E, saveHistory: p }) => {
      const { x: _, y: x } = c, y = Math.min(r, e.width - _), f = Math.min(r, e.height - x), S = g.input, b = g.output;
      i.prep(), n.activeTexture(n.TEXTURE0), n.bindTexture(n.TEXTURE_2D, S), u && E && (n.framebufferTexture2D(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, u, 0), n.copyTexSubImage2D(n.TEXTURE_2D, 0, 0, 0, _, x, y, f)), n.framebufferTexture2D(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, b, 0), n.drawBuffers([n.COLOR_ATTACHMENT0]), n.uniform2fv(i.uvOffset, c.uvOffset), n.uniform2fv(i.uvScale, c.uvScale), n.uniform1i(i.uSample, v), n.uniform1f(i.uTime, T / 1e3), n.uniform2fv(i.uResolution, [c.size, c.size]), n.uniform2fv(i.uCanvasResolution, [e.width, e.height]), n.uniform1i(i.uTexture, 0);
      const D = y < r || f < r;
      D && (n.scissor(0, 0, y, f), n.enable(n.SCISSOR_TEST));
      try {
        i.draw({ resolution: m }), u && p && (n.bindTexture(n.TEXTURE_2D, u), n.copyTexSubImage2D(n.TEXTURE_2D, 0, _, x, 0, 0, y, f));
      } finally {
        D && n.disable(n.SCISSOR_TEST), i.post();
      }
      return g.swap(), b;
    }
  };
}, K = ({ resources: t, SHADERS: a }) => {
  const e = t.gl, r = { width: e.drawingBufferWidth, height: e.drawingBufferHeight }, o = t.texture();
  e.bindTexture(e.TEXTURE_2D, o), e.texStorage2D(e.TEXTURE_2D, 1, e.RGBA8, r.width, r.height), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MIN_FILTER, e.LINEAR), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MAG_FILTER, e.LINEAR), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_WRAP_S, e.CLAMP_TO_EDGE), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_WRAP_T, e.CLAMP_TO_EDGE), e.bindTexture(e.TEXTURE_2D, null);
  const s = P(t, [o]), d = ["aPosition", "aTexcoord"], n = A(
    t,
    a.vert.quad,
    a.pass.view,
    d,
    ["uTexture", "uCanvasResolution"],
    [e.COLOR_ATTACHMENT0],
    s
  );
  if (n.prep(), e.checkFramebufferStatus(e.FRAMEBUFFER) !== e.FRAMEBUFFER_COMPLETE)
    throw Error("Could not allocate the post-processing image");
  e.clearColor(0, 0, 0, 1), e.clear(e.COLOR_BUFFER_BIT), n.post();
  const l = A(t, a.vert.quad, a.pass.post, d, ["uTexture"]), i = { resolution: r }, m = (u) => {
    l.prep(), e.activeTexture(e.TEXTURE0), e.bindTexture(e.TEXTURE_2D, o), e.uniform1i(l.uTexture, 0), l.draw(u), l.post();
  };
  let g = !1;
  return {
    execute: (u, h, c) => {
      const v = {
        x: u.x,
        y: u.y,
        resolution: { width: u.size, height: u.size }
      };
      n.prep(), e.activeTexture(e.TEXTURE0), e.bindTexture(e.TEXTURE_2D, h), e.uniform1i(n.uTexture, 0), n.uCanvasResolution && e.uniform2f(n.uCanvasResolution, e.drawingBufferWidth, e.drawingBufferHeight), n.draw(v), n.post(), g = !c, m(c ? i : v);
    },
    finishPreview: () => {
      g && m(i);
    }
  };
};
function Q({ width: t, height: a }, e) {
  if (!Number.isSafeInteger(e) || e <= 0) throw Error("Tile size must be a positive integer");
  const r = Math.min(e, Math.max(t, a)), o = [];
  for (let s = 0; s < t; s += r)
    for (let d = 0; d < a; d += r) {
      const n = s / t, l = d / a;
      o.push({ x: s, y: d, size: r, uvOffset: [n, l], uvScale: [(s + r) / t - n, (d + r) / a - l] });
    }
  return o;
}
var J = `SDF map(vec3 point) {
    return SDF(sdSphere(point, 1.0), vec3(0.0));
}`, Z = `Material getMaterial(vec3 id, int steps, float facingRatio, vec3 point, vec3 normal) {
    return newMaterial(id);
}`, nn = `vec3 environment(vec3 direction) {
    vec3 sky = mix(vec3(0.12), vec3(0.35, 0.50, 0.75), 0.5 + 0.5 * direction.y);
    vec3 toSun = normalize(vec3(-0.6, 0.8, 0.75));
    float sun = smoothstep(0.95, 0.98, dot(direction, toSun));
    return sky + vec3(5.0) * sun;
}`;
function I({
  map: t = J,
  surfaceMaterial: a = Z,
  environment: e = nn,
  nextCutFace: r,
  camera: o = { position: [0, 0, 4], lookAt: [0, 0, 0], focalLength: 35, sensorHeight: 24, fStop: 0 }
} = {}) {
  return { map: t, surfaceMaterial: a, environment: e, nextCutFace: r, camera: o };
}
const en = 4, tn = 8;
var an = `#version 300 es

precision highp int;
precision highp float;

#define PI 3.1415926535897932384626433832795
#define TAU 6.283185307179586476925286766559
#define RECIPROCAL_PI (1.0 / PI)
#define BASE_SCALE 1024.0

#define MAX_DIST 128

#define MAX_STEPS 2048
#define STEP_SCALE 1.0
#define EPSILON 0.0001
#define NUDGE (EPSILON * 2.0)
#define SSS_STEP 0.1

#define ROULETTE_DEPTH _ROULETTE_DEPTH_

#ifdef DEBUG_DRAW_NORMALS
#define MAX_SURFACE_HITS 1
#else
#define MAX_SURFACE_HITS _MAX_SURFACE_HITS_
#endif

#define CL(T, x, y) clamp((T), 0., 1.)
#define SS(T, x, y) smoothstep(x, y, T)
#define CL01(T) CL((T), 0., 1.)
#define SS01(T) SS((T), 0., 1.)
#define SSCL01(T) CL01(SS01(T))
#define MAP(n, a, b, x, y) (((n - a) / (b - a)) * (y - x) + x)
#define MPV(n, x, y) (MAP(CL01(n), 0.0, 1.0, x, y))
#define MPS(n, x, y) (MAP(n, -1.0, 1.0, x, y))
#define MPR(n, v) (((n) / (1.0)) * (v - (-v)) + (-v))
#define isNaN(x) ((x) != (x))
#define isInf(x) ((x) == (x) + 1.)
#define atan2(x, y) (atan(y, x))

vec3 linearToGamma(const in vec3 linearColor) { return pow(linearColor, vec3(0.4545)); }

vec3 gammaToLinear(const in vec3 gammaColor) { return pow(gammaColor, vec3(2.2)); }`, rn = `uniform int uSample;
uniform float uTime;
uniform vec2 uResolution;
uniform sampler2D uTexture;`, on = `in vec3 aPosition;
in vec2 aTexcoord;

out vec2 vTexcoord;

void main() {
    gl_Position = vec4(aPosition, 1.0);
    vTexcoord = aTexcoord;
}`, cn = `vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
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

    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`, sn = `uint pcgBits(inout uint rngState) {
    rngState = rngState * 747796405u + 2891336453u;
    uint result = ((rngState >> ((rngState >> 28) + 4u)) ^ rngState) * 277803737u;
    result = (result >> 22) ^ result;
    return result;
}

float rand(inout uint rngState) { return float(pcgBits(rngState)) / 4294967296.0; }

vec2 randDiskDistribution(inout uint rngState) {
    float r = sqrt(rand(rngState));
    float phi = 2.0 * PI * rand(rngState);
    float x = r * cos(phi);
    float y = r * sin(phi);
    return vec2(x, y);
}

vec2 randUniformDisk(inout uint rngState) {
    float angle = rand(rngState) * TAU;
    vec2 radius = vec2(cos(angle), sin(angle));
    return sqrt(rand(rngState)) * radius;
}

vec2 randGaussianDisk(inout uint rngState) {
    float r = sqrt(-2.0 * log(rand(rngState)));
    float angle = rand(rngState) * TAU;
    return vec2(cos(angle), sin(angle)) * r;
}

vec2 randAnisotropicDisk(inout uint rngState, float xAspect, float yAspect) {
    float angle = rand(rngState) * TAU;
    float radius = sqrt(rand(rngState));
    return vec2(cos(angle) * xAspect, sin(angle) * yAspect) * radius;
}

vec2 randHexagonalDisk(inout uint rngState) {
    float angle = rand(rngState) * TAU;
    float radius = sqrt(rand(rngState));

    vec2 point = vec2(cos(angle), sin(angle)) * radius;

    const vec2 hexOffsets[6] = vec2[](vec2(1.0, 0.0),               
                                      vec2(0.5, sqrt(3.0) / 2.0),   
                                      vec2(-0.5, sqrt(3.0) / 2.0),  
                                      vec2(-1.0, 0.0),              
                                      vec2(-0.5, -sqrt(3.0) / 2.0), 
                                      vec2(0.5, -sqrt(3.0) / 2.0)   
    );

    int hexIndex = int(rand(rngState) * 6.0);
    vec2 hexOffset = hexOffsets[hexIndex];

    return point + hexOffset * (radius / 2.0);
}`, ln = `void orthonormalBasis(in vec3 n, out vec3 tangent, out vec3 bitTangent) {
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

vec3 cosineSampleHemisphere(vec3 n, inout uint rngState) {
    float u = rand(rngState);
    float v = rand(rngState);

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

vec3 randomVector(inout uint rngState) { return normalize(vec3(rand(rngState), rand(rngState), rand(rngState))); }

vec3 uniformSampleSphere(inout uint rngState) {
    float u = rand(rngState); 
    float v = rand(rngState); 
    float z = 1.0 - 2.0 * u;  
    float phi = 2.0 * PI * v; 
    float r = sqrt(max(0.0, 1.0 - z * z));
    float x = r * cos(phi);
    float y = r * sin(phi);
    return vec3(x, y, z);
}

vec3 sampleHenyeyGreenstein(float anisotropy, inout uint rngState) {
    float g = clamp(anisotropy, -0.9999, 0.9999);
    float u1 = rand(rngState);
    float u2 = rand(rngState);

    
    float cosTheta;
    if (abs(g) < 1e-5) {
        
        cosTheta = 1.0 - 2.0 * u1;
    } else {
        
        float squareTerm = (1.0 - g * g) / max(1e-5, (1.0 - g + 2.0 * g * u1));
        cosTheta = (1.0 + g * g - squareTerm * squareTerm) / (2.0 * g);
    }

    
    float phi = 2.0 * PI * u2;

    
    float sinTheta = sqrt(max(0.0, 1.0 - cosTheta * cosTheta));
    float x = sinTheta * cos(phi);
    float y = sinTheta * sin(phi);
    float z = cosTheta;

    return vec3(x, y, z);
}

bool sameHemiSphere(const in vec3 wo, const in vec3 wi, const in vec3 n) { return dot(wo, n) * dot(wi, n) > 0.0; }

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

float average(vec3 color) { return (color.r + color.g + color.b) / 3.0; }`, fn = `uniform vec3 uCameraPosition;
uniform vec3 uCameraLookAt;
uniform float uFocalLength;
uniform float uSensorHeight;
uniform float uApertureRadius;
uniform float uFocusDistance;
uniform float uOrthoScale;
uniform float uViewOffset;
uniform float uFilmShift;

void cameraRayProjection(vec2 uv, out vec3 rayOrigin, out vec3 rayDirection, inout uint rngState) {
    vec3 forward = normalize(uCameraLookAt - uCameraPosition);
    vec3 worldUp = (forward.x == 0.0 && forward.z == 0.0) ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(forward, worldUp));
    vec3 up = normalize(cross(right, forward));
    if (uOrthoScale > 0.0) {
        rayOrigin = uCameraPosition + right * uv.x * uOrthoScale + up * uv.y * uOrthoScale;
        rayDirection = normalize(forward);
        return;
    }

    float fov = 2.0 * atan(uSensorHeight / (2.0 * uFocalLength));
    vec2 film = uv * fov;
    mat3 cameraToWorld = mat3(right, up, -forward);
    if (uApertureRadius <= 0.0) {
        
        rayOrigin = uCameraPosition + right * uViewOffset;
        film.x += uFilmShift;
        rayDirection = cameraToWorld * normalize(vec3(film, -1.0));
        return;
    }

    vec3 direction = cameraToWorld * normalize(vec3(film, -1.0));
    vec2 lens = randHexagonalDisk(rngState) * uApertureRadius;
    vec3 apertureOffset = -right * lens.x + up * lens.y;
    rayOrigin = uCameraPosition + apertureOffset;
    vec3 focalPoint = uCameraPosition + direction * uFocusDistance;
    rayDirection = normalize(focalPoint - rayOrigin);
}`, un = `struct SDF {
    float dist;
    vec3 matID;
};

float sdPlane(vec3 p, vec3 n, float h) { return dot(p, n) + h; }

float sdPlane(vec3 p, vec4 v) { return sdPlane(p, v.xyz, v.w); }

float sdSphere(vec3 p, float s) { return length(p) - s; }

float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdCappedCylinder(vec3 p, float h, float r) {
    vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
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

    return sqrt((sign(dot(cross(v21, nor), p1)) + sign(dot(cross(v32, nor), p2)) + sign(dot(cross(v43, nor), p3)) + sign(dot(cross(v14, nor), p4)) < 3.0) ? min(min(dot2(v21 * clamp(dot(v21, p1) / dot2(v21), 0.0, 1.0) - p1), dot2(v32 * clamp(dot(v32, p2) / dot2(v32), 0.0, 1.0) - p2)), min(dot2(v43 * clamp(dot(v43, p3) / dot2(v43), 0.0, 1.0) - p3), dot2(v14 * clamp(dot(v14, p4) / dot2(v14), 0.0, 1.0) - p4))) : dot(nor, p1) * dot(nor, p1) / dot2(nor));
}

mat3 rotmat(vec3 axis, float angle) {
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
}

float fOpUnionStairs(float a, float b, float r, float n) {
    float s = r / n;
    float u = b - r;
    return min(min(a, b), 0.5 * (u + a + abs((mod(u - a + s, 2.0 * s)) - s)));
}

SDF opUnion(SDF a, SDF b) {
    if (a.dist < b.dist)
        return a;
    return b;
}

SDF opUnionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 + 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) - k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opUnionStairs(SDF a, SDF b, float r, float n, float k) {
    float h = clamp(0.5 + 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = fOpUnionStairs(a.dist, b.dist, r, n);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}

SDF opIntersection(SDF a, SDF b) {
    if (a.dist > b.dist)
        return a;
    return b;
}

SDF opIntersectionSmooth(SDF a, SDF b, float k) {
    float h = clamp(0.5 - 0.5 * (b.dist - a.dist) / k, 0.0, 1.0);
    float dist = mix(b.dist, a.dist, h) + k * h * (1.0 - h);
    vec3 mat = mix(b.matID, a.matID, h);
    return SDF(dist, mat);
}`, dn = `#include <geometricAttenuation>
#include <normalDistribution>
#include <reflectance>
#include <diffuse>

float sheenKernel(vec3 n, vec3 view, vec3 light, vec3 facet, float width) {
    float grazing = 1.0 - CL01(dot(view, facet));
    return grazing * G_Smith(n, view, light, width * width);
}

vec4 BSDF(vec3 rayIncoming, out vec3 rayOutgoing, inout Ray ray, in Material mat, inout Trace trace, inout uint rngState) {

    trace.hasBeenRefracted = trace.isRefracted;
    mat.albedo = boundedReflectance(mat.albedo);

    if (mat.anisotropy != 0.0) {
        float ani = abs(mat.anisotropy);
        if (mat.anisotropy > 0.0) {
            mat.roughnessX = mix(mat.roughness, 1.0, ani);
            mat.roughnessY = mat.roughness;
        } else if (mat.anisotropy < 0.0) {
            mat.roughnessX = mat.roughness;
            mat.roughnessY = mix(mat.roughness, 1.0, ani);
        }
    } else {
        mat.roughnessX = mat.roughnessY = mat.roughness;
    }

    
    mat.roughnessX = max(mat.roughnessX, 1e-4);
    mat.roughnessY = max(mat.roughnessY, 1e-4);

    vec3 t, b;
    vec3 n = normalize(ray.normal);
    orthonormalBasis(n, t, b);

    vec3 viewLocal = toLocal(t, b, n, rayIncoming);
    vec3 h = D_GGX_VNDF(viewLocal, mat.roughnessX, mat.roughnessY, rngState);
    if (h.z < 0.0)
        h = -h;
    h = normalize(toWorld(t, b, n, h));

    float sheen = CL01(mat.sheen);
    float sheenRoughness = MPV(mat.sheenRoughness, 1e-5, 0.2);
    vec3 sheenReflectance = vec3(0.0);
    float sheenSelectionFactor = 0.0;
    float sheenBaseLoss = 0.0;
    if (sheen > 0.0) {
        vec3 h_sheen = D_GGX_VNDF(viewLocal, sheenRoughness, sheenRoughness, rngState);
        if (h_sheen.z < 0.0)
            h_sheen = -h_sheen;
        h_sheen = normalize(toWorld(t, b, n, h_sheen));

        vec3 view = normalize(rayIncoming);
        sheenSelectionFactor = 1.0 - clamp(abs(dot(view, h_sheen)), 1e-5, 1.0);
        vec3 tint = mat.sheenColor == vec3(0.0) ? vec3(1.0) : mat.sheenColor;
        sheenReflectance = boundedReflectance(sheen * tint);
        float peak = max(sheenReflectance.r, max(sheenReflectance.g, sheenReflectance.b));

        
        
        
        vec3 light = reflect(-view, h_sheen);
        float pdfWithoutD = pdfGGXVisibleReflection(CL01(dot(n, view)), sheenRoughness, 1.0);
        float albedoSample = sheenKernel(n, view, light, h_sheen, sheenRoughness)
                           * max(dot(n, light), 0.0) / pdfWithoutD;
        sheenBaseLoss = peak * albedoSample;
    }

    float coatWidth = max(mat.clearcoatRoughness, 1e-4);
    vec3 h_clearcoat = n;
    if (mat.clearcoat > 0.0) {
        h_clearcoat = D_GGX_VNDF(viewLocal, coatWidth, coatWidth, rngState);
        if (h_clearcoat.z < 0.0)
            h_clearcoat = -h_clearcoat;
        h_clearcoat = normalize(toWorld(t, b, n, h_clearcoat));
    }

    
    vec3 v = normalize(-rayIncoming);
    float cosIncident = CL01(abs(dot(v, h)));
    float cosTheta = max(1e-5, cosIncident);

    float metallic = CL01(mat.metallic);
    vec3 F_metal = metallic > 0.0 ? F_Schlick(cosTheta, mat.albedo) : vec3(0.0);

    
    float iorIncident = trace.isRefracted ? trace.lastIOR : 1.0;
    float iorTransmitted = trace.isRefracted ? 1.0 : mat.ior;
    vec3 F_dielectric = vec3(F_Dielectric(cosIncident, iorIncident, iorTransmitted));

    float cosThetaClearcoat = CL01(abs(dot(v, h_clearcoat)));
    float F_clearcoat = mat.clearcoat > 0.0 ? F_Dielectric(cosThetaClearcoat, 1.0, 1.5) : 0.0;

    vec3 F = mix(F_dielectric, F_metal, metallic);
    float F_luma = CL01(luma(F));

    
    float diffuse = CL01(luma(mat.albedo));
    float subsurface = CL01(mat.subsurface);
    float clearcoat = CL01(mat.clearcoat);
    float transmission = CL01(mat.transmission);

    
    float opaqueDielectric = (1.0 - metallic) * (1.0 - transmission);
    float transmittingDielectric = (1.0 - metallic) * transmission;
    
    float coveredBase = opaqueDielectric * (1.0 - sheenBaseLoss);
    F -= opaqueDielectric * sheenBaseLoss * F_dielectric;
    float diffuseShare = 1.0 - subsurface;
    float diffuseW = diffuseShare * diffuse;
    float sheenW = sheen * sheenSelectionFactor;
    float subsurfaceStrength = subsurface * (1.0 - F_dielectric.r);

    float subsurfaceW = subsurfaceStrength;

    float sumDiffuseLike = diffuseW + sheenW + subsurfaceW;
    if (sumDiffuseLike > 0.0) {
        float scale = opaqueDielectric / sumDiffuseLike;
        diffuseW *= scale;
        sheenW *= scale;
        subsurfaceW *= scale;
    }

    
    float clearcoatW = clearcoat * F_clearcoat;
    float baseShare = 1.0 - clearcoatW;
    float reflectW = F_luma;
    vec3 transmittance = transmittingDielectric * (1.0 - F_dielectric);
    float refractW = transmittance.r; 

    float baseSum = diffuseW + sheenW + subsurfaceW + reflectW + refractW;
    float baseScale = baseShare / max(1.0, baseSum);
    diffuseW *= baseScale;
    sheenW *= baseScale;
    subsurfaceW *= baseScale;
    reflectW *= baseScale;
    refractW *= baseScale;

    
    float cdf[6];
    cdf[0] = diffuseW;
    cdf[1] = cdf[0] + sheenW;
    cdf[2] = cdf[1] + subsurfaceW;
    cdf[3] = cdf[2] + reflectW;
    cdf[4] = cdf[3] + clearcoatW;
    cdf[5] = cdf[4] + refractW;

    vec4 bsdf = vec4(0.0);
    float rnd = rand(rngState);

    if (rnd < cdf[0]) 
    {
        rayOutgoing = cosineSampleHemisphere(n, rngState);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoV = CL01(NoV);
        NoL = CL01(NoL);

        float diffusePDF = NoV / PI;

        vec3 diffuseBRDF = evaluateEON(mat.albedo, CL01(mat.roughness), NoL, NoV, dot(l, v));
        bsdf.rgb = coveredBase * diffuseShare * (1.0 - F_dielectric) * diffuseBRDF;
        bsdf.a = diffuseW * diffusePDF;

    } else if (rnd < cdf[1]) 
    {
        
        vec3 facetLocal = D_GGX_VNDF(viewLocal, sheenRoughness, sheenRoughness, rngState);
        vec3 facet = normalize(toWorld(t, b, n, facetLocal));
        rayOutgoing = reflect(-rayIncoming, facet);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoL = CL01(NoL);

        vec3 sheenHalf = normalize(l + v);
        float D = D_GGX_Isotropic(n, sheenHalf, sheenRoughness);
        bsdf.rgb = opaqueDielectric * sheenReflectance * (D * sheenKernel(n, l, v, sheenHalf, sheenRoughness));
        bsdf.a = sheenW * pdfGGXVisibleReflection(NoL, sheenRoughness, D);

    } else if (rnd < cdf[2]) 
    {

        
        float eta = iorIncident / iorTransmitted;
        vec3 refractRay = eta == 1.0 ? -rayIncoming : refract(-rayIncoming, h, eta);

        vec3 currentPos = ray.point + -ray.normal * NUDGE;
        vec3 currentDir = refractRay;
        float cumulativeDistance = 0.0;

        vec3 subsurfaceColor = mat.subsurfaceColor == vec3(0.0) ? mat.albedo : boundedReflectance(mat.subsurfaceColor);

        if (dot(currentDir, ray.normal) >= 0.0 || mat.subsurfaceThickness <= 0.0) {
            rayOutgoing = vec3(0.0);
            return vec4(0.0);
        }

        float fieldDistance = map(currentPos).dist;
        while (cumulativeDistance < mat.subsurfaceThickness) {
            float stepLimit = min(SSS_STEP, mat.subsurfaceThickness - cumulativeDistance);
            float scatterDistance = stepLimit;
            if (mat.scatterCoefficient > 0.0) {
                
                scatterDistance = -log(max(1.0 - rand(rngState), 1e-30)) / mat.scatterCoefficient;
            }
            float travel = min(stepLimit, scatterDistance);
            Ray r = rayMarchStep(currentPos, currentDir, travel, fieldDistance);
            cumulativeDistance += r.dist;
            currentPos = r.point;

            if (r.hit) {

                
                vec3 exitDirection = eta == 1.0 ? currentDir : refract(currentDir, -r.normal, iorTransmitted / iorIncident);
                float cosThetaExit = CL01(dot(currentDir, r.normal));
                float fresnel = F_Dielectric(cosThetaExit, iorTransmitted, iorIncident);
                if (rand(rngState) < fresnel || dot(exitDirection, r.normal) <= 0.0) {
                    currentDir = reflect(currentDir, r.normal);
                    
                    currentPos = r.point - r.normal * (map(r.point).dist + NUDGE);
                    fieldDistance = map(currentPos).dist;
                } else {
                    rayOutgoing = exitDirection;
                    ray.normal = r.normal;
                    ray.point = r.point + r.normal * NUDGE;
                    
                    
                    
                    vec3 sigmaA = max(mat.absorptionCoefficient, 0.0) + max(mat.subsurfaceAbsorption, vec3(0.0));
                    vec3 attenuation = exp(-sigmaA * cumulativeDistance);
                    return vec4(baseShare * coveredBase * subsurfaceStrength * subsurfaceColor * attenuation, subsurfaceW);
                }
            } else if (scatterDistance < stepLimit) {
                vec3 scatterDirLocal = sampleHenyeyGreenstein(mat.anisotropy, rngState);
                vec3 tangent, bitTangent;
                orthonormalBasis(currentDir, tangent, bitTangent);
                currentDir = toWorld(tangent, bitTangent, currentDir, scatterDirLocal);
            }
        }

        
        rayOutgoing = vec3(0.0);
        return vec4(0.0);

    } else if (rnd < cdf[3]) 
    {
        rayOutgoing = reflect(-rayIncoming, h);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoV = CL01(NoV);
        NoL = CL01(NoL);
        vec3 reflectBRDF;
        float reflectPDF;
        if (mat.anisotropy == 0.0) {
            float D = D_GGX_Isotropic(n, h, mat.roughnessX);
            reflectBRDF = F * D * visibilityGGXCorrelated(NoV, NoL, mat.roughnessX);
            
            reflectPDF = pdfGGXVisibleReflection(NoL, mat.roughnessX, D);
        } else {
            vec2 slopeWidth = vec2(mat.roughnessX, mat.roughnessY);
            vec3 halfLocal = toLocal(t, b, n, h);
            vec3 localView = normalize(viewLocal);
            vec3 localLight = toLocal(t, b, n, v);
            float D = D_GGX_Anisotropic(halfLocal, slopeWidth);
            reflectBRDF = F * D * visibilityGGXCorrelated(localView, localLight, slopeWidth);
            reflectPDF = pdfGGXVisibleReflection(localView, slopeWidth, D);
        }

        vec3 specularTint = mat.specularTint == vec3(0.0) ? vec3(1.0) : boundedReflectance(mat.specularTint);
        bsdf.rgb = reflectBRDF * specularTint;
        bsdf.a = reflectW * reflectPDF;

    } else if (rnd < cdf[4]) 
    {
        rayOutgoing = reflect(-rayIncoming, h_clearcoat);

        vec3 v = normalize(rayOutgoing);
        vec3 l = normalize(rayIncoming);

        float NoV = dot(n, v);
        float NoL = dot(n, l);

        if (NoV <= 0. || NoL <= 0.) {
            return vec4(0.0);
        }

        NoV = CL01(NoV);
        NoL = CL01(NoL);
        float D = D_GGX_Isotropic(n, h_clearcoat, coatWidth);
        float visibility = visibilityGGXCorrelated(NoV, NoL, coatWidth);
        float reflection = clearcoatW * D * visibility * NoV;
        return vec4(vec3(reflection), clearcoatW * pdfGGXVisibleReflection(NoL, coatWidth, D));

    } else if (rnd < cdf[5]) 
    {
        float eta = iorIncident / iorTransmitted;
        vec3 incidentView = normalize(rayIncoming);
        rayOutgoing = eta == 1.0 ? -incidentView : refract(-incidentView, h, eta);
        if (dot(n, incidentView) <= 0.0 || dot(n, rayOutgoing) >= 0.0)
            return vec4(0.0);

        trace.isRefracted = !trace.isRefracted;
        trace.lastIOR = iorTransmitted;
        
        if (eta == 1.0) return vec4(baseShare * transmittance, refractW);

        vec2 slopeWidth = vec2(mat.roughnessX, mat.roughnessY);
        vec3 localView = toLocal(t, b, n, incidentView);
        vec3 localLight = toLocal(t, b, n, -rayOutgoing);
        float D = D_GGX_Anisotropic(toLocal(t, b, n, h), slopeWidth);
        float visibility = visibilityGGXCorrelated(localView, localLight, slopeWidth);

        float viewCosHalf = dot(incidentView, h);
        float lightCosHalf = abs(dot(rayOutgoing, h));
        
        float halfDenom = ((eta - 1.0) * (eta + 1.0)) / (eta * viewCosHalf + lightCosHalf);
        float jacobian = lightCosHalf / (halfDenom * halfDenom);
        float halfPdf = ggxVisibleNormalPdfFactor(localView, slopeWidth) * D * viewCosHalf;

        
        bsdf.rgb = transmittance * (4.0 * visibility * D * viewCosHalf * jacobian * eta * eta);
        bsdf.a = refractW * halfPdf * jacobian;
    } else {
        
        rayOutgoing = vec3(0.0);
        return vec4(0.0);
    }

    bsdf.rgb *= baseShare * abs(dot(n, rayOutgoing));

    return bsdf;
}`, vn = `struct Material {
    vec3 albedo;                 
    vec3 emission;               
    float subsurface;            
    vec3 subsurfaceColor;        
    vec3 subsurfaceAbsorption;   
    float subsurfaceThickness;   
    float scatterCoefficient;    
    float metallic;              
    float roughness;             
    vec3 specularTint;           
    float anisotropy;            
    float clearcoat;             
    float clearcoatRoughness;    
    float sheen;                 
    vec3 sheenColor;             
    float sheenRoughness;        
    float transmission;          
    float absorptionCoefficient; 
    float ior;                   

    
    vec3 matID;
    float roughnessX;
    float roughnessY;
};

Material newMaterial(vec3 matID) {
    Material mat;

    mat.albedo = vec3(0.5);
    mat.emission = vec3(0.0);
    mat.subsurface = 0.0;
    mat.subsurfaceColor = vec3(0.0);
    mat.subsurfaceAbsorption = vec3(0.0);
    mat.subsurfaceThickness = 1.0;
    mat.scatterCoefficient = 0.01;
    mat.metallic = 0.0;
    mat.roughness = 0.5;
    mat.specularTint = vec3(0.0);
    mat.anisotropy = 0.0;
    mat.clearcoat = 0.0;
    mat.clearcoatRoughness = 0.1;
    mat.sheen = 0.0;
    mat.sheenColor = vec3(0.0);
    mat.sheenRoughness = 0.1;
    mat.transmission = 0.0;
    mat.absorptionCoefficient = 0.01;
    mat.ior = 1.0;

    mat.matID = matID;
    mat.roughnessX = 0.0;
    mat.roughnessY = 0.0;

    return mat;
}

Material newMaterial() { return newMaterial(vec3(0.0)); }

vec3 boundedReflectance(vec3 color) {
    color = max(color, vec3(0.0));
    float peak = max(color.r, max(color.g, color.b));
    return color / max(1.0, peak);
}`, mn = `struct Ray {
    float dist;
    vec3 matID;
    vec3 point;
    vec3 normal;
    float side;
    int steps;
    bool hit;
};

Ray newRay() {
    Ray ray;
    ray.dist = float(MAX_DIST);
    ray.matID = vec3(-1.0);
    ray.point = vec3(0.0);
    ray.steps = 0;
    ray.hit = false;
    return ray;
}

#include <sdf>

#include <map>
#include <cutFace>

vec3 calcNormal(vec3 p, vec3 rayDirection, float startSide) {
    vec2 e = vec2(EPSILON, 0.0);
    vec3 plus = vec3(map(p + e.xyy).dist, map(p + e.yxy).dist, map(p + e.yyx).dist);
    vec3 minus = vec3(map(p - e.xyy).dist, map(p - e.yxy).dist, map(p - e.yyx).dist);
    vec3 gradient = plus - minus;
    if (dot(gradient, gradient) == 0.0) {
        
        
        gradient = sign(rayDirection) * (map(p).dist - minus);
        
        if (dot(gradient, gradient) == 0.0) return startSide < 0.0 ? rayDirection : -rayDirection;
    }
    return normalize(gradient);
}

Ray rayMarch(vec3 rayOrigin, vec3 rayDirection) {
    float dist = 0.0;
    vec3 point = rayOrigin;
    SDF sdf = map(point);
    float startSide = sign(sdf.dist);
    float lower = 0.0, upper = -1.0;
    float lowerClearance = 0.0, upperClearance = 0.0;
#ifdef SCENE_HAS_CUT_FACES
    const float CELL_GUARD_CLEARANCE = 15.0;
    float nextFaceDist = -1.0;
#endif
    bool hit = false;

    int s = 0;
    for (; s < MAX_STEPS; ++s) {
        if (sdf.dist == 0.0) {
            hit = true;
            break;
        }

        
        
        float clearance = startSide * sdf.dist;
        if (clearance < 0.0) {
            upper = dist;
            upperClearance = clearance;
        } else {
            lower = dist;
            lowerClearance = clearance;
        }

        float nextDist;
        if (upper >= 0.0) {
            if (upper - lower <= EPSILON) {
#ifdef SCENE_HAS_CUT_FACES
                
                
                if (min(lowerClearance, -upperClearance) > 10.0 * EPSILON) {
                    vec4 face = nextCutFace(rayOrigin + rayDirection * lower, rayDirection);
                    float incidence = dot(face.xyz, rayDirection);
                    if (face.w <= upper - lower + 0.04 * EPSILON && abs(incidence) > 1e-6) {
                        dist = clamp(lower + face.w, lower, upper);
                        point = rayOrigin + rayDirection * dist;
                        sdf = map(rayOrigin + rayDirection * (startSide > 0.0 ? upper : lower));
                        vec3 outward = -sign(incidence) * startSide * normalize(face.xyz);
                        return Ray(dist, sdf.matID, point, outward, sign(sdf.dist), s, true);
                    }
                }
#endif
                
                dist = mix(lower, upper, lowerClearance / (lowerClearance - upperClearance));
                point = rayOrigin + rayDirection * dist;
                sdf = map(point);
                hit = true;
                break;
            }
            nextDist = 0.5 * (lower + upper);
        } else {
            nextDist = min(dist + max(clearance * STEP_SCALE, EPSILON), float(MAX_DIST));
#ifdef SCENE_HAS_CUT_FACES
            if (clearance <= CELL_GUARD_CLEARANCE) {
                
                if (nextFaceDist < dist) {
                    nextFaceDist = dist + nextCutFace(point, rayDirection).w;
                }
                if (nextFaceDist <= nextDist && nextFaceDist < float(MAX_DIST)) {
                    
                    
                    float before = max(dist, nextFaceDist - 0.5 * EPSILON);
                    float beforeClearance = clearance;
                    if (before > dist) {
                        beforeClearance = startSide * map(rayOrigin + rayDirection * before).dist;
                    }
                    if (beforeClearance <= 0.0) {
                        nextDist = before;
                    } else {
                        lower = before;
                        lowerClearance = beforeClearance;
                        nextDist = min(nextFaceDist + 0.5 * EPSILON, float(MAX_DIST));
                    }
                    nextFaceDist = -1.0;
                }
            } else {
                nextFaceDist = -1.0;
            }
#endif
        }
        if (nextDist == dist) break;
        dist = nextDist;
        point = rayOrigin + rayDirection * dist;
        sdf = map(point);
    }

    vec3 normal = hit ? calcNormal(point, rayDirection, startSide) : vec3(0.0);
    return Ray(dist, sdf.matID, point, normal, sign(sdf.dist), s, hit);
}

Ray rayMarchStep(vec3 rayOrigin, vec3 rayDirection, float stepSize, inout float fieldDistance) {

    Ray ray;
    ray.dist = stepSize;
    ray.point = rayOrigin + rayDirection * stepSize;
    float start = fieldDistance;
    float end = map(ray.point).dist;
    ray.hit = abs(end) < EPSILON || sign(start) != sign(end);

    
    if (start * end < 0.0) {
        float lo = 0.0, hi = stepSize;
        while (hi - lo > EPSILON) {
            float mid = 0.5 * (lo + hi);
            float field = map(rayOrigin + rayDirection * mid).dist;
            if (sign(field) == sign(start)) {
                lo = mid;
                start = field;
            } else {
                hi = mid;
                end = field;
            }
        }
        ray.dist = mix(lo, hi, start / (start - end));
        ray.point = rayOrigin + rayDirection * ray.dist;
    }
    if (ray.hit) {
        ray.normal = calcNormal(ray.point, rayDirection, fieldDistance);
    } else {
        
        fieldDistance = end;
    }
    return ray;
}`, hn = `struct Trace {
    bool isRefracted;
    bool hasBeenRefracted;
    float lastIOR;
};

#include <rayMarch>

#include <bsdf>

vec4 pathTrace(vec3 rayOrigin, vec3 rayDirection, inout uint rngState) {

    Trace trace;
    trace.isRefracted = false;
    trace.hasBeenRefracted = false;
    trace.lastIOR = 1.0;

    int steps = 0;
    float facingRatio = 0.0;
    vec3 accumulate = vec3(0.0);
    vec3 throughput = vec3(1.0);

    vec3 mediumAbsorption = vec3(0.0);
    int bounce = 0;
    for (bounce = 0; bounce < MAX_SURFACE_HITS; bounce++) {
        Ray ray = rayMarch(rayOrigin, rayDirection);

        
        if (trace.isRefracted)
            throughput *= exp(-ray.dist * mediumAbsorption);

        if (!ray.hit) {
            accumulate += environment(rayDirection) * throughput;
            break;
        }

        facingRatio += dot(-rayDirection, ray.normal);

#ifdef DEBUG_DRAW_NORMALS
        accumulate = gammaToLinear((ray.normal + 1.0) * 0.5);
        break;
#endif

#ifdef DEBUG_DRAW_FACING
        accumulate = vec3(facingRatio);
        break;
#endif

        if (trace.isRefracted)
            ray.normal = -ray.normal;

        Material mat = getMaterial(ray.matID, steps, facingRatio, ray.point, ray.normal);

#ifdef DEBUG_DRAW_MATIDS
        accumulate = mat.matID;
        break;
#endif

        
        vec3 outDirection;
        vec4 bsdf = BSDF(-rayDirection, outDirection, ray, mat, trace, rngState);

        
        accumulate += mat.emission * throughput;

        
        if (!(bsdf.a > 0.0)) break;
        throughput *= bsdf.rgb / bsdf.a;

        
        if (trace.isRefracted && !trace.hasBeenRefracted)
            mediumAbsorption = (1.0 - boundedReflectance(mat.albedo)) * max(mat.absorptionCoefficient, 0.0);

        
        rayDirection = outDirection;
        vec3 offsetNormal = dot(rayDirection, ray.normal) >= 0.0 ? ray.normal : -ray.normal;
        rayOrigin = ray.point + offsetNormal * NUDGE;

        steps += ray.steps;

#ifndef DISABLE_RUSSIAN_ROULETTE
        float peak = max(throughput.r, max(throughput.g, throughput.b));
        if (!(peak > 0.0)) break;
        int surfaceHits = bounce + 1;
        if (surfaceHits >= ROULETTE_DEPTH && surfaceHits < MAX_SURFACE_HITS) {
            
            
            float etaScale = trace.isRefracted ? trace.lastIOR * trace.lastIOR : 1.0;
            float survival = min(1.0, peak * etaScale);
            if (survival < 1.0) {
                if (rand(rngState) >= survival) break;
                throughput /= survival;
            }
        }
#endif
    }

#ifdef DEBUG_DRAW_STEPS
    accumulate = vec3(SSCL01(float(steps) / (float(MAX_STEPS * MAX_SURFACE_HITS) * STEP_SCALE)));
#endif

    return vec4(accumulate, facingRatio);
}`, gn = `#include <materials>
#include <surfaceMaterial>

#include <random>

#include <vectors>

#include <camera>

#include <environment>

#include <pathTrace>

vec2 sampleCameraPixel(uvec2 pixel, uint sampleIndex, out uint rngState) {
    
    uvec3 v = uvec3(pixel, sampleIndex) * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> 16u;
    rngState = v.x + v.y * v.z;

    
    float x = float(pcgBits(rngState) >> 8u);
    float y = float(pcgBits(rngState) >> 8u);
    return vec2(x, y) * (1.0 / 16777216.0) - 0.5;
}

vec4 render(in vec4 accumulatedAverage) {

    vec2 tileOrigin = round(uvOffset * uCanvasResolution);
    vec2 globalPixel = tileOrigin + gl_FragCoord.xy;
    uvec2 pixelIndex = uvec2(globalPixel);
    uint rngState;
    vec2 subPixelJitter = sampleCameraPixel(pixelIndex, uint(uSample), rngState);
    vec2 uv = (globalPixel + subPixelJitter - 0.5 * uCanvasResolution) / uCanvasResolution.y;

    vec3 rayOrigin, rayDirection;
    cameraRayProjection(uv, rayOrigin, rayDirection, rngState);

    vec4 result = pathTrace(rayOrigin, rayDirection, rngState);
    return accumulatedAverage + (result - accumulatedAverage) / float(uSample);
}`, pn = `float dot2(in vec3 v) { return dot(v, v); }
float lenSQ(vec2 v) { return v.x * v.x + v.y * v.y; }
float lenSQ(vec3 v) { return v.x * v.x + v.y * v.y + v.z * v.z; }
float vmax(vec2 v) { return max(v.x, v.y); }
float vmax(vec3 v) { return max(max(v.x, v.y), v.z); }
float vmax(vec4 v) { return max(max(v.x, v.y), max(v.z, v.w)); }
float vmin(vec2 v) { return min(v.x, v.y); }
float vmin(vec3 v) { return min(min(v.x, v.y), v.z); }
float vmin(vec4 v) { return min(min(v.x, v.y), min(v.z, v.w)); }
float luma(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }
float pow2(float x) { return x * x; }`, xn = `const float EON_C1 = 0.5 - 2.0 / (3.0 * PI);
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
}`, yn = `float F_Dielectric(float cosIncident, float iorIncident, float iorTransmitted) {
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

float F_Schlick(float cosTheta, float F0) {
    return F0 + (1.0 - F0) * pow(1.0 - CL01(cosTheta), 5.0); 
}

vec3 F_Schlick(float cosTheta, vec3 F0) {
    return F0 + (vec3(1.0) - F0) * pow(1.0 - CL01(cosTheta), 5.0); 
}`, Sn = `vec3 D_GGX_VNDF(vec3 viewLocal, float roughnessX, float roughnessY, inout uint rngState) {
    vec3 v = normalize(vec3(viewLocal.x * roughnessX, viewLocal.y * roughnessY, viewLocal.z));
    float lensq = v.x * v.x + v.y * v.y;
    vec3 t = lensq > 0. ? vec3(-v.y, v.x, 0) * inversesqrt(lensq) : vec3(1, 0, 0);
    vec3 b = cross(v, t);
    vec2 r = randDiskDistribution(rngState);
    float hemisphereBlend = 0.5 * (1.0 + v.z);
    r.y = (1.0 - hemisphereBlend) * sqrt(1.0 - r.x * r.x) + hemisphereBlend * r.y;
    vec3 h = r.x * t + r.y * b + sqrt(max(0.0, 1.0 - r.x * r.x - r.y * r.y)) * v;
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
}

float D_GGX(vec3 n, vec3 h, float alpha) {
    float NoH = CL01(dot(n, h));
    float NoH2 = NoH * NoH;
    float denom = NoH2 * (alpha - 1.0) + 1.0;
    return alpha / (PI * denom * denom);
}`, bn = `float G_SchlickGGX(float cosTheta, float alpha) {
    float k = (alpha + 1.0) * (alpha + 1.0) / 8.0;
    return cosTheta / (cosTheta * (1.0 - k) + k);
}

float G_Smith(vec3 n, vec3 v, vec3 l, float alphaX, float alphaY) {
    float NoV = max(dot(n, v), 0.0);
    float NoL = max(dot(n, l), 0.0);
    float G_v = G_SchlickGGX(NoV, alphaX);
    float G_l = G_SchlickGGX(NoL, alphaY);
    return G_v * G_l;
}

float G_Smith(vec3 n, vec3 v, vec3 l, float alpha) {
    return G_Smith(n, v, l, alpha, alpha); 
}

float visibilityGGXCorrelated(float NoV, float NoL, float slopeWidth) {
    float width2 = slopeWidth * slopeWidth;
    float viewRoot = sqrt(NoV * NoV + width2 * (1.0 - NoV * NoV));
    float lightRoot = sqrt(NoL * NoL + width2 * (1.0 - NoL * NoL));
    return 0.5 / (NoL * viewRoot + NoV * lightRoot);
}

float visibilityGGXCorrelated(vec3 viewLocal, vec3 lightLocal, vec2 slopeWidth) {
    float viewRoot = length(vec3(viewLocal.xy * slopeWidth, viewLocal.z));
    float lightRoot = length(vec3(lightLocal.xy * slopeWidth, lightLocal.z));
    return 0.5 / (lightLocal.z * viewRoot + viewLocal.z * lightRoot);
}`, Tn = `uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;

in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#include <noise>

#include <render>

void main() {
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
    out_rgba = render(history);
}`, _n = `in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#ifdef DEBUG_DRAW_STITCH
uniform vec2 uCanvasResolution;
#endif

vec3 displayLinearToSRGB(vec3 rgb) {
    rgb = clamp(rgb, 0., 1.);
    return mix(pow(rgb, vec3(1. / 2.4)) * 1.055 - .055, rgb * 12.92, lessThan(rgb, vec3(0.0031308)));
}

#include <displayTransform>

void main() {

#ifdef DEBUG_DRAW_STITCH
    vec2 margin = 0.005 * uCanvasResolution / vec2(textureSize(uTexture, 0));
    if (any(lessThan(vTexcoord, margin)) || vTexcoord.x >= 1.0 - margin.x || vTexcoord.y > 1.0 - margin.y) {
        out_rgba = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
#endif
    out_rgba = vec4(displayTransform(texture(uTexture, vTexcoord)), 1.0);
}`, Dn = `layout(location = 0) out vec4 out_rgba;

void main() {
    out_rgba = texelFetch(uTexture, ivec2(gl_FragCoord.xy), 0);
}`, U = `vec3 displayTransform(vec4 hdr) {
    vec3 radiance = max(hdr.rgb, vec3(0.0));
    return displayLinearToSRGB(radiance / (1.0 + radiance));
}`;
const { map: En, surfaceMaterial: Rn, environment: wn } = I(), Fn = {
  render: gn,
  random: sn,
  noise: cn,
  vectors: ln,
  camera: fn,
  materials: vn,
  environment: wn,
  pathTrace: hn,
  rayMarch: mn,
  sdf: un,
  bsdf: dn,
  diffuse: xn,
  reflectance: yn,
  normalDistribution: Sn,
  geometricAttenuation: bn,
  map: En,
  surfaceMaterial: Rn,
  cutFace: "",
  displayTransform: U
};
function w(t, a = {}) {
  let r = `${an.replaceAll("_ROULETTE_DEPTH_", String(a.rouletteDepth ?? en)).replaceAll("_MAX_SURFACE_HITS_", String(a.maxSurfaceHits ?? tn))}

${rn}

${pn}

${t}`;
  for (const [o, s] of Object.entries({ ...Fn, ...a.modules }))
    r = r.replaceAll(`#include <${o}>`, () => s);
  return r;
}
function Cn(t = {}, a = {}, { displayTransform: e = U, postShader: r = Dn } = {}) {
  const { map: o, surfaceMaterial: s, environment: d, nextCutFace: n } = I(t), l = n ? `#define SCENE_HAS_CUT_FACES
${n}` : "";
  return {
    vert: {
      quad: w(on)
    },
    pass: {
      draw: w(Tn, { ...a, modules: { map: o, surfaceMaterial: s, environment: d, cutFace: l } }),
      view: w(_n, { modules: { displayTransform: e } }),
      post: w(r)
    }
  };
}
const L = 16;
function M(t, a) {
  const e = Math.min(Math.max(1, t), L);
  return Math.min(t + e, a);
}
function An(t, a) {
  if (!a) return 1;
  let e = 0, r = 0;
  for (; e < t && e < L; )
    e = M(e, t), r++;
  return r + Math.ceil((t - e) / L);
}
function* Ln(t, a, e) {
  let r = 0;
  for (let o = 1; r < a; o++) {
    const s = e ? M(r, a) : a;
    for (const [d, n] of t.entries())
      for (let l = r + 1; l <= s; l++) {
        const i = l === s;
        yield {
          bucket: n,
          sample: l,
          present: i,
          tileIndex: d,
          sweep: o,
          sweepStart: r + 1,
          sweepEnd: s,
          final: i && s === a && d === t.length - 1,
          restoreHistory: r > 0 && l === r + 1,
          saveHistory: i && s < a
        };
      }
    r = s;
  }
}
function Nn(t, a) {
  const { samples: e, tileSize: r = 64, progressive: o = !0, printView: s, bounceLimits: d, onProgress: n } = a;
  if (!t.getExtension("EXT_color_buffer_float")) throw Error("Rendering requires floating-point color buffers");
  const l = Math.max(1, Math.ceil(e));
  if (!Number.isSafeInteger(l)) throw Error("Invalid sample count");
  const i = I(a.scene), m = Cn(i, d, a.presentation), g = { width: t.drawingBufferWidth, height: t.drawingBufferHeight }, u = Q(g, r);
  if (!u.length) throw Error("Invalid tile count");
  const h = new Y(t);
  let c, v;
  try {
    c = j({
      resources: h,
      SHADERS: m,
      resolution: g,
      camera: i.camera,
      printView: s,
      tileSize: u[0].size,
      keepSweepHistory: o && l > 1 && u.length > 1
    }), v = K({ resources: h, SHADERS: m });
    const S = t.getError();
    if (S !== t.NO_ERROR) throw Error(`WebGL setup failed (0x${S.toString(16)})`);
  } catch (S) {
    h.dispose();
    const b = [];
    for (let D = t.getError(); D !== t.NO_ERROR; D = t.getError())
      b.push(`0x${D.toString(16)}`);
    if (b.length) {
      const D = S instanceof Error ? S.message : String(S);
      throw Error(`${D} (WebGL ${b.join(", ")})`);
    }
    throw S;
  }
  const T = Ln(u, l, o), E = An(l, o);
  let p = null, _ = !1, x = !1;
  function y() {
    return t.drawingBufferWidth === g.width && t.drawingBufferHeight === g.height;
  }
  function f() {
    if (!x) {
      x = !0;
      try {
        !t.isContextLost() && y() && v.finishPreview();
      } finally {
        p && t.deleteSync(p), h.dispose();
      }
    }
  }
  return {
    step(S) {
      if (x) throw Error("Renderer has been disposed");
      if (t.isContextLost()) throw Error("WebGL context lost during render");
      if (!y()) {
        const R = `Drawing buffer resized from ${g.width}×${g.height} to ${t.drawingBufferWidth}×${t.drawingBufferHeight} during render`;
        throw f(), Error(R);
      }
      if (_) return !0;
      if (p) {
        const R = t.clientWaitSync(p, 0, 0);
        if (R === t.TIMEOUT_EXPIRED) return !1;
        if (R !== t.ALREADY_SIGNALED && R !== t.CONDITION_SATISFIED)
          throw Error("Could not verify final canvas draw");
        return t.deleteSync(p), p = null, _ = !0, !0;
      }
      const b = T.next();
      if (b.done) throw Error("Render schedule ended without a completed GPU fence");
      const { bucket: D, present: W, sample: X, tileIndex: F, sweep: N, sweepStart: B, sweepEnd: V, final: G } = b.value, H = c.execute({ ...b.value, elapsedTime: S });
      if (W && (N === 1 && F === 0 && (t.clearColor(0, 0, 0, 1), t.clear(t.COLOR_BUFFER_BIT)), v.execute(D, H, F === u.length - 1)), G) {
        if (p = t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE, 0), !p) throw Error("Could not fence final canvas draw");
        t.flush();
      }
      return n == null || n({ sample: X, samplesPerTile: l, tileIndex: F, tileCount: u.length, sweep: N, totalSweeps: E, sweepStart: B, sweepEnd: V }), !1;
    },
    dispose: f
  };
}
export {
  tn as DEFAULT_MAX_SURFACE_HITS,
  en as DEFAULT_ROULETTE_DEPTH,
  Nn as createRenderer,
  I as defineScene
};
