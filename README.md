# CGL — Compositional Generalization Laboratory (flat / GitHub Pages build)

Static build: no server, no Node, no build step. All files live in the repo root.

Deploy: upload all files → Settings → Pages → Deploy from a branch → main / (root).

The 2D lab works offline. The optional 3D/WebXR stage loads three.js + XR Blocks from esm.sh (see importmap in index.html); if it stalls for 12 s the app continues with the 2D lab.
