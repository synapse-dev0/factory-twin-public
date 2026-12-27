# Changelog

Notable changes to the public prototype. Dates are development milestones. All example data are synthetic.

## 2026-12-27

### Factory overview and guidance

- The factory overview now leads with planning-to-delivery work; the global Go to R&D control and the two-site map remain available.
- Added a collapsible five-step Quick start for the plant, page-level first-use tips and short action-result receipts. Progress is stored locally and can be reset from scene settings.
- Added an independent five-goal R&D quick start and consistent return-to-overview paths from departments and workbenches.
- Replaced technical shorthand across the factory and manufacturing office with plain Chinese, aligned R&D and plant terminology, removed navigation from the static brand mark and shortened the startup mark animation.

### Manufacturing office, engineering and traceability

- Material readiness, planning and delivery, teams and dispatch, and exception response now share one serial and plan. The office supports dispatch, shop reporting, holds, rework, original-station rechecks and seven-day delivery comparisons.
- Product R&D, Process & Tooling, Nesting & Cutting, Automation and Project Management workbenches use the same order, drawing and revision context. Trial nests require an explicit optimize start, clearly separate working and production layouts, and only transfer a chosen layout after review.
- Added order and part history, revision-controlled series release, legacy-part quarantine and rework or replacement retests. Trial acceptance, series release and manufacturing office receipt remain separate states.
- Project management coordinates cross-team milestones, engineering changes and pilot feedback with the plant. Automation validation and nesting programs remain reviewable outputs rather than applied production instructions.

### Rendering, stability and quality

- Added an error boundary, WebGL context-loss and restoration handling, a WebGL retry path and fuller geometry, material and texture disposal.
- Background tabs and inactive scenes now pause rendering. The welding and project studios use on-demand rendering, with visibility cleanup on unmount.
- Improved R&D clarity with a larger HiDPI pixel budget, texture filtering, shadow tuning, fewer overlapping surfaces and merged coplanar details to reduce moire and flicker.
- Expanded the Node test suite to 432 tests and updated the public CI actions to their Node.js 24 runtimes.

### Public repository

- Refreshed the public source snapshot, README, architecture notes and changelog, and replaced the English and Chinese overview screenshots with current captures. Added matching R&D and manufacturing office views.

## 2026-12-26

### Factory overview and navigation

- The cutaway view removes the main workshop roof in place while preserving the current camera, overview HUD and site activity.
- The overview HUD was consolidated; scene settings, a site tour, on-demand view reset and an explicit return to the overview were added. Delivery indicators and the production timeline are available from the manufacturing office.
- Material-flow routes and in-plant handoff arcs animate continuously, while the default overview keeps roads matte and unlit.
- The mouse-operation hint now sits below the navigation bar and remains readable on short desktop windows.

### Manufacturing office

- Material, planning and dispatch workstations and the central briefing table share the R&D panel pattern, with the current task leading each surface.
- The office gained directional window light, workstation lighting, soft contact shadows, refreshed wood and carpet, seating, partitions and meeting equipment.
- Office staff use detailed human models with role-specific workwear and badges, calibrated desk poses, and walkers that turn into the meeting and resume their routes afterwards.
- Daily production trials, the seven-day outlook, kit checks and execution reports stay separate from applied plans; trial changes can be compared and undone.

### R&D and engineering centre

- Staff gained facial, hair, clothing and hand detail, planted footsteps, weight transfer and staggered meeting gestures.
- The floor tour shows its entry, progress and exit controls and no longer stops when the pointer passes another department.
- Interior lighting adds window daylight, task lighting, contact shading and material detail while keeping all departments and workbenches accessible.

### Workshop, site and performance

- The main workshop roof and walls are separable for an in-place cutaway. Roof skylights, extractors and access walkways have supporting roof structure.
- Cutting stations, product projection and R&D scenes are prepared in staged frames. Fixtures and projection share the frame budget, and straight-segment arc lengths use exact endpoints.
- The overview uses an adaptive high-DPI pixel budget, staged resource preparation and a lightweight loading mark. Interface labels, fonts and validation are available in Chinese and English.
