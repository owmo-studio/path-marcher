const m = { r8: 1, rg8: 2, rgba8: 4, r16f: 2, rg16f: 4, rgba16f: 8 };
function x(t, e) {
  if (!Number.isSafeInteger(e) || e < 0)
    throw Error(`framePath("${t}"): frame must be a whole number of 0 or more, received ${e}`);
  const [n] = t.split(/[?#]/, 1), s = n.lastIndexOf("/") + 1, r = [...n.slice(s).matchAll(/(^|[._-])(N+)(?=[._-]|$)/g)];
  if (!r.length) throw Error(`framePath("${t}"): the file name needs N's for the frame number, such as color.NNNN.png`);
  const { index: w, 1: d, 2: f } = r[r.length - 1], a = s + w + d.length;
  return t.slice(0, a) + String(e).padStart(f.length, "0") + t.slice(a + f.length);
}
function u() {
  const t = new Uint16Array(65536);
  for (let e = 1; e < 256; e++) for (let n = 1; n < 256; n++) {
    const s = 31 - Math.clz32(n), r = s + e - 136 + 15;
    t[e << 8 | n] = r > 30 ? 31743 : r > 0 ? r << 10 | n << 10 - s & 1023 : Math.round(n * 2 ** (e - 136 + 24));
  }
  return t;
}
function y(t) {
  var a;
  let e = 0;
  const n = () => {
    const h = t.indexOf(10, e);
    if (h < 0) throw Error("the .hdr file is damaged");
    const i = String.fromCharCode(...t.subarray(e, Math.min(h, e + 1e3)));
    return e = h + 1, i.trim();
  };
  if (t[0] !== 35 || t[1] !== 63) throw Error("this is not a Radiance .hdr file");
  for (let h = n(); h; h = n())
    if (/^FORMAT=/.test(h) && h !== "FORMAT=32-bit_rle_rgbe") throw Error(`only RGB .hdr files can be loaded, and this one has ${h}`);
  const [, s, r] = ((a = /^-Y (\d+) \+X (\d+)$/.exec(n())) == null ? void 0 : a.map(Number)) ?? [];
  if (!r || !s) throw Error("only .hdr files with rows from top to bottom and left to right can be loaded");
  const w = u(), d = new Uint16Array(r * s * 4), f = new Uint8Array(r * 4);
  for (let h = s - 1; h >= 0; h--)
    if (t[e] === 2 && t[e + 1] === 2 && (t[e + 2] << 8 | t[e + 3]) === r && r < 32768) {
      e += 4;
      for (let i = 0; i < f.length; ) {
        const l = t[e++], c = l > 128, o = c ? l - 128 : l;
        if (!o || i % r + o > r || e + (c ? 1 : o) > t.length) throw Error("the .hdr file is damaged");
        c ? f.fill(t[e++], i, i + o) : f.set(t.subarray(e, e += o), i), i += o;
      }
      for (let i = 0, l = h * r * 4; i < r; i++, l += 4) {
        const c = f[3 * r + i] << 8;
        d[l] = w[c | f[i]], d[l + 1] = w[c | f[r + i]], d[l + 2] = w[c | f[2 * r + i]], d[l + 3] = 15360;
      }
    } else {
      if (e + 4 * r > t.length) throw Error("the .hdr file is damaged");
      for (let i = 0, l = h * r * 4; i < r; i++, l += 4, e += 4) {
        for (let c = 0; c < 3; c++) d[l + c] = w[t[e + 3] << 8 | t[e + c]];
        d[l + 3] = 15360;
      }
    }
  return { width: r, height: s, format: "rgba16f", data: d };
}
async function b(t) {
  const e = new Blob([t]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(e).arrayBuffer());
}
async function E(t, e = {}) {
  var l, c;
  const n = (o) => Error(`loadTexture("${t}"): ${o}`), s = (l = /\.(png|hdr|raw|raw\.gz)$/i.exec(String(t).split(/[?#]/, 1)[0])) == null ? void 0 : l[1].toLowerCase();
  if (!s) throw n("only .png, .hdr, .raw and .raw.gz files can be loaded. Decode other types yourself and pass their data to the scene");
  const { width: r, height: w, depth: d = 1, format: f } = e;
  if (s.startsWith("raw") && !(r && w && f && Object.prototype.hasOwnProperty.call(m, f)))
    throw n(`a raw file needs its width, height and format (${Object.keys(m).join(", ")})`);
  let a;
  try {
    const o = await fetch(t);
    if (!o.ok) throw Error(`the server answered ${o.status}`);
    if ((c = o.headers.get("content-type")) != null && c.startsWith("text/html")) throw Error("the server sent a web page instead");
    a = new Uint8Array(await o.arrayBuffer());
  } catch (o) {
    throw n(`could not load the file: ${o instanceof Error ? o.message : o}`);
  }
  if (s === "png") {
    if (![137, 80, 78, 71, 13, 10, 26, 10].every((g, p) => a[p] === g)) throw n("this is not a PNG file");
    if (a[24] === 16) throw n("browsers cut 16-bit PNG files down to 8 bits. Use a .raw file to keep the detail");
    try {
      const g = await createImageBitmap(new Blob([a], { type: "image/png" }), {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none"
      });
      return { ...e, data: g };
    } catch {
      throw n("the PNG file is damaged");
    }
  }
  if (s === "hdr")
    try {
      return { ...e, ...y(a) };
    } catch (o) {
      throw n(o instanceof Error ? o.message : String(o));
    }
  const h = r * w * d * m[f];
  if (s === "raw.gz" && a[0] === 31 && a[1] === 139)
    try {
      a = await b(a);
    } catch {
      if (a.length !== h) throw n("the compressed file is damaged");
    }
  const i = f.endsWith("16f");
  if (a.length !== h) {
    const o = [r, w, ...e.depth === void 0 ? [] : [d]].join(" × "), g = i && a.length === 2 * h ? ". It may hold 32-bit floats, which need converting to 16-bit" : "";
    throw n(`${o} texels of ${f} take ${h} bytes, but the file has ${a.length}${g}`);
  }
  return { ...e, data: i ? new Uint16Array(a.buffer) : a };
}
export {
  x as framePath,
  E as loadTexture
};
