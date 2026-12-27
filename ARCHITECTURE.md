# Architecture

The prototype uses Vite, React and Three.js. The business modules listed below live in `src/rig/`; entry points and shared resources are listed separately.

| Concern | Reading entry points | What to check |
| --- | --- | --- |
| Startup, guidance and resilience | src/main.jsx, App.jsx, ErrorBoundary.jsx, webglGuard.js, campusOnboarding.js, rdLearning.js | Font loading, first paint, fallback UI, local progress, context-loss recovery and disposal |
| Factory, workshop and rendering | view.js, workshopView.js, cells.js, frames.js, programWarmup.js, weldStudio.js, projectStudio.js | Camera, warm-up, cutaway, on-demand sub-viewports, pixel budgets, stage instances and resource lifetime |
| Factory navigation | CampusGuide.jsx, CampusHud.jsx, FactoryMap.jsx, RegionalMap.jsx | Optional quick start, contextual tips, factory map, site tour and two-site travel |
| R&D and engineering centre | researchFloor.js, EngineeringFloor.jsx, DepartmentDesk.jsx, RdExplorer.jsx, engineeringFlow.js | Department entrances, inputs and outputs, revision context, quick start and handoff paths |
| Design and process | workbench.js, designPolicy.js, processPlan.js, processTooling.js | Design definitions, BOM, drawings, operations, fixtures and inspection basis |
| Nesting and cutting | batchOrders.js, sheetSearch.js, ncPlan.js, trialRequests.js, cutFlow.js | Mixed-order demand, trial and production nests, stock, programs and cutting simulation |
| Automation and projects | weldStudy.js, projectPlan.js, projectControl.js, projectBridge.js, AutomationBench.jsx, ProjectPilot.jsx | Robot validation, engineering changes, pilot coordination and review gates |
| Manufacturing office and execution | coordination.js, Coordination.jsx, ManufacturingPanel.jsx, factoryOrders.js, shopExecution.js, supplyLedger.js | Material readiness, planning, dispatch, reporting, holds, rework, rechecks and forecasts |
| Production trace | productionLink.js, ProductionTrace.jsx, ProjectEvidence.jsx | Order, drawing, revision and serial identity; trial acceptance, series release and legacy quarantine |

## Paths to verify together

**From page to frame.** `src/main.jsx` preloads the model and environment lighting while the fonts load, then mounts `App` once the fonts are ready. `App` hands state reads and actions to `createWorld`. `view.js` calls `onPlantPaint` after the first frame is drawn, and the loading overlay follows that state. Renderers with a first-frame signal do not need to wait for the animation loop; other implementations keep the readiness fallback. Warm-up should yield to interaction, and demonstration caches must not replace tasks that were actually dispatched.

**From design to production.** Product definitions and process constraints can feed engineering trial nesting, while plant orders can drive the shared mixed-order nest. Verification follows the same order, part and revision through engineering output, receipt in the manufacturing office, process input and reports. Trial acceptance, series release and plant receipt are separate decisions. Project coordination and automation validation can join independently; the five departments have no mandatory serial order.

**From guidance to work.** The plant quick start and the R&D quick start are optional, local-only progress trackers. They may shortcut navigation and display tips, but they must never sign, schedule, dispatch, approve or change business state. Resetting guidance must leave orders, plans and revisions untouched. Contextual tips and receipts should yield to the active task rather than covering the working scene.

## Tests and delivery

`tests/*.test.mjs` cover calculation, components, scenes, onboarding, production trace, stability and delivery. Node tests cannot reproduce the first GPU shader-compilation pauses on a user's machine; interactive checks are described in [CONTRIBUTING.md](./CONTRIBUTING.md). Factory CI runs the production build and Node suite on Node.js 24, then verifies the Sites output contract. Offline packaging is a separate operation.
