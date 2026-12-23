---
name: Forma
description: A warm, precise furniture and fixture planning workspace.
colors:
  green: "#254f46"
  ink: "#233b35"
  muted: "#64716b"
  line: "#dce1da"
  paper: "#f4f2ed"
  clay: "#b85e3c"
  surface: "#ffffff"
  canvas: "#f6f5f0"
  card: "#fafbf7"
  tool-active: "#e4eee5"
  category-active: "#e8f0e4"
  primary-hover: "#1b4138"
typography:
  wordmark:
    fontFamily: "Georgia, serif"
    fontSize: "28px"
    fontWeight: 400
  body:
    fontFamily: '"DM Sans", Segoe UI, sans-serif'
    fontSize: "13px"
  panel-heading:
    fontFamily: '"DM Sans", Segoe UI, sans-serif'
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  catalogue-name:
    fontFamily: '"DM Sans", Segoe UI, sans-serif'
    fontSize: "12px"
    fontWeight: 650
    lineHeight: 1.35
  catalogue-detail:
    fontFamily: '"DM Sans", Segoe UI, sans-serif'
    fontSize: "11px"
    lineHeight: 1.4
  panel-tab:
    fontFamily: '"DM Sans", Segoe UI, sans-serif'
    fontSize: "11px"
    fontWeight: 550
    lineHeight: 1.3
rounded:
  field: "5px"
  control: "6px"
  card: "7px"
  dialog: "12px"
  chip: "15px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.green}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 11px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "9px"
  tool-active:
    backgroundColor: "{colors.tool-active}"
    rounded: "{rounded.card}"
  category-active:
    backgroundColor: "{colors.category-active}"
    rounded: "{rounded.chip}"
    padding: "5px 9px"
  catalogue-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "8px 6px"
---

# Design System: Forma

## Overview

**Creative North Star: "Furniture material library"**

Forma is a furniture material library translated into a precise planning workspace: forest-green controls, warm paper, dark ink and clay selection. The identity remains provisional, with DM Sans for compact operating controls and Georgia for the Forma wordmark.

The current planner gives the measured plan the largest flexible area, while white project controls, a compact drawing rail and one contextual panel keep tools within reach. Floorstride informed this surface's organization; Forma retains its own palette, functional top-view catalogue geometry and local 2D workflows.

**Key Characteristics:**
- Warm paper and forest-green utility.
- Compact, legible controls around a flexible measured canvas.
- Functional plan-view symbols and restrained depth.

## Colors

Forest green and clay sit against paper and white, with quiet green-grey boundaries. Frontmatter records the implemented values; `src/app/styles/style.css` owns the shared CSS variables and `src/app/styles/workspace.css` owns planner overrides.

### Primary

- **Forest green** (`green`): primary project/placement actions, wordmark, selected navigation and room-colour focus.
- **Deep forest** (`primary-hover`): project primary-action hover.

### Secondary

- **Clay** (`clay`): selection and keyboard focus. Preserve the distinction between an active tool's green tint and focused/selected geometry's clay treatment.

### Neutral

- **Paper** (`paper`): root workspace background; **drawing paper** (`canvas`): current stage and scale backing.
- **White** (`surface`): project bar, rail and details panel.
- **Dark green ink** (`ink`): primary interface text; **muted green-grey** (`muted`): secondary context.
- **Soft boundary** (`line`): dividers and control strokes.
- **Light card paper** (`card`), **active tool tint** (`tool-active`) and **active category tint** (`category-active`): functional grouping and selection states.

## Typography

**Body Font:** DM Sans, with Segoe UI and sans-serif fallbacks. **Wordmark Font:** Georgia, serif, italic in the implemented brand. Do not introduce a display face into operating controls.

The root body is compact (13px). Panel headings use the recorded heading role; the catalogue heading is a separate compact title (16px). The plan heading is restrained (13px desktop, 11px phone). Panel tabs use the 11px role. Catalogue names and dimensions retain their 12px/11px hierarchy with wrapping, rather than truncating essential variant information. Room navigator names use 12px and supporting dimensions 10px; tabular numbers serve variant dimensions and zoom. Tool captions are intentionally small (9px desktop, 8px phone) and paired with icons; do not reuse that size for object names.

## Layout

The planner is an operating surface, described in `.impeccable/surfaces/planner.md`. Its current composition supersedes the former 260px catalogue / centre / 248px inspector arrangement. Do not treat these planner dimensions as a universal composition for unrelated surfaces.

- Desktop: white project bar (60px); grid of compact rail (72px), flexible canvas (`minmax(320px, 1fr)`) and contextual details (340px). Workspace height is viewport minus project bar, with a 580px minimum. Hiding details removes that column.
- At 1700px and wider: rail/details become 76px/370px. At 1200px and narrower: 64px/320px until stacking begins.
- At 1000px and narrower: project controls wrap with save feedback on its own row; a 64px rail remains beside the canvas, while details span the next row. Canvas row is `minmax(620px, 75dvh)`. Catalogue occupies 750px with an internally scrolling grid of three columns.
- At 600px and narrower: horizontal, scrollable tool rail (62px high); full-width canvas block (640px high); full-width details underneath. Project actions wrap. Catalogue returns to two columns in a 760px section.
- Short desktop viewports (height at most 800px, width at least 1001px) reduce rail gaps and button minimum heights to keep tools reachable.

Desktop catalogue uses two equal columns, a 7px gap and minimum 150px card rows. Names and dimensions remain 12px/11px, including compact desktop. Catalogue controls and placement tray stay outside the scrolling card area. Panel padding is generally 16–20px; the shared spacing rhythm remains 4/8/12/16/24px, with local density adjustments in source.

Object Appearance follows the contextual panel rather than opening a separate editor. Its material presets use two equal columns with a 7px gap on desktop. At 1000px and narrower, the appearance section is capped at 640px, the preview grows from 136px to 180px high, presets use four columns, native colour inputs widen from 38px to 45px and palette swatches grow from 23px to 27px. At 600px and narrower, presets return to two columns and the preview is 150px high. Palette and action rows wrap; the reset action takes a full row. These controls remain in the scrolling details flow below the canvas on tablet and phone (`src/app/styles/workspace.css:643–859`).

## Elevation & Depth

The New plan dialog now includes a React apartment chooser. It uses the existing modal surface at an 850px maximum width, with real plan previews in two columns; below 600px it becomes one column. Each option states its main-room count, computed net area and description. Explain the count directly above the options: kitchens, bathrooms and entry spaces are additional. Existing shop/home/blank choices sit below in a compact three-column row, stacking on phone. Preview drawings omit dimensions and room text to preserve silhouette readability (`src/editor/ui/apartment-chooser.tsx`, `src/app/styles/workspace.css`).

Room Properties includes Flooring after the room name: six labelled material swatches in two columns, a 94px current sample, then two-column native colour/direction/size controls and removal. Pressed state represents the exact preset values; modified settings can leave all presets unpressed. The helper text states that removing flooring restores the room colour. Material patterns belong only inside actual floor polygons and their samples, never to page backgrounds. Preserve the subdued contrast so walls, furniture and annotations remain primary (`src/editor/ui/flooring-panel.tsx`, `src/rendering/svg/flooring.ts`, `src/rendering/svg/render.ts`).

The workspace is mostly flat: paper versus white, thin boundaries and active tints establish hierarchy. The selected collection segment has a small lift (`0 2px 4px #213e3210`). Dialogs use deliberate modal depth (`0 20px 70px #173f3430`) and a tinted backdrop (`#193d3450`). Do not spread modal shadows across ordinary panels.

State motion is brief: button background changes take 0.15s; toast opacity and translation take 0.2s. Reduced-motion preference disables transitions. Keyboard focus uses a clay 2px outline with 3px offset; canvas focus draws inward with a -3px offset.

## Shapes

Controls are gently curved, fields slightly tighter, and cards/rail buttons slightly broader. Frontmatter records the reused radii. Category chips use capsule-like ends; room colour swatches are circular (28px). The measured plan stays geometric. Functional SVG furniture thumbnails provide material cues without decorative illustration.

## Components

### Project controls and buttons

White project controls frame the green italic wordmark, editable project name, undo/redo, persistent save state, file actions, help and details toggle. Primary project actions are forest green with white text; secondary controls have white fill and a soft stroke. Hover changes fill; disabled controls use reduced opacity (0.4) and an unavailable cursor. Shared focus remains visible. The placement tray also uses forest-green primary actions. Legacy base `.primary` styling differs; follow the planner's scoped treatment when extending this surface.

### Drawing rail

Icon plus caption buttons form drawing, shape and navigation groups. Default rail buttons are transparent; hover adds a quiet tint; active tools gain a light green fill and boundary. Desktop button minimum height is 49px, 52px on wide screens, 39px on short desktop screens. Phone buttons are 47px wide with 50px minimum height and horizontal scrolling.

### Contextual navigation

Properties, Catalogue, Items, Issues and Plan share one details panel. Tabs use an underline for the active state, equal available widths and keyboard focus. The implementation supplies tab/tabpanel semantics, selected state, roving tab stops and arrow-key navigation. Hiding details expands the canvas; no duplicate permanent catalogue column remains.

### Inputs and collection/category controls

Inputs and selects have a soft stroke, white or lightly tinted fill and visible clay focus. Search retains its visible label. Shop/Home is a segmented switch with a lifted white selected segment. Category chips wrap; active chips use the category tint and green boundary. Category search/filter controls remain accessible when the panel stacks.

### Catalogue cards and placement tray

Each selectable/draggable card combines recognisable SVG top-view geometry, object name and variant/dimension metadata. Chosen cards use a greener boundary and light green paper. Keep two desktop columns and the documented typography. The placement tray retains a selected item summary, dimensions, fictional sample price context, variant selector and explicit placement actions. A single placement returns to Properties; repeated placement remains explicit.

### Plan overview and scale

Room navigator rows pair a room swatch with name, dimensions and net area; selecting a room focuses it. Optional room colours remain saved data. The viewport scale sits at bottom left, zoom at bottom right; scale length follows the viewport rather than implying a fixed physical display size. Wall properties retain exact dimensions, movement, gap-aware opening shortcuts and corner insertion. These are task controls, not decorative badges.

### Object appearance

Furniture now uses a natural top-view drawing language: bowed cushion edges and fine piping, separate padded backs and arms, a relaxed accent pillow, curved chair backs with tapered seats, and beds with offset pillows and folded linens. Subtle tonal shading describes these physical surfaces; it is confined to object geometry. Cabinet fronts sit at the front edge rather than dividing the whole top into a grid. Open shelves show stock and racks show narrow overhead garment sections. Body-colour-derived outlines replace the uniform green furniture stroke unless the user supplies an outline colour. Fabric weave is deliberately faint; large plaid grids are superseded. All pieces retain their measured planning footprint and use the same renderer in the catalogue, canvas, preview and exports (`src/rendering/svg/symbols.ts`, `src/editor/ui/shared.tsx:SymbolView`).

Within object Properties, **Size & position** and **Appearance** are equal-width segmented buttons in a softly tinted, 6px-radius group. The active segment is white with forest-green text and a small lift (`0 2px 5px #193e3012`). This is a labelled button group, separate from the surrounding panel tabs; do not imply it has their tab/tabpanel keyboard contract (`src/editor/ui/Inspector.tsx`, `src/app/styles/workspace.css:643–662`).

Appearance starts with a true SVG top-view preview on light green paper, enclosed by a soft boundary and 7px corners. Its centred 10px caption states the width and depth in millimetres with tabular numbers. Preview geometry comes from the same symbol renderer as the object, including material, accent, outline and form; it is a functional view of the selected object (`src/editor/ui/appearance-panel.tsx:75–101`, `src/rendering/svg/symbols.ts`).

Fixed products first show **Customize this object**, a full-width forest-green action with explicit notice that creating a planning copy removes product SKU and price. Custom objects show **Material presets**, **Colours**, then **Shape & details**. Oak wood, Sage fabric, Light stone and Graphite metal pair a named preset with a small rectangular material swatch; the active preset gains a green boundary and pale green fill. Surface finish also has a native select for plain colour, wood grain, woven fabric, stone veining and brushed metal. These patterns communicate the object's chosen material in swatches and SVG fills; keep them out of page backgrounds (`src/editor/ui/appearance-panel.tsx:102–157`, `src/plan/items/appearance.ts:3–54`, `src/rendering/svg/symbols.ts:14–40`).

Body / surface, Accent / upholstery and Detail outline each pair a visible label, native colour input and uppercase hexadecimal value. Eight circular body-colour shortcuts wrap in a row; the current colour has a forest-green outline and pressed state. Shape choices depend on object type, supported detail counts use labelled number inputs, and mirroring and plan-label visibility use native checkboxes. Copy/Paste appearance sit above a full-width Reset visual details action; the helper text explains that reset keeps size and body colour. Locked objects disable visual edits, while copying an existing appearance remains available. Preserve these explicit labels, visible values and shared keyboard focus rather than relying on colour or texture alone (`src/editor/ui/appearance-panel.tsx:158–280`, `src/app/styles/workspace.css:705–831`).

### Dialogs and feedback

Dialogs use rounded white surfaces and modal depth. Save state stays in the project bar across responsive sizes. The green toast uses white text, brief appearance motion and no pointer interception. Keep fictional catalogue/price context visible; do not imply availability or compliance certification.

## Do's and Don'ts

### Do:
- Do preserve forest green, paper, dark ink and clay across new controls.
- Do use DM Sans for operation and Georgia for the Forma wordmark.
- Do keep catalogue names and dimensions readable at their implemented 12px and 11px sizes.
- Do retain visible save feedback, keyboard focus and explicit placement actions.

### Don't:
- Don’t copy reference branding, assets or product claims into Forma.
- Don’t restore the obsolete separate left catalogue and right inspector layout in this planner.
- Don’t use decorative illustration in place of functional top-view catalogue geometry.
- Don’t compress the desktop catalogue into three columns at the current sidebar width.
