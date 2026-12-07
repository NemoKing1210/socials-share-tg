# Share to Telegram — Design

- Date: 2026-12-01
- Status: author-approved in conversation; builder check completed and its questions resolved (see §20–21)
- Working tree: `C:\OSPanel\home\socials-share-tg`
- Planned repository: `https://github.com/NemoKing1210/socials-share-tg`
- Sibling project (architecture, build and documentation model): `https://github.com/NemoKing1210/github-plus`

## 1. Intent

People find something worth reading or watching on a social network and want
to send it to a friend in Telegram. Today that means: copy the link, switch
apps, paste, and often screenshot the post by hand. This userscript removes
every manual step. A Telegram-branded button beside each post opens a small
share sheet with the right actions: link with preview text, plain link, post
text, or a screenshot of the post (or the post's own image) placed directly
into the clipboard, ready to paste into any Telegram chat.

The project is a sibling of `github-plus` and deliberately copies its
architecture, build, testing, CI and documentation conventions so both
scripts are maintained the same way and a contributor can move between them.
## 2. What it is

A single userscript that runs on popular social networks. It injects one
small button into every post a site's adapter can recognise. The button opens
a keyboard-navigable menu with copy/share actions. Nothing is sent to any
server by the script; "sharing" is either a Telegram `t.me`/`tg://` deep link
built in the page, or a clipboard write that the user pastes themselves.

## 3. Goals

- A Telegram-logo button appears next to the native share/action controls of
  a post on every supported site, in light and dark themes, without shifting
  the site's layout.
- One click opens a flexible menu whose actions depend on what the post
  actually contains and on the user's settings.
- Screenshot action captures the exact post element as a PNG and puts it in
  the clipboard with one click; the user pastes it into any chat.
- Post image action copies the post's own first image to the clipboard as
  PNG (image posts are the common case; a screenshot of them is wasteful).
- Link actions open Telegram with the post URL plus a short preview text
  (author/site aware).
- Works on the first-wave sites: X/Twitter, Reddit, VK, LinkedIn, Facebook,
  Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr,
  Medium.
- Adding a site is one adapter file, no core changes.
- Settings panel with per-site switches, action switches, screenshot and
  sharing options, backup/restore, about.

## 4. Non-goals

- Sending automatically through a Telegram bot. Screenshots go through the
  clipboard only; the user chooses the chat and pastes. (Decided with the
  author.)
- Replacing or modifying the site's own share UI; we only add a sibling.
- Covering private-message surfaces, comments in feeds, or embedded iframes.
- Working on every site on the internet. The generic heuristic is opt-in and
  best-effort.
- Native mobile apps; userscript managers only.
- Analytics, telemetry, accounts, or any backend service.
- Share to networks other than Telegram in v0.1.

## 5. Anti-goals

These make the project a failure even if it "works":

- Slowing down or breaking sites that have no adapter (no document-wide
  observers, no scanning on unmatched hosts).
- Capturing the wrong element — a whole timeline instead of the post.
- Altering page content, native share buttons or layout beyond adding the
  button.
- Requiring an API key, bot token or account for any core action.
- Uploading media anywhere; screenshots must never leave the browser except
  through the user's own Telegram paste.
- Imitating Telegram: the script is not affiliated with Telegram and must say
  so.

## 6. Constraints

- **Runtime:** browser userscript (Tampermonkey, Violentmonkey, ScriptCat;
  Greasemonkey best-effort). Vanilla JavaScript ESM, no framework, no
  TypeScript.
- **Toolchain:** Vite 6 + `vite-plugin-monkey` 5 + terser, Node 22 (`.nvmrc`).
  `jsdom` and `node --test` for tests. Follow `github-plus`'s package layout,
  scripts, artifact verification and CI.
- **Target browsers:** current Chromium (Chrome, Edge, Opera, Yandex, Brave)
  and Firefox; Safari userscript hosts best-effort (clipboard image support
  is the limiting factor).
- **No automatic sharing:** the user explicitly chose the clipboard flow.
- **Localization:** 10 locales, identical key order, English reference:
  `en, ru, de, es, fr, pt-BR, zh-CN, ja, ko, pl`. Non-English only inside
  locale files and localized userscript metadata.
- **Injected CSS prefix:** `sst-`. Storage key: `sst_settings_v1`.
- **Script metadata:** one broad `@match *://*/*` with an early host bail,
  `@run-at document-idle`, `@noframes`, and grants only for what is used:
  `GM_addStyle`, `GM_getValue`, `GM_setValue`, `GM_registerMenuCommand`,
  `GM_xmlhttpRequest`, `GM_info`.

## 7. Approaches considered

### 7.1 How the screenshot is produced

- **A (chosen). Rasterize the post DOM with a library.** The adapter hands us
  the post element; `modern-screenshot` (MIT, ESM, ~15 KB) serialises it to
  SVG foreignObject and canvas. All images are fetched through
  `GM_xmlhttpRequest` into data URLs first, otherwise the canvas is tainted
  and `toBlob` throws. Faithful, theme-aware, works on any site, but adds a
  dependency and is fragile on exotic CSS, cross-origin webfonts and
  iframes/video.
- **B. Compose a card from the post's media and text.** Cheap and robust but
  not the screenshot the author asked for.
- **C. `getDisplayMedia` tab capture.** Works everywhere but prompts a
  screen-share permission dialog per post and captures surrounding chrome.

A is the product requirement. B survives only as the fallback when capture
fails (open the post image or copy text instead).

### 7.2 How a post is found on a site

- **A (chosen). One explicit adapter per site**, mirroring `github-plus`'s
  `features/*/surfaces.js`: container selector, post resolver, mount point,
  URL/author/text/media providers, capture node, theme, selectors hidden
  during capture. Predictable, testable in jsdom against saved markup,
  isolated failure.
- **B. One generic heuristic** (largest `<article>`, biggest text block).
  Zero per-site work, but wrong in feeds and broken by redesigns.
- **C. Hybrid**, with the generic adapter as an opt-in for sites without an
  adapter.

A + C's opt-in generic adapter is chosen.

### 7.3 Rejected for now

- Telegram Bot API for automatic delivery (author decision).
- Web Share API (`navigator.share` with files). Useful on mobile but adds a
  second, differently-behaving path across platforms; left in `TODO.md` as a
  future optional action.
- Shadow-DOM-free assumption: not possible, Reddit's current UI uses custom
  elements with shadow roots. The adapter contract includes shadow-aware
  querying.

## 8. Product behaviour

### 8.1 The button

- A 28×28 round button, official Telegram paper-plane mark by default (brand
  blue `#229ED9`), monochrome variant available in settings. Placed as a
  sibling immediately after the site's own share/action control inside the
  post's action bar; the adapter supplies the mount point. If the adapter's
  mount point is missing, the button is appended to the post's footer; if
  that also fails, the post is skipped (no absolute-position guessing).
- Accessibility: real `<button>`, `type="button"`, `aria-label` from the
  locale ("Поделиться в Telegram"), `aria-haspopup="menu"`,
  `aria-expanded`, tooltip on hover/focus, visible focus ring, `title` in the
  site's language.
- Idempotent mount: a post gets at most one button; `data-sst-mounted`
  marker plus a `WeakSet`.
- Hover/focus increases opacity and scale slightly; pressed state; no
  animation when `prefers-reduced-motion`.
- The button never intercepts clicks meant for the site: it stops propagation
  only on itself; modified clicks do nothing special.

### 8.2 The share menu

A popover anchored to the button, rendered in the top layer (a `<dialog>`
would steal focus semantics, so the menu is a fixed-position `<div>` appended
to `<body>`), clamped to the viewport, with `role="menu"`. Arrow keys,
Home/End, Enter/Space, Escape; focus returns to the button on close; closes on
outside pointerdown, scroll, resize, and navigation.

Default items, in order (each independently enabled in Settings → Sharing):

| # | Action | Available when | Result |
|---|--------|----------------|--------|
| 1 | Send link + preview text | always | Telegram deep link with URL and text |
| 2 | Send link only | always | Telegram deep link with URL |
| 3 | Send screenshot | always | PNG of the post → clipboard → toast with "Open Telegram" |
| 4 | Send post image | post has image media | first image → PNG → clipboard → toast with "Open Telegram" |
| 5 | Copy link | always | URL in clipboard, toast |
| 6 | Copy text | post has text | text in clipboard, toast |
| — | Settings | always | opens the settings panel |
| — | About the script | always | opens the About the script tab |

The menu is "flexible" in the sense that it reflects content (items 3/4
hidden when nothing to share) and settings (any item can be turned off);
actions that are permanently disabled are omitted, not greyed. No drag
reordering in v0.1.

Item 3 and 4 carry a small "copy" glyph instead of "open" to set the
expectation: their outcome is a clipboard write; opening Telegram is an
explicit follow-up from the toast.

A text-only Telegram share link (post text, no URL) was considered and
dropped: Telegram documents `url` as required on `t.me/share/url`, and the
text-only form is undocumented and inconsistent across clients. "Copy text"
covers the use case reliably.

### 8.3 Link and text share

- Text is built from the `share.textTemplate` setting (default `{text}`),
  tokens: `{text}` (post text, trimmed to `share.textTrim` = 1000 chars),
  `{title}`, `{author}`, `{handle}`, `{site}`. Empty result means no `text`
  param.
- URL is `adapter.getUrl(post)`, normalised to an absolute http(s) URL;
  tracking parameters are not stripped (the site's canonical link is what the
  recipient expects).
- Target (setting `share.target`):
  - `web`: `https://t.me/share/url?url=…&text=…`.
  - `desktop`: `tg://msg_url?url=…&text=…` via `location.href` (custom scheme
    does not trigger popup blocking).
- For `web`, `window.open(link, '_blank', 'noopener')` runs synchronously in
  the click handler, so no async work precedes it and no popup blocker is
  engaged. If the open is blocked, a persistent toast carries the deep link
  as an action; no blank window is ever pre-opened.
- Encoding uses `URLSearchParams`; text is capped at
  `share.textTrim` chars and must not exceed Telegram's practical URL length
  (~2000 chars is trimmed further).
- Success toast: "Открыто в Telegram".

### 8.4 Screenshot flow

The clipboard is written **before** Telegram is touched. Chromium rejects
clipboard writes while the page is not focused, so opening Telegram first
would make the write fail; and because nothing is opened during the async
work, no popup activation is consumed and no popup blocker is involved. The
toast's "Open Telegram" button is a fresh user gesture, so its
`window.open`/`location.href` always has activation.

1. Click on "Send screenshot" (the click provides the user activation).
2. Synchronously, before any `await`: add `html.sst-busy` (CSS hides every
   `.sst-*` element) and start the clipboard write with a pending PNG
   `ClipboardItem` (step 6), so the write is issued inside the gesture while
   capture completes.
3. `prepareCapture(post)`: `document.fonts.ready` with a 500 ms cap; force
   lazy media in the post (`loading="eager"`, resolve `srcset`/`data-src`
   into `src`) and wait up to `screenshot.waitForImagesMs` (3000) for those
   images to load; replace `<video>`, `<iframe>`, foreign `<canvas>` with a
   neutral placeholder through the capture filter.
4. `capturePost(node, options)` → PNG `Blob` via `modern-screenshot` with:
   - `scale` = setting (1 or 2, default 2), clamped so that the output width
     ≤ 2160 px;
   - explicit background colour from the adapter's theme (light/dark) so
     transparent pages don't turn black;
   - all image URLs resolved through `utils/imageProxy.js` (GM_xmlhttpRequest
     → blob → data URL, session LRU of 60 entries, 10 s timeout, referrer =
     current page);
   - filter: skip `[data-sst-ignore]`, `.sst-*`, adapter
     `hideDuringCapture` selectors, videos/iframes/foreign canvases;
   - for shadow-DOM adapters, the collected shadow-root stylesheets
     (including `adoptedStyleSheets`) are injected into the clone before
     rasterising (see §9.5).
5. Downscale to `screenshot.maxHeight` (default 4000) if needed; optionally
   append a caption strip at the bottom (`screenshot.sourceCaption`, default
   off) with the site name and post URL, drawn as DOM before capture so fonts
   match.
6. Resolve the pending `ClipboardItem` with the PNG blob. Always attempt PNG;
   never offer JPEG to the clipboard.
7. On success: toast "Скриншот скопирован — вставьте его в чат" with a
   persistent "Open Telegram" action (built by
   `features/share/telegram.js` from the adapter's URL and the share
   template, no post text needed). Nothing opens by itself.
8. On failure (clipboard denied, insecure context, unsupported manager):
   open `ui/previewModal.js` showing the PNG with "Copy" (retry) and
   "Download" buttons, plus instructions to drag it into Telegram.
9. `html.sst-busy` is removed in `finally`; the page is restored in every
   path.

Capture is user-triggered only; no prefetch, no background capture.

### 8.5 Post-image flow

- The adapter returns media (ordered, first is primary): `<img>` elements or
  URLs, and a video poster is modelled as an ordinary image entry (see the
  contract in §9.3); the image action simply takes the first entry.
- First image is fetched through the proxy, decoded, capped to 2160 px on the
  long edge, converted to PNG via canvas, and copied exactly like a
  screenshot (steps 2 and 6–9 above).
- Multi-image posts: only the first is copied; the toast mentions "Изображение
  1 из N".
- If the image fetch or decode fails: error toast with an action "Скриншот"
  that runs the screenshot flow instead.

### 8.6 Failure modes and fallbacks

| Failure | Behaviour |
|---------|-----------|
| No adapter for the host, generic off | Script idles; no observers, no UI |
| Post mount point missing | Button appended to post footer; else post skipped |
| Share window blocked | Persistent toast with link action |
| Clipboard API unavailable/insecure context | Preview modal + download |
| Clipboard write rejected | Preview modal + retry/copy button |
| Clipboard write rejected because the page lost focus | Preview modal with "Copy" retry (the click regains focus) |
| Image proxy fails (hotlink, 403, CORS) | Capture replaces it with a placeholder; image action offers screenshot |
| Capture throws / times out (8 s) | Error toast with "Скопировать текст" and "Скопировать ссылку" actions |
| Post removed before capture completes | Error toast; no stale element access |
| Site re-renders the post | Observer re-mounts; stale buttons dropped |

### 8.7 Settings entry points

- `GM_registerMenuCommand` → "Настройки Share to Telegram" (works on every
  site, primary entry).
- Settings/About items at the bottom of the share menu.
- No persistent floating gear: the script adds no chrome beyond the per-post
  button.

## 9. Architecture

### 9.1 Layers and import direction

Same rule as `github-plus`: `utils ← core ← sites ← features`, with
`ui` depending only on `utils`, `core` and `i18n`, and `main.js` as the
composition root. `core` knows nothing about sites or features; `sites` depend
only on `utils`/`core`; features may use `sites` and `ui`; `ui` never imports a
feature.

### 9.2 Repository layout

```text
src/
├── main.js                     # composition root: boot features, nav resets
├── core/
│   ├── constants.js            # DEFAULT_SETTINGS, keys, limits, site list defaults
│   ├── settings.js             # load/save/normalise (single source of truth)
│   ├── bus.js                  # pub/sub: settings:*, screenshot:*, menu:*
│   └── logger/                 # SST-#### diagnostics, sanitisation, buffer
├── i18n/
│   ├── meta.js                 # SUPPORTED_LOCALES, aliases, native names
│   ├── index.js                # configureLocale(), t()
│   └── locales/                # en, ru, de, es, fr, pt-BR, zh-CN, ja, ko, pl
├── sites/
│   ├── index.js                # adapter registry + resolveSite(location)
│   ├── helpers.js              # shadow-aware queryAll, text, media, theme, url
│   ├── generic.js              # opt-in heuristic adapter
│   ├── twitter.js              # X (Twitter)
│   ├── reddit.js
│   ├── vk.js
│   ├── linkedin.js
│   ├── facebook.js
│   ├── instagram.js
│   ├── youtube.js
│   ├── tiktok.js
│   ├── threads.js
│   ├── bluesky.js
│   ├── mastodon.js             # federated: host predicate + generator probe
│   ├── pinterest.js
│   ├── habr.js
│   └── medium.js
├── features/
│   ├── shareButton/
│   │   ├── index.js            # lifecycle: adapters, containers, observers
│   │   └── inject.js           # button creation + mount
│   ├── share/
│   │   ├── payload.js          # pure: build text/url, template, trim
│   │   ├── telegram.js         # deep links, toast-driven open, targets
│   │   └── actions.js          # menu action handlers (link/copy)
│   ├── screenshot/
│   │   ├── index.js            # orchestration + clipboard + fallbacks
│   │   ├── capture.js          # modern-screenshot call, filter, scale clamp
│   │   ├── shadowStyles.js     # collect shadow-root/adopted stylesheets
│   │   ├── prepare.js          # fonts/lazy media/settle
│   │   └── proxy.js            # GM image fetch + data URL cache
│   └── settings/
│       ├── index.js            # entry points, registration
│       ├── panel.js            # dialog shell, tabs, search, draft
│       ├── controls.js         # section/row/field/switch/select/input/button
│       ├── confirm.js
│       └── tabs/               # general, sites, sharing, screenshot, backup, about
├── ui/
│   ├── shareMenu.js            # popover menu (keyboard, positioning, ARIA)
│   ├── previewModal.js         # screenshot fallback (copy/download)
│   ├── toast.js                # notifications with actions
│   └── icons.js                # Telegram mark + action glyphs
├── styles/
│   ├── tokens.css              # --sst-* design tokens
│   └── app.css                 # injected stylesheet
└── utils/
    ├── dom.js                  # el, append, debounce, eachNode, toArray, isOwnUi
    ├── clipboard.js            # writeText/writePng with feature detection
    ├── http.js                 # GM_xmlhttpRequest / fetch transport
    ├── image.js                # blob→bitmap→canvas→png, resize, dataURL
    ├── navigation.js           # watchNavigation (pushState/turbo/pjax)
    ├── scrollLock.js
    └── url.js                  # absolute/canonical URL helpers
```

### 9.3 Site adapter contract

```js
/**
 * @typedef {Object} SiteAdapter
 * @property {string} id                  // stable id, also the settings key
 * @property {string} name                // English name for settings
 * @property {string[]} hosts             // hostname suffixes: ['x.com','twitter.com']
 * @property {(loc: Location) => boolean} [match]  // for federated/unknown hosts
 * @property {boolean} [shadow]           // posts live in open shadow roots
 * @property {string} containerSelector   // feed/timeline containers to observe
 * @property {(root: Document|Element|ShadowRoot) => Element[]} findPosts
 * @property {(node: Element) => Element|null} resolvePost   // upward walk from a node
 * @property {(post: Element) => Element|null} getMountPoint // sibling anchor in actions bar
 * @property {(post: Element) => string} getUrl
 * @property {(post: Element) => string} getTitle
 * @property {(post: Element) => { name: string, handle: string, avatarUrl?: string }} getAuthor
 * @property {(post: Element) => string} getText
 * @property {(post: Element) => Array<{ src: string, alt?: string, type: 'image' }>} getMedia
 *     // ordered; a video poster is a regular 'image' entry, the video itself is never captured
 * @property {(post: Element) => Element} getCaptureNode
 * @property {(post: Element) => 'light'|'dark'|null} getTheme
 * @property {string[]} [hideDuringCapture] // site chrome inside the post
 */
```

Rules:

- `findPosts` receives the observed container (or a shadow root returned by
  the shadow-aware walker) and returns post roots only; no global
  `document.querySelectorAll`.
- `getCaptureNode` is the tightest element that represents the post without
  navigation bars, sticky headers, pressed-button states or our button.
- `getMedia` returns absolute URLs, ordered; it must not fetch anything.
- Adapters are pure data extraction plus selectors; they do not touch the
  network, storage, clipboard or UI.
- A federated adapter (`mastodon`) matches by hostname predicate plus a
  generator/meta probe; if the probe fails, it behaves as "no adapter".

`src/sites/index.js` resolves in order: host suffix match → `match()` predicate
→ generic (if enabled). The resolved adapter id is stored on the button for
diagnostics.

### 9.4 Site lifecycle (observers, navigation, re-renders)

Mirroring `github-plus`'s `listAvatars` pattern:

- No document-wide observer and no scan loop.
- On boot and on `watchNavigation`: resolve the adapter; if none or disabled,
  tear down and return before touching the DOM.
- Find containers with `containerSelector` (shadow-aware where declared);
  attach one `MutationObserver` per container, debounced at 120 ms; on each
  batch, rescan posts and mount missing buttons (idempotent).
- A bounded settle window (20 × 250 ms) retries the container query after
  navigation because SPA shells mount posts late.
- Watch `<body>` replacement and `<html>` direct children (the app-shell
  swap), as the reference features do; re-resolve containers and re-mount.
- Drop observers whose container left the DOM; disable everything when the
  feature setting is off.
- `main.js` closes the menu, the preview modal and the settings panel on
  navigation.
- A single capture-phase delegated `click` listener on `document` handles
  `.sst-share-btn`, so a re-render can never leave a dead listener.

### 9.5 Screenshot pipeline

Detailed flow in §8.4. Modules:

- `prepare.js` — `document.fonts.ready` (capped), lazy media forcing, bounded
  image settle, `BusyState` class toggling.
- `proxy.js` — `fetchImage(url)` through `GM_xmlhttpRequest` with
  `responseType: 'blob'`, `timeout: 10_000`, `referrer: location.href`,
  `anonymous` off (cookies for the site's own CDN), in-memory LRU keyed by
  URL; converts to data URL. http(s) only.
- `capture.js` — wrapper over `modern-screenshot`'s `domToPng`; provides the
  custom fetch hook, filter, background colour, scale clamp, height clamp,
  and an 8 s timeout; returns `{ blob, width, height, scale }`.
- `shadowStyles.js` — for shadow-DOM adapters: walks open shadow roots inside
  the post, collects `shadowRoot.styleSheets` and `shadowRoot.adoptedStyleSheets`
  as text, and injects them into the clone before rasterising.
  `modern-screenshot` clones shadow roots but does not carry their styles, so
  without this step a `shreddit-post` (Reddit) captures as unstyled markup.
  The quality bar for shadow-DOM sites in 0.1.0 is a styled, readable
  capture; a site whose shadow styles still fail is documented in the
  per-site QA checklist rather than shipped silently.
- `index.js` — orchestration, clipboard write with a pending
  `ClipboardItem`, result toasts, fallback modal; opening Telegram is always
  a follow-up toast action, never automatic.

The library's exact fetch-hook option name for the pinned version is a
builder task; the contract is "every image URL goes through `proxy.js`".

### 9.6 Clipboard module

`utils/clipboard.js` exposes:

- `canWriteImages()` — `typeof ClipboardItem === 'function' &&
  !!navigator.clipboard?.write`.
- `writePng(pngPromise | Blob)` — image write, promise form preferred.
- `writeText(text)` — `navigator.clipboard.writeText`, fallback to a hidden
  textarea + `execCommand('copy')`.
- `isSecure()` — `window.isSecureContext`.

Clipboard is only called from user-gesture-derived handlers.

### 9.7 Telegram launch module

`features/share/telegram.js`:

- `buildShareUrl({ target, url, text })` — pure, returns the deep link
  (`url` always present; `text` optional).
- `openShare({ target, url, text })` — called from a user gesture: web:
  `window.open(link, '_blank', 'noopener')`; desktop: `location.href =
  'tg://msg_url?…'`. If the web open is blocked, a toast with the link is
  shown instead. No pre-opened windows exist anywhere in the design.
- No scheme handling beyond http(s) for the post URL; `javascript:` and
  `data:` URLs are rejected.

### 9.8 Settings and events

Same split as the reference: `core/settings.js` persists and normalises but
never notifies; the caller emits bus events after save:

- `settings:general`, `settings:sites`, `settings:share`,
  `settings:screenshot`, `settings:language`, `settings:toasts`.
- `menu:open`, `menu:close` (diagnostics).
- `screenshot:started`, `screenshot:copied`, `screenshot:failed`.

Storage: `GM_getValue`/`GM_setValue` on `sst_settings_v1` with
`localStorage` fallback. Every value read from storage or an imported backup
goes through a normaliser; unknown values fall back to defaults.

### 9.9 Internationalization

Same design as the reference: `src/i18n/locales/*.js`, one object per locale,
identical key order, English is the reference and the fallback. `t(key, vars)`
supports `{name}` interpolation. Site names are not translated. The
userscript `@name`/`@description` are localized for all 10 locales in
`vite.config.js`.

### 9.10 Logging

`core/logger` with `SST-####` codes, off by default (`logging.enabled`), ring
buffer of 300 entries, sanitisation of DOM nodes and long strings. Adapter
failures log `SST-10xx` with the site id and the failing selector; the
diagnostics command prints the resolved adapter, container count, post count
and mount success rate for the current page.

## 10. UI and visual language

- Tokens in `styles/tokens.css` (`--sst-*`): brand blue, surface, border,
  text, shadow, radius, z-index. Light/dark via `prefers-color-scheme` plus a
  `.sst-theme-light`/`.sst-theme-dark` override when the site reports its
  theme (adapter `getTheme`); the menu follows the site's theme, not the OS,
  when they disagree.
- Panel and menu use the site's font stack
  (`font-family: inherit` where possible) at 13–14 px; hover/focus states;
  reduced-motion respected.
- All injected classes and ids are `sst-`-prefixed; nothing restyles page
  classes; the only page-level rule is the `sst-busy` capture-hide rule.
- Settings open as a docked panel on the right edge, not a modal: it sits
  below the share menu in the top layer, holds no scrim and no focus trap,
  and shifts the page aside by its own width (`padding-right` on `body`
  while `html.sst-dock-open`), so the page stays scrollable and editable.
- The dock is resizable from its left edge: an 8 px separator (pointer drag
  plus arrow/Home/End keys and a double-click or Enter reset) sets a chosen
  width between 380 and 1200 px; the default is 720 px and the stored width
  is the chosen one, while the rendered width is capped at 65% of the
  viewport so the page never disappears. Below 900 px the rail is full
  width and the separator is hidden.
- The panel has a header with the title and close button, a full-width
  search, a grouped tab rail (caps group titles: Main, Publishing, System),
  a scrolling body and a Save/Cancel/Reset footer; each page opens with a
  title and one-line description. Draft-based editing, only Save writes.
- Settings surfaces (dock and confirm dialog) take a Telegram-style palette
  scoped to `.sst-panel`/`.sst-confirm` — brand `#3390ec`, white cards on a
  `#f4f4f5` rail, 56 px rows with hairline separators — with a
  `.sst-theme-dark` override (brand `#5288c1`, `#232e3c` surface). The
  share menu, toasts and preview modal keep the neutral shared palette.

## 11. Settings

Default settings (normaliser in `core/settings.js`; keys documented in
README):

```js
{
  language: 'auto',
  enabled: true,
  logging: { enabled: false },
  toasts: { enabled: true, position: 'bottom-right', duration: 4000 },
  button: { style: 'brand', showTooltip: true },
  panel: { width: 720 },           // chosen dock width, 380–1200
  share: {
    target: 'web',                 // 'web' | 'desktop'
    textTemplate: '{text}',        // tokens: {text} {title} {author} {handle} {site}
    textTrim: 1000,
    actions: {
      linkText: true, linkOnly: true,
      screenshot: true, image: true, copyLink: true, copyText: true,
    },
  },
  screenshot: {
    scale: 2,                      // 1 | 2
    maxHeight: 4000,
    waitForImagesMs: 3000,
    sourceCaption: false,
    hideSiteChrome: true,
  },
  sites: {
    twitter: true, reddit: true, vk: true, linkedin: true, facebook: true,
    instagram: true, youtube: true, tiktok: true, threads: true,
    bluesky: true, mastodon: true, pinterest: true, habr: true, medium: true,
    generic: false,
  },
}
```

Tabs (grouped in the rail as Main: General, Sites; Publishing: Sharing,
Screenshot; System: Backup, About the script):

- **General** — enabled, language, toasts (position/duration), button style,
  dock width (number field, 380–1200 px, sharing its value with the
  separator drag).
- **Sites** — one switch per adapter with its id/name, generic switch with a
  warning, "diagnose this page" button (logs and shows a small result).
- **Sharing** — target web/desktop, text template with token help and a
  Telegram chat preview of the rendered message, trim, per-action switches.
- **Screenshot** — scale, max height, image-settle time, source caption,
  hide site chrome, with a note about clipboard requirements.
- **Backup** — export JSON, import JSON, reset to defaults (confirm; also
  restores the 720 px dock).
- **About the script** — a hero with the script name, tagline and version;
  the author; project links (source, bug reports, security policy); license
  and the bundled third-party library; the "not affiliated with Telegram"
  notice.

Pages are laid out as cards: a caps section title, an optional description,
and rows with a label, an explanatory hint and a control.

## 12. Hosts and match strategy

- `@match *://*/*` with an immediate host bail in `main.js`: if
  `resolveSite(location)` finds neither an adapter nor generic mode, the
  script does nothing (no observers, no styles, no globals leaking beyond one
  module cache).
- `@exclude` for `*://*.telegram.org/*`, `*://web.telegram.org/*` and the
  script's own raw-file host.
- The broad match keeps adding sites a data-only change; the bail keeps
  cost on unmatched hosts near zero. This trade-off is accepted deliberately;
  the privacy/permission story is documented in README and SECURITY.
- `@connect *` is required to fetch post images from arbitrary CDNs for
  capture. Only image URLs discovered in the clicked post are fetched.

## 13. Site coverage, wave 1

| Site | Hosts | Notes |
|------|-------|-------|
| X (Twitter) | x.com, twitter.com | Posts are `article`s; action row is a `role="group"`; quote tweets and threads must not merge; capture excludes "show more" expansions |
| Reddit | reddit.com, old.reddit.com | Current UI is `shreddit-post` with open shadow roots; old Reddit is `.thing` — one adapter with two internal variants; `shadow: true` |
| VK | vk.com, m.vk.com | Wall posts; desktop and mobile markup differ; capture excludes comment previews |
| LinkedIn | linkedin.com | Feed update containers; "see more" truncation is captured as shown |
| Facebook | facebook.com, m.facebook.com | Obfuscated class names, rely on ARIA roles/`role="article"`; highest churn risk |
| Instagram | instagram.com | Feed and permalink `article`; caption often outside the media card |
| YouTube | youtube.com, m.youtube.com | Watch page primary video + feed cards; capture is the player container without controls; prefer thumbnail for image action |
| TikTok | tiktok.com | Video-centric: image action uses the poster frame; screenshot of the page card |
| Threads | threads.com | `article` posts; parent/child thread separation |
| Bluesky | bsky.app | Feed and permalink post items; `shadow: false` currently |
| Mastodon | any federated host | Host predicate + `meta[name="generator"]` probe; `.status` posts; domain list not enumerated |
| Pinterest | pinterest.com | Pin cards; link/share buttons in hover overlay |
| Habr | habr.com | Article snippets in lists and the article page |
| Medium | medium.com, custom publications | Articles, paywall walls captured as displayed |

Selectors above are starting hypotheses to verify against live markup; each
adapter's definition of done includes a jsdom fixture built from a sanitized
live snapshot and a manual checklist pass.

**Fixture and verification source (decided with the author):** live markup
comes from the author's signed-in browser through the Orca browser tooling.
During M4 the implementer opens each site's feed and a representative
permalink in the author's browser, extracts the relevant post markup, reduces
it by hand to the elements the adapter reads, strips identifiers, scripts and
personal data, and commits it under `test/fixtures/<site>/`. The same session
produces a short selector-verification note per site in
`docs/DEVELOPMENT.md` (what was open, which markup version, what was
verified). If a site cannot be opened signed-in, its adapter ships only after
a public-page fixture exists; otherwise it goes to `TODO.md` as unverified
rather than being shipped blind.

Wave 2 (out of scope for 0.1.0, same contract): Tumblr, Quora, Twitch, Dzen,
OK.ru, Weibo, Zhihu, Lemmy, Discord (web), Substack, Hacker News, Digg,
Snapchat web.

## 14. Security, privacy, permissions

- No backend, no telemetry, no accounts. Settings live in manager storage.
- Network requests: only image proxies for the post being captured (via
  `GM_xmlhttpRequest`) and the Telegram deep link navigation. Nothing is
  uploaded; the screenshot never leaves the machine except by the user's
  paste.
- The image proxy accepts only `http:`/`https:` URLs found in the clicked
  post's media or DOM images; it never fetches arbitrary page text or
  executes fetched content.
- Clipboard writes happen only from an explicit menu action.
- The script does not read cookies, tokens, passwords or page storage.
- Injected UI cannot be used to exfiltrate page data: it only renders labels
  and a button.
- Branding: official Telegram mark used as an affordance; "not affiliated
  with Telegram or the sites it runs on" stated in README, About and
  SECURITY. The settings surfaces may echo Telegram's palette, row and card
  layout, and the share tab may render a chat-style bubble clearly labelled
  as a preview. Fabricated messages, receipts, accounts or status bars are
  still out: every bubble either shows the user's own template output or is
  marked as sample text.
- Userscript metadata is minimal; `@connect *` is documented as a
  consequence of capturing arbitrary CDNs.

## 15. Testing

- `node --test` + `jsdom`, no network.
- Pure units: payload/template/trimming, share URL building, settings
  normalisation, adapter helpers, capture plan (scale/height clamp, hide
  list), clipboard feature detection (mocked).
- Adapter tests: one fixture per site/case in
  `test/fixtures/<site>/<case>.html`, asserting URL, author, text, media,
  mount point and capture node. Fixtures are sanitized, hand-reduced
  snapshots captured through the author's Orca browser session (§13); no live
  fetches in CI.
- UI tests: menu open/close, item availability, keyboard navigation, ARIA
  attributes, button mount idempotency in jsdom.
- Screenshot rasterisation itself is not unit-testable in Node; covered by a
  documented manual checklist per site/browser in `docs/DEVELOPMENT.md`
  (Chromium + Violentmonkey, Firefox + Tampermonkey, Edge + Tampermonkey;
  light/dark; link, screenshot, image, clipboard-failure path).
- Artifact test: `npm run ci` builds and `verify-artifacts` hashes the
  committed root artifacts against `dist/`.

## 16. Build, CI and release

- `vite.config.js`: `vite-plugin-monkey`, entry `src/main.js`, userscript
  metadata (localized name/description for 10 locales, `@match *://*/*`,
  excludes, grants, `@noframes`, `run-at document-idle`, update/download
  URLs to raw `main`), terser 2 passes, `target es2018`,
  `dist/socials-share-tg.user.js` + `.meta.js`.
- `scripts/copy-dist.mjs` copies both artifacts to the repo root;
  `scripts/lib/artifacts.mjs` lists them; `scripts/verify-artifacts.mjs`
  SHA-256 compares dist ↔ root. Root artifacts are committed, as in the
  reference.
- `package.json` scripts: `dev`, `build`, `test`, `verify:artifacts`, `ci`,
  `preview`; dev deps `vite`, `vite-plugin-monkey`, `terser`, `jsdom`;
  runtime dep `modern-screenshot`.
- `.github/workflows/ci.yml` mirrors the reference: Node from `.nvmrc`, npm
  cache, `npm ci`, `npm run ci`, artifact upload on every run.
- `.nvmrc` = 22; `.gitattributes` normalizes LF and marks `*.user.js` /
  `*.meta.js` as JavaScript.
- Release: bump `package.json` + CHANGELOG, `npm run ci`, commit the built
  root artifacts, tag `vX.Y.Z`. Version starts at `0.1.0`.

## 17. Documentation set

Mirrors the reference repo:

- `README.md` + 9 translations (`ru, de, es, fr, pt-BR, zh-CN, ja, ko, pl`),
  with screenshots in `docs/screenshots/`.
- `docs/ARCHITECTURE.md` — layers, adapter contract, lifecycle, extension
  points.
- `docs/DEVELOPMENT.md` — setup, local testing in managers, per-site manual
  QA, release steps.
- `DESIGN.md` — committed product/design document derived from this one.
- `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, `TODO.md`, `LICENSE`
  (MIT), `THIRD_PARTY_LICENSES`, `AGENTS.md` (concise agent guide).
- All docs in English; only locale values and localized metadata are
  non-English.

## 18. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Site markup churn breaks adapters | Fixtures, `SST-10xx` logs, diagnose command, adapter isolation, graceful "no adapter" bail |
| Rasterisation fidelity (fonts, shadows, CSS) | modern-screenshot, explicit background, image proxy, hide lists, placeholder media, manual QA matrix |
| Tainted canvas from cross-origin images | All images through GM proxy before capture; filter drops anything unfetchable |
| Clipboard image support varies | Feature detection, pending-promise ClipboardItem, preview-modal fallback |
| Popup blocking on async open | Synchronous blank-window open; custom scheme for desktop |
| Broad host match raises privacy questions | Immediate bail, documented permissions, no telemetry |
| Shadow DOM breaks queries | Shadow-aware helpers, click via `composedPath`, `shadow: true` adapters |
| Performance on heavy feeds | Scoped observers, debounce, idempotent mount, no global scan |
| Legal/brand concerns | Disclaimer, official mark as affordance, no automation, MIT license |
| Dependency upkeep | Single small MIT dependency; pinned; third-party licenses file |

## 19. Milestones

- **M0 — Scaffold.** Repo mirrors the reference: Vite + monkey plugin, artifact
  copy/verify, CI, lint-free build, `node --test` green, docs skeleton,
  `.gitignore` (including `docs/superpowers/`). Script boots and idles on
  unmatched hosts.
- **M1 — Core and shell.** settings/bus/logger/i18n, toast, menu component,
  button injection, lifecycle with a test adapter, generic adapter (off by
  default); copy link/text works on a fixture page.
- **M2 — Sharing.** Payload/template/trim, Telegram deep links, targets,
  toasts, error paths.
- **M3 — Screenshot.** Proxy cache, prepare, capture, clipboard, fallback
  modal, height/scale clamps, caption option.
- **M4 — Adapters, wave 1.** The 14 sites: markup captured through the
  author's Orca browser session, reduced into fixtures, selectors verified
  live, per-site QA notes, diagnose command.
- **M5 — Settings and polish.** Full panel with six tabs, backup/restore,
  localized metadata, 10 locales, README translations, screenshots,
  `0.1.0` release.

Acceptance for `0.1.0`: on each wave-1 site, a post shows the button; link,
text, screenshot and image actions work in Chromium/Violentmonkey and
Firefox/Tampermonkey (clipboard fallback where unsupported); `npm run ci` is
green; no UI or observers on unmatched hosts.

## 20. Decisions made here vs left to the builder

Decided by the author (conversation):

- Clipboard-only screenshot; no bot, no automatic send.
- After a screenshot is copied, Telegram is **not** opened automatically:
  a persistent toast offers an "Open Telegram" button. (Resolves the
  builder-check focus/popup conflict: the clipboard write always runs while
  the page still has focus, and the open button is its own gesture.)
- DOM rasterisation for screenshots; per-site adapters with opt-in generic.
- Live markup for adapters and fixtures comes from the author's signed-in
  browser through Orca browser tooling; public-page fixtures are the fallback
  for sites that cannot be opened signed-in.
- Menu action set, Telegram targets, settings surface, 10 locales,
  documentation model copied from `github-plus`.
- Broad `@match` with early host bail.
- Repo slug/artifact naming assumption: `socials-share-tg`, display name
  "Share to Telegram", CSS prefix `sst-`, key `sst_settings_v1`.

Resolved from the builder check (technical calls made here):

- A text-only Telegram share link is dropped; "Copy text" covers the case
  (§8.2).
- Video posters are regular image entries in `getMedia`; no new field (§9.3).
- Shadow-root styles are collected explicitly before capture; the bar for
  shadow-DOM sites is a styled, readable screenshot (§9.5).

Left to the builder:

- Exact selectors, mount points and capture nodes per site (verified live).
- Which first pass of fixtures covers each site.
- Menu/panel visual details within the tokens and behavior above.
- Error-copy wording beyond the specified toasts.
- The screenshot library's exact option names for the pinned version.
- Repo name if the GitHub repository is created under a different slug —
  change it in `core/constants.js` and `vite.config.js` only.

## 21. Open questions

None blocking. The builder check's five questions are closed: three above as
technical calls, two by the author (toast-button flow; Orca-sourced live
markup). Remaining low-risk assumption: the repository slug — if the GitHub
repository is created under a different slug, change it in
`core/constants.js` and `vite.config.js` only.
