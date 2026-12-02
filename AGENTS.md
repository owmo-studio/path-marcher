# Path Marcher

The core takes a dedicated WebGL 2 context and plain scene, camera, and render settings. Keep host adapters in separate entry points. Each host owns its scene generation, input handling, and display settings.

## Rendering invariants

Keep light transport, material sampling, and medium transitions in linear HDR. Sample global pixel coordinates with the sample index so that tile size and traversal order preserve the result. Preserve the default grey sphere, sun, and sky. Enable the cell-boundary march guard only when a scene supplies a cut-face query. The final GPU fence gates canvas capture.

## Verification

Run the smallest self-contained fixture that exercises the changed production code. Use the full suite for broad material changes or when explicitly requested. Run hardware WebGL checks in a dedicated browser with an external timeout, release resources on completion, and close the test browser. Keep semantic changes separately revertible. Rebuild the committed package artifacts before tagging an installable revision.

## Deferred work

Explore continuous rendering and resuming from linear HDR history and sample counts. Revisit explicit light sampling with multiple importance sampling on a matte surface illuminated by a small area light. Compare mean brightness and noise at equal GPU time.
