# Architecture

The prototype uses Vite, React and Three.js. The business modules listed below live in `src/rig/`; entry points and shared resources are listed separately.

| Concern | Reading entry points | What to check |
| --- | --- | --- |
| Startup and first paint | src/main.jsx, App.jsx, view.js, src/TwinMark.jsx, campus.css | Font loading, state, first-paint callback, loading overlay and error messaging |
| Factory and workshop | view.js, workshopView.js, cells.js, weldOptics.js, operators.js | Camera, warm-up, stage instances, materials and resource lifetime |
| R&D and engineering centre | researchFloor.js, DepartmentDesk.jsx, engineeringFlow.js | Department entry points, input sources, engineering outputs and versions |
| Design and process | workbench.js, processPlan.js, processTooling.js | Design definitions, operations, fixtures and inspection basis |
| Nesting and cutting | batchOrders.js, sheetSearch.js, ncPlan.js, trialRequests.js | Multi-order demand, trial nesting, material selection and machining programs |
| Automation and projects | weldStudy.js, projectPlan.js, projectBridge.js | Workstation validation, engineering changes and pilot tasks |
| Manufacturing coordination and execution | coordination.js, factoryOrders.js, FactoryLink.jsx, simulation.js | Receipt, kitting, scheduling, operation execution and reports |

## Two paths to verify together

**From page to frame.** `src/main.jsx` preloads the model and environment lighting while the fonts load, then mounts `App` once the fonts are ready. `App` hands state reads and actions to `createWorld`. `view.js` calls `onPlantPaint` after the first frame is drawn, and the loading overlay follows that state. Renderers with a first-frame signal do not need to wait for the animation loop; other implementations keep the readiness fallback. Warm-up should yield to interaction, and demonstration caches must not replace tasks that were actually dispatched.

**From design to production.** Product definitions and process constraints can feed engineering trial nesting, while plant orders can drive the shared mixed-order nest. Verification follows the same order, part and revision through engineering output, receipt in the manufacturing office, process input and reports. Project coordination and automation validation can join independently; the five departments have no mandatory serial order.

## Tests and delivery

`tests/*.test.mjs` cover calculation, components, scenes and delivery. Node tests cannot reproduce the first GPU shader-compilation pauses on a user's machine; interactive checks are described in [CONTRIBUTING.md](./CONTRIBUTING.md). The production build uses Vite and `scripts/prepare-sites-build.mjs` to emit the client, worker and hosting configuration. Offline packaging is a separate operation.
