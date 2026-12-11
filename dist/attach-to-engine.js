import { CONTEXT_ATTRIBUTES as r, createRenderer as s } from "./path-marcher.js";
function c(t, o, a) {
  let e;
  t.entityManager.register({
    start() {
      if (t.config.renderMethod !== "offline")
        throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
      if (t.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity and pass the finite sample count to attachToEngine");
      const i = o(), n = t.canvas.getContext("webgl2", r);
      if (!n) throw Error("GL context could not be initialized");
      e = s(n, { ...a, scene: i });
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
