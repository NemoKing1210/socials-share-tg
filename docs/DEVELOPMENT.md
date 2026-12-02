# Development

This guide covers local setup, testing in userscript managers, the per-site QA checklist, the screenshot pipeline specifics and release steps. For the module map and adapter contract see [ARCHITECTURE.md](ARCHITECTURE.md); for the design rationale see [DESIGN.md](../DESIGN.md).

## Prerequisites

- Node.js 22 or newer (the repository pins it in `.nvmrc`).
- npm (ships with Node.js).
- A userscript manager for manual testing: Tampermonkey, Violentmonkey or ScriptCat.
- A Chromium-based browser (Chrome, Edge, Opera, Yandex, Brave) and/or Firefox.

Safari userscript hosts are best-effort; image clipboard support is the limiting factor.

## Setup and commands

```bash
npm ci          # install exactly the locked dependencies
npm test        # node --test; jsdom, no network
npm run build   # vite build + copy artifacts to the repo root
npm run verify:artifacts  # SHA-256 compare dist/ with the root artifacts
npm run ci      # build + verify artifacts (what CI runs)
npm run dev     # Vite dev server for the userscript bundle
npm run preview # preview the Vite build
```

`npm run ci` rebuilds `dist/socials-share-tg.user.js`, `dist/socials-share-tg.meta.js` and copies them to the repository root. The root copies are committed release artifacts; never edit them by hand.

## Local testing in userscript managers

### Violentmonkey (Chromium)

1. Open the extension details and enable **Allow access to file URLs**.
2. Run `npm run build`.
3. Drag `dist/socials-share-tg.user.js` into the browser window and confirm installation, or use Violentmonkey's install-from-file flow.
4. Violentmonkey can track the local file: keep the build path stable, rebuild, then reload the page. The manager reads the new file on reload.
5. Open a supported site (not `file://`; the userscript's `@match` is HTTP/HTTPS) and check the button.

### Tampermonkey (Chromium and Firefox)

1. Run `npm run build`.
2. Open the Tampermonkey dashboard, go to **Utilities → Install from file** and select `dist/socials-share-tg.user.js`. Alternatively, create a new script and paste the file contents.
3. For local files, enable the extension's file-URL access (Chromium) or install the file from disk (Firefox).
4. After a rebuild, open the script in the editor and re-save it, or reinstall the file.

Both managers also work with `npm run dev`: vite-plugin-monkey serves a development build that can be installed from the local dev server, which reloads the script on rebuild.

### Debugging

- Enable `logging.enabled` in Settings to collect diagnostic entries. Codes are namespaced `SST-####` (settings, sites, capture, share) and the ring buffer keeps the last 300 entries.
- The browser console shows manager-level errors (for example a blocked `GM_xmlhttpRequest`).
- To test on an unsupported page, turn on **Sites → Generic mode** temporarily; it is a heuristic and is off by default for a reason.
- A broken adapter must fail as "no adapter", not as a broken page. If a page logs repeated selector errors, fix the adapter instead of the lifecycle.

## Fixture and verification status

No signed-in browser capture was performed while these adapters were built. Every fixture under `test/fixtures/<site>/` is a **hand-reduced snapshot of public markup**, not a capture of live signed-in DOM. The tests prove the adapter logic against that markup; they do not prove the selectors still match the live sites. A live-markup review has already shown that invented fixture classes can hide total breakage: on live `habr.com` the Habr adapter's article pages were undiscoverable and its mount point never resolved despite its fixtures passing. [TODO.md](../TODO.md) lists the per-site live markers and selectors to verify before the public release.

When adding or changing a fixture:

- Keep a `fixture-url` first line with the page the markup represents.
- Strip scripts, inline handlers, tracking parameters and personal data.
- Reduce the markup to the elements the adapter reads, but keep the nesting that matters (outer posts, quoted posts, shadow roots, action bars).
- Add assertions for URL, author, text, media order, mount point and capture node, plus a totality case with `null`.

## Per-site selector verification notes

These notes come from the adapter implementation tasks. Treat every item as a checklist for the live pass, not as proof.

| Site | Fixtures | Status and notes |
|------|----------|------------------|
| X (Twitter) | `permalink.html`, `quote.html`, `timeline.html` | Timeline variant and signed-in session unverified. Confirm `article[data-testid="tweet"]`, `User-Name` split, `tweetText`, the action `[role="group"]` and its `a[href*="/status/"] > time`. Confirm nested quotes stay inside the outer article so `findPosts` keeps only the outer post. `getUrl` currently falls back to `links[0]` and could return a `/photo/1` URL: scope it to the outer post and require a `<time>` child. The show-more `hideDuringCapture` selector is a hypothesis. |
| Reddit | `feed.html`, `permalink.html`, `old.html` | Shadow structure unverified. The test attaches an inert open shadow root, and a light-DOM duplicate can satisfy the assertion: live-verify `shreddit-post`, `shreddit-post-share-button`, the open shadow traversal and the actual `[slot="text-body"]` / `[slot="post-media-container"]` names. Confirm a `shreddit-post` capture is styled once shadow styles are injected; if not, fall back to a reduced light-DOM card and record the limitation. |
| VK | `wall.html`, `feed.html`, `mobile.html` | Hand-built reduced markup. Verify live: `.wall_item, [data-post-id]` discovery (modern desktop feed uses `.feed_row > .post[data-post-id]`), the `a.author` / `.post_author a` author order, `.wall_post_text` / `.wall_text` with the "Показать полностью"/"Show more" markers, the `.like_btns` mount and the `.post_ad_mark` ad label. |
| LinkedIn | `feed.html`, `post.html` | Hand-built markup. Verify `[data-urn*="urn:li:activity"]` roots, the update text selector, author, image area and the social action bar. |
| Facebook | `feed.html`, `post.html` | Highest churn risk. Verify `[role="article"]` discovery, the `/posts/` and `story_fbid` permalinks, message selector and the share-button parent. |
| Instagram | `feed.html`, `post.html` | Verify outermost `article` discovery, `h1`/caption outside `header`, username, carousel image order (largest `srcset`), the action `section` mount and `/reel/` links. |
| YouTube | `watch.html`, `feed.html` | Hand-built markup. Verify watch-page and card discovery, canonical URL, poster/thumbnail media, the action-row mount after `#top-level-buttons-computed > *:last-child` (the placement and the 40 px size are confirmed live), the fallback to `ytd-menu-renderer > *:last-child`, and the hide list. The adapter deliberately returns no mount point until the action row exists, so the lifecycle retries. YouTube Shorts URL shapes are not handled yet. |
| TikTok | `video.html`, `feed.html` | Hand-built markup. Verify `[data-e2e="browse-video"]` and feed card discovery, the description/alt fallback, author, poster media and share-bar mount. TikTok `/photo/` URL shapes are not handled yet. |
| Threads | `feed.html`, `post.html` | Verify outermost `article` with its own `time`, reply exclusion through closest-article ownership, the `time` permalink and the action `[role="group"]` mount. |
| Bluesky | `feed.html`, `post.html` | Verify `[data-testid="feedItem"]` discovery, the `/post/` link, the bare-handle/`@handle` author convention, embed images and avatar exclusion. |
| Mastodon | `post.html` | Verify the `meta[name="generator"]` probe on a real instance, outermost `.status` selection (nested boosts dropped), own-status filtering, `.account__display-name` handle parsing and the action-bar mount. |
| Pinterest | `grid.html`, `pin.html` | Verify `[data-testid="pin"]` discovery, `/pin/` links, `/564x/` image URLs, the pin action bar mount and the hide list. |
| Habr | `list.html`, `article.html` | Hand-built markup once hid a live breakage: article pages were undiscoverable and the mount never resolved before the markers were added. The adapter now uses `article.tm-article-presenter__content`, `.article-formatted-body` and `.tm-articles-list__item-footer`; confirm them on the live page (the low-confidence fallbacks `.tm-article-snippet__media`, `.tm-article-snippet__image` and `.article-controls` remain unverified) and rebuild the fixtures from verified markup where it disagrees. |
| Medium | `article.html` | Verify outermost `article`, canonical URL, `h1`, `a[rel="author"]`, paragraph text and images ≥ 200 px, the read-time mount and the paywall hide list. Custom publication domains are out of 0.1.0. |
| Generic | `generic/post.html` | Verify the largest `article` / `[role="article"]` with at least 200 collapsed characters, the image minimum rendered size (120 px), the five-post and eight-image caps and the mount fallbacks. Media thresholds and unusual page shapes remain heuristic. |

## Per-site QA matrix

Run this matrix before a public release, on the built script, on one feed and one representative permalink per site. Each browser cell covers both themes and all four flows:

- **L/D** — light and dark theme.
- **link** — link-and-text and link-only actions open Telegram Web and the desktop app.
- **shot** — screenshot is captured, left clamped, and pasted as PNG.
- **image** — the post image is copied as PNG; multi-image posts report "1 of N".
- **cb-fail** — with clipboard images unavailable or denied, the preview modal offers Copy and Download.

| Site | Chromium + Violentmonkey | Firefox + Tampermonkey | Edge + Tampermonkey |
|------|--------------------------|------------------------|---------------------|
| X (Twitter) | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Reddit | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| VK | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| LinkedIn | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Facebook | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Instagram | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| YouTube | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| TikTok | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Threads | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Bluesky | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Mastodon | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Pinterest | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Habr | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Medium | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |
| Generic (opt-in) | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail | ☐ L/D ☐ link ☐ shot ☐ image ☐ cb-fail |

Also check on every run: the button does not shift the site layout; no observers or UI appear on an unmatched host; shared links use the site's canonical URL; the capture excludes the injected button, navigation and video controls.

## Screenshot pipeline notes

The runtime dependency is pinned to `modern-screenshot` 4.7.0. The library documents this signature:

```js
domToPng(node, { scale, backgroundColor, filter, fetchFn, style, onCloneNode })
```

- The app passes only `scale`, `backgroundColor` (always `#fff`), `filter` and `fetchFn`; `style` and `onCloneNode` are documented library options the app does not use.
- `filter(el)` returning `false` skips that node in the clone. Our filter skips non-mechanism `.sst-*` UI (bounded at the capture root, with `sst-busy`, `sst-capture-hide` and `sst-capture-caption` exempt), adapter hide selectors, and all video, iframe and canvas elements.
- Remote images are loaded through `fetchFn(url) => Promise<string | false>`. The option named `fetch` is request-init configuration, **not** an image loader.
- Shadow-DOM CSS is gathered with `collectShadowStyles(root)` and injected as a `<style data-sst-shadow>` node into the capture root during capture.
- All image URLs must go through `features/screenshot/proxy.js`; a direct browser fetch would taint the canvas.
- The capture is clamped to `SCREENSHOT_MAX_WIDTH` (2160 px) and `screenshot.maxHeight` (default 4000 px). The 8 s capture timeout surfaces as an error toast with copy-text and copy-link actions.

## Documentation screenshots

The four documentation screenshots — menu over a post, settings panel, toast after copy and dark theme — are not yet captured. **This is a release blocker.** The requirements and capture instructions are in [screenshots/README.md](screenshots/README.md). Take them with the built script on one supported site at 1440 px width before the first public release.

## Release steps

1. Update the version in `package.json` and `CHANGELOG.md`.
2. Run the full suite and the artifact build:

   ```bash
   npm test
   npm run ci
   ```

3. Confirm the root artifacts `socials-share-tg.user.js` and `socials-share-tg.meta.js` match `dist/`. The release build pins terser comment handling to `comments: 'some'` and, after minification, inserts a `/*!` MIT banner for the bundled `modern-screenshot` immediately after the userscript metadata block, so the required notice is present in the published userscript.
4. Commit `package.json`, `CHANGELOG.md` and both root artifacts with the source changes.
5. Tag the release — for 0.1.0: `git tag v0.1.0` — and push the branch and tag.
6. Create the GitHub release and attach `socials-share-tg.user.js` and `socials-share-tg.meta.js`.
7. Verify the published raw URLs in `vite.config.js` (`@updateURL`, `@downloadURL`) and install once from the release URL.

CI runs `npm ci` and `npm run ci` on every push and pull request to `main`, and uploads both artifacts. Tests run locally and as part of the release checklist; CI mirrors the sibling project and does not run `npm test`.
