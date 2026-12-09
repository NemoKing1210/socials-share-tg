# Share to Telegram

**English** · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

A userscript that adds a Telegram share button to posts on X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr and Medium. One click sends a link with preview text, copies the post text, or puts a PNG screenshot — or the post's own image — on the clipboard, ready to paste into any Telegram chat.

> **Status:** early (`0.1.0`). Selectors are checked against saved markup; live verification on some sites is still tracked in [TODO.md](TODO.md) before the first public release.

## Screenshots

Screenshots are planned for the first public release. The capture checklist lives in [docs/screenshots/README.md](docs/screenshots/README.md).

## Install

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) or [ScriptCat](https://scriptcat.org/). Greasemonkey is supported on a best-effort basis.
2. Open the install URL and confirm the installation in the manager:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. Open any supported site. A Telegram button appears beside each post's action controls; if it does not, use the manager's menu command for this script to open Settings.

Automatic updates use the script's `@updateURL` and `@downloadURL`, both pointing at the raw file on `main`.

### Manual install

1. Download [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js).
2. Open the userscript manager's dashboard and create a new script.
3. Replace the editor contents with the downloaded file, save, and enable the script.

## Supported sites

The script resolves one adapter per host. A site is handled only when its adapter recognises the page; unmatched hosts are left untouched.

| Site | Hosts | Notes |
|------|-------|-------|
| X (Twitter) | `x.com`, `twitter.com` | Posts are articles; quoted posts stay attached to the outer post |
| Reddit | `reddit.com` and subdomains | Current `shreddit-post` UI (open shadow roots) and old Reddit |
| VK | `vk.com`, `vk.ru` and subdomains | Desktop wall/feed posts and mobile markup |
| LinkedIn | `linkedin.com` and subdomains | Feed updates; "see more" truncation is captured as shown |
| Facebook | `facebook.com` and subdomains | `role="article"` posts; class names change often |
| Instagram | `instagram.com` and subdomains | Feed posts, permalinks and reels |
| YouTube | `youtube.com` and subdomains | Watch pages and feed cards |
| TikTok | `tiktok.com` and subdomains | Video pages and feed cards; the poster frame is the image |
| Threads | `threads.com`, `threads.net` | Posts as articles; nested replies are excluded |
| Bluesky | `bsky.app` | Feed items and post pages |
| Mastodon | any federated instance | Detected through its `/@username` pages and client shell or `generator` meta tag; no fixed host list |
| Pinterest | `pinterest.com` and subdomains | Pin cards |
| Habr | `habr.com` and subdomains | List snippets and the article page |
| Medium | `medium.com` and subdomains | `medium.com` only in 0.1.0; custom publication domains are not supported yet |
| Generic (opt-in) | any site | Heuristic fallback; off by default and may place the button in the wrong spot |

## What the menu does

Clicking the Telegram button opens a keyboard-navigable menu. Items that cannot apply to the current post are omitted, and any action can be turned off in Settings.

| # | Action | Available when | Result |
|---|--------|----------------|--------|
| 1 | Send link and text | Always | Opens Telegram with the post URL and a preview text built from the share template |
| 2 | Send link only | Always | Opens Telegram with the post URL |
| 3 | Send screenshot | Always | Captures the post as a PNG and writes it to the clipboard |
| 4 | Send image | The post has at least one image | Fetches the first image, converts it to PNG and writes it to the clipboard |
| 5 | Copy link | Always | Copies the post URL |
| 6 | Copy text | The post has text | Copies the post text, trimmed to the configured limit |

Settings and About the script are available below the actions. The four sending actions (Link and text, Link only, Screenshot and Image) also carry a small eye button on the right of their row that appears while the row is hovered or focused: its **Preview** tooltip and dialog show exactly what will be sent — the Telegram message bubble and link card, or the captured picture — without sending or copying anything.

Each action row also shows a digit 1–9; pressing that digit while the menu is open runs the action immediately. A keyboard shortcut can open the same menu for the post nearest the middle of the screen (off by default, `Ctrl+S`, changeable in Settings → General): the rest of the page dims while that post stays bright, and the menu opens beside it (centered on a page with a single post).

### What "Send screenshot" means

The post is rasterised locally in your browser with [`modern-screenshot`](https://github.com/qq15725/modern-screenshot). All images used by the capture are fetched through the userscript manager's request API so the canvas is not tainted. Nothing is uploaded anywhere.

The screenshot is copied to the clipboard; Telegram is **not** opened automatically. A toast afterwards offers an **Open Telegram** button, and you paste the image into the chat yourself. If the browser cannot write images to the clipboard (unsupported manager, insecure page or a denied permission), a preview dialog opens with **Copy** and **Download** buttons instead.

## Settings

Settings are stored by the userscript manager under `sst_settings_v1` with a `localStorage` fallback. Open the dock from the manager's script menu command, or from the **Settings** / **About the script** items in the share menu. The dock opens on the right and pushes the page aside, so the page stays usable while you compare settings with it; drag its left edge to resize it (720 px by default, 380–1200 px), and it follows the interface theme chosen in Settings: Auto (the default) follows your device system, while Light and Dark pin it. Tabs are grouped under Main, Publishing and System headers, each page opens with a short description, and the Sharing tab previews the message that will be sent to Telegram and lets you hide or reorder every item of the share menu (arrow buttons or drag). The dock edits a draft; only **Save** writes changes and closes it, while **Cancel**, the close button or Escape discard the draft. The Sites tab links each site to its home page, so you can open it in a new tab without leaving the dock.

| Key | Default | Notes |
|-----|---------|-------|
| `language` | `auto` | `auto` or one of `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` |
| `theme` | `auto` | `auto` follows the operating system; `light` and `dark` pin the interface theme |
| `enabled` | `true` | Master switch for the whole script |
| `logging.enabled` | `false` | Diagnostic log (`SST-####` codes); off by default |
| `toasts.enabled` | `true` | Show short notifications after an action |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` or `top-left` |
| `toasts.duration` | `4000` | Milliseconds; `0` keeps the toast until dismissed (max 120000) |
| `button.style` | `brand` | `brand` (Telegram blue), `mono` (follows the site text colour) or `custom` (your colour) |
| `button.customColor` | `#229ED9` | Hex colour used by the `custom` style |
| `button.showTooltip` | `true` | Tooltip on hover and focus |
| `panel.width` | `720` | Chosen dock width in CSS pixels (380–1200); the rendered width is capped at 65% of the window |
| `hotkey.enabled` | `false` | Open the share menu with a keyboard shortcut |
| `hotkey.combo` | `ctrl+s` | The recorded combination; must include Ctrl, Alt or Meta |
| `share.target` | `web` | `web` opens Telegram Web; `desktop` opens the Telegram desktop app |
| `share.textTemplate` | `{text}` | Tokens: `{text}`, `{title}`, `{author}`, `{handle}`, `{site}`; max 500 characters |
| `share.textTrim` | `1000` | Post text limit in characters (0–2000) |
| `share.actions.linkText` | `true` | Show "Send link and text" in the menu |
| `share.actions.linkOnly` | `true` | Show "Send link only" in the menu |
| `share.actions.screenshot` | `true` | Show "Send screenshot" in the menu |
| `share.actions.image` | `true` | Show "Send image" in the menu |
| `share.actions.copyLink` | `true` | Show "Copy link" in the menu |
| `share.actions.copyText` | `true` | Show "Copy text" in the menu |
| `share.actions.settings` | `true` | Show "Settings" in the menu |
| `share.actions.about` | `true` | Show "About the script" in the menu |
| `share.showHints` | `true` | Show short descriptions under the menu items |
| `share.actionOrder` | all eight ids with one separator | Order of the menu entries, dividers included; a `separator` entry is a divider you can add, move or delete, and unknown ids are dropped while missing actions are appended |
| `share.itemOptions` | `{}` | Per-entry overrides keyed by an action or divider id: `{ title, hint, showHint }`. A missing key means the built-in label and description; dividers accept a title only, and unknown keys are dropped |
| `screenshot.scale` | `2` | Pixel density: `1` or `2`; the output width is capped at 2160 px |
| `screenshot.maxHeight` | `4000` | Maximum captured height in pixels (500–8000); taller posts are scaled down to fit |
| `screenshot.waitForImagesMs` | `3000` | Wait for post images before capture in milliseconds (0–10000) |
| `screenshot.sourceCaption` | `false` | Draw the site name and post URL below the screenshot |
| `screenshot.hideSiteChrome` | `true` | Hide navigation, sidebars and other page chrome during capture |
| `sites.twitter` … `sites.medium` | `true` | One switch per site adapter |
| `sites.generic` | `false` | Enable the heuristic fallback inside the sites the script runs on |

The Backup tab exports the same record as JSON, imports a previously saved file (unknown values fall back to defaults) and resets everything after a confirmation.

## Privacy and permissions

- **No backend, no telemetry, no account.** The script has no server and does not collect analytics, identifiers or browsing history.
- **Settings stay local.** They are kept in the userscript manager's storage (`GM_getValue` / `GM_setValue`) with a `localStorage` fallback. Nothing is synced by the script.
- **Network access is limited to images.** The only requests are image fetches for the post being captured, made with `GM_xmlhttpRequest`, plus the navigation to a Telegram deep link. Fetched images are converted to data URLs in memory and never uploaded.
- **`@connect *` is required because post images come from arbitrary CDNs.** The proxy accepts only absolute `http:`/`https:` image URLs discovered in the clicked post. It never reads page text, cookies, tokens, passwords or site storage, and it never executes fetched content.
- **Clipboard writes happen only from an explicit menu action.** The script does not read the clipboard.
- **`@match` lists the supported sites.** The script runs only on the 14 sites it has adapters for, plus Mastodon (federated, so it is matched by its `/@username` pages and recognised by its client shell or `meta[name="generator"]` tag). A host outside that list never loads the script. `telegram.org`, `web.telegram.org` and the script's own raw-file URL are excluded.
- **Injected UI only renders labels and a button.** It cannot be used to read or exfiltrate page data.

See [SECURITY.md](SECURITY.md) for the full data-handling statement and the vulnerability-reporting process.

## Disclaimer

This is an independent project. It is **not affiliated with Telegram** or with any of the sites it supports. It does not send messages automatically: links are opened in Telegram and images are placed on the clipboard for you to paste. Telegram and the site names are trademarks of their respective owners.

## Development

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for prerequisites, local testing in userscript managers, the per-site QA matrix and release steps. Architecture and the adapter contract are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); contribution rules are in [CONTRIBUTING.md](CONTRIBUTING.md); the product design is in [DESIGN.md](DESIGN.md).

```bash
npm ci
npm test
npm run ci
```

Requirements: Node.js 22 or newer.

## License

MIT — see [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
