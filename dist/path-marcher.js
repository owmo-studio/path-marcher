const z = (e, t, a) => {
  const n = e.createShader(t);
  if (e.shaderSource(n, a), e.compileShader(n), e.getShaderParameter(n, e.COMPILE_STATUS))
    return n;
  const c = e.getShaderInfoLog(n);
  throw e.deleteShader(n), new Error(`createShader: ${t === e.VERTEX_SHADER ? "VERTEX" : "FRAGMENT"}: ${c}`);
}, w = (e, t) => {
  const a = e.createTexture();
  if (!a) throw new Error("Could not create a float texture");
  return e.bindTexture(e.TEXTURE_2D, a), e.texImage2D(e.TEXTURE_2D, 0, e.RGBA32F, t.width, t.height, 0, e.RGBA, e.FLOAT, null), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MIN_FILTER, e.NEAREST), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MAG_FILTER, e.NEAREST), e.bindTexture(e.TEXTURE_2D, null), a;
}, P = (e, t) => {
  const a = e.createFramebuffer();
  if (!a) throw new Error("Could not create a framebuffer");
  return e.bindFramebuffer(e.FRAMEBUFFER, a), t.forEach((n, i) => {
    e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0 + i, e.TEXTURE_2D, n, 0);
  }), e.bindFramebuffer(e.FRAMEBUFFER, null), a;
}, A = (e, t, a, n, i, c, s = null) => {
  const l = s, r = z(e, e.VERTEX_SHADER, t), h = z(e, e.FRAGMENT_SHADER, a), f = e.createProgram();
  if (e.attachShader(f, r), e.attachShader(f, h), e.linkProgram(f), !e.getProgramParameter(f, e.LINK_STATUS)) {
    const v = e.getProgramInfoLog(f);
    throw e.deleteShader(r), e.deleteShader(h), e.deleteProgram(f), new Error(`createProgram: ${v}`);
  }
  const x = (v) => e.useProgram(f);
  x();
  const o = {};
  n.forEach((v) => {
    o[v] = e.getAttribLocation(f, v);
  });
  const u = {};
  i.forEach((v) => {
    u[v] = e.getUniformLocation(f, v);
  });
  const S = e.createVertexArray();
  e.bindVertexArray(S);
  const b = e.createBuffer();
  e.bindBuffer(e.ARRAY_BUFFER, b), e.bufferData(e.ARRAY_BUFFER, new Float32Array([-1, 1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0]), e.STATIC_DRAW), e.enableVertexAttribArray(o.aPosition), e.vertexAttribPointer(o.aPosition, 3, e.FLOAT, !1, 0, 0);
  const p = e.createBuffer();
  e.bindBuffer(e.ARRAY_BUFFER, p), e.bufferData(e.ARRAY_BUFFER, new Float32Array([0, 1, 0, 0, 1, 0, 1, 1]), e.STATIC_DRAW), o.aTexcoord >= 0 && (e.enableVertexAttribArray(o.aTexcoord), e.vertexAttribPointer(o.aTexcoord, 2, e.FLOAT, !1, 0, 0));
  const T = e.createBuffer();
  e.bindBuffer(e.ELEMENT_ARRAY_BUFFER, T), e.bufferData(e.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), e.STATIC_DRAW);
  const y = (v) => {
    x(), e.bindVertexArray(S), e.bindFramebuffer(e.FRAMEBUFFER, l), l && e.drawBuffers(c ?? [e.NONE]);
  }, g = ({ resolution: v, x: D = 0, y: R = 0 }) => {
    e.viewport(D, R, v.width, v.height), e.drawElements(e.TRIANGLES, 6, e.UNSIGNED_SHORT, 0), e.finish();
  }, m = (v) => {
    e.bindVertexArray(null), e.bindBuffer(e.ARRAY_BUFFER, null), e.bindBuffer(e.ELEMENT_ARRAY_BUFFER, null), e.bindFramebuffer(e.FRAMEBUFFER, null);
  };
  return m(), {
    ...o,
    ...u,
    prep: y,
    draw: g,
    post: m,
    dispose: (v) => {
      m(), e.deleteVertexArray(S), e.deleteFramebuffer(l), e.deleteBuffer(b), e.deleteBuffer(p), e.deleteBuffer(T), e.deleteShader(r), e.deleteShader(h), e.deleteProgram(f);
    }
  };
};
function V(e, t) {
  let a = w(e, t), n = w(e, t);
  return {
    get input() {
      return a;
    },
    get output() {
      return n;
    },
    swap() {
      const i = a;
      a = n, n = i;
    },
    destroy() {
      e.deleteTexture(a), e.deleteTexture(n);
    }
  };
}
const H = ({ GL: e, SHADERS: t, resolution: a, tileSize: n, keepSweepHistory: i, camera: c, printView: s }) => {
  const l = P(e, []), r = A(
    e,
    t.vert.quad,
    t.pass.draw,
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
    [e.COLOR_ATTACHMENT0],
    l
  ), h = { width: n, height: n }, f = V(e, h), d = i ? w(e, a) : null;
  if (i) {
    if (e.bindFramebuffer(e.FRAMEBUFFER, l), e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.TEXTURE_2D, d, 0), !d || e.checkFramebufferStatus(e.FRAMEBUFFER) !== e.FRAMEBUFFER_COMPLETE)
      throw Error("Could not allocate progressive preview history");
    e.bindFramebuffer(e.FRAMEBUFFER, null);
  }
  function x(o, u) {
    const S = (u == null ? void 0 : u.offset) ?? 0, [b, p, T] = o.position, y = Math.hypot(b - o.lookAt[0], p - o.lookAt[1], T - o.lookAt[2]), g = (u == null ? void 0 : u.distance) ?? y;
    if (!Number.isFinite(y) || y <= 0 || !(Number.isFinite(o.sensorHeight) && o.sensorHeight > 0) || !(Number.isFinite(o.focalLength) && o.focalLength > 0) || !Number.isFinite(o.fStop))
      throw new Error("Camera requires a finite lens and distinct position and look-at points");
    const m = o.orthoScale ?? 0;
    if (!Number.isFinite(m) || m < 0) throw new Error("Invalid orthographic scale");
    if (u && (!Number.isFinite(S) || !(g > 0 && Number.isFinite(g)) || m > 0))
      throw new Error("Print views require a perspective camera, finite offset and positive registration distance");
    r.prep(), e.uniform3fv(r.uCameraPosition, o.position), e.uniform3fv(r.uCameraLookAt, o.lookAt), e.uniform1f(r.uFocalLength, o.focalLength), e.uniform1f(r.uSensorHeight, o.sensorHeight), e.uniform1f(r.uApertureRadius, u || o.fStop <= 0 ? 0 : o.focalLength / (2 * o.fStop)), e.uniform1f(r.uFocusDistance, y), e.uniform1f(r.uOrthoScale, m), e.uniform1f(r.uViewOffset, S), e.uniform1f(r.uFilmShift, S === 0 ? 0 : -S / g), r.post();
  }
  return x(c, s), {
    beginView: x,
    execute: ({ bucket: o, sample: u, elapsedTime: S, restoreHistory: b, saveHistory: p }) => {
      const { x: T, y } = o, g = Math.min(n, a.width - T), m = Math.min(n, a.height - y), _ = f.input, v = f.output;
      r.prep(), e.activeTexture(e.TEXTURE0), e.bindTexture(e.TEXTURE_2D, _), d && b && (e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.TEXTURE_2D, d, 0), e.copyTexSubImage2D(e.TEXTURE_2D, 0, 0, 0, T, y, g, m)), e.framebufferTexture2D(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.TEXTURE_2D, v, 0), e.drawBuffers([e.COLOR_ATTACHMENT0]), e.uniform2fv(r.uvOffset, o.uvOffset), e.uniform2fv(r.uvScale, o.uvScale), e.uniform1i(r.uSample, u), e.uniform1f(r.uTime, S / 1e3), e.uniform2fv(r.uResolution, [o.size, o.size]), e.uniform2fv(r.uCanvasResolution, [a.width, a.height]), e.uniform1i(r.uTexture, 0);
      const D = g < n || m < n;
      D && (e.scissor(0, 0, g, m), e.enable(e.SCISSOR_TEST));
      try {
        r.draw({ resolution: h }), d && p && (e.bindTexture(e.TEXTURE_2D, d), e.copyTexSubImage2D(e.TEXTURE_2D, 0, T, y, 0, 0, g, m));
      } finally {
        D && e.disable(e.SCISSOR_TEST), r.post();
      }
      return f.swap(), v;
    },
    destroy: () => {
      d && e.deleteTexture(d), f.destroy(), r.dispose();
    }
  };
}, k = ({ GL: e, SHADERS: t }) => {
  const a = { width: e.drawingBufferWidth, height: e.drawingBufferHeight }, n = e.createTexture();
  if (!n) throw Error("Could not create the post-processing texture");
  e.bindTexture(e.TEXTURE_2D, n), e.texStorage2D(e.TEXTURE_2D, 1, e.RGBA8, a.width, a.height), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MIN_FILTER, e.LINEAR), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_MAG_FILTER, e.LINEAR), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_WRAP_S, e.CLAMP_TO_EDGE), e.texParameteri(e.TEXTURE_2D, e.TEXTURE_WRAP_T, e.CLAMP_TO_EDGE), e.bindTexture(e.TEXTURE_2D, null);
  const i = P(e, [n]), c = ["aPosition", "aTexcoord"], s = A(
    e,
    t.vert.quad,
    t.pass.view,
    c,
    ["uTexture", "uCanvasResolution"],
    [e.COLOR_ATTACHMENT0],
    i
  );
  if (s.prep(), e.checkFramebufferStatus(e.FRAMEBUFFER) !== e.FRAMEBUFFER_COMPLETE)
    throw Error("Could not allocate the post-processing image");
  e.clearColor(0, 0, 0, 1), e.clear(e.COLOR_BUFFER_BIT), s.post();
  const l = A(e, t.vert.quad, t.pass.post, c, ["uTexture"]), r = { resolution: a }, h = (d) => {
    l.prep(), e.activeTexture(e.TEXTURE0), e.bindTexture(e.TEXTURE_2D, n), e.uniform1i(l.uTexture, 0), l.draw(d), l.post();
  };
  let f = !1;
  return {
    execute: (d, x, o) => {
      const u = {
        x: d.x,
        y: d.y,
        resolution: { width: d.size, height: d.size }
      };
      s.prep(), e.activeTexture(e.TEXTURE0), e.bindTexture(e.TEXTURE_2D, x), e.uniform1i(s.uTexture, 0), s.uCanvasResolution && e.uniform2f(s.uCanvasResolution, e.drawingBufferWidth, e.drawingBufferHeight), s.draw(u), s.post(), f = !o, h(o ? r : u);
    },
    destroy: () => {
      f && h(r), l.dispose(), s.dispose(), e.deleteTexture(n);
    }
  };
};
function q({ width: e, height: t }, a) {
  if (!Number.isSafeInteger(a) || a <= 0) throw Error("Tile size must be a positive integer");
  const n = Math.min(a, Math.max(e, t)), i = [];
  for (let c = 0; c < e; c += n)
    for (let s = 0; s < t; s += n) {
      const l = c / e, r = s / t;
      i.push({ x: c, y: s, size: n, uvOffset: [l, r], uvScale: [(c + n) / e - l, (s + n) / t - r] });
    }
  return i;
}
var Y = `SDF map(vec3 point) {
    return SDF(sdSphere(point, 1.0), vec3(0.0));
}`, $ = `Material getMaterial(vec3 id, int steps, float facingRatio, vec3 point, vec3 normal) {
    return newMaterial(id);
}`, j = `vec3 environment(vec3 direction) {
    vec3 sky = mix(vec3(0.12), vec3(0.35, 0.50, 0.75), 0.5 + 0.5 * direction.y);
    vec3 toSun = normalize(vec3(-0.6, 0.8, 0.75));
    float sun = smoothstep(0.95, 0.98, dot(direction, toSun));
    return sky + vec3(5.0) * sun;
}`;
function N({
  map: e = Y,
  surfaceMaterial: t = $,
  environment: a = j,
  nextCutFace: n,
  camera: i = { position: [0, 0, 4], lookAt: [0, 0, 0], focalLength: 35, sensorHeight: 24, fStop: 0 }
} = {}) {
  return { map: e, surfaceMaterial: t, environment: a, nextCutFace: n, camera: i };
}
const K = 4, Q = 8;
var J = `#version 300 es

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

vec3 gammaToLinear(const in vec3 gammaColor) { return pow(gammaColor, vec3(2.2)); }`, Z = `uniform int uSample;
uniform float uTime;
uniform vec2 uResolution;
uniform sampler2D uTexture;`, G = `in vec3 aPosition;
in vec2 aTexcoord;

out vec2 vTexcoord;

void main() {
    gl_Position = vec4(aPosition, 1.0);
    vTexcoord = aTexcoord;
}`, ee = `vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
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
}`, ne = `uint pcgBits(inout uint rngState) {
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
}`, te = `void orthonormalBasis(in vec3 n, out vec3 tangent, out vec3 bitTangent) {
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

float average(vec3 color) { return (color.r + color.g + color.b) / 3.0; }`, ae = `uniform vec3 uCameraPosition;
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
}`, re = `struct SDF {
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
}`, oe = `#include <geometricAttenuation>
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
}`, ie = `struct Material {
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
}`, ce = `struct Ray {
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
}`, se = `struct Trace {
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
}`, le = `#include <materials>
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
}`, fe = `float dot2(in vec3 v) { return dot(v, v); }
float lenSQ(vec2 v) { return v.x * v.x + v.y * v.y; }
float lenSQ(vec3 v) { return v.x * v.x + v.y * v.y + v.z * v.z; }
float vmax(vec2 v) { return max(v.x, v.y); }
float vmax(vec3 v) { return max(max(v.x, v.y), v.z); }
float vmax(vec4 v) { return max(max(v.x, v.y), max(v.z, v.w)); }
float vmin(vec2 v) { return min(v.x, v.y); }
float vmin(vec3 v) { return min(min(v.x, v.y), v.z); }
float vmin(vec4 v) { return min(min(v.x, v.y), min(v.z, v.w)); }
float luma(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }
float pow2(float x) { return x * x; }`, ue = `const float EON_C1 = 0.5 - 2.0 / (3.0 * PI);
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
}`, de = `float F_Dielectric(float cosIncident, float iorIncident, float iorTransmitted) {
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
}`, ve = `vec3 D_GGX_VNDF(vec3 viewLocal, float roughnessX, float roughnessY, inout uint rngState) {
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
}`, me = `float G_SchlickGGX(float cosTheta, float alpha) {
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
}`, he = `uniform vec2 uCanvasResolution;
uniform vec2 uvOffset;
uniform vec2 uvScale;

in vec2 vTexcoord;

layout(location = 0) out vec4 out_rgba;

#include <noise>

#include <render>

void main() {
    vec4 history = uSample == 1 ? vec4(0.0) : texture(uTexture, vTexcoord);
    out_rgba = render(history);
}`, pe = `in vec2 vTexcoord;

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
}`, xe = `layout(location = 0) out vec4 out_rgba;

void main() {
    out_rgba = texelFetch(uTexture, ivec2(gl_FragCoord.xy), 0);
}`, U = `vec3 displayTransform(vec4 hdr) {
    vec3 radiance = max(hdr.rgb, vec3(0.0));
    return displayLinearToSRGB(radiance / (1.0 + radiance));
}`;
const { map: ye, surfaceMaterial: ge, environment: Se } = N(), Te = {
  render: le,
  random: ne,
  noise: ee,
  vectors: te,
  camera: ae,
  materials: ie,
  environment: Se,
  pathTrace: se,
  rayMarch: ce,
  sdf: re,
  bsdf: oe,
  diffuse: ue,
  reflectance: de,
  normalDistribution: ve,
  geometricAttenuation: me,
  map: ye,
  surfaceMaterial: ge,
  cutFace: "",
  displayTransform: U
};
function E(e, t = {}) {
  let n = `${J.replaceAll("_ROULETTE_DEPTH_", String(t.rouletteDepth ?? K)).replaceAll("_MAX_SURFACE_HITS_", String(t.maxSurfaceHits ?? Q))}

${Z}

${fe}

${e}`;
  for (const [i, c] of Object.entries({ ...Te, ...t.modules }))
    n = n.replaceAll(`#include <${i}>`, () => c);
  return n;
}
function be(e = {}, t = {}, { displayTransform: a = U, postShader: n = xe } = {}) {
  const { map: i, surfaceMaterial: c, environment: s, nextCutFace: l } = N(e), r = l ? `#define SCENE_HAS_CUT_FACES
${l}` : "";
  return {
    vert: {
      quad: E(G)
    },
    pass: {
      draw: E(he, { ...t, modules: { map: i, surfaceMaterial: c, environment: s, cutFace: r } }),
      view: E(pe, { modules: { displayTransform: a } }),
      post: E(n)
    }
  };
}
const I = 16;
function M(e, t) {
  const a = Math.min(Math.max(1, e), I);
  return Math.min(e + a, t);
}
function _e(e, t) {
  if (!t) return 1;
  let a = 0, n = 0;
  for (; a < e && a < I; )
    a = M(a, e), n++;
  return n + Math.ceil((e - a) / I);
}
function* De(e, t, a) {
  let n = 0;
  for (let i = 1; n < t; i++) {
    const c = a ? M(n, t) : t;
    for (const [s, l] of e.entries())
      for (let r = n + 1; r <= c; r++) {
        const h = r === c;
        yield {
          bucket: l,
          sample: r,
          present: h,
          tileIndex: s,
          sweep: i,
          sweepStart: n + 1,
          sweepEnd: c,
          final: h && c === t && s === e.length - 1,
          restoreHistory: n > 0 && r === n + 1,
          saveHistory: h && c < t
        };
      }
    n = c;
  }
}
function Ee(e, t) {
  var g;
  const { samples: a, tileSize: n = 64, progressive: i = !0, printView: c, bounceLimits: s, onProgress: l } = t;
  if (!e.getExtension("EXT_color_buffer_float")) throw Error("Rendering requires floating-point color buffers");
  const r = Math.max(1, Math.ceil(a));
  if (!Number.isSafeInteger(r)) throw Error("Invalid sample count");
  const h = N(t.scene), f = be(h, s, t.presentation), d = { width: e.drawingBufferWidth, height: e.drawingBufferHeight }, x = q(d, n);
  if (!x.length) throw Error("Invalid tile count");
  let o, u;
  try {
    o = H({
      GL: e,
      SHADERS: f,
      resolution: d,
      camera: h.camera,
      printView: c,
      tileSize: x[0].size,
      keepSweepHistory: i && r > 1 && x.length > 1
    }), u = k({ GL: e, SHADERS: f });
  } catch (m) {
    throw (g = e.getExtension("WEBGL_lose_context")) == null || g.loseContext(), m;
  }
  const S = De(x, r, i), b = _e(r, i);
  let p = null, T = !1, y = !1;
  return {
    step(m) {
      if (y) throw Error("Renderer has been disposed");
      if (e.isContextLost()) throw Error("WebGL context lost during render");
      if (T) return !0;
      if (p) {
        const C = e.clientWaitSync(p, 0, 0);
        if (C === e.TIMEOUT_EXPIRED) return !1;
        if (C !== e.ALREADY_SIGNALED && C !== e.CONDITION_SATISFIED)
          throw Error("Could not verify final canvas draw");
        return e.deleteSync(p), p = null, T = !0, !0;
      }
      const _ = S.next();
      if (_.done) throw Error("Render schedule ended without a completed GPU fence");
      const { bucket: v, present: D, sample: R, tileIndex: F, sweep: O, sweepStart: B, sweepEnd: W, final: X } = _.value, L = o.execute({ ..._.value, elapsedTime: m });
      if (D && (O === 1 && F === 0 && (e.clearColor(0, 0, 0, 1), e.clear(e.COLOR_BUFFER_BIT)), u.execute(v, L, F === x.length - 1)), X) {
        if (p = e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE, 0), !p) throw Error("Could not fence final canvas draw");
        e.flush();
      }
      return l == null || l({ sample: R, samplesPerTile: r, tileIndex: F, tileCount: x.length, sweep: O, totalSweeps: b, sweepStart: B, sweepEnd: W }), !1;
    },
    dispose() {
      if (!y && (y = !0, !e.isContextLost())) {
        p && e.deleteSync(p);
        try {
          u.destroy();
        } finally {
          o.destroy();
        }
      }
    }
  };
}
export {
  Q as DEFAULT_MAX_SURFACE_HITS,
  K as DEFAULT_ROULETTE_DEPTH,
  Ee as createRenderer,
  N as defineScene
};
