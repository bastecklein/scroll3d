# scroll3d changelog

## Unreleased - 2026-12-23

### Added

- `setFrameRateLimit(fps)` caps scene updates and drawing; 0 removes the cap.

### Changed

- `setWater(color, zPos)` (deprecated) now draws the same plane as
  `setSimpleWater` instead of a three.js `Refractor`. It is still a no-op without
  a water texture.
- The post-processor ends with three's `OutputPass` instead of
  `GammaCorrectionShader`.

### Fixed

- Builds against three.js 0.188, which removed `Refractor`,
  `WaterRefractionShader` and `GammaCorrectionShader`.
- Cache outline, line and tile-fill materials per engine instance. Rebuilding a
  placement preview no longer disposes cached GPU programs and recompiles them on
  the next frame. Geometry is still released on removal; cached materials are
  disposed when all objects are cleared. Line resolution updates stay instance-local.
- Regression checks: `node --test test/line-materials.test.mjs`.
- Standalone VPP meshes now center vertically using the model's measured
  bounding-box center. Bottom-anchored voxel models no longer render half a model
  height above their requested `z` when `isSymmetrical` is true. The center is
  captured during the bounds measurement that already happens at load, so there
  is no extra per-frame work. Regression checks:
  `node --test test/mesh-centering.test.mjs`.
- Hit-test registration ignores disposed objects and its delayed retry no longer
  resurrects a removed mesh. Removal also clears every occurrence of a mesh or
  object from the hit-test list, so a stale entry cannot swallow clicks.
- An explicit `notHittable: false` now overrides the default no-hit flag for
  sprites, badges, fake lights and fog objects. The previous `||` let the
  default win, so callers could not make a sprite clickable or hoverable.
  Regression check: `node --test test/hit-testing.test.mjs`.
- Sprite objects can now use a single-atlas sprite sheet: pass `frameColumns`,
  optional `frameRows`, `frame`, and update `frame` through `updateObject`.
  Frame selection is per object via a lightweight cloned texture sharing the
  same GPU source, so one token animation uses one texture instead of one
  texture per frame. A sprite `src` may also be a canvas, which creates a
  `CanvasTexture` directly instead of going through a data URL. Sprites created
  asynchronously also register for hit testing as soon as their mesh exists
  rather than waiting for the retry. Regression check:
  `node --test test/sprite-frame.test.mjs`.
- Standalone bm models measure their shadow-culling radius after the object's
  scale has reached the baked child transforms. Characters no longer lose their
  body, arm and leg shadows at scales other than 1. Regression check:
  `node --test test/mesh-bounds.test.mjs`.
- Canvas chunks dispose their two per-chunk `CanvasTexture`s when removed. A
  material's `dispose()` does not release its maps, so every unloaded canvas
  chunk previously leaked its diffuse and bump texture memory. Regression check:
  `node --test test/chunk-texture-lifecycle.test.mjs`.
- Particle systems dispose their sprite uniform texture on teardown, and
  `clearAllObjects` now removes and disposes particle Points instead of dropping
  the particle-system map and orphaning them. Regression check:
  `node --test test/particle-system-lifecycle.test.mjs`.

## 1.1.0 - 2025-07-31

### Changed

- Massive updates from ROC work

## 1.0.2 - 2025-05-19

### Fixed

- Minor bug cleanup

## 1.0.1 - 2025-04-25

### Fixed

- Minor bug cleanup

## 1.0.0 - 2025-02-22

### Changed

- Refactored from managed script to module