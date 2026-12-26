# Factory Twin

**A browser-based 3D digital twin of a construction-equipment manufacturing plant.**

[English](./README.md) | [简体中文](./README.zh-CN.md)

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-339933.svg)](./.nvmrc)

![Factory overview with the interactive 3D plant](./docs/images/factory-overview-en.webp)

Factory Twin is an interactive WebGL prototype that brings a plant overview, six production stages, product design, a remote R&D and engineering centre, and a manufacturing office together in one continuous 3D experience. The bundled example follows a rotary drilling rig, with compact and medium excavators for mixed-order studies.

The interface is bilingual (Simplified Chinese and English). The prototype runs entirely in the browser from assets bundled in this repository and synthetic example data. No production system is connected.

## Highlights

- **Whole-factory overview.** A large, cutaway main workshop with six production stages, freight routes, yards and supporting buildings. The cutaway view removes the roof in place without moving the camera.
- **Playable workshop stages.** Nesting and cutting, cut-part preparation, structural welding, machining, coating and final assembly each have their own 3D cell, camera and timeline.
- **Product studies.** Exploded assemblies, component-level inspections, BOM views and drawing changes for the rotary drilling rig and two excavator sizes.
- **R&D and engineering centre.** Dedicated work areas and workbenches for product design, process and tooling, nesting/NC programming, automation engineering and project management.
- **Manufacturing office.** Kit readiness, a shared daily plan, shop dispatch, exception meetings, execution reporting and before/after comparisons.
- **Decision support inside the scene.** Adjust parameters or compare trial plans, then inspect the effect on queues, resources, delivery and machine motion. Changes stay local and resettable.
- **Layered visual system.** Procedural 3D geometry, differentiated materials, daylight and workstation lighting, soft contact shadows, human and humanoid actors, and a restrained graphite/mint HUD.
- **Reduced-motion support.** Idle motion can be paused, and the system reduced-motion preference is respected.

All names, orders, layouts, durations, prices and metrics are illustrative. See [Scope and data](#scope-and-data).

## Quick start

Requirements:

- Node.js 24
- npm
- A desktop browser with WebGL 2; Chromium-based browsers with hardware acceleration are recommended.

```bash
npm ci
npm run live
```

`npm run live` starts the local server and tries to open <http://127.0.0.1:4173/>. To start the server without opening a browser:

```bash
npm run dev
```

Use the URL printed by Vite. The first load compiles large 3D assets, so give the scene a moment to settle. Performance depends on the GPU and browser.

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run live` | Start Vite on port 4173 and open the browser |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the production application into `dist/` |
| `npm test` | Run the production build and Node test suite |
| `npm run test:sites` | Verify the worker/site output contract |
| `npm run preview` | Preview the production build |

> `npm test` runs a production build first. Browser rendering and GPU timing are not covered by the Node tests; check the interface manually in Chrome when changing scenes, lighting or animation.

## Project structure

| Path | Contents |
| --- | --- |
| `src/` | React application, Three.js scenes and procedural assets |
| `src/rig/` | Factory, workshop, R&D, planning, coordination and simulation modules |
| `public/` | Runtime meshes, textures, fonts and license files |
| `blender/` | Source Blender scene, procedural asset scripts and a render |
| `tests/` | Node test coverage for calculation, scenes, components and delivery |
| `scripts/` | Build, offline-export and asset-check tooling |
| `.github/` | CI workflow and issue/PR templates |
| `docs/images/` | README images captured from the running prototype |

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the main code paths and [CHANGELOG.md](./CHANGELOG.md) for notable changes.

## Scope and data

- **Illustrative prototype.** All orders, routings, timings, costs, forecasts, drawings, dimensions and plant details are synthetic examples for discussion and demonstration.
- **Not a production system.** The prototype is not connected to CAD, PLM, MES, ERP, WMS, RCS or machine controllers. It must not be used for production scheduling, machine control or engineering decisions.
- **No customer data.** The public snapshot uses generic, customer-neutral marks and synthetic data. It contains no real customer, plant or personal data.
- **Representative models.** Machinery, buildings, people and robots are simplified 3D representations for visual explanation. They are not manufacturing drawings or validated engineering models.
- **Independent prototype.** The project is not affiliated with or endorsed by any equipment manufacturer.
- **Browser-dependent performance.** Frame time, shader compilation and rendering quality vary with hardware and graphics settings.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup, validation expectations and rules about data, assets and customer-neutral content. All participants are expected to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

Please use the issue templates for bug reports and feature proposals. For security reports, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## License

The project code, documentation and original project assets are licensed under the [Apache License 2.0](./LICENSE). See [NOTICE](./NOTICE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for third-party components and their licenses. Third-party assets remain subject to their own licenses.

## Third-party assets

The prototype includes a visual robot mesh from the ROS-Industrial `abb_irb6700_support` package, environment and surface assets from Poly Haven, and font subsets. Full citations and license locations are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## Status

This repository is a curated public snapshot of an evolving prototype. APIs, scene structure, configuration and sample data may change without notice.
