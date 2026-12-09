# Architecture

Share to Telegram is a single userscript built from small, dependency-free ES modules. This document describes the layers, the module map, the site adapter contract, the two main run-time sequences (site lifecycle and screenshot capture) and the invariants every change must preserve.

The product design is in [DESIGN.md](../DESIGN.md); per-site selector verification and manual QA are in [DEVELOPMENT.md](DEVELOPMENT.md).

## Layers and import direction

```text
                      main.js  (composition root: styles + boot)
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
    features ──────► sites ──────► core ──────► utils
        │                                             ▲
        ├────────────────► ui ──────► core/i18n ──────┘
        └────────────────► i18n
```

- `utils/` imports nothing from the project.
- `core/` imports only `utils/`.
- `sites/` imports only `utils/`, `core/` and other `sites/` modules.
- `features/` may import `sites/`, `ui/`, `core/`, `i18n/` and `utils/`.
- `ui/` may import `utils/`, `core/` and `i18n/`; it never imports a feature.
- `main.js` imports the stylesheets and calls `init()` from `app.js`. `app.js` is the composition root and the only place that wires features together; it stays CSS-free so Node tests can import it.

These rules keep the page-facing, network-facing and persistence-facing code apart. A broken adapter cannot take down settings, and a UI module cannot reach into capture code.

## Module map

| Path | Responsibility |
|------|----------------|
| `src/main.js` | Entry point: imports `styles/tokens.css`, `styles/app.css`, calls `init()` on DOM ready |
| `src/app.js` | Composition root; registers adapters and boots features. Stays free of CSS |
| `src/core/constants.js` | `DEFAULT_SETTINGS`, `SETTINGS_KEY`, site ids, locale list, limits, Telegram endpoints |
| `src/core/settings.js` | Persistence and normalisation: load/save/import, defaults on unknown values, clamping |
| `src/core/theme.js` | Resolves the `theme` setting for injected UI; `auto` follows the OS colour scheme, not the page |
| `src/core/bus.js` | Tiny pub/sub for `settings:*`, `menu:*`, `screenshot:*` events |
| `src/core/logger/` | `SST-####` diagnostic codes, sanitisation, 300-entry ring buffer, off by default |
| `src/i18n/meta.js` | Supported locales, browser-tag aliases, native display names |
| `src/i18n/index.js` | `configureLocale()`, `t(key, vars)` with `{name}` interpolation, English fallback |
| `src/i18n/locales/*.js` | One translation table per locale, identical key order |
| `src/sites/index.js` | Adapter registry (`registerSite`), resolution order (`resolveSite`), `SiteAdapter` typedef |
| `src/sites/helpers.js` | Total, shadow-aware helpers: `shadowQueryAll`, `lightQueryAll`, `containerQueryAll`, `shadowClosest`, `textOf`, media/theme/url helpers |
| `src/sites/<id>.js` | One adapter per site, pure DOM extraction and selectors, registered on import |
| `src/sites/generic.js` | Opt-in heuristic fallback; resolved only when `sites.generic` is enabled |
| `src/features/shareButton/index.js` | Lifecycle: resolve adapter, observe containers, mount buttons, navigation handling |
| `src/features/shareButton/inject.js` | Button creation, idempotent mount, delegated click listener |
| `src/features/share/payload.js` | Pure payload builder: URL, title, text, author, handle, site, template, trim |
| `src/features/share/telegram.js` | `buildShareUrl()`, `openShare()` for `web` and `desktop`, blocked-popup toast |
| `src/features/share/actions.js` | Menu item construction and link/text copy actions; late-bound screenshot actions |
| `src/features/screenshot/prepare.js` | Font readiness, lazy-media forcing, image settle, `sst-busy` state |
| `src/features/screenshot/proxy.js` | `GM_xmlhttpRequest` image fetch, 10 s timeout, 60-entry data-URL cache, http(s) only |
| `src/features/screenshot/shadowStyles.js` | Collect open shadow-root and adopted stylesheets for capture |
| `src/features/screenshot/capture.js` | `modern-screenshot` wrapper: scale/width clamp, filter, background, shadow CSS, height clamp |
| `src/features/screenshot/index.js` | Orchestration: pending `ClipboardItem`, toasts, preview-modal fallback, page restore |
| `src/features/settings/panel.js` | Docked right-side rail: page head, resizer and live width, page shift, theme, draft editing, cross-tab search, page registration, import/reset |
| `src/features/settings/dock.js` | DOM-free geometry for the chosen width, the rendered (capped) width, page offset and full-rail breakpoint |
| `src/features/settings/controls.js` | Section cards and row/field/switch/select/input/textarea/button factories |
| `src/features/settings/reorderState.js` | Small shared flag for an in-flight menu-item drag, plus the cancel hook the panel calls on teardown |
| `src/features/settings/confirm.js` | Confirmation dialog for destructive actions |
| `src/features/settings/index.js` | Registers the six pages and exposes the panel opener and diagnosis hook |
| `src/features/settings/tabs/*.js` | General, Sites, Sharing, Screenshot, Backup and About the script page renderers |
| `src/ui/shareMenu.js` | Popover menu: ARIA, keyboard, viewport clamping, theme classes, per-item eye button for previews |
| `src/ui/sharePreview.js` | "What will be sent" dialog: message bubble, link card, pending screenshot/image, focus trap |
| `src/ui/toast.js` | Notifications with optional persistent actions |
| `src/ui/previewModal.js` | Screenshot fallback with Copy and Download |
| `src/ui/icons.js` | Telegram mark and action glyphs |
| `src/utils/dom.js` | `el`, `escapeHtml`, `append`, `debounce`, `eachNode`, `isOwnUi` |
| `src/utils/clipboard.js` | `isSecure`, `canWriteImages`, `writePng`, `writeText` with `execCommand` fallback |
| `src/utils/http.js` | Header normalisation and `GM_xmlhttpRequest`/`fetch` transport |
| `src/utils/image.js` | Blob/data-URL conversion, image loading, canvas fitting, PNG encoding |
| `src/utils/navigation.js` | `watchNavigation()` for History API, framework SPA events, Navigation API and an opt-in address poll |
| `src/utils/scrollLock.js` | Body scroll lock used by modal UI |
| `src/utils/theme.js` | Host page theme detection for adapters, plus the OS preference and `sst-theme-*` class helpers used by the `theme` setting |
| `src/utils/text.js` | `trimShareText()` and `applyTemplate()` |
| `src/utils/url.js` | `toAbsoluteUrl()`, `isHttpUrl()` |
| `src/styles/tokens.css` | `--sst-*` design tokens; every surface lives in both the light `:root` and the dark `.sst-theme-dark` blocks |
| `src/styles/app.css` | Injected stylesheet; every selector is `sst-` scoped |

## Site adapter contract

An adapter is a plain object. It is pure extraction: no network, storage, clipboard or UI calls.

```js
/**
 * @typedef {Object} SiteAdapter
 * @property {string} id                  // stable id, also the settings key
 * @property {string} name                // English name for settings
 * @property {string[]} hosts             // hostname suffixes: ['x.com', 'twitter.com']
 * @property {(loc: Location) => boolean} [match]  // federated hosts, e.g. Mastodon
 * @property {boolean} [shadow]           // posts live in open shadow roots
 * @property {string} containerSelector   // feed/timeline containers to observe
 * @property {(root: Document|Element|ShadowRoot) => Element[]} findPosts
 * @property {(node: Element) => Element|null} resolvePost
 * @property {(post: Element) => Element|null} getMountPoint
 * @property {(post: Element) => string} getUrl
 * @property {(post: Element) => string} getTitle
 * @property {(post: Element) => { name: string, handle: string, avatarUrl?: string }} getAuthor
 * @property {(post: Element) => string} getText
 * @property {(post: Element) => Array<{ src: string, alt?: string, type: 'image' }>} getMedia
 * @property {(post: Element) => Element} getCaptureNode
 * @property {(post: Element) => 'light'|'dark'|null} getTheme
 * @property {string[]} [hideDuringCapture] // site chrome inside the post
 */
```

Rules:

- `findPosts` receives the observed container (or a shadow root) and returns post roots only. No document-wide `querySelectorAll`.
- Only Reddit declares `shadow: true`. Every other adapter must import `lightQueryAll as shadowQueryAll`: the deep helper runs a `querySelectorAll('*')` sweep per call, which is wasted work when the site renders in the light DOM. The lifecycle's `containerQueryAll` applies the same rule to `containerSelector`.
- Posts must be deduplicated outermost-first. A nested quoted, boosted or reply element must not be returned as a second post.
- `getCaptureNode` is the tightest element that represents the post without sticky headers, navigation, pressed states or the injected button. On a YouTube watch page that is `ytd-watch-metadata` (falling back to `#primary`, then `#player`), never the whole `ytd-watch-flexy`: the player is dropped by the capture filter anyway, and the sidebar and comments make the capture large enough to time out.
- `getMedia` returns absolute URLs in display order and must not fetch anything. A video poster is an ordinary image entry.
- `getMountPoint` returns the element next to which the button is inserted; if missing, the lifecycle falls back to the post footer.
- `getTheme` reports the site's current theme. It is site information; our injected UI ignores it and follows the `theme` setting instead.
- Every method must be total: bad input, a detached node or a changed selector yields the documented safe default instead of throwing.

Resolution order in `sites/index.js`: host-suffix match, then `match(loc)` predicate, then the generic adapter if `sites.generic` is enabled. A named adapter is resolved even when its site setting is off; the share-button lifecycle tears it down.

### Adding a site

1. Create `src/sites/<id>.js` and define the adapter object.
2. Call `registerSite(adapter)` at module scope and export the adapter as default.
3. Import the module from `src/app.js`.
4. Add `test/fixtures/<id>/*.html` and `test/<id>Adapter.test.js`.
5. Add the site to `SITE_IDS` and `DEFAULT_SETTINGS.sites` in `src/core/constants.js` (default `true`).
6. Add the site row to the READMEs and the QA matrix in `docs/DEVELOPMENT.md`; record unverified selectors in `TODO.md`.

## Site lifecycle

1. `main.js` calls `init()` after DOM ready.
2. The composition root registers every adapter.
3. `initShareButtonFeature()` calls `resolveSite(location)`. If no adapter resolves, or the resolved site is disabled, it tears down and returns before touching the DOM.
4. It finds containers matching `adapter.containerSelector`. The query is a plain light-DOM query unless the adapter declares `shadow: true` (only Reddit does), so the expensive `querySelectorAll('*')` shadow-root sweep never runs on the hot path of a normal site.
5. One `MutationObserver` is attached per container (`childList` + `subtree`) and kept across passes. A single shared 100 ms timer coalesces every batch into one `syncPosts()`, so a busy feed costs one pass, not one per container.
6. One child-list-only observer is kept on every ancestor of every container. Its job is to notice the feed root itself being replaced — a host that swaps the container leaves the container's own observer watching a detached tree, which was the YouTube "button never appears after in-app navigation" failure. These observers never use `subtree`.
7. On each pass, `syncPosts()` rescans posts and mounts missing buttons. Mounting is idempotent: a `data-sst-mounted` marker plus a `post → button` map guarantee one button per post. Mounted buttons are tracked in a `Set`, so restyle and removal are O(mounted) and never walk the document; the marker plus a one-off sweep only covers buttons left by another script instance.
8. A bounded settle window retries the pass whenever there are no containers, containers without posts, or posts without a button (YouTube's action bar renders after the shell). It starts at 200 ms, grows to 1.5 s, caps at 24 attempts, and resets whenever a pass mounts more buttons than the previous one.
9. `watchNavigation()` re-resolves the adapter on `pushState`/`replaceState`, `popstate`, `hashchange` and `pageshow`, on framework navigation events (`yt-navigate-finish`, Turbo, pjax, Inertia, Livewire, Astro) and on the Navigation API. While an adapter is active it also polls the address (700 ms, one string comparison) for hosts that expose no event; the poll stops when the feature is disabled. It also watches `<body>` replacement and direct `<html>` children.
10. A single capture-phase delegated `click` listener on `document` handles `.sst-share-btn`, so re-rendered posts can never leave dead listeners.
11. Navigation closes the share menu, the share preview, the screenshot fallback modal and the settings panel.

## Screenshot pipeline

1. The user clicks **Send screenshot**. That click supplies the user activation.
2. Synchronously, before any `await`: add `html.sst-busy` (its CSS hides only our share button, menu and toasts with `visibility`, keeping layout stable) and start a clipboard write with a pending PNG `ClipboardItem`.
3. The capture runs on `adapter.getCaptureNode(post)` — the tightest element that represents the post, as defined above. Every path (copy, preview, retry) asks the adapter; a missing, throwing or detached result falls back to the post itself. Capturing the raw post instead is what made a YouTube watch page carry its player, "Up next" sidebar and comments into an 8 s timeout. `beginCapture(node)` waits for `document.fonts.ready` (capped), forces lazy media (`loading="eager"`, resolves `srcset`/`data-src`), and waits up to `screenshot.waitForImagesMs`.
4. Every image URL is loaded through `proxy.js` (`GM_xmlhttpRequest`, blob → data URL, 10 s timeout, 60-entry LRU, http(s) only), so the canvas is not tainted.
5. `capture.js` calls `modern-screenshot`'s `domToPng`. The library documents the signature `domToPng(node, { scale, backgroundColor, filter, fetchFn, style, onCloneNode })`; the app passes only `scale`, `backgroundColor`, `filter` and `fetchFn` — `style` and `onCloneNode` are library options the app does not use.
   - `filter(el)` returning `false` skips that node and its subtree. Our filter skips an element that carries a non-mechanism `.sst-*` class on itself or an ancestor; the ancestor walk stops at the capture root, so the root and everything above it never count as our UI (otherwise `html.sst-busy` would erase the post). The mechanism classes `sst-busy`, `sst-capture-hide` and `sst-capture-caption` are exempt. The filter also skips adapter `hideDuringCapture` selectors and **all** `VIDEO`, `IFRAME` and `CANVAS` elements.
   - `fetchFn(url)` resolves remote images through the proxy. The option named `fetch` is request-init configuration and is not used as an image loader.
   - scale is clamped so output width ≤ 2160 px; the background is always `#fff` (`index.js` passes `background: '#fff'`).
   - for shadow-DOM sites, `collectShadowStyles()` output is injected as a `<style data-sst-shadow>` node into the capture root during capture.
6. The capture is downscaled to `screenshot.maxHeight` if needed; an optional caption strip with the site name and URL is drawn before capture when `screenshot.sourceCaption` is on.
7. The pending `ClipboardItem` resolves with the PNG. On success, a persistent toast offers **Open Telegram**; nothing navigates automatically.
8. On failure (unsupported clipboard, insecure context, denied permission), `previewModal.js` opens with **Copy** and **Download**.
9. `html.sst-busy` is removed in `finally`; the page is restored on every path.

The post-image action reuses the same clipboard and fallback machinery: it proxies the first `getMedia` entry, decodes it, caps the long edge to 2160 px, converts it to PNG and copies it.

## Settings lifecycle

1. `DEFAULT_SETTINGS` in `core/constants.js` is the single source of truth for keys, defaults and site switches. `getDefaults()` returns a deep copy.
2. `getSettings()` reads `sst_settings_v1` through `GM_getValue`, falling back to `localStorage`, parses JSON and runs `normalizeSettings()`. The share-menu item list lives in three sibling fields: `share.actions` (one boolean per item id, including `settings` and `about`), `share.actionOrder` (the entries in display order: action ids plus divider ids, which may repeat; `normalizeActionOrder` drops unknown ids, appends missing actions, and keeps an explicit order at face value so deleting every divider is not undone), and `share.itemOptions` (per-entry overrides keyed by action or divider id: `{ title, hint, showHint }`; a divider accepts a title only, a missing key means the built-in label and description, and `normalizeItemOptions` drops entries outside the final order and unknown fields). Divider ids are the legacy `separator` token or the generated `separator-N` used for dividers added in the panel, so each can carry its own title; `isSeparatorId()` recognises both. `share.showHints` turns every item hint off at once and overrides a per-entry `showHint`. The Sharing tab's menu-actions card treats the rows on screen as the source of truth and rewrites `share.actionOrder` from them after every move, removal or add, so the draft it saves can never drift from the list the user sees.
3. Normalisation is total: unknown values fall back to defaults; numbers are clamped to the documented ranges; action and site keys are kept to exactly the known set.
4. `saveSettings()` normalises and writes; it never emits events. The caller emits the `settings:*` bus events after a successful save.
5. The settings panel edits a draft (`getDraft()`), renders registered pages through `registerPage()`, and writes only on Save. Import runs through `normalizeImportedSettings()` so a malformed or older backup cannot inject unknown values. The dock width is `panel.width`, normalised to 380–1200 px; the draft keeps the user's chosen width and the renderer caps it at 65% of the viewport, so resizing the window never rewrites the setting.
6. Convenience getters (`getToastsSettings`, `getButtonSettings`, `getShareSettings`, `getScreenshotSettings`, `isSiteEnabled`, `getLanguage`, `getThemePreference`) read through the same store. The `theme` setting is `auto` (operating-system `prefers-color-scheme`), `light` or `dark`; `core/theme.js` resolves it for every injected surface, so the host page's own theme never decides how our UI looks.

## Invariants

- No document-wide observer, scan loop or timer runs on unmatched or disabled hosts.
- Adapters never touch the network, storage, clipboard or UI.
- The screenshot never leaves the browser; there is no upload path in the code.
- All injected classes and ids are `sst-`-prefixed; the script does not restyle page classes. While the settings dock is open it adds `sst-dock-open` to `<html>` and pads `body` by the rail width so the page is pushed aside, never covered; those are the only page-level rules besides the `sst-busy` capture hide. A drag adds `sst-dock-resizing` to `<html>` for the duration, which suspends the page's padding transition.
- Every settings colour comes from a token. `tokens.css` scopes a Telegram palette to `.sst-panel`, `.sst-confirm` and `.sst-menu` (light and, through `.sst-theme-dark`, dark), so the share menu reads as part of the settings rail; the toasts and preview modal keep the neutral shared palette. The `sst-theme-*` class on every injected root comes from the `theme` setting (`auto` = operating system), never from the host page.
- Storage key is `sst_settings_v1`; injected CSS prefix is `sst-`.
- Every locale has the same keys in the same order; English is the reference and fallback.
- Clipboard writes happen only from a user gesture.
- Button mounting is idempotent per post.
- Boundary modules are total: a thrown adapter getter, a corrupt settings record or a blocked storage API degrades gracefully and never breaks the page.
- `src/` is the source of truth; `socials-share-tg.user.js` and `.meta.js` at the repo root are build outputs and must not be edited by hand.

## Build and runtime

- Vite 6, `vite-plugin-monkey` 5 and terser (2 compression passes, `target es2018`) produce `dist/socials-share-tg.user.js` and `.meta.js`.
- `scripts/copy-dist.mjs` copies both artifacts to the repository root; `scripts/verify-artifacts.mjs` compares them by SHA-256.
- Userscript metadata: one `@match` per supported site (the union of the adapters' `hosts`, plus `*/@*` for federated Mastodon, which is resolved at run time from `meta[name="generator"]`), `@run-at document-idle`, `@noframes`, excludes for Telegram and the script's own raw URL, grants for `GM_addStyle`, `GM_getValue`, `GM_setValue`, `GM_registerMenuCommand`, `GM_xmlhttpRequest`, `GM_info`, and `@connect *` for CDN images. See [SECURITY.md](../SECURITY.md).
- The only runtime dependency is `modern-screenshot` 4.7.0 (MIT). Development dependencies are `vite`, `vite-plugin-monkey`, `terser` and `jsdom`.
