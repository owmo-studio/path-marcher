const w = { r8: 1, rg8: 2, rgba8: 4, r16f: 2, rg16f: 4, rgba16f: 8 };
function y(r, a) {
  if (!Number.isSafeInteger(a) || a < 0)
    throw Error(`framePath("${r}"): frame must be a whole number of 0 or more, received ${a}`);
  const [n] = r.split(/[?#]/, 1), i = n.lastIndexOf("/") + 1, s = [...n.slice(i).matchAll(/(^|[._-])(N+)(?=[._-]|$)/g)];
  if (!s.length) throw Error(`framePath("${r}"): the file name needs N's for the frame number, such as color.NNNN.png`);
  const { index: h, 1: f, 2: o } = s[s.length - 1], e = i + h + f.length;
  return r.slice(0, e) + String(a).padStart(o.length, "0") + r.slice(e + o.length);
}
async function m(r) {
  const a = new Blob([r]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(a).arrayBuffer());
}
async function b(r, a = {}) {
  var g, p;
  const n = (t) => Error(`loadTexture("${r}"): ${t}`), i = (g = /\.(png|raw|raw\.gz)$/i.exec(String(r).split(/[?#]/, 1)[0])) == null ? void 0 : g[1].toLowerCase();
  if (!i) throw n("only .png, .raw and .raw.gz files can be loaded. Decode other types yourself and pass their data to the scene");
  const { width: s, height: h, depth: f = 1, format: o } = a;
  if (i !== "png" && !(s && h && o && Object.prototype.hasOwnProperty.call(w, o)))
    throw n(`a raw file needs its width, height and format (${Object.keys(w).join(", ")})`);
  let e;
  try {
    const t = await fetch(r);
    if (!t.ok) throw Error(`the server answered ${t.status}`);
    if ((p = t.headers.get("content-type")) != null && p.startsWith("text/html")) throw Error("the server sent a web page instead");
    e = new Uint8Array(await t.arrayBuffer());
  } catch (t) {
    throw n(`could not load the file: ${t instanceof Error ? t.message : t}`);
  }
  if (i === "png") {
    if (![137, 80, 78, 71, 13, 10, 26, 10].every((c, u) => e[u] === c)) throw n("this is not a PNG file");
    if (e[24] === 16) throw n("browsers cut 16-bit PNG files down to 8 bits. Use a .raw file to keep the detail");
    try {
      const c = await createImageBitmap(new Blob([e], { type: "image/png" }), {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none"
      });
      return { ...a, data: c };
    } catch {
      throw n("the PNG file is damaged");
    }
  }
  const l = s * h * f * w[o];
  if (i === "raw.gz" && e[0] === 31 && e[1] === 139)
    try {
      e = await m(e);
    } catch {
      if (e.length !== l) throw n("the compressed file is damaged");
    }
  const d = o.endsWith("16f");
  if (e.length !== l) {
    const t = [s, h, ...a.depth === void 0 ? [] : [f]].join(" × "), c = d && e.length === 2 * l ? ". It may hold 32-bit floats, which need converting to 16-bit" : "";
    throw n(`${t} texels of ${o} take ${l} bytes, but the file has ${e.length}${c}`);
  }
  return { ...a, data: d ? new Uint16Array(e.buffer) : e };
}
export {
  y as framePath,
  b as loadTexture
};
