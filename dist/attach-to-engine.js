import { createRenderer as x } from "./path-marcher.js";
function v(e, r, i = {}) {
  const { progressive: d = !0 } = i;
  let s, t;
  function f(o) {
    const { sample: n, samplesPerTile: a, tileIndex: l, tileCount: u, sweep: m, totalSweeps: g, sweepStart: p, sweepEnd: c } = o, w = p === c ? String(c) : `${p}–${c}`, $ = d ? `Sweep ${m}/${g} (samples ${w})` : "Serial";
    console.log(`Render > ${$} | tile ${l + 1}/${u} | ${n}/${a} samples per pixel`);
  }
  e.entityManager.register({
    start() {
      const { samples: o, logRenderInfo: n } = e.config, a = r(), l = e.canvas.getContext("webgl2", { preserveDrawingBuffer: !0 });
      if (!l) throw Error("GL context could not be initialized");
      s = x(l, { ...i, scene: a, samples: o, onProgress: n ? f : void 0 }), t = () => {
        e.config.samples = o, e.config.logRenderInfo = n, t = void 0;
      }, e.config.samples = 1 / 0, e.config.logRenderInfo = !1;
    },
    execute({ elapsedTime: o }) {
      s != null && s.step(o) && (t == null || t(), e.finishAndExport());
    },
    destroy() {
      t == null || t(), s == null || s.dispose();
    }
  }), e.inputsHandler.bind({
    input: "Escape",
    keyAction: "down",
    command: { execute: () => e.shutdown() }
  });
}
export {
  v as attachToEngine
};
