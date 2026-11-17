# Floorstride reference study

Reference: [Floorstride](https://floorstride.com/), inspected in the browser on 2026-11-16. The text-only web fetch did not expose the app, so the rendered interface and accessible controls were inspected directly.

Observed on the reference: compact project controls and undo/redo above the plan; a narrow drawing rail; one tabbed right sidebar; a furniture catalogue with search, category chips and recognisable plan-view symbols; room navigation with area/dimensions; contextual wall size/movement, opening and corner controls; a viewport scale ruler and zoom controls.

Adapted into Forma:

- Larger drawing area, compact tool rail, shared contextual panel and a details toggle.
- Searchable shop/home catalogue with category chips and a persistent variant/placement tray.
- Room navigator with focus, dimensions and optional saved room colours.
- Door/window insertion into available wall gaps, perpendicular wall movement and corner insertion at a chosen point.
- Screen-derived scale ruler, keyboard help, arrow-key panel navigation, and compact-screen control access.

Implementation is original React/TypeScript and SVG using the existing Forma model. No Floorstride code, photographs, meshes, or catalogue assets were copied. This adaptation retains the current 2D/local product boundary; inspecting other reference controls does not claim those capabilities were added.

Evidence: `.factory/evidence/workspace-results.json`, the existing browser/editing/gate/stress results, and the screenshots under `.impeccable/review/floorstride/`.

## Furniture customization study

On 2026-11-16 the rendered reference's furniture properties were also inspected. Observed controls included per-piece style choices, separate Fabric and Legs colour swatches with custom hex colours, mirroring, dimension presets, and bathroom tap/handle metal choices. These are observations of the public interface, not claims about its export quality or underlying implementation.

Forma adapts the per-object appearance approach into original, parametric 2D symbols: four material presets with procedural textures, separate body/accent/outline colours, relevant shape/detail controls, mirroring, optional plan labels, and copy/paste finishes. The selected object's preview and scene share the same renderer. It retains the existing local-only 2D scope. Evidence is in `.factory/evidence/customization-results.json` and `.impeccable/review/customization/`.

The user subsequently rejected the boxy furniture drawing style. A further read-only inspection of Floorstride's seating, bed and table catalogue on 2026-11-16 showed separate back/seat cushions, curved chair backs, bed-fold lines and restrained outlines. Forma's furniture renderer was redrawn with those cues, plus bowed upholstery, fine piping, relaxed accent pillows and subdued material shading. These are original SVG top views, not copied assets or 3D renders. The complete drawing sheet and responsive scene captures are in `.impeccable/review/furniture/`.
