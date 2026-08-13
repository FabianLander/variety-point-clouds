# GitHub Pages — outstanding work

This repo builds all its demos into one static site with a shared three.js chunk
(`npm run build:all` → `dist-pages/`), deployed by
`.github/workflows/pages.yml` on every push to `main`.

## Enabling Pages needs admin, which we don't have

The build and workflow are committed and working — `npm run build:all` produces
14 demos. But this repo is `FabianLander/variety-point-clouds`, and our access is
`push`, not `admin`:

```
"permissions": { "admin": false, "maintain": false, "push": true, "triage": true }
```

Creating a Pages site requires admin, so the API returns 404. **Fabian has to run
this once** (or flip repo Settings → Pages → Source: GitHub Actions):

```bash
gh api -X POST repos/FabianLander/variety-point-clouds/pages -f build_type=workflow
```

After that it deploys on every push to `main`, at
`https://fabianlander.github.io/variety-point-clouds/`.

## 4 demos are not committed, so they won't appear

- `demos/fig8/`
- `demos/fig8-projective-hyperbolic/`
- `demos/genus2/`
- `demos/markov-surface/`

These build locally but are not in git. Note that `fig8-projective-hyperbolic`
is a staged rename of `demos/cloud-viewer/`, left untouched as work in progress.

```bash
git add demos/fig8 demos/genus2 demos/markov-surface
git commit -m "Add fig8, genus2, markov-surface demos" && git push
```

---

Setup mirrored from `stevejtrettel/threejs-demos`. To re-sync the build script
and workflow after a change there:

```bash
node ../threejs-demos/scripts/add-pages.mjs ../variety-point-clouds
```
