# Phase 1: 2D room and store planner

Status: implemented locally with a React frontend. See README.md for running it and IMPLEMENTATION.md for actual verification evidence and remaining limits. The original scope and proposed gates below are retained as the requirements baseline.

## Product intent

Build a browser application for two confirmed uses:

1. A retailer arranges its own shop: shelving, counters, displays, storage, and customer circulation.
2. A furniture or interior retailer helps a customer arrange a room using catalogue products and their variants.

The shared outcome is a dimensioned layout, an accurate list of placed items, and a reusable project. Start with a single local workspace and two catalogue presets: Shop layout and Home furnishing. These are starting filters over the same editor and data model, not separate applications.

## Phase boundary

Included: 2D drawing and editing, multiple rooms in one single-level plan, reusable object types and variants, local custom catalogue items, project persistence, and exports.

Deferred: 3D, walkthroughs, automatic plan recognition, automatic furnishing, multiple storeys, real-time collaboration, accounts, online catalogue administration, inventory/POS integrations, live availability, checkout, cloud sync, and public project links. No dependence on Storeboard is assumed.

Reference images are included for manual tracing. PDF import and vector CAD interchange are later additions unless essential customer evidence changes the scope. Images are not automatically converted into walls.

## Business workflows

### Shop layout

Choose Shop layout, draw the premises with dimensions, add entrances and fixed obstructions, and place shelving, display units, counters, and storage. Compare alternatives through Duplicate project. Measure aisle gaps and add dimension annotations. Export a plan and fixture list for the owner or installer.

### Customer room furnishing

Choose Home furnishing, draw one or more rooms, choose a sofa/table/storage item, select its size and finish, and position it at real scale. Add project/customer reference text if useful. Export a dimensioned layout and item list with SKUs and an estimate where prices were supplied.

### Catalogue extension

Create an object type with a top-view shape and default dimensions. Add named variants with independent dimensions, finish, optional SKU, and optional price. Save the entry locally and place it in projects. Export/import a catalogue JSON file so another installation can use it.

## Prioritized scope

### P0: a dependable editor

- Blank project, two starter templates, editable name, and duplicate project.
- Metric dimensions stored in millimetres; display metres for room lengths and square metres for area.
- Draw walls by connected segments or a rectangular room; close polygons to form rooms.
- Multiple rooms, editable room names, automatic area for valid closed boundaries.
- Wall length, thickness, and height metadata; height is stored for future use and does not create 3D work.
- Doors and windows anchored to walls, with width, position, and door swing/hinge.
- Columns and fixed obstacles.
- Select, move, rotate, duplicate, delete, multi-select, and lock objects.
- Exact numeric dimensions and rotation; drag handles; configurable grid and snapping.
- Zoom, pan, fit plan, undo/redo, and keyboard shortcuts that respect focused inputs.
- Explicit measurement tool and persistent dimension annotations.
- Structured errors for invalid geometry; a failed edit preserves the previous valid state.

### P0: catalogue and variants

- Search and filter by collection, category, and object type.
- Select a variant before placement; change it after placement without changing the object's centre or rotation.
- Each variant can override footprint, dimensions, finish colour/pattern, label, SKU, and unit price.
- Show dimensions before placement and a live footprint preview.
- Two sizing modes: fixed product dimensions for sellable variants; freely resizable generic planning objects. Resizing a fixed product requires converting it into a custom planning item and removes its product SKU/price association.
- Custom items built from rectangle, circle/ellipse, or polygon shapes, plus built-in recognisable top-view symbols. Avoid a general SVG illustration editor.
- Catalogue entries and project instances remain distinct: moving a sofa never changes the catalogue sofa.
- Starter content target: 16 object types with at least three meaningful variants each (48 variants). All entries have recognisable top views and accurate stated dimensions. Sample products and prices are visibly fictional.

Suggested shop types: shelving, gondola display, checkout counter, display table, storage cabinet, clothing rack, refrigeration cabinet, and basket/bin display.

Suggested home types: sofa, bed, dining table, chair, wardrobe, desk, kitchen cabinet, and bathroom fixture. More granular subtypes can follow actual retailer needs.

### P0: save, reuse, and deliver

- Local project library with name, thumbnail, and last saved time.
- Autosave in IndexedDB, clear save status, and recoverable handling of storage/quota failures.
- Project JSON import/export with a versioned schema, embedded item snapshots, and required reference assets. Import validates the complete file before committing changes.
- Catalogue JSON import/export with explicit merge/replace choices and duplicate-ID handling.
- PNG plan export and a print/PDF view with project name, date, units, scale information, dimensions, and legend. Only claim an exact print scale when the chosen paper settings can preserve it.
- Item list grouped by variant: item name, variant, SKU, dimensions, quantity, optional unit price and subtotal. CSV export and a printable list.
- An estimate total appears only when every priced line uses the same currency. Missing prices are marked and excluded; mixed currencies are not summed. Taxes, installation, delivery, and discounts are outside the estimate.
- Import an image underlay, calibrate scale using two points and a known distance, adjust opacity, and lock or remove it.

### P1: after the core release gate

- Reusable object groups, alignment/distribution commands, richer symbol library, and optional clearance zones.
- Side-by-side comparison of saved layout summaries.
- PDF underlay import, SVG export, bulk catalogue import, and retailer branding, prioritized from customer sessions.

## Geometry and data design

Use one canonical plan document. Rendering, measurements, persistence, exports, and the item list derive from it. Canvas pixels never become the authoritative dimensions.

Core records:

- Project: schema version, ID, name, units, catalogue preset, rooms, walls, openings, object instances, annotations, and reference assets.
- Wall: stable endpoint/junction IDs, thickness, and attached openings. Shared junctions move together.
- Room: closed boundary referencing walls, name, and derived area. Unclosed/invalid boundaries show an issue rather than stale area.
- ObjectType: category, semantic type, default footprint/symbol, anchor, and allowed behaviours.
- Variant: stable ID, parent type, name, dimensions, footprint/symbol overrides, finish, optional SKU/price/currency, and sizing mode.
- ObjectInstance: stable ID, type/variant references, position, rotation, lock state, and a snapshot of the variant needed to reopen and export independently.
- DimensionAnnotation: geometry references or explicit endpoints, unit-aware formatting, and label placement.

Define gross/net room area conventions before implementing area labels. Prefer net internal floor area, documented and consistent around shared walls. Define whether footprint dimensions include handles/projections for each starter object.

Changing an opening's wall length must preserve a valid attachment or reject the change with a reason. Room outlines must not diverge from wall geometry. Catalogue updates must never silently alter saved projects; offer an explicit update action later.

Overlap checks are advisory for movable furniture: deliberate overlaps such as chairs under tables must be possible. Distinguish wall intersections, out-of-room objects, and physical obstructions from allowed overlays. Aisle and clearance measurements are planning aids; do not label a layout compliant with building/accessibility regulations.

## Technical approach for the factory to confirm

Observed workspace: no existing application files. Initialize metadata only if starting a tracked implementation. This document does not authorize a factory run or dependency installation.

Recommended target: a web application with TypeScript and a focused 2D rendering layer. React with Konva is a candidate for editing and pointer interaction; SVG is an alternative if export fidelity and a smaller scene dominate. Architect should choose after a short prototype of wall editing, rotated-object hit testing, and print export. Use an independent renderer/export adapter so the editor library does not own the plan model.

IndexedDB supplies local persistence; no server or account system is required for Phase 1. Use bundled assets with documented reuse rights. Validate imported data and escape user labels. Prefer raster reference images and built-in symbols; arbitrary executable SVG/HTML is outside the import format.

Approach metadata when implementation starts: kind=web-app, hasUI=true, uiSurface=web. Select native/direct implementation with a recorded rationale; do not select the factory SaaS reference scaffold by default. Capability selection is empty unless later requirements justify additions.

## Delivery sequence and acceptance gates

### 1. Resolve interaction and geometry contracts

Deliver: concise product brief, editor interaction design, data schema, area convention, catalogue contract, and two representative sample plans.

Gate: sample plans represent a shop and a multi-room home; both can express walls, openings, fixed obstacles, and differently sized variants. Architect records rendering and persistence decisions against these examples.

### 2. Build the drawing editor

Deliver: walls/rooms, doors/windows, dimensions, snapping, exact editing, undo/redo, and camera controls.

Gate: user can draw two adjacent rooms with a shared wall, add a doorway, move a shared junction, undo/redo, and retain valid room geometry and correct measurements. Invalid crossings or openings extending past wall ends fail without partial edits.

### 3. Add catalogue placement and variant editing

Deliver: both collections, 16 starter types/48 variants, object transforms, lock/multi-select, local custom entries.

Gate: switch a 1600 mm sofa to a 2200 mm variant at 30 degrees; its centre and rotation remain, its footprint/dimensions update, its item-list grouping changes, and undo restores the full previous state. Fixed-size products cannot silently become inaccurate SKUs.

### 4. Add persistence, tracing, and exports

Deliver: project library, autosave, image calibration, project/catalogue import/export, PNG, print/PDF, and item-list CSV.

Gate: save/reload and JSON export/import preserve geometry, variants, annotations, and underlay calibration. Project files open without the original custom catalogue. Print and CSV quantities agree with the scene. Storage failures leave the current plan available for export.

### 5. Validate the two complete business workflows

Deliver: browser evidence for shop and home journeys, focused geometry/schema/export checks, import limits, and documented remaining issues.

Gate: create and reopen a shop containing 100 fixtures and a home containing 50 furnishing objects; both journeys reach usable plan and item-list exports. Run a larger 300-object performance fixture on an explicitly recorded reference machine/browser; report observed interaction responsiveness and export duration before setting a release threshold.

Desktop is the primary authoring target, with usable controls at 1280×720 and 1440×900. Tablet is secondary with explicit touch placement, pan, and zoom checks. Phone viewing is responsive; full phone authoring is deferred.

Release checks cover correct rotation/footprints, opening attachments, area conventions, undo transactions, file round trips, malformed imports, storage failure recovery, export fidelity, and keyboard accessibility. No claim of independent QA without a separate reviewer and actual evidence.

## Factory handoff

Product owns scope and measurable outcomes. Architect owns geometry/data contracts and renderer choice. Designer owns the editor layout, catalogue/variant selection, and exact dimension controls. Builder implements milestones in dependency order. QA checks both user journeys and file/export correctness; security review focuses on local imports, text handling, assets, and dependencies.

For a later implementation run, use bounded role handoffs and one application writer at a time. Do not add speculative services or integrations. Record implementation tasks, decisions, evidence, and unresolved issues in the factory run. Do not describe planned gates as completed tests.

## Value validation after delivery

Observe representative store users creating a real layout with their real dimensions. Measure time to first useful plan, successful export/reopen, catalogue coverage, variant selection errors, and manual corrections needed in the item list. Use the results to choose the next object categories and decide whether catalogue integration or 3D creates more value next.
