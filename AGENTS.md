# Agent guide

A concise guide for automated agents and new contributors working in this repository. The full rules are in [CONTRIBUTING.md](CONTRIBUTING.md); the architecture is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Commands

```bash
npm ci                    # install locked dependencies
npm test                  # node --test, jsdom, offline
npm run build             # build + copy artifacts to the repo root
npm run verify:artifacts  # hash dist against the root artifacts
npm run ci                # build + verify (CI)
```

Node.js 22 or newer. `src/` is the source of truth. Never edit `socials-share-tg.user.js` or `socials-share-tg.meta.js` by hand; they are generated.

## Layout

- `src/utils/` — dependency-free helpers.
- `src/core/` — constants, settings, event bus, logger. Imports only `utils/`.
- `src/i18n/` — locale tables, `t()`, aliases. Ten locales, identical keys, English fallback.
- `src/sites/` — adapter registry, shadow-aware helpers and one adapter per site.
- `src/features/` — share button lifecycle, share actions, screenshot pipeline, settings panel.
- `src/ui/` — menu, toast, preview modal, icons. Never imports a feature.
- `src/app.js` — composition root; `src/main.js` imports CSS and boots it.
- `test/` — `node --test` suites and sanitized HTML fixtures.

## Invariants

- No document-wide observers or scans; no UI or observers on unmatched hosts.
- Adapters are pure DOM extraction: no network, storage, clipboard or UI.
- Every injected class and id is `sst-`-prefixed; storage key is `sst_settings_v1`.
- Settings are always normalised; unknown values fall back to defaults.
- Screenshots never leave the browser; clipboard writes only from a user gesture.
- All adapter and storage functions are total: a thrown selector or corrupt record degrades safely.
- Add or change a locale key in all ten files in the same change.

## Adapter recipe

1. Create `src/sites/<id>.js` with the contract from `docs/ARCHITECTURE.md` (id, name, hosts, containerSelector, findPosts, resolvePost, getMountPoint, getUrl, getTitle, getAuthor, getText, getMedia, getCaptureNode, getTheme, optional hideDuringCapture).
2. Call `registerSite(adapter)` at module scope and export it as default.
3. Import it from `src/app.js`.
4. Add `test/fixtures/<id>/*.html` (sanitized, reduced, `fixture-url` first line) and `test/<id>Adapter.test.js`.
5. Add the id to `SITE_IDS` and `DEFAULT_SETTINGS.sites` in `src/core/constants.js`.
6. Update the READMEs, the QA matrix in `docs/DEVELOPMENT.md` and any unverified selector in `TODO.md`.

Deduplicate outermost posts carefully: `closest()` includes the element itself, so a `closest(selector) === post` filter does not exclude nested quoted, boosted or reply elements.

## Versions and releases

`package.json` is the single source of the version: `vite.config.js` writes it into `@version`, and the About page reads it from the manager. Never hand-edit a version anywhere else.

- Every user-facing change — feature, fix, i18n or site-adapter update — must **bump the version and add a changelog entry in the same change**. Never leave a user-facing change unreleased: there is no "finish it first, release later" step.
  - New functionality, a new adapter, a new setting or any other feature → minor (`npm version minor --no-git-tag-version`).
  - A fix, a correction or a restyle of existing behaviour (including CSS) → patch (`npm version patch --no-git-tag-version`).
  - A breaking change → major.
- `npm version <level> --no-git-tag-version` updates `package.json` and `package-lock.json`. Then, in the same change:
  1. Move the `[Unreleased]` entries under a new `## [x.y.z] — YYYY-MM-DD` heading and add its link definition at the bottom of the changelog.
  2. Update the version badge (`version-x.y.z-blue`) in all ten READMEs.
  3. Rebuild the artifacts: `npm run ci`, then run `npm test`.
  4. Commit `package.json`, `package-lock.json`, `CHANGELOG.md`, the ten READMEs and both rebuilt root artifacts together, then tag `vx.y.z`.
- `test/version.test.js` fails when `package.json`, `package-lock.json`, `CHANGELOG.md`, the README badges and the generated `@version` disagree, so a stale version is a red suite, not a style preference. Internal refactors that change nothing a user can see may skip the bump.

## Documentation

- `README.md` plus nine translations; keep URLs, code blocks and keys identical.
- `docs/DEVELOPMENT.md` — setup, local manager testing, per-site QA, release steps.
- `TODO.md` — live selector verification and deferred features.
- `DESIGN.md` — the approved design document; do not edit it to match implementation drift.
- `docs/superpowers/` and `.superpowers/` are local working artifacts and are gitignored.

## Don'ts

- Do not commit `docs/superpowers/` or `.superpowers/`.
- Do not add a backend, telemetry, analytics or any upload path.
- Do not restyle host pages or replace native controls.
- Do not add new runtime dependencies without an explicit decision.
- Do not weaken the `@connect *` / image-proxy boundary or read page storage.
