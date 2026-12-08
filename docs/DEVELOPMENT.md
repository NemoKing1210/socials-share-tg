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

The site favicons in the Sites settings page live in `src/assets/sites/<id>.png` and are embedded into `src/features/settings/tabIcons.js` as data URIs. After adding or replacing an icon, regenerate that module and commit both files:

```bash
npm run icons   # node scripts/build-site-icons.mjs
```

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

A live button-presence pass was run on 2026-12-07 with the built 0.1.2 script in Chromium + ScriptCat: every adapter that the session could reach was checked for button presence, placement in the post's action area and rendered size on a signed-in feed or permalink. The `live-feed.html` fixtures for X, LinkedIn, Threads, Instagram, Bluesky and Mastodon are reduced captures of that live markup. Flow QA (link, screenshot, image, clipboard failure) and the other browsers in the QA matrix are still pending. Adapters that could not be reached are recorded as such below.

When adding or changing a fixture:

- Keep a `fixture-url` first line with the page the markup represents.
- Strip scripts, inline handlers, tracking parameters and personal data.
- Reduce the markup to the elements the adapter reads, but keep the nesting that matters (outer posts, quoted posts, shadow roots, action bars).
- Add assertions for URL, author, text, media order, mount point and capture node, plus a totality case with `null`.

## Per-site selector verification notes

These notes come from the adapter implementation tasks and the 2026-12-07 live pass. Treat every "still needs" item as a checklist, not as proof.

| Site | Fixtures | Status and notes |
|------|----------|------------------|
| X (Twitter) | `permalink.html`, `quote.html`, `timeline.html`, `live-feed.html` | Live-verified on the signed-in timeline (`x.com/home`, 8/8 posts, 34 px). The current markup no longer carries `data-testid`; the adapter identifies posts by `article` plus text/share/group, reads own status links, prefers the link wrapping `<time>`, excludes `/analytics`, and uses `[data-engagement-action="share"]` as the mount anchor. `live-feed.html` mirrors it. Permalink, quote and show-more pages still need the live pass. |
| Reddit | `feed.html`, `permalink.html`, `old.html` | Live-verified on the signed-in home feed (`reddit.com`, 28/28 posts, 32 px); each open shadow root has `style[data-sst-button]`. Containment and idempotence checks now cross shadow boundaries. Capture styling for `shreddit-post` and old Reddit still need the live pass. |
| VK | `wall.html`, `feed.html`, `mobile.html` | The host list now includes `vk.ru` (VK redirects there). This pass only reached the logged-out landing page, so feed/mobile placement remains unverified: `.wall_item, [data-post-id]` discovery, `.post[data-post-id]` feed rows, author order, the `.like_btns` mount and the ad label. |
| LinkedIn | `feed.html`, `post.html`, `live-feed.html` | Live-verified on the signed-in feed (`linkedin.com/feed`, 1/1 detected update, 32 px). Current cards are `[role="listitem"]` with `[data-testid="expandable-text-box"]` text and a native share control; `live-feed.html` mirrors it. Multi-post feeds, permalinks and the legacy `data-urn` markup still need the live pass. |
| Facebook | `feed.html`, `post.html` | Live-verified (`facebook.com`, 1/1 post, 32 px). Discovery and the share-button parent remain the highest churn risk. |
| Instagram | `feed.html`, `post.html`, `live-feed.html` | Live-verified on the signed-in feed (`instagram.com`, 3/3 posts, 26 px). `live-feed.html` mirrors the current caption/action markup. Permalinks and reels still need the live pass. |
| YouTube | `watch.html`, `feed.html` | Live-verified on `youtube.com/watch` (1/1, 40 px, inside `#top-level-buttons-computed`). Feed cards, the `ytd-menu-renderer` fallback and YouTube Shorts URL shapes still need the live pass; the adapter deliberately returns no mount point until the action row exists. |
| TikTok | `video.html`, `feed.html` | Not verified in this pass: the session hit TikTok's login wall and no `/video/` page was reachable. Verify `[data-e2e="browse-video"]` and feed card discovery, description/alt fallback, author, poster media and the share-bar mount. `/photo/` URL shapes are not handled. |
| Threads | `feed.html`, `post.html`, `live-feed.html` | Live-verified on the feed (`threads.com`, 5/5 posts, 32 px, mounted after the native share control). Current posts are `[data-pressable-container]` cards and reply cards are independent feed items; the sibling-reply heuristic now applies only to legacy `article` markup. `live-feed.html` mirrors it. Permalinks still need the live pass. |
| Bluesky | `feed.html`, `post.html`, `live-feed.html` | Live-verified (`bsky.app`, 20/20 feed items, 32 px). The live root is `div[role="link"][data-testid^="feedItem-by-"]`, not an anchor; `live-feed.html` mirrors it. Post permalinks and embeds still need the live pass. |
| Mastodon | `post.html`, `detailed.html`, `live-feed.html`, `boot-shell.html` | Live-verified on a status permalink (`mastodon.social`, 3/3 statuses, 32 px, button inside `._comp_status__actions`). The current React client has no `generator` meta and renders after `document_idle`; `match` also recognises the `<div id="mastodon">` boot shell, covered by `boot-shell.html`. Timelines (`/home`, `/explore`) and remote-status redirects do not match `@match *://*/@*`: a known limitation of federated matching. |
| Pinterest | `grid.html`, `pin.html` | Not verified in this pass: `pinterest.com` returned HTTP 403 Forbidden from this network. Verify `[data-testid="pin"]`, `/pin/` links, `/564x/` image URLs, the mount point and the hide list. |
| Habr | `list.html`, `article.html` | Live-verified on the feed (`habr.com/ru/feed/`, 20/20 posts, 28 px). The article-page markers (`article.tm-article-presenter__content`, `.article-formatted-body`, `.tm-articles-list__item-footer`) still need confirmation; the low-confidence fallbacks remain unverified. |
| Medium | `article.html` | Live-verified on an article page (`medium.com`, 1/1 button, 30 px). Homepage cards are not articles by design. The paywall hide list still needs the live pass; custom publication domains are out of 0.1.0. |
| Generic | `generic/post.html` | Verify the largest `article` / `[role="article"]` with at least 200 collapsed characters, the image minimum rendered size (120 px), the five-post and eight-image caps and the mount fallbacks. Media thresholds and unusual page shapes remain heuristic. |

## Share-menu item reordering QA

With the built script on any supported site:

1. Open Settings → Publishing. Every row in "Menu actions" has a drag handle, a switch and up/down arrows.
2. Hide Settings and About, reorder a couple of rows with the arrows and one by dragging, then **Save**. The share menu shows exactly the enabled items in the chosen order, with a single separator before the first system item that follows an action.
3. Hide every item and confirm clicking the Telegram button opens no box and shows the "all items are hidden" toast; the manager menu command still opens the dock.
4. Keep only "Send image" enabled on a text-only post (and hide Settings/About) and confirm the "nothing to share from this post" toast instead.
5. Start a drag, press Escape: the drag cancels and the dock stays open with the draft intact. Repeat with Save/Cancel pressed mid-drag and confirm no error appears in the console.

## Per-site QA matrix

Run this matrix before a public release, on the built script, on one feed and one representative permalink per site. Each browser cell covers both themes and all four flows:

- **L/D** — light and dark theme.
- **link** — link-and-text and link-only actions open Telegram Web and the desktop app.
- **shot** — screenshot is captured, left clamped, and pasted as PNG.
- **image** — the post image is copied as PNG; multi-image posts report "1 of N".
- **cb-fail** — with clipboard images unavailable or denied, the preview modal offers Copy and Download.

Button presence, placement and size were checked live on 2026-12-07 for X, Reddit, LinkedIn, Facebook, Instagram, YouTube (watch), Threads, Bluesky, Mastodon (status page), Habr and Medium. The flow cells below remain unchecked, and VK, TikTok and Pinterest could not be reached from that session.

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

Also check on every run: the button does not shift the site layout; no observers or UI appear on an unmatched host; shared links use the site's canonical URL; the capture excludes the injected button, navigation and video controls. Navigate inside the app without a reload (feed → post → feed, and YouTube home → watch → home) and confirm the button appears on the new page and is not duplicated.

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
- The capture node is `adapter.getCaptureNode(post)`, asked on every path (copy, preview, retry) and never bypassed. A missing, throwing or detached result falls back to the post. On a YouTube watch page the adapter returns `ytd-watch-metadata`: capturing `#primary` there would carry the player and the infinitely scrolling comments, and the raw `ytd-watch-flexy` adds the "Up next" sidebar — all of it times out.
- The capture is clamped to `SCREENSHOT_MAX_WIDTH` (2160 px) and `screenshot.maxHeight` (default 4000 px). The 8 s capture timeout surfaces as an error toast with copy-text and copy-link actions.

## Documentation screenshots

The four documentation screenshots — menu over a post, settings panel, toast after copy and dark theme — are not yet captured. **This is a release blocker.** The requirements and capture instructions are in [screenshots/README.md](screenshots/README.md). Take them with the built script on one supported site at 1440 px width before the first public release.

## Release steps

1. Cut the release: `npm version <major|minor|patch> --no-git-tag-version` bumps `package.json` and `package-lock.json`. Move the `[Unreleased]` entries in `CHANGELOG.md` under a new dated heading with its link definition, and update the version badge in all ten READMEs. `test/version.test.js` checks that these agree.
2. Run the artifact build first, then the full suite:

   ```bash
   npm run ci
   npm test
   ```

3. Confirm the root artifacts `socials-share-tg.user.js` and `socials-share-tg.meta.js` match `dist/`. The release build pins terser comment handling to `comments: 'some'` and, after minification, inserts a `/*!` MIT banner for the bundled `modern-screenshot` immediately after the userscript metadata block, so the required notice is present in the published userscript.
4. Commit `package.json`, `package-lock.json`, `CHANGELOG.md`, the ten READMEs and both root artifacts with the source changes.
5. Tag the release — for 0.2.0: `git tag v0.2.0` — and push the branch and tag.
6. Create the GitHub release and attach `socials-share-tg.user.js` and `socials-share-tg.meta.js`.
7. Verify the published raw URLs in `vite.config.js` (`@updateURL`, `@downloadURL`) and install once from the release URL.

CI runs `npm ci` and `npm run ci` on every push and pull request to `main`, and uploads both artifacts. Tests run locally and as part of the release checklist; CI mirrors the sibling project and does not run `npm test`.
