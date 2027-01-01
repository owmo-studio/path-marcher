const u = { r8: 1, rg8: 2, rgba8: 4, r16f: 2, rg16f: 4, rgba16f: 8, rgba32f: 16 };
function x(r, e) {
  if (!Number.isSafeInteger(e) || e < 0)
    throw Error(`framePath("${r}"): frame must be a whole number of 0 or more, received ${e}`);
  const [a] = r.split(/[?#]/, 1), f = a.lastIndexOf("/") + 1, t = [...a.slice(f).matchAll(/(^|[._-])(N+)(?=[._-]|$)/g)];
  if (!t.length) throw Error(`framePath("${r}"): the file name needs N's for the frame number, such as color.NNNN.png`);
  const { index: w, 1: d, 2: s } = t[t.length - 1], n = f + w + d.length;
  return r.slice(0, n) + String(e).padStart(s.length, "0") + r.slice(n + s.length);
}
function p() {
  const r = new Uint16Array(65536);
  for (let e = 1; e < 256; e++) for (let a = 1; a < 256; a++) {
    const f = 31 - Math.clz32(a), t = f + e - 136 + 15;
    r[e << 8 | a] = t > 30 ? 31743 : t > 0 ? t << 10 | a << 10 - f & 1023 : Math.round(a * 2 ** (e - 136 + 24));
  }
  return r;
}
function b(r) {
  var n;
  let e = 0;
  const a = () => {
    const h = r.indexOf(10, e);
    if (h < 0) throw Error("the .hdr file is damaged");
    const i = String.fromCharCode(...r.subarray(e, Math.min(h, e + 1e3)));
    return e = h + 1, i.trim();
  };
  if (r[0] !== 35 || r[1] !== 63) throw Error("this is not a Radiance .hdr file");
  for (let h = a(); h; h = a())
    if (/^FORMAT=/.test(h) && h !== "FORMAT=32-bit_rle_rgbe") throw Error(`only RGB .hdr files can be loaded, and this one has ${h}`);
  const [, f, t] = ((n = /^-Y (\d+) \+X (\d+)$/.exec(a())) == null ? void 0 : n.map(Number)) ?? [];
  if (!t || !f) throw Error("only .hdr files with rows from top to bottom and left to right can be loaded");
  const w = p(), d = new Uint16Array(t * f * 4), s = new Uint8Array(t * 4);
  for (let h = f - 1; h >= 0; h--)
    if (r[e] === 2 && r[e + 1] === 2 && (r[e + 2] << 8 | r[e + 3]) === t && t < 32768) {
      e += 4;
      for (let i = 0; i < s.length; ) {
        const l = r[e++], c = l > 128, o = c ? l - 128 : l;
        if (!o || i % t + o > t || e + (c ? 1 : o) > r.length) throw Error("the .hdr file is damaged");
        c ? s.fill(r[e++], i, i + o) : s.set(r.subarray(e, e += o), i), i += o;
      }
      for (let i = 0, l = h * t * 4; i < t; i++, l += 4) {
        const c = s[3 * t + i] << 8;
        d[l] = w[c | s[i]], d[l + 1] = w[c | s[t + i]], d[l + 2] = w[c | s[2 * t + i]], d[l + 3] = 15360;
      }
    } else {
      if (e + 4 * t > r.length) throw Error("the .hdr file is damaged");
      for (let i = 0, l = h * t * 4; i < t; i++, l += 4, e += 4) {
        for (let c = 0; c < 3; c++) d[l + c] = w[r[e + 3] << 8 | r[e + c]];
        d[l + 3] = 15360;
      }
    }
  return { width: t, height: f, format: "rgba16f", data: d };
}
async function y(r) {
  const e = new Blob([r]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(e).arrayBuffer());
}
async function E(r, e = {}) {
  var l, c;
  const a = (o) => Error(`loadTexture("${r}"): ${o}`), f = (l = /\.(png|hdr|raw|raw\.gz)$/i.exec(String(r).split(/[?#]/, 1)[0])) == null ? void 0 : l[1].toLowerCase();
  if (!f) throw a("only .png, .hdr, .raw and .raw.gz files can be loaded. Decode other types yourself and pass their data to the scene");
  const { width: t, height: w, depth: d = 1, format: s } = e;
  if (f.startsWith("raw") && !(t && w && s && Object.prototype.hasOwnProperty.call(u, s)))
    throw a(`a raw file needs its width, height and format (${Object.keys(u).join(", ")})`);
  let n;
  try {
    const o = await fetch(r);
    if (!o.ok) throw Error(`the server answered ${o.status}`);
    if ((c = o.headers.get("content-type")) != null && c.startsWith("text/html")) throw Error("the server sent a web page instead");
    n = new Uint8Array(await o.arrayBuffer());
  } catch (o) {
    throw a(`could not load the file: ${o instanceof Error ? o.message : o}`);
  }
  if (f === "png") {
    if (![137, 80, 78, 71, 13, 10, 26, 10].every((g, m) => n[m] === g)) throw a("this is not a PNG file");
    if (n[24] === 16) throw a("browsers cut 16-bit PNG files down to 8 bits. Use a .raw file to keep the detail");
    try {
      const g = await createImageBitmap(new Blob([n], { type: "image/png" }), {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none"
      });
      return { ...e, data: g };
    } catch {
      throw a("the PNG file is damaged");
    }
  }
  if (f === "hdr")
    try {
      return { ...e, ...b(n) };
    } catch (o) {
      throw a(o instanceof Error ? o.message : String(o));
    }
  const h = t * w * d * u[s];
  if (f === "raw.gz" && n[0] === 31 && n[1] === 139)
    try {
      n = await y(n);
    } catch {
      if (n.length !== h) throw a("the compressed file is damaged");
    }
  const i = s.endsWith("16f");
  if (n.length !== h) {
    const o = [t, w, ...e.depth === void 0 ? [] : [d]].join(" × "), g = i && n.length === 2 * h ? ". It may hold 32-bit floats, which need converting to 16-bit" : "";
    throw a(`${o} texels of ${s} take ${h} bytes, but the file has ${n.length}${g}`);
  }
  return s === "rgba32f" ? { filter: "nearest", ...e, data: new Float32Array(n.buffer) } : { ...e, data: i ? new Uint16Array(n.buffer) : n };
}
export {
  x as framePath,
  E as loadTexture
};
