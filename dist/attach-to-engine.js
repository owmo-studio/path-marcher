import { CONTEXT_ATTRIBUTES as a, createRenderer as s } from "./path-marcher.js";
function c(e, i, o) {
  let t;
  return e.entityManager.register({
    start() {
      if (e.config.renderMethod !== "offline")
        throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
      if (e.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity and pass the finite sample count to attachToEngine");
      const r = i(), n = e.canvas.getContext("webgl2", a);
      if (!n) throw Error("GL context could not be initialized");
      t = s(n, { ...o, scene: r });
    },
    execute() {
      t != null && t.step() && e.finishAndExport();
    },
    destroy() {
      t == null || t.dispose();
    }
  }), e.inputsHandler.bind({
    input: "Escape",
    keyAction: "down",
    command: { execute: () => e.shutdown() }
  }), {
    get renderer() {
      if (!t) throw Error("The renderer is created when the engine starts");
      return t;
    }
  };
}
export {
  c as attachToEngine
};
