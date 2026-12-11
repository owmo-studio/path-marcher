import { CONTEXT_ATTRIBUTES as r, createRenderer as s } from "./path-marcher.js";
function c(t, n, o) {
  let e;
  t.entityManager.register({
    start() {
      if (t.config.renderMethod !== "offline")
        throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
      if (t.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity and pass the finite sample count to attachToEngine");
      const a = n(), i = t.canvas.getContext("webgl2", r);
      if (!i) throw Error("GL context could not be initialized");
      e = s(i, { ...o, scene: a });
    },
    execute() {
      e != null && e.step() && t.finishAndExport();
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
