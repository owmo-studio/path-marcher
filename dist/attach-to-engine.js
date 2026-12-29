import { createRenderer as s } from "./path-marcher.js";
function E(t, i, a = {}) {
  let n;
  const f = new Uint8Array(4);
  let r;
  function o() {
    const e = t.canvas.getContext("webgl2");
    !e || e.isContextLost() || (r || (r = { gl: e, target: e.createFramebuffer(), storage: e.createRenderbuffer() }, e.bindRenderbuffer(e.RENDERBUFFER, r.storage), e.renderbufferStorage(e.RENDERBUFFER, e.RGBA8, 1, 1), e.bindRenderbuffer(e.RENDERBUFFER, null), e.bindFramebuffer(e.FRAMEBUFFER, r.target), e.framebufferRenderbuffer(e.FRAMEBUFFER, e.COLOR_ATTACHMENT0, e.RENDERBUFFER, r.storage)), e.bindFramebuffer(e.FRAMEBUFFER, r.target), e.clear(e.COLOR_BUFFER_BIT), e.readPixels(0, 0, 1, 1, e.RGBA, e.UNSIGNED_BYTE, f), e.bindFramebuffer(e.FRAMEBUFFER, null));
  }
  return t.entityManager.register({
    start() {
      if (t.config.renderMethod !== "offline")
        throw Error("attachToEngine renders offline. Initialize the engine with renderMethod: 'offline'");
      if (t.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity. maxSamples in attachToEngine sets how many a pixel gets");
      n = s(t.canvas, { ...a, scene: i() });
    },
    // The engine has a loop of its own, and reads the passes in engine.export after the render, so render() doesn't fit here.
    execute() {
      n && (n.step() ? t.finishAndExport() : document.visibilityState === "hidden" && o());
    },
    destroy() {
      n == null || n.dispose(), r == null || r.gl.deleteFramebuffer(r.target), r == null || r.gl.deleteRenderbuffer(r.storage), r = void 0;
    }
  }), t.inputsHandler.bind({
    input: "Escape",
    keyAction: "down",
    command: { execute: () => t.shutdown() }
  }), {
    get renderer() {
      if (!n) throw Error("The renderer is created when the engine starts");
      return n;
    }
  };
}
export {
  E as attachToEngine
};
