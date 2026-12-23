# Bathroom and kitchen planning: opportunity brief

Research date: 2026-11-16. Status: approved for implementation. See README.md for delivered controls and current limitations.

## Product decision

Prioritize recognisable, dimensioned 2D fixtures and modular kitchen composition. The intended user is a furniture/interior retailer or planner preparing a measured layout with a customer; the buyer, frequency of use, workflow and willingness to pay remain hypotheses. Preserve local-only operation, the React/SVG editor, and the existing 2D phase.

## Evidence

- Repository: `src/plan/items/catalogue.ts` contains one generic Home bathroom fixture and one Home kitchen cabinet. `src/plan/templates/apartments.ts` uses a resized copy of the bathroom fixture as a bathtub, has no explicit toilet or shower, and uses the Shop refrigeration type as a refrigerator. Existing floor finishes, dimensions, opening controls and JSON/PNG/PDF exports provide a foundation.
- Repository: `src/plan/geometry/placement.ts` prevents overlapping object footprints. That protects unrelated fixtures but prevents useful compositions such as a basin on a vanity or a hob on a worktop unless their relationship is modeled explicitly.
- [IKEA's kitchen planner guide](https://www.ikea.com/ca/en/customer-service/knowledge/articles/2d6c5bc1-bb13-4bb0-g861-efc06826ecgd.html) describes measuring a room, positioning fixed sink/stove/appliances, arranging corner solutions and cabinets, then selecting finishes. This is a documented workflow, not independent evidence of demand for Forma.
- [IKEA's measurement service](https://www.ikea.com/se/en/customer-service/services/kitchen-measuring/) identifies doors, windows, water, drains, power, ventilation and fixed obstructions as relevant inputs. [Its planning guide](https://www.ikea.com/gb/en/files/pdf/ce/ad/ceadf09a/your-ikea-kitchen-planning-guide.pdf) notes that corner appliances can obstruct cabinets or drawers.
- [Planner 5D's bathroom guide](https://support.planner5d.com/en/articles/17884390-how-to-create-a-bathroom-niche-in-planner-5d) describes placing a shower, bathtub or sink. These competitor references establish described capabilities, not user satisfaction, regulatory compliance or commercial demand.

## Proposed requirements, in priority order

### P0: Recognisable fixtures and honest templates

Add separate bathroom objects for toilet, basin/vanity, shower and bath, and kitchen objects for base, corner and sink cabinets, sink, hob, oven, dishwasher and refrigerator. Each needs a distinguishable top-view symbol, real editable width/depth, rotation, lock, and clear planning-only labels. Provide plausible generic starting sizes without presenting them as real SKUs or prices. Correct apartment templates to use the new objects, including a toilet; keep objects and doors clear.

Acceptance: a user can identify and place each type, adjust permitted dimensions and export a plan and item list. New templates reload with their fixtures intact. Imported legacy projects keep their existing symbols/data. Fixtures do not collide with walls or unrelated objects.

### P0: Wall alignment and deliberate assemblies

Make cabinets and bathroom fixtures easy to align flush to a wall and kitchen modules easy to join edge-to-edge. Model a sink-in-cabinet and hob-in-worktop as explicit parent/child or integrated assemblies, rather than globally allowing overlap. A child stays positioned relative to its parent when moved, rotated, duplicated, saved and reloaded. Prevent incompatible containment and retain collision checks for unrelated objects; define how detaching or deleting a parent handles its children.

Acceptance: place a run of three cabinets without gaps, add a sink to a compatible unit, move/rotate/duplicate it, and verify the assembled result in the plan, JSON, PNG/PDF and item list. A separate cabinet cannot occupy the same footprint. Existing collision and undo/redo workflows continue to work.

### P1: Clearances and service points

Offer optional, user-adjustable clearance zones for door swings, drawers and fixture access, with visible advisory conflicts and an explanation of what is measured. Add named water supply, drain, electrical and ventilation markers, wall offsets and notes; allow locking and show them in exports. Keep clearance dimensions configurable and avoid presenting defaults as legal or installation compliance.

Acceptance: place and move a marker with an exact offset, save/reopen/export it, and toggle its visibility. A fixture or opening that intrudes into an enabled clearance displays a descriptive warning; moving it clear removes the warning. Ordinary furniture collision rules remain separate from advisory clearance zones.

### P1: Editable room starting layouts

Offer a small set of editable straight, L-shaped and galley kitchen arrangements and compact bathroom arrangements, rather than a large catalogue of near-duplicates. Each must use the same fixtures, assembly rules and collision checks as manual editing; users can change or delete every component. Keep appliance locations and utilities editable.

Acceptance: insert each layout into a compatible room, inspect it before committing, and undo the insertion as one operation. If it cannot fit, explain why without changing the plan. A saved and reopened layout retains each independent object and assembly.

### P2: Visual choices and handoff

Extend per-piece finishes to fronts, worktops, handles and tap/metal accents where the object supports them. Show a grouped schedule of fixtures and assemblies with measurements, quantities and optional user-supplied SKU/price; do not imply real stock availability. Keep visual finishes visible in 2D and exports.

Acceptance: changing one finish updates its 2D symbol and survives save/export; grouped lists distinguish different finishes and user-entered prices, and unpriced pieces remain explicitly unpriced.

## Validation before expanding scope

Recruit five people who actually plan kitchens or bathrooms for customers, preferably furniture/interior retail staff. Ask each to recreate one measured kitchen and one bathroom from a supplied brief, including a fixed utility point, edit one fixture and export after reopening. Record completion, generic stand-ins, corrections, time and where they need help. Proposed threshold: at least four of five complete both layouts without generic stand-ins or facilitator intervention; failure prompts prioritization changes, not a claim of market rejection. Ask how the result would be handed to a customer or installer and what they currently use. Desk research does not establish willingness to pay or a legal/compliance requirement.

Defer automatic code-compliance decisions, 3D, AI generation, live retailer inventory and installation-ready technical drawings until separately justified and approved.
