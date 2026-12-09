# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.13.2] — 2026-12-09

### Changed

- **The blur around the active post is stronger.** The backdrop blur that isolates the post rises from 2 px to 6 px, so the surrounding page recedes further while the post itself stays crisp inside the cut-out.

## [0.13.1] — 2026-12-09

### Changed

- **The active-post highlight dims and blurs the page more.** The scrim around the post is darker and now adds a slight 2 px backdrop blur, so the selected post stands out more clearly. The cut-out keeps the post itself bright and crisp.

## [0.13.0] — 2026-12-09

### Added

- **A theme setting for the script's own interface.** Settings → General now offers Auto, Light and Dark. Auto is the default and follows the operating system's light/dark preference — not the host site's theme — so the dock, share menu, toasts, preview dialogs and confirmation dialog stay consistent across sites. Light and Dark pin the interface regardless of the system, and changing the value previews it on the open dock before Save. The setting is translated into all ten languages.

## [0.12.4] — 2026-12-09

### Changed

- **The preview eye now sits before the number keycap in a menu row.** The two controls keep their shared trailing slot, but the eye comes first so the digit stays on the far right edge and the keycaps line up down the menu.

## [0.12.3] — 2026-12-09

### Changed

- **The active post is marked by the scrim alone.** The accent outline and its glow are gone: dimming the rest of the page already isolates the post, and the outline competed with the site's own controls. The scrim keeps its padded cut-out, still ignores the pointer and still disappears with the menu. The post's markup is no longer touched at all — no class is stamped on it and nothing is injected into shadow roots.

## [0.12.2] — 2026-12-09

### Changed

- **The active post is isolated by dimming the rest of the page.** Pressing the shortcut now lays a fixed, pointer-transparent scrim over the viewport with a padded cut-out around the highlighted post, so the post stays bright while everything else recedes. The cut-out also keeps the accent ring clear of the dimmed area, the scrim fades in unless reduced motion is preferred, and it disappears together with the ring when the menu closes, the page navigates or an action starts — so a screenshot never captures it.

## [0.12.1] — 2026-12-09

### Fixed

- **The keyboard shortcut opens the menu next to the active post instead of the middle of the window.** In a feed the post can sit anywhere on screen, so a centered popover appeared far from the post it acted on. The menu now docks beside the highlighted post — to its right when there is room, otherwise to its left, and below it when the post spans the viewport — following the post's top and staying inside the window. A page holding a single post still gets the centered menu, and the post is not turned into a menu button (`aria-expanded` is only set on the share button).

## [0.12.0] — 2026-12-09

### Added

- **Number-key quick actions in the share menu.** Every action row now shows a small keycap 1–9 and carries `aria-keyshortcuts`; pressing the digit while the menu is open runs that action immediately. Dividers are not numbered, and modified digits (Ctrl+1 and friends) are left to the browser.
- **A keyboard shortcut that opens the menu for the post in the middle of the screen.** Off by default and bound to Ctrl+S until changed in Settings → General. On a supported page the script picks the post whose visible area covers the viewport centre (nearest by centre otherwise), rings it with a brand outline that pulses once, and opens the same share menu centered in the window. The shortcut never fires while typing in an input, textarea, select or contenteditable field, while one of the script's own docks or dialogs is open, or when no post is in view — so Ctrl+S still saves the page elsewhere. The combo is recorded by pressing the keys, must include Ctrl, Alt or Meta, and can be reset to the default. The feature is translated into all ten languages.

## [0.11.0] — 2026-12-09

### Added

- **Send straight from the preview dialog.** The "what will be sent" dialog shown by the eye button now ends with a primary **Send** button, so a preview no longer has to be closed and the menu reopened to act on it. Clicking Send dismisses the dialog and runs the same action as the menu row: the link actions open Telegram with the previewed URL and text, and the screenshot and image actions capture and copy the previewed picture exactly as their rows do. **Done** becomes the secondary button beside it, the new label is translated into all ten languages, and the Send button takes part in the dialog's focus trap. The preview itself still sends and copies nothing until Send is clicked.

## [0.10.0] — 2026-12-09

### Added

- **Settings search now covers every tab, not only the page on screen.** Typing a query turns the dock body into a cross-tab result list: each tab with a match keeps its icon, name and a live match count, and only the matching rows are shown under it. Results are the real settings rows, so a match can be changed in place, and every match is highlighted. The search also finds a tab by its name or description — searching "Screenshot" returns the whole tab — and a card by its heading, which keeps the card's rows together. The rail steps aside while searching so the results use the full width; clearing the query, pressing Escape or picking a tab returns to the normal page. Match counts and the empty state are translated in all ten languages.

## [0.9.4] — 2026-12-09

### Fixed

- **The share button appears after in-app navigation on every site.** Opening a YouTube video from the home page could leave the watch page without a button: the host replaces the feed root while the route changes, so the observer attached to the old container was left watching a detached tree, and the settle loop only retried when no container existed at all. The lifecycle now keeps a child-list observer on every ancestor of a container so a replaced feed root is noticed, retries whenever a post still has no button (including the late YouTube action bar) with a growing 200 ms → 1.5 s window, and resets that budget whenever a pass makes progress. It also listens for `yt-navigate-finish` and the other framework navigation events, the Navigation API, and — only while an adapter is active — a 700 ms address poll, so a route change that exposes none of them is still caught.
- **Container observers survive a pass.** They are kept across settings saves and navigation instead of being torn down and rebuilt on every apply, and one shared 100 ms timer coalesces every mutation batch into a single `syncPosts()`, so a busy feed costs one pass rather than one per container.

### Changed

- **Less work on every page.** Container lookup and the twelve light-DOM adapters now skip the shadow-root `querySelectorAll('*')` sweep on every query (Reddit, whose action bar lives in a shadow root, keeps it). Restyling and removal walk the buttons the script tracks instead of scanning the document, and a second mount on the same post is a map lookup rather than a post scan. On a large timeline this removes the biggest per-mutation cost; no behaviour changes on an unmatched or disabled host.

## [0.9.3] — 2026-12-09

### Changed

- **Notifications now match the settings rail and the share menu.** A toast is a compact Telegram-palette card with the same 12 px radius, 14 px type and 8 px control pills as the rest of the injected UI. Each type gets a tinted icon chip in its accent colour (blue, green, amber or red), the title and optional message sit on a shared text column, actions render as proper settings-style buttons instead of bare text, and the close control is the menu's 26 px circle with a crisp glyph and a translated accessible name. The countdown is a hairline in the type colour that pauses on hover, top-anchored stacks slide in from above, and the whole card follows the host page's light or dark theme.
- **Toast copy is shorter in all ten languages.** Every notification title is a single short line — "Sharing blocked", "Capture failed", "Image 1/2 copied", "Image copied" for a single image — and the long "Open Telegram to finish sending" button became a compact "Open Telegram" action with a paper-plane glyph. The copy and retry buttons carry their menu glyphs too, and the action pills are smaller (28 px, 12.5 px type) with soft filled secondary and destructive tones.

## [0.9.2] — 2026-12-09

### Fixed

- **Screenshots capture the post, not the whole page.** The pipeline defined `getCaptureNode` as part of the adapter contract but never called it, so every capture rasterised the raw post element. On a YouTube watch page that is the entire `ytd-watch-flexy` — player, "Up next" sidebar and comments — with dozens of thumbnails to fetch, which ran past the 8 s capture timeout and showed "Could not prepare the image" for both **Send screenshot** and its preview. Copy, preview and retry now all rasterise `getCaptureNode(post)`, and the YouTube adapter points it at the video card (`ytd-watch-metadata`) instead of the primary column, so the sidebar and comments never enter the picture. Missing, throwing or detached results still fall back to the post, so every other site behaves exactly as before.

## [0.9.1] — 2026-12-08

### Changed

- **The preview eye appears only while its row is active.** It is hidden until the row is hovered or focused, and disappears again when the pointer or focus moves away, so an idle menu stays as quiet as before. The eye keeps its reserved 26 px slot, so showing it never shifts the label or the hint, and on touch screens (where there is no hover) it stays visible.

## [0.9.0] — 2026-12-08

### Added

- **Preview what a menu action will send.** The sending actions — Link and text, Link only, Screenshot and Image — now carry a small eye button on the right of their row. The eye is shown only while its row is active: hovering it or moving focus to it reveals the button, and moving away hides it again, so the menu stays quiet. Its tooltip and accessible name say "Preview", and clicking it opens a dialog with exactly what Telegram will receive: the rendered message bubble and the link-preview card for the link actions, and the captured screenshot or first post image for the media actions. The picture is prepared in the background and the dialog shows a spinner until it is ready; a capture that fails is explained in place instead of closing the dialog. Nothing is sent, copied or navigated to from the preview. The menu closes first so the dialog has the screen to itself, keyboard users reach the eye with ArrowRight and return with ArrowLeft (Enter opens it), Escape, the close button, Done or a click on the overlay dismiss it, and navigation closes it like every other overlay. The dialog uses the settings rail's Telegram palette in both light and dark host themes.
- **The link and image previews read the exact settings that will be used.** The message bubble is the templated, trimmed text the action itself would send, the card carries the post URL, site name and title, and a per-item title you set in the Sharing tab also names the dialog.

## [0.8.0] — 2026-12-08

### Added

- **The Sites tab links to each site.** Every site row now carries a small link beside its switch that opens the site's home page in a new tab, so you can visit it without leaving the open dock or losing the unsaved draft. The link has an accessible name ("Open Reddit" and the like, translated into all ten locales), sits outside the row label so it never toggles the switch, and is left off the generic fallback because there is no site behind it.

## [0.7.0] — 2026-12-08

### Fixed

- **The colour row appears as soon as Custom is picked.** It used to stay collapsed until the panel was reopened, because the settings search had left `hidden` set on the row while it was conditionally hidden. Visibility is now driven by its own attribute and re-evaluated against the current search query, so picking Custom shows the colour control immediately and a search still filters it like any other row.

### Added

- **A live sample of the button in the General tab.** The button-style row now shows the actual share button next to the picker, so the chosen style and colour are visible before saving. The sample is inert and stays out of the button removal and restyle sweeps, so saving while the dock is open does not touch it.

## [0.6.0] — 2026-12-08

### Added

- **A third button style: your own colour.** Alongside Brand (Telegram blue) and Monochrome, the General tab now offers Custom. Picking it reveals a colour row with a native swatch and a hex field that stay in sync, so you can pick a colour visually or paste `#RRGGBB` (the short `#RGB` form is expanded; a half-typed or invalid value is ignored instead of being saved). The setting lives in `button.customColor` and falls back to `#229ED9`, so an old backup or a hand-edited record still loads. The plane's colour is chosen automatically for contrast, switching to near-black on pale colours, and hover darkens the whole circle rather than only the ring. The colour row only exists while Custom is selected, and changing the style or the colour repaints every mounted button immediately without moving it in the site's action bar. The rule also covers the shadow-root button used on Reddit.

## [0.5.1] — 2026-12-08

### Fixed

- **The share button shows one circle instead of two.** The brand mark bakes a blue disc into its SVG, and the button painted its own circle behind it. The disc sat slightly inside the button, so the two did not line up: on a light page it read as a pale ring, and on hover the outer circle darkened while the inner disc kept the old colour. The SVG disc is now dropped and the button's own circle is the only one, so the whole button follows the hover colour. The shadow-root stylesheet used inside Reddit gets the same rule.

## [0.5.0] — 2026-12-08

### Added

- **Every share-menu entry now has its own options.** A chevron on each row of the menu-actions card expands a details panel: rename the item, replace its built-in description with your own, and switch that one item's description off, while every other entry keeps its hint. The new per-entry settings live in `share.itemOptions`, keyed by item id. The per-item switch is only offered when the item actually has a description (built-in for Screenshot and Image, or one you typed), so it never shows a dead control. The global "Show descriptions" switch still turns every hint off at once.
- **Dividers can carry a title.** Type one in a separator's details panel and the share menu prints it above the rule as a menu group label; leave it empty and the divider stays a plain line. Each added divider now gets its own id (`separator-1`, `separator-2`, …) so titles never collide, and deleting a divider drops its options with it.

### Changed

- **The menu-actions card reflects overrides at a glance.** A renamed entry shows its custom title in the card, tinted with the accent colour, without opening the panel, and an entry you never touched leaves no empty record in the draft.

## [0.4.2] — 2026-12-08

### Fixed

- **Dragging a menu item no longer gets stuck or jumps.** A lost `pointerup` (released outside the window) left the row glued to the cursor; a move event with no button pressed now ends the drag. Closing the dock or switching pages mid-drag released the pointer listeners and the shared flag, so Escape kept working; teardown now cancels the active drag explicitly. The order the card shows and the draft it saves can no longer drift apart: every move, removal and add rebuilds `share.actionOrder` from the rows on screen. A sub-four-pixel tremor no longer reorders the list, and Escape now restores the order the drag started from instead of just dropping the row.
- **Accessibility and focus in the menu-actions card.** Focus stays inside the card after moving a row or removing a divider (an arrow that becomes disabled hands focus to the opposite arrow, then to the grip); the card is a proper `list` containing only `listitem` rows with the add control outside it; completed moves are announced through a polite live region. The add-separator control disables at the 64-entry limit.
- **Clearer control names.** The remove-separator button is now named "Remove separator" instead of "Remove. Separator" in all ten locales, and completed moves are announced as "item moved to position N of M" so a dragged or arrowed row reports where it landed.
- **Edge auto-scroll now keeps scrolling.** Scrolling runs on an animation frame while the pointer rests at an edge and accelerates the deeper it pushes, instead of stepping once per pointer event at a fixed speed.

## [0.4.1] — 2026-12-08

### Fixed

- **A menu item can be dragged down again.** The hit test compared the pointer with every row, including the row being dragged; because that row is lifted under the cursor it always matched itself and the move was skipped, so dragging only worked upwards. The dragged row is now excluded from the hit test and the grab offset is measured at pointerdown, so the row follows the pointer from the first movement instead of lagging one event behind. Slot measurements also use `offsetTop`, so the lift and the reorder animation no longer read each other's transforms.

## [0.4.0] — 2026-12-08

### Changed

- **Dragging a menu item now feels like dragging.** The row lifts off the card, follows the pointer, gets a brand outline and a shadow, and the rows it passes slide into place with a short eased animation instead of jumping. The list auto-scrolls when the pointer nears an edge, and on release the row settles into its slot. The held grip shows an active state, the handle reports `aria-grabbed`, and everything collapses to an instant move under `prefers-reduced-motion`.

## [0.3.0] — 2026-12-08

### Added

- **Separators in the share menu are yours to place.** The menu-actions card on the Sharing tab now lists every divider as its own row, with a grip, up/down arrows and a remove button, and an **Add a separator** button inserts a new one above the last item. Divider rows can be dragged and reordered like actions, and the order is stored as `separator` entries in `share.actionOrder` (they may repeat; a deleted divider stays deleted). The menu itself collapses a leading, trailing or doubled divider and skips one whose neighbours are all hidden.

## [0.2.2] — 2026-12-08

### Added

- **Menu descriptions can be turned off.** The Sharing tab gained a "Show descriptions" switch under the menu-actions card header; it stores `share.showHints` and, when off, the share menu renders its items as single-line rows with no hint text. The setting is normalised like every other one.

### Fixed

- **Single-line share-menu items are vertically centred.** A row without a description was top-aligned, leaving its label and icon riding high in the 40 px pill; those rows are now centred, while a row with a description still stacks the label over the hint.

## [0.2.1] — 2026-12-08

### Changed

- **The share menu looks like the settings rail.** The popover now takes the same Telegram palette as the dock and confirm dialog (light and dark, following the host site), a 12 px card radius, 14 px rows with 8 px hover pills, 18 px icons, muted 12.5 px hints and hairline separators, so the button menu and the settings panel read as one UI.

## [0.2.0] — 2026-12-08

### Added

- **Configurable share-menu items.** Every entry in the share menu, including Settings and About, can be hidden and reordered on the Sharing tab. Each row has a grip handle for pointer dragging and up/down arrow buttons for keyboard use; the order is stored as `share.actionOrder` and the visibility switches stay in `share.actions`. Settings and About keep their separator wherever an action sits above them. When every item is hidden the menu does not open and a toast explains how to reach the settings.
- **Resizable settings dock.** The rail's left edge is an 8 px separator: drag it, or use the arrow keys, Home/End or Enter on it, to set a width between 380 and 1200 px. The default is 720 px, the width is stored in settings (`panel.width`) and a double-click or Enter on a focused separator restores the default. Below 900 px the rail fills the window and the separator is hidden.
- **Telegram-style settings surfaces.** The dock and confirm dialog now use a Telegram palette scoped to them, with grouped navigation under Main, Publishing and System headers, a page title and description on every tab, card sections with caps titles and explanatory hints, and a chat preview on the Sharing tab that shows the rendered message in Telegram bubbles.
- **A written About the script page.** Renamed from "About" in every locale and rebuilt: a hero with the script name, tagline and version badge, the author, project rows for the source, bug reports and the security policy, the license and the bundled library, and the non-affiliation notice.
- **Site favicons in the Sites settings page.** Every supported site row now leads with that site's icon, and the generic fallback row gets a neutral globe glyph. The 14 icons are 32×32 PNGs embedded in the bundle as data URIs (`src/assets/sites/`, generated into `tabIcons.js` by `npm run icons`), so drawing the settings page never requests a host URL.

### Changed

- **The settings panel is now a docked side rail.** It opens on the right edge and pushes the page aside by its own width instead of covering it with a modal scrim, so a change can be previewed against the live page. The page stays scrollable and interactive: no scroll lock and no focus trap. The rail has a close button, a full-width search, a tab rail and a Save/Cancel/Reset footer; it fills the window below 760 px, and right-hand toasts step aside while it is open. The rendered width is capped at 65% of the window, so a narrow window still leaves the page visible.
- **Section headers line up with their rows.** The caps title and its description above a card were inset by 4 px while the rows were inset by 16 px; they now share the row inset, and a nested card's header no longer adds a doubled gap.
- **One palette, following the site.** The settings dock, confirm dialog, toasts and screenshot preview now take the host page's light or dark theme, like the share menu, instead of staying white on dark sites. Tokens gained explicit `surface-raised` and `surface-sunken` levels, so the header, tab rail, body, footer, fields and buttons no longer pick four different backgrounds, and every settings colour comes from a token.

### Fixed

- **Settings shows a cog, not a sun.** The shared `settings` glyph was a circle with eight radial rays, so the General tab and the share menu's Settings item looked like a brightness control. It is now a closed toothed ring around a hub.
- **The monochrome share button is one clean glyph.** It no longer draws a one-pixel `currentColor` ring around a desaturated brand disc — a grey circle inside a ring that read as a broken control. It now shows only the Telegram paper plane in the host's text colour, with a subtle hover disc, in both the page and the shadow-root (Reddit) copy of its stylesheet.
- **The share button is back on redesigned sites.** X/Twitter, LinkedIn, Instagram, Threads and Bluesky replaced the markup the adapters were written against. Each adapter now reads the current feed and permalink DOM: X posts without `data-testid`, LinkedIn `[role="listitem"]` feed cards, Threads `[data-pressable-container]` cards, Instagram's current caption and action markup, and Bluesky's `div[role="link"]` feed items. Verified live on `x.com/home`, `linkedin.com/feed`, `instagram.com`, `threads.com` and `bsky.app` (for example 8/8, 5/5, 3/3 and 20/20 posts).
- **Mastodon works on the current client.** The React client no longer ships the `generator` meta tag and renders statuses after `document_idle`, so the adapter never matched. It now recognises the `<div id="mastodon">` client shell and mounts the button after the last control of the status action row, inside it. Verified live on a status permalink (3/3 posts).
- **Reddit buttons survive open shadow roots.** A button mounted inside `shreddit-post`'s shadow root was detached immediately because containment checks stopped at the boundary; the adapter also could not see the button for its idempotence check. Containment now walks the shadow-host chain and the mount checks use the shadow-aware query. Each shadow root also gets its own copy of the button stylesheet. Verified live on the home feed (28/28 posts).
- **Per-site button sizing.** Each host's action icons have their own size, so the 28 px default looked undersized: X is now 34 px, Instagram 26 px, Threads/LinkedIn/Reddit/Bluesky/Mastodon/Facebook 32 px, TikTok 36 px, Pinterest 34 px, VK and Medium 30 px, and YouTube keeps its 40 px row size.
- **VK `vk.ru`.** VK redirects to `vk.ru`; the host list and `@match` now include it.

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

[0.13.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.13.2
[0.13.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.13.1
[0.13.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.13.0
[0.12.4]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.12.4
[0.12.3]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.12.3
[0.12.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.12.2
[0.12.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.12.1
[0.12.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.12.0
[0.11.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.11.0
[0.10.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.10.0
[0.9.4]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.9.4
[0.9.3]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.9.3
[0.9.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.9.2
[0.9.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.9.1
[0.9.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.9.0
[0.8.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.8.0
[0.7.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.7.0
[0.6.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.6.0
[0.5.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.5.1
[0.5.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.5.0
[0.4.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.4.2
[0.4.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.4.1
[0.4.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.4.0
[0.3.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.3.0
[0.2.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.2.2
[0.2.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.2.1
[0.2.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.2.0
[0.1.2]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.1.2
[0.1.1]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.1.1
[0.1.0]: https://github.com/NemoKing1210/socials-share-tg/releases/tag/v0.1.0
