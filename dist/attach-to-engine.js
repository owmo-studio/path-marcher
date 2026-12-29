import { createRenderer as s } from "./path-marcher.js";
function d(e, i, r = {}) {
  let t;
  const o = new Uint8Array(4);
  function a() {
    const n = e.canvas.getContext("webgl2");
    !n || n.isContextLost() || (n.bindFramebuffer(n.FRAMEBUFFER, null), n.readPixels(0, 0, 1, 1, n.RGBA, n.UNSIGNED_BYTE, o));
  }
  return e.entityManager.register({
    start() {
      if (e.config.renderMethod !== "offline")
        throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
      if (e.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity. maxSamples in attachToEngine sets how many a pixel gets");
      t = s(e.canvas, { ...r, scene: i() });
    },
    // The engine has a loop of its own, and reads the passes in engine.export after the render, so render() doesn't fit here.
    execute() {
      t && (t.step() ? e.finishAndExport() : document.visibilityState === "hidden" && a());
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
  d as attachToEngine
};
