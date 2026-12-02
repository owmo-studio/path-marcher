import { createRenderer as x } from "./path-marcher.js";
function $(t) {
  const { canvas: i, config: s } = t;
  if (s.fitMode === "exact") return;
  const { width: l, height: e } = i.style;
  s.width = i.width, s.height = i.height, s.devicePixelRatio = 1, s.fitMode = "exact", t.entityManager.register({
    resize: () => {
      i.style.width = l, i.style.height = e;
    }
  });
}
function v(t, i, s = {}) {
  $(t);
  const { progressive: l = !0 } = s;
  let e, o;
  function f(c) {
    const { sample: n, samplesPerTile: r, tileIndex: a, tileCount: h, sweep: g, totalSweeps: u, sweepStart: d, sweepEnd: p } = c, w = d === p ? String(p) : `${d}–${p}`, m = l ? `Sweep ${g}/${u} (samples ${w})` : "Serial";
    console.log(`Render > ${m} | tile ${a + 1}/${h} | ${n}/${r} samples per pixel`);
  }
  t.entityManager.register({
    start() {
      const { samples: c, logRenderInfo: n } = t.config, r = i(), a = t.canvas.getContext("webgl2", { preserveDrawingBuffer: !0 });
      if (!a) throw Error("GL context could not be initialized");
      e = x(a, { ...s, scene: r, samples: c, onProgress: n ? f : void 0 }), o = () => {
        t.config.samples = c, t.config.logRenderInfo = n, o = void 0;
      }, t.config.samples = 1 / 0, t.config.logRenderInfo = !1;
    },
    execute({ elapsedTime: c }) {
      e != null && e.step(c) && (o == null || o(), t.finishAndExport());
    },
    destroy() {
      o == null || o(), e == null || e.dispose();
    }
  }), t.inputsHandler.bind({
    input: "Escape",
    keyAction: "down",
    command: { execute: () => t.shutdown() }
  });
}
export {
  v as attachToEngine
};
