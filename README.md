# CGL — bundled build (GitHub Actions)

GitHub itself downloads three.js / XR Blocks and bundles them into the site, so visitors load everything from your github.io only (no esm.sh).

1. Upload all files in this zip to the repo root (replace the old ones).
2. In GitHub (web): Add file → Create new file → name it `.github/workflows/deploy.yml` (typing the slashes creates the folders) → paste the content of `deploy.yml` → Commit.
3. Settings → Pages → Source: **GitHub Actions**.
4. Actions tab → wait for the green check (a few minutes). Open your github.io address.
