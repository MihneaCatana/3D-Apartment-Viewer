# Forma — 2D room and store planner

React 19 + TypeScript application implementing the local, single-level planner described in [PHASE-1-PLAN.md](PHASE-1-PLAN.md). The existing workspace implementation supplied the geometry and SVG export foundation; the editor shell, catalogue, inspector, selection controls, and item list now use React. No backend is needed.

## Run

Use Node.js 22.18 or later.

```powershell
cd 'E:\Repositories\3D Viewer'
npm install
npm run dev
```

Open http://127.0.0.1:5175. For a production build, run `npm run build`, then `npm run preview`. `dist/` is a static website; serve it over HTTP rather than opening the HTML as a file. Fonts are bundled locally with their license in `FONT-LICENSE.txt`.

## Choose a viewer

Open **Apartment viewer** to edit your most recent project or start with a furnished two-room apartment. **Furniture viewer** opens the catalogue. Select a product, rotate its preview and choose **Place in apartment** to position it in the current plan. Select the **forma** logo in either viewer to return to the start screen.

Bookmark `/#apartment` or `/#furniture` to open a viewer directly. The `/#shop` link opens the planner with a sample shop in a fresh browser. Existing projects take precedence over either sample.

## Plan a shop or room

The workspace uses a compact tool rail and one details panel. **Catalogue** (or C) opens the shop/home object library. **Properties** edits the selection; **Plan** lists rooms and focuses one when clicked. Use the top-right Details button to expand the canvas. This layout draws on the [Floorstride reference study](REFERENCE-NOTES.md).

**Create apartment** or **New plan** opens seven editable layouts. Filter by bedrooms and compare the net areas in the previews. The four separate-kitchen plans range from a studio to three bedrooms. Open studio (36 m²), City one-bedroom (53 m²) and Family two-bedroom (73 m²) have open kitchens. Turn off **Include furniture & fixtures** for just the rooms, floors and openings, or choose **Blank apartment** to draw your own. The previous plan stays in Projects. These illustrative layouts use approximate dimensions and unpriced furniture.

**Edit rooms** opens the room list. Choose a room to focus it, change its name or update its floor. Use **Unlock to resize** to edit dimensions in millimetres. Unlock adjacent rooms before moving a shared wall. Select **Lock dimensions** when finished.

**Add furniture** opens the home catalogue. Search by name or choose a category. Select a piece and click the desired position on the plan, or drag it directly from the catalogue. Press Escape to cancel. From room settings, **Furnish room** keeps the current zoom while opening the catalogue.

The starter Home catalogue includes an **Entryway** category with a slim shoe cabinet, upholstered bench and hall console. Look under Living for lounge seating, occasional tables and a TV stand, Bedroom for bedside storage and drawers, Office for a bookcase and swivel chair, Dining for a round table and sideboard, and Kitchen for an island and counter stool. Each of these pieces has three unpriced size and finish combinations. Use **Size & position** to enter your own measurements.

Select a room → **Properties → Flooring** to choose natural oak, herringbone, porcelain tile, light stone, carpet or concrete. Change the floor colour, grain/grout colour, direction (0–360°) and pattern size (25–400%). Flooring is visible directly in the plan and retained in autosave, JSON, PNG and print/PDF. **Remove flooring** restores the room's plain colour. Edits support Undo/Redo.

Select furniture or another placed object, then open **Properties → Appearance**. For a catalogue product, choose **Customize this object** to create an independent planning copy, removing its SKU and price. Choose wood, fabric, stone or metal, edit body/accent/outline colours, and adjust the available top-view details. Sofas support left/right chaise layouts and cushion counts; beds have pillow counts; shelves, cabinets, counters and racks have their own details. Tables and generic shapes support rounded or oval forms. Mirroring and optional object labels are available too.

Changes appear immediately in the plan and the larger 2D preview, and persist in autosave, editable JSON, PNG and print/PDF. Furniture uses shaped upholstery, cushions and piping, folded bed linens, tapered chairs and subtle material shading. The same drawings appear in the catalogue and exports. **Copy appearance / Paste appearance** transfers colours and materials while retaining the target's shape and dimensions. Multiple selected unlocked objects can receive the copied finish. **Reset visual details** clears textures, details and labels while retaining size and body colour. To restore a product, choose its catalogue variant under **Size & position**. Locks prevent appearance editing.

**Home > Decor** includes a woven area rug, braided round rug, framed landscape, wall clock, potted plant and floor lamp. Place rugs under furniture, then change the pattern count in Appearance. Prints and clocks face into the room and snap to clear wall sections when placed or dragged. Their depth is the projection from the wall. The lamp is decorative and uses the existing room lighting. New apartment templates include decor. Saved layouts keep their original contents.

For kitchens and bathrooms, the Home catalogue includes editable planning fixtures and cabinets, including toilets, basins, showers, baths, kitchen units and appliances. Select a compatible cabinet to add an integrated sink, basin or hob; the fixture remains part of the same movable, resizable footprint. Appearance controls include available front, worktop and hardware colours. Nearby compatible cabinets and parallel walls can snap together while preserving collision checks; hold Alt to bypass snapping.

Select a rectangular room and choose **Add kitchen or bathroom layout** to preview a straight, L-shaped or galley kitchen, or a compact bathroom. The layout is added as one undoable action. Existing furniture and a conservative area around doors must leave enough room; the planner reports when a layout cannot fit.

Use **Add utility point** in Plan or a room's properties to mark water, drains, power or ventilation. Points can be positioned freely or attached to a wall, labelled, locked and hidden. Select an item to enable and adjust its front clearance; **Issues** reports intersections with other objects and door swings. These clearances are visual planning aids, not construction or accessibility certification. Optional item references, prices and currencies are user-entered estimates and appear in the item list and exports; mixed currencies are not combined.

Object placement is wall-aware. New objects and placement previews settle clear of wall faces. Drag an object deliberately past a shared wall to move it fully into the adjoining room. Its intended centre must cross 150 mm beyond the far wall face; brushing the wall keeps it in the current room. Exterior walls stop it; if the next room is too small, it stays clear on the original side. Dragging, keyboard/numeric edits, rotation, resizing and variant changes use the complete rotated planning footprint and wall thickness. Wall and object clearance takes priority over grid snapping and resize anchors. Other objects, including locked fixtures, block overlap during placement, dragging, duplication, rotation and resizing. Existing imported geometry is preserved; **Issues** flags any older wall or object intersections so they can be corrected by moving the object.

1. Choose **New plan** for a shop template, home template, or blank project. Templates contain two rooms and sample objects.
2. Drag with **Room** to draw a rectangle. Use **Wall** for connected segments; click the first point to close a room. Adjacent rectangles share wall segments, including partially shared walls.
3. Drag a wall to reposition the whole segment; its connected walls and rooms follow. Drag an endpoint onto another corner or wall to connect it. Double-click a wall, or choose **Add corner**, to split it into editable segments. Select two disconnected walls and choose **Connect** to join their nearest ends. Exact length, endpoints, thickness, and stored height remain available in Properties.
4. Use **Door** or **Window**, then click a wall. Properties controls width and wall position; doors also have swing and hinge controls. **Column** places a locked, resizable planning obstacle.
5. Drag a catalogue card directly into the plan, or choose a variant and click to place it. Placement returns to Select so the new object can immediately be moved; enable **Keep placing** for repeated copies. **Rectangle** and **Circle** add generic resizable planning shapes. All starter types and variants are fictional; displayed sizes are their complete planning footprints, including represented projections.
6. Select items to move, rotate, duplicate, lock, or change variant using the action bar above the canvas. Custom items have eight resize handles; the opposite side stays anchored, and Shift preserves proportions. **Resize freely** converts a fixed product into a custom item, removing its SKU and price. Shift-click or **Box select** selects multiple elements. Move them together or use alignment controls in Properties. The **Pick** filter limits selection to furniture or structure in crowded scenes.
7. Rooms are fixed by default, including older saved rooms without a lock setting. Select a room and choose **Unlock room** above the canvas to move, resize or delete its structure; **Fix room** locks it again. Fixed rooms also protect boundary walls and interior partitions: dragging, corner handles, keyboard movement, numeric geometry edits and wall deletion are blocked. Unlock adjoining rooms before changing shared walls. Furniture, flooring, colours and room names remain editable while the room is fixed. The lock state is saved with the project and supports Undo/Redo. Once unlocked, drag a room's floor to move its walls and unlocked furniture. Drag square handles to resize it, or set exact width, depth, X, and Y in Properties. Shared junctions update adjoining rooms together. Room deletion removes its unshared boundary walls while preserving furniture and neighbouring rooms; **Remove room label only** retains all walls.
8. **Measure** adds a persistent annotation using two points. Drag its endpoints or set their coordinates in Properties. Doors and windows have width handles and can be dragged to another wall with sufficient space. Use **Trace image**, then **Calibrate scale** to select two points and supply their real separation in millimetres. Reference images remain locked beneath the plan; opacity, calibration, and removal are available.
9. **Projects** opens locally saved plans and duplicates the current project. **Export plan** provides editable JSON, PNG, a print/PDF view, and grouped CSV quantities. The printable view includes the item list and legend.

The catalogue supports local custom shapes and variants, plus versioned JSON export/import with merge or replace choices. Saved instances carry their own snapshots, so replacing the catalogue never silently changes an existing plan.

## Personalize furniture for a customer

Select an item, open **Appearance** and create a custom planning copy if needed. Choose from named illustrative samples: linen, boucle, velvet, leather, oak, walnut, sage weave, marble, graphite or lacquer. Then tune body/accent colours and, where supported, fronts, worktops, hardware and leg colour/material. The named surface profile controls texture, sheen and clearcoat in 3D, while the 2D plan shares its material family and colours. Changing the generic surface finish clears the named profile. Mirror, cushion/pillow counts and cabinet panel counts carry into the 3D model.

**Copy appearance / Paste appearance** carries surface and component finishes to selected items. Saved JSON and proposal item descriptions preserve the chosen sample and component colours, so different combinations remain distinct. These samples are illustrative; match them against the shop's physical samples before ordering. Actual manufacturer geometry, measured material scans and calibrated display colour remain future work.

Choose **Expand 3D preview** in Appearance to inspect any item. Drag to orbit, scroll or pinch to zoom, and press Escape to return to the controls. The studio averages up to 48 lighting samples while the camera is stationary on devices supporting floating-point render targets. The apartment uses real-time lighting with the same geometry and finishes.

## Adding 3D furniture

1. Add the product and its dimensions in millimetres to `src/plan/items/catalogue.ts`. Reuse an existing shape for a new size or finish. For example, another dining table can use `table` without any rendering changes.
2. For a distinct design, export a `Builder` from the relevant module in `src/furniture/`. Register it by product ID in `models` in `src/rendering/three/furniture/workshop.ts` to keep the current 2D symbol. Register a new shared shape in `shapes` and update `src/rendering/svg/symbols.ts` when the plan view also changes. Unknown imported shapes fall back to a cabinet.
3. Build around the floor centre with +Y up and +Z facing forward. The workshop supplies width `w`, depth `d` and placement helpers in metres. For example, `rb(w, 0.04, d, 0, 0.74, 0, body, 0.008)` makes a 40 mm thick top with an 8 mm edge radius. Use shared finishes and leave mirroring, footprint limits, plan rotation and translation to the workshop and scene.
4. Run `npm test` for catalogue coverage and geometry checks. Run `npm run dev` and open [the development gallery](http://127.0.0.1:5175/tests/furniture-gallery.html) to inspect the first variant of each product and selected appearance options. Check custom sizes and interaction in the planner too.

### Finish maps

The [Poly Haven CC0 assets](https://polyhaven.com/license) in `public/materials` are local 1K JPEG sets. Each uses diffuse colour, OpenGL normal and roughness maps. The shader uses relative luminance to retain user colours. The brown leather diffuse file is named albedo upstream. [Oak veneer](https://polyhaven.com/a/oak_veneer_01) also supplies the walnut grain, [linen](https://polyhaven.com/a/rough_linen) supplies velvet with reduced relief and higher sheen, and the other sets are [boucle](https://polyhaven.com/a/wool_boucle), [herringbone wool](https://polyhaven.com/a/poly_wool_herringbone), [leather](https://polyhaven.com/a/brown_leather) and [marble](https://polyhaven.com/a/marble_01). Register new sets in `src/rendering/three/furniture/materials.ts` with a tile size in metres and the measured colour balance.

## Explore in 3D

Choose **View in 3D** to build a model from the current plan. **Overview** lets you drag to orbit, scroll to zoom and right-drag to pan; **Lower walls** opens the view into rooms. **Walk through** starts at eye level. Drag to look and use WASD, arrow keys or the on-screen walking controls to move. Room buttons jump to clear standing space in that room. Walls, furniture and windows block walking; door openings permit passage. **Back to 2D** returns to editing. Reopening 3D rebuilds from your latest edits.

Overview and Walk through use fixed lighting, hardware edge smoothing and a consistent pixel grid for each viewport (up to 1.5 megapixels). They reuse the shadow map while the camera moves, and stop drawing when the scene is still. Choose **Furniture viewer** in the top bar to browse Home and Shop products by category, name, finish or SKU. Open a card to select a variant, drag to rotate, and scroll or pinch to zoom. Standard products can each have one local reference photo (JPEG, PNG or WebP up to 10 MB). Photos are stored separately in IndexedDB, excluded from exports and retained when a catalogue is replaced. Reusing an ID also reuses its photo. These reference photos do not change existing models. Return with **Apartment viewer** or Escape. Interactive furniture previews use fixed lighting and hardware edge smoothing. Only the test gallery retains progressive sampling. The apartment uses a local copy of [Poly Haven's Rooftop Day](https://polyhaven.com/a/rooftop_day) under [CC0](https://polyhaven.com/license) as an illustrative outdoor panorama. Its view and the simulated light are independent of the site's actual surroundings.

The viewer runs locally with WebGL and requires browser hardware acceleration. Furniture uses locally generated rounded models: upholstered sofas and beds, curved dining chairs, wood tables, framed cabinet fronts, appliance hardware and ceramic bathroom fixtures. Fabric weave, wood grain and surface reflections follow each piece's colours and finishes; objects currently have inferred heights, while walls use their stored height (2.7 m for older walls). Doors have frames, panels and handles, and automatically swing open as you approach in walk-through mode. Their hinge and swing follow the 2D opening settings. Walk-through mode includes room ceilings, ceiling lights and skirting; the overview hides ceilings to keep rooms readable. Window sill/head heights are inferred. Custom polygon furniture currently uses its enclosing footprint in 3D; sofa chaise options add an extended seat. Dimensions, service markers and underlay images remain in the 2D editor. This is an interactive planning view, not a photorealistic model or a 3D export.

Select a wall and choose **Fix wall** above the canvas to save an independent wall lock, or **Unlock wall** to edit it. Shift-select several walls to fix/unlock them together. The wall inspector shows Fixed/Unlocked and disables geometry controls while fixed. Direct locks also work for walls outside rooms. Unlocking a wall releases inherited locks on its adjoining rooms; other explicitly fixed walls stay protected. Connected fixed walls must be unlocked before moving their shared corner. Individual wall locks are retained in JSON, autosave, Undo/Redo and wall splits.

To customize a bed, select it in the 2D plan and choose **Properties → Appearance**. The panel shows both the top view and a rotatable 3D preview of that bed. Change upholstery, colours, headboard, pillows and legs in the same panel; the preview and plan update together. Use **Save A / Save B** and **Show A / Show B** to compare two configurations of that bed. Options are stored with the project and included in JSON. Fixed catalogue products first require a custom planning copy, removing their product SKU and price; locked objects must be unlocked. Named swatches are illustrative, not matched manufacturer samples.

## Controls and storage

- V: select; S: box select; B: rectangular room; W: connected walls; D: door; N: window; M: measure; H: pan; O: column.
- Space + drag pans; mouse wheel or zoom buttons zoom; F fits the plan.
- Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z redoes; Ctrl/Cmd+D duplicates a selection; Ctrl/Cmd+A selects elements in the current Pick scope; R rotates furniture 90°; Delete removes unlocked selections; arrows nudge by 10 mm, or the configured grid spacing with Shift.
- Shift-drag constrains movement to one axis. Alt ignores snapping; Alt-drag on furniture creates a copy. Escape cancels a live drag or ends placement; Enter finishes an open wall chain. Mouse-wheel zoom follows the pointer. Shortcuts respect focused inputs and open dialogs. The element selector provides keyboard access to scene elements.
- Ctrl/Cmd+S downloads a JSON backup. Autosave runs after a 350 ms debounce and reports success or failure. Wait for **Saved on this device** before closing the browser.

IndexedDB stores projects and the custom catalogue in this browser profile and origin. Data does not transfer automatically to another port, browser, or device. Export JSON backups; browser storage can be cleared or evicted. Storage failures retain the in-memory plan and its exports.

## Create a product from photos

In Furniture viewer choose **Add product**, enter the measured width, depth and height in millimetres, and add two to four JPG, PNG or WebP images (up to 10 MB each). Use front and right-side views in that order. Optional back and top views add textures. In the right view the front edge should be on the left. In the top view the front should be at the bottom.

Use straight-on shots with the whole piece visible, a contrasting plain background and little shadow. Choose **Generate 3D preview** and rotate to inspect. Lower background removal if parts disappear, or raise it if background remains. Zero treats tightly cropped photos as the faces of a solid box. The model intersects two 64 × 64 silhouettes, retaining up to three spans per row per view. Rounded edges, recesses, glass, thin details and perspective shots may be inaccurate. The floor plan uses the full rectangular footprint.

Choose **Save product** to add it to Home, then **Place in apartment** and click on the current plan. Processing stays in the browser. The fixed-size model includes cropped, compressed photos in both catalogue and placed-item JSON. Original files stay separate. Keep the 16 MB JSON import limit in mind when sharing photo-heavy projects.

## Verify

```powershell
npm test
npm run build
# Keep npm run dev running, then:
npm run test:start
npm run test:furniture-viewer
npm run test:photo-product
npm run test:browser
npm run test:gates
npm run test:editing
npm run test:workspace
npm run test:apartments
npm run test:bathroom-kitchen
npm run test:placement
npm run test:customization
npm run test:stress
```

Browser scripts use `BASE_URL` (default `http://127.0.0.1:5175`) and optionally `CHROME_PATH`. They default to the Chrome binary available on the development machine. Set `CHROME_PATH` to a compatible local Chrome executable on another machine. Results, exports, and screenshots are written to `.factory/evidence/`; this path is test output and does not imply a factory orchestration run. See [IMPLEMENTATION.md](IMPLEMENTATION.md) for contracts, evidence, and limitations.

## Boundaries

This is a 2D planning tool. Print uses scale to fit and labelled dimensions; it does not promise an exact paper scale. Layout notes are advisory. Estimates exclude tax, delivery, and installation; mixed currencies are not summed. Full phone authoring, cloud sync, accounts, automatic recognition, PDF underlays, and later features outside the current 2D planner remain deferred. Door swings are checked against item clearance zones; independent adjustable door clearance zones are not yet available.

