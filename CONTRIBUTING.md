# Contributing

Thanks for improving Share to Telegram. This project is a userscript that runs on other people's pages, so correctness, restraint and predictability matter more than feature count.

## Ground rules

- **Never upload anything.** There is no backend, no telemetry and no account. Screenshots and post images stay in the browser and reach Telegram only through the user's clipboard paste. A change that adds a server, analytics or an upload path will not be merged.
- **Do not modify the host page beyond the injected UI.** The script adds one `sst-`-prefixed button, menu and panels. It must not restyle the site, replace native controls or leave document-wide observers, styles or globals on unsupported hosts.
- **Adapters are pure data extraction.** A site adapter may read the DOM and return URLs, text, media and nodes. It must not fetch, write storage, touch the clipboard or open UI.
- **Settings are normalised, not trusted.** Every value from storage or an imported backup goes through `src/core/settings.js`; unknown values fall back to defaults and numbers are clamped.
- **English is the reference locale.** Every locale file has the same keys in the same order. Add or change a key in all ten files in the same pull request.
- **No network in tests.** `node --test` and jsdom run offline against fixtures.
- **One adapter is one file.** Adding a site should not require changes outside `src/sites/<id>.js`, the registry import, constants and tests.
- **Total functions at boundaries.** Page code, storage and adapters can fail in hostile ways; a thrown selector or a corrupt settings record must degrade to a safe default, not break the page.

## Development workflow

1. Fork the repository and create a topic branch.
2. Install dependencies and confirm the baseline:

   ```bash
   npm ci
   npm test
   npm run ci
   ```

3. Make the change on `src/`. Do not edit the built artifacts at the repository root by hand.
4. Add or update tests. Adapter changes need a fixture and assertions for URL, author, text, media order, mount point and capture node, plus a totality case.
5. Run `npm test` and `npm run ci` again.
6. Open a pull request describing the site or behaviour, the markup version you verified against, and any selector still unverified.

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for local testing in userscript managers and the per-site QA matrix.

## Code conventions

- Vanilla JavaScript ESM; no framework, no TypeScript, no runtime dependencies beyond the pinned `modern-screenshot`.
- Two-space indentation, single quotes, semicolons, trailing commas. The codebase is lint-free without a linter, so match the surrounding style.
- Keep modules small and dependency-free where possible; respect the layer direction in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (`utils ← core ← sites ← features`, with `ui` depending only on `utils`, `core` and `i18n`).
- Prefix every injected class, id and CSS custom property with `sst-` or `--sst-`.
- Storage key is `sst_settings_v1`. Do not add new keys without a normaliser and a default.
- Commit messages follow Conventional Commits (`feat(sites):`, `fix(capture):`, `docs:`).

## Adding a site

1. Create `src/sites/<id>.js` implementing the contract in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
2. Call `registerSite(adapter)` at module scope; export the adapter as default.
3. Import it from `src/app.js`.
4. Add `test/fixtures/<id>/<case>.html` and `test/<id>Adapter.test.js`.
5. Add the id to `SITE_IDS` and `DEFAULT_SETTINGS.sites` in `src/core/constants.js`.
6. Add the site to the READMEs and the QA matrix, and list any unverified selector in `TODO.md`.

Fixtures must be sanitized, hand-reduced snapshots: no scripts, no inline handlers, no tracking parameters, no personal data. Include a first-line `fixture-url` comment.

## Bug reports

A useful report includes:

- the site and page type (feed, permalink, article);
- the userscript manager, browser and version;
- the installed script version;
- whether the button is missing, misplaced, or an action fails;
- the diagnostic log if `logging.enabled` was on (codes look like `SST-1023`).

Do not include cookies, tokens or private message content. Security issues must follow [SECURITY.md](SECURITY.md), not a public issue.

## Pull request review

Expect review for the invariants above, test coverage, adapter totality, selector scope (no global scans), locale parity and documentation updates. A pull request that captures the wrong element or slows unmatched hosts is rejected even if the happy path works.

## License

By contributing you agree that your contribution is licensed under the MIT License, as described in [LICENSE](LICENSE).

## Code of conduct

Be direct, technical and civil. Focus on the code, the markup and the user impact.
