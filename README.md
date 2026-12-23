# scroll3d

## for npm

```json
"dependencies": {
    "scroll3d": "git+ssh://git@github.com:bastecklein/scroll3d.git#main"
}
```

## Usage

```javascript
// node
import scroll3d from "scroll3d";

// browser
import scroll3d from "./scroll3d.js";

const engine = scroll3d.getInstance({
    holder: document.getElementById("scrollHolder");
});

```

## Rounded Corners Feature

The `addChunk` function now supports an optional `roundedCorners` parameter to create smoother, less boxy chunk geometry.

### Basic Usage

```javascript
// Generate chunk with sharp corners (default)
engine.addChunk(chunkData);

// Generate chunk with rounded corners
const roundedCorners = {
    enabled: true,
    radius: 0.15,    // Corner rounding radius (0.0 - 0.5)
    segments: 4      // Number of segments for corner smoothing
};

engine.addChunk(chunkData, roundedCorners);
```

### Parameters

- **enabled** (boolean): Whether to enable rounded corners. Default: `false`
- **radius** (number): Controls how much the corners are rounded. Range: 0.0 to 0.5. Default: `0.15`
- **segments** (number): Number of segments used for corner smoothing. Higher values create smoother curves but increase geometry complexity. Default: `4`

### Example

```javascript
// Create a chunk with custom rounded corners
const chunkData = {
    x: 0,
    y: 0,
    data: myChunkData,
    defTexture: {
        top: "#4CAF50",
        middle: "#666666",
        noise: false
    }
};

const roundedCorners = {
    enabled: true,
    radius: 0.25,
    segments: 6
};

engine.addChunk(chunkData, roundedCorners);
```

This feature helps create more organic-looking terrain and structures by reducing the harsh, blocky appearance of traditional voxel geometry.

## Chunk Water

Both legacy and canvas chunks support `chunkWaterMode: "simple"` or `"shader"` in the instance options. Simple water uses a semi-transparent standard material; shader water uses the animated liquid material. If omitted, legacy keeps simple water and canvas keeps shader water for compatibility.

```javascript
const engine = scroll3d.getInstance(holder, { chunkWaterMode: "shader" });
engine.setLiquidType("water", {
    texture: "images/waterdudv.jpg",
    textureScale: 0.2,
    normalScale: 0.3,
    waveSpeed: 0.7,
    sparkleThreshold: 0.5
});
```

`engine.setChunkWaterMode(mode)` changes the mode for newly built chunks. Re-add existing chunks after changing it. Use `setDefaultWaterOpacity` and `setDefaultWaterColor` for simple water: the colour is used for a tile whose payload names a texture rather than a colour (a payload that carries colours keeps per-tile colours), and the opacity is the surface's. Use the liquid definition's `opacity` for shader water. Shader water receives tile-local UVs and shoreline masks in both chunk paths.

The global-plane APIs `setWater` and `setSimpleWater` are deprecated but retained for compatibility; `setWater` is a wrapper around `setSimpleWater`. New applications should use chunk water; no plane is created by either chunk path.

Browser regression check: build the engine, serve `tools/water-chunk-check.html` with the bundle at `/scroll3d.js` and My Empire's texture at `/images/waterdudv.jpg`, and call `checkWater(chunkMode, chunkWaterMode)` for each legacy/canvas and simple/shader combination.

Functions to be documented when I have a bit more time!

**Live on:** none known
**Ape Market ID:** none

## Releasing

1. Bump `version` in `package.json`.
2. Add a `## <version> - <date>` entry at the top of `CHANGELOG.md`.
3. `npm run build`.
5. Commit the version bump and the changelog together.

## Related

`AGENTS.md` · `TODO.md` · `documentation/decisions.md`

Team playbooks, if the parent folder is present: `../_utility/playbooks/` — `release.md`, `migrate-legacy-app.md`.

