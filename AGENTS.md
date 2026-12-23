# Forma project guide

Forma is a local-first 2D room/store planner with a generated 3D view. It uses React, TypeScript, Vite, SVG, Three.js and IndexedDB; there is no backend. Start with this map and read other documents only when relevant.

## Find the code

- `src/app/`: React entry point and workspace styles.
- `src/editor/`: commands, edit transactions and gesture lifecycle. `gestures.ts` handles canvas events, `drawing-tools.ts` handles drawing and placement clicks, and `drag-update.ts` computes drag edits. `src/editor/ui/` contains the catalogue, inspector, other panels and dialogs.
- `src/plan/`: plan model, validation, floor presets and utility points. `geometry/` owns geometry edits, placement and locks. `items/` owns catalogue, appearance and decor rules. `templates/` owns apartment and room layouts.
- `src/rendering/svg/`: 2D scene, exports, symbols, patterns and service overlays. `src/rendering/three/`: 3D viewer, scenes, walkthrough and materials. Its `furniture/` folder contains the model builders.
- `src/persistence/`: IndexedDB data access. The editor owns autosave timing. `tests/*.test.ts` contains unit tests, and `tests/*.mjs` contains browser and stress workflows.
- `README.md`: usage and commands. `PRODUCT.md`: product constraints. `IMPLEMENTATION.md`: technical contracts and known limits. Consult the relevant sections rather than reading all documents by default.

## Work and verification

- Preserve editable project compatibility, local-only storage and consistency between 2D, 3D and exports when changing shared data or geometry. Catalogue examples and finishes are illustrative; do not imply manufacturer accuracy.
- Keep `plan/` independent of rendering, editor UI and storage. Rendering and persistence consume plan data directly. Keep canvas and UI coordination in `editor/` and import shared plan rules from their owning modules.
- Use `rg` to locate the relevant code and tests. Avoid searching generated `dist/`, `node_modules/`, `.factory/` or `.impeccable/` unless the task specifically concerns their contents; the latter two contain local evidence and review artifacts.
- Run `npm test` and `npm run build` for application changes. For interaction changes, run the relevant `npm run test:<name>` browser suite with `npm run dev` running; see the Verify section of `README.md` for prerequisites and commands. Report what was actually checked.
- Keep changes focused. Prefer extracting a cohesive part of a large file when working in it over moving the whole project solely to reorganize folders.
