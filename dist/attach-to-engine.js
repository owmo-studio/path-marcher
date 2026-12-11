import { CONTEXT_ATTRIBUTES as a, createRenderer as c } from "./path-marcher.js";
function r(t, e, s) {
  let o;
  t.entityManager.register({
    start() {
      if (t.config.renderMethod === "offline" && t.config.samples !== 1 / 0)
        throw Error("Initialize the offline engine with samples: Infinity and pass the finite sample count to attachToEngine");
      const i = e(), n = t.canvas.getContext("webgl2", a);
      if (!n) throw Error("GL context could not be initialized");
      o = c(n, { ...s, scene: i });
    },
    execute({ elapsedTime: i }) {
      o != null && o.step(i) && t.finishAndExport();
    },
    destroy() {
      o == null || o.dispose();
    }
  }), t.inputsHandler.bind({
    input: "Escape",
    keyAction: "down",
    command: { execute: () => t.shutdown() }
  });
}
export {
  r as attachToEngine
};
