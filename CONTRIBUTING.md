# Contributing to Factory Twin

Thanks for considering a contribution. The project is a browser-based 3D prototype for explaining manufacturing concepts. It is not connected to production systems, and all bundled data are illustrative.

## Before you start

- Search existing issues and pull requests first.
- Use the issue templates for bug reports and feature proposals.
- Report security concerns privately as described in [SECURITY.md](./SECURITY.md), not in a public issue.
- Read and follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Ground rules

- **Use synthetic data only.** Do not add real customer names, plant identities, internal location codes, order records, drawings, prices, personal information or credentials.
- **Keep the content customer-neutral.** Use generic marks and labels. Do not introduce manufacturer branding or proprietary reference material.
- **Respect third-party licenses.** Do not add images, models, textures, fonts or code without a compatible license. Include the license text under `public/` and update [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
- **Keep the interface bilingual.** New or changed UI copy should have both Simplified Chinese and English strings, and language changes should preserve the current simulation and camera state.
- **Be honest about verification.** State what you tested, in which browser and at which window size. Do not treat automated Node tests as proof of GPU rendering, visual quality or frame time.
- **Keep the prototype illustrative.** Do not present simulated results as production records, validated engineering data or machine instructions.

## Development setup

Requirements: Node.js 24, npm and a WebGL 2-capable browser. Chromium-based browsers are recommended for checking the 3D scenes.

```bash
npm ci
npm run dev
```

`npm run live` starts the development server on port 4173 and opens a browser. Use the URL printed by Vite when running `npm run dev`.

## Validation before a pull request

```bash
npm test
npm run test:sites
git diff --check
```

`npm test` runs the production build first, then the Node test suite. The build must succeed and the tests must pass. Do not commit `node_modules/` or `dist/`.

For changes to scenes, cameras, lighting, materials, animation, layout or HUD controls, also check the interface in Chrome:

- normal and high-DPI window sizes;
- direct entry and entry after the scene has settled;
- repeated entry, return and component switching;
- the browser console for new errors or shader warnings;
- frame time and longest stalls separately when performance matters.

Performance numbers depend on the machine. Record the browser, window size, canvas size and whether the scene was already warm. A single visual check is not a performance conclusion.

## Code and design conventions

- Follow the existing structure in `src/rig/`. The reading entry points are listed in [ARCHITECTURE.md](./ARCHITECTURE.md) (Chinese: [ARCHITECTURE.zh-CN.md](./ARCHITECTURE.zh-CN.md)).
- Prefer extending existing components and simulation modules over duplicating them.
- Keep simulation assumptions and limits explicit. All order, schedule, capacity and delivery numbers remain illustrative.
- Dispose geometries, materials and textures that a scene owns; avoid repeated shader compilation when a shared program can be reused.
- Preserve keyboard access, accessible names, pointer handling and reduced-motion behaviour.
- Keep the restrained visual language: the scene is the focus, and optional panels should not displace the working subject.
- Update the README, architecture notes or changelog when behaviour, visible content or setup changes.

## Pull requests

- Use a short, descriptive branch name.
- Keep each pull request focused. Describe the problem, the approach, affected areas and any known limits.
- Add or update tests for calculations and state changes.
- Include screenshots or a short recording for visible changes.
- List the commands and browser checks you ran.
- Note any new dependency and its license.
- By contributing, you agree that your contribution may be distributed under the project's [Apache License 2.0](./LICENSE).

## Questions

Open an issue with the question, or check the existing documentation first. For design questions, include the view you are using, the relevant order or part context, and a screenshot if possible.
