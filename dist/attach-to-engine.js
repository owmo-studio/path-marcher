import { createRenderer as r } from "./path-marcher.js";
function a(t, i, n = {}) {
  let e;
  return t.entityManager.register({
    start() {
      if (t.config.renderMethod !== "offline")
        throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
      if (t.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity. maxSamples in attachToEngine sets how many a pixel gets");
      e = r(t.canvas, { ...n, scene: i() });
    },
    // The engine has a loop of its own, and reads the passes in engine.export after the render, so render() doesn't fit here.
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
  }), {
    get renderer() {
      if (!e) throw Error("The renderer is created when the engine starts");
      return e;
    }
  };
}
export {
  a as attachToEngine
};
