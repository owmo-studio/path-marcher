import { createRenderer as a } from "./path-marcher.js";
function c(t, n, s) {
  let e;
  t.entityManager.register({
    start() {
      if (t.config.renderMethod === "offline" && t.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity and pass the finite sample count to attachToEngine");
      const i = n(), o = t.canvas.getContext("webgl2", { preserveDrawingBuffer: !0 });
      if (!o) throw Error("GL context could not be initialized");
      e = a(o, { ...s, scene: i });
    },
    execute({ elapsedTime: i }) {
      e != null && e.step(i) && t.finishAndExport();
    },
    destroy() {
      e == null || e.dispose();
    }
  }), t.inputsHandler.bind({
    input: "Escape",
    keyAction: "down",
    command: { execute: () => t.shutdown() }
  });
}
export {
  c as attachToEngine
};
