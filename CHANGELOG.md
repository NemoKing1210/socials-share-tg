# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [0.1.2] — 2026-12-02

### Fixed

- **YouTube: the button now matches the action bar.** It mounts after the last button in the watch page's action row (`#top-level-buttons-computed`) instead of beside the row's outer `#actions` wrapper, so it joins the same flex row and lines up with Like/Share/More at every width. A YouTube-scoped rule sizes it to that row's 40×40 px round buttons with a 24 px glyph and an 8 px gap; other sites keep the 28×28 px button.
- **YouTube: late action rows are no longer skipped.** The watch page renders the post shell before its action bar, and the old `#top-row` fallback mounted the button outside the row. The adapter now returns no mount point until the action row exists, so the lifecycle retries and mounts it in the right place rather than sticking it to the shell.

## [0.1.1] — 2026-12-02

### Fixed

- The share button no longer disappears on sites that enforce Trusted Types. YouTube (and the other Google properties) reject `innerHTML` with a plain string, so building the button threw while setting its icon; the error was swallowed and no button appeared. Icons in the button, toasts, the share menu, the settings panel and the preview modal are now built as real SVG nodes with `createElementNS`, which the policy allows and which cannot inject markup.

## [0.1.0] — 2026-12-01

First release.

### Added

- Telegram share button next to post action controls on 14 sites: X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr and Medium, plus an opt-in generic adapter for other sites.
- Share menu with six actions: send link and text, send link only, send screenshot, send image, copy link, copy text; Settings and About entries below them.
- Telegram Web and desktop-app targets, with a blocked-popup fallback toast.
- Screenshot pipeline: post rasterisation with `modern-screenshot`, image proxying through the userscript manager, an explicit white capture background, scale and height clamps, optional source caption, and a shadow-DOM style collector for Reddit.
- Clipboard-first screenshot and image sharing: the PNG is written to the clipboard from the click gesture, and Telegram is opened only from a follow-up toast button.
- Preview modal fallback with Copy and Download when image clipboard writes are unavailable or denied.
- Draft-based settings panel with General, Sites, Sharing, Screenshot, Backup and About tabs; per-site switches, action switches, template and trim controls, import/export and reset.
- Ten locales (`en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl`) with localised userscript name and description metadata.
- Shadow-aware DOM helpers and a documented site adapter contract.
- `node --test` + jsdom test suite, fixture-based adapter tests, `npm run ci` artifact build and SHA-256 verification.
- Documentation set: README translations, architecture, development guide, contributing, security policy, third-party licenses, agent guide and the approved design document.

### Changed

- `@match` now enumerates the supported sites instead of matching `*://*/*`; the script no longer loads on unrelated hosts.
- The minified userscript carries a `/*!` MIT notice for the bundled `modern-screenshot`, inserted after minification immediately following the userscript metadata block by the build plugin (terser is configured with `comments: 'some'`).

### Security

- No backend, telemetry or account. Network access is limited to image fetches for the clicked post and Telegram deep-link navigation.
- `@match` lists the 14 supported sites plus Mastodon's `/@*` pages; no observers, styles or UI anywhere else, because the script does not load there.

### Known limitations

- Some adapters are verified against hand-reduced public markup, not live signed-in pages; the per-site verification list is in [TODO.md](TODO.md).
- Custom Medium publication domains are not supported.
- Safari userscript hosts are best-effort because image clipboard support varies.

[0.1.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.1.2
[0.1.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.1.1
[0.1.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.1.0
