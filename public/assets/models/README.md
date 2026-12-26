# 3D model notes

## Current model: original procedural Three.js bike

The MVP does **not** ship a third-party GLB. The modern road bike is built at runtime in code by
`src/scene/bikeModel.js` using Three.js primitives, tubes, extrusions and instancing.

- **Asset name:** VeloLab procedural modern aero road bike (v1)
- **Author:** original work for this project
- **License:** the project's own code (no third-party model licence required)
- **Coordinates:** metres, `+Y` up, `+X` forward, `+Z` drive side (towards the viewer), origin on
  the ground below the bottom-bracket centre
- **Selectable groups:** 16 named `THREE.Group` nodes; each mesh carries `userData.partId`
- **Explosion mapping:** `src/content/model-map.json` maps each node/part to a unit direction and
  distance in metres

The geometry is a **representative visualization, not a CAD-exact service model**. Do not derive
bearing sizes, part fit, torque values or tube dimensions from it. Written content uses a reference
build (modern carbon aero road bike with a Shimano 105 Di2-style groupset, hydraulic disc brakes and
12-speed gearing); each guide states its own applicability.

## Replacing it with a licensed GLB later

The scene registry reads `model-map.json`, so a real GLB can be dropped in without rewriting the
repair library:

1. Obtain a model whose licence clearly permits web redistribution and modification.
2. Record the original name, author, source URL, licence name/URL, access date, required attribution
   and modifications in this file and in the About dialog.
3. Normalize units to metres, `+Y` up, `+X` forward, `+Z` drive side.
4. Give selectable parts stable node names and match them with `nodeName` in `model-map.json`.
   `partId` values must continue to match `src/content/parts.json`.
5. Keep explosion owners non-nested; each top-level explosion owner moves from its own
   `originalPosition`. Adjust `explodeDirection` / `explodeDistance` per part.
6. Remove cameras, lights, animation tracks, unused materials and hidden geometry. Keep the final
   GLB comfortably below ~20 MB if possible and test loading on a mobile connection.
7. If you use Draco / Meshopt / KTX2, copy the matching decoder into
   `public/assets/models/decoders/` and configure the loader locally. Do not rely on a third-party
   CDN at runtime.

No file in this folder is fetched from the network. `public/assets/models/README.md` is
documentation only.
