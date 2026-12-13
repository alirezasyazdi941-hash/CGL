# CGL — Compositional Generalization Laboratory (flat / GitHub Pages build)

Fully static, no server, no Node, no build step. Every file sits in the repo root (no folders), so it can be uploaded from a phone.

## Deploy on GitHub Pages
1. Create a repo and upload ALL files in this zip (Working Copy / GitHub web upload).
2. Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)`.
3. Open `https://<user>.github.io/<repo>/`.

## Notes
- The 2D scientific lab (all 15 engines, IndexedDB storage, exports, tests) works fully offline in the browser.
- The optional 3D / WebXR stage loads three.js + XR Blocks from a CDN (`esm.sh`, see the importmap in `index.html`). If the CDN is blocked, the app falls back to the 2D lab automatically.
- File naming: `core-*.js`, `engines-*.js`, `ui-*.js`, `xr-*.js` mirror the original `src/` folders; `app.js` is the entry point.
- Original TypeScript sources are not included here; keep your original project zip as the editable source.

See `LICENSE` and `CITATION.cff`..
