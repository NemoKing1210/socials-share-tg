# TODO

Open follow-ups for Share to Telegram. Completed implementation tasks are not listed here; this file tracks verification and work that is still outstanding.

> **Hand-built fixtures are not verification.** Every fixture under `test/fixtures/` is a hand-reduced snapshot of public markup. A live-markup review once showed that invented fixture classes can hide total breakage: the Habr adapter's article pages were undiscoverable and its mount point never resolved until the markers were added. Passing adapter tests against a hand-built fixture proves the adapter logic, not that the selectors match the real site. Each adapter needs a live marker pass before release.

## Release blockers

- [ ] **Four documentation screenshots** — menu over a post, settings panel, toast after copy, and dark theme — captured with the built script on one supported site at 1440 px width. Requirements and capture steps: [docs/screenshots/README.md](docs/screenshots/README.md). Do not fabricate or mock them.
- [ ] **Live marker verification** complete for every adapter listed below, with fixtures rebuilt from the verified markup where the live page disagrees.
- [ ] **Habr live marker confirmation** — the adapter now uses `article.tm-article-presenter__content` (article root), `.article-formatted-body` (body) and `.tm-articles-list__item-footer` (feed action row), but these have not been confirmed on the live page. The low-confidence fallbacks `.tm-article-snippet__media`, `.tm-article-snippet__image` and `.article-controls` remain unverified. Confirm the markers and rebuild the fixtures from the verified markup where it disagrees.

## Verified fixes

- [x] **Trusted Types (YouTube, Google properties).** The share button used to be created and then throw while setting its SVG icon through `innerHTML`; the error was swallowed, so YouTube showed no button at all. Icons are now built with `createElementNS` and `test/trustedTypes.test.js` runs the real UI builders against a window that enforces the policy. Verified on a live `youtube.com/watch` page.
- [x] **YouTube action-row placement and size.** The button used to mount beside the `#actions` wrapper, outside the row of 40 px action buttons and half a row higher, and at 28×28 it looked undersized next to Like/Share/More. It now mounts after the last button of `#top-level-buttons-computed` and a YouTube-scoped CSS rule sizes it to 40×40 with a 24 px glyph. Verified on a live `youtube.com/watch` page at 800–1440 px: the button is the row's last child and its top edge matches the row at every width, including when the action bar renders after the page shell.

## Live marker verification

Confirm each item against the real signed-in page, not against a fixture. A button-presence pass was run on 2026-12-07 with the built 0.1.2 script (Chromium + ScriptCat) and is recorded below. The table is the at-a-glance row per site; the detail bullets below it carry the full checklist.

| Site | At a glance |
|------|-------------|
| X (Twitter) | Live: 8/8 posts on the signed-in timeline, 34 px. Current markup has no `data-testid`; permalink and quote pages still to check. |
| Reddit | Live: 28/28 feed posts, 32 px, shadow styles injected. Capture and old Reddit still to check. |
| VK | `vk.ru` added to the hosts; this pass only reached the logged-out landing page. |
| LinkedIn | Live: 1/1 feed update, 32 px, current `[role="listitem"]` cards. Multi-post feeds, permalinks and legacy markup to check. |
| Facebook | Live: 1/1 post, 32 px. Highest churn risk. |
| Instagram | Live: 3/3 feed posts, 26 px. Permalinks and reels to check. |
| Threads | Live: 5/5 pressable feed cards, 32 px, mounted after the native share control. Permalink to check. |
| YouTube | Watch page live-verified: 1/1, 40 px inside the action row. Feed cards and Shorts still to check. |
| TikTok | Not verified: the session hit the login wall and no `/video/` page was reachable. |
| Pinterest | Not verified: `pinterest.com` returned HTTP 403 from this network. |
| Medium | Article page live-verified: 1/1, 30 px. Paywall hide list still to check. |
| Bluesky | Live: 20/20 feed items, 32 px; the root is `div[role="link"]`, not an anchor. |
| Mastodon | Status permalink live-verified: 3/3, 32 px inside `._comp_status__actions`; the client boot shell is now recognised. Timelines are not matched. |
| Habr | Feed live-verified: 20/20, 28 px. Article-page markers still to confirm. |
| Generic (opt-in) | Media thresholds and mount fallbacks remain unverified. |

### X (Twitter)

- [x] **Timeline** (`https://x.com/home`): 8/8 posts, button 34 px, in the native action group. The current markup has no `data-testid`; the adapter identifies posts by `article` plus text/share/group, reads own status links (preferring the one wrapping `<time>`), excludes `/analytics`, and anchors on `[data-engagement-action="share"]`.
- [ ] **Permalink and quote** (`https://x.com/<user>/status/<id>`): confirm the own status link is the outer one, the quoted card does not expose a second share anchor, and `findPosts` keeps only the outer article.
- [ ] **Show-more link:** confirm the live show-more element and its relationship to the post text; the current `hideDuringCapture` entry is a hypothesis.

### Reddit

- [x] **Feed** (`https://www.reddit.com/`): 28/28 posts, 32 px, and each open shadow root carries `style[data-sst-button]`. Containment and idempotence checks now cross the shadow boundary.
- [ ] Confirm a `shreddit-post` capture (`getCaptureNode`) is styled once shadow styles are collected. If the capture path cannot style it, fall back to a reduced light-DOM text-plus-thumbnail card and record that limitation here.
- [ ] Old Reddit placement and the permalink view still need a live pass.

### VK

- [x] Added `vk.ru` to the hosts and `@match`; VK redirects there.
- [ ] The session only reached the logged-out landing page. Verify against live VK: `.wall_item, [data-post-id]` post discovery (the modern desktop feed uses `.feed_row > .post[data-post-id]`), the `a.author` / `.post_author a` author order, `.wall_post_text` / `.wall_text` with the "Показать полностью"/"Show more" markers, the `.like_btns` mount, and the `.post_ad_mark` ad label.

### Threads

- [x] **Feed** (`https://www.threads.com/`): 5/5 pressable cards, 32 px, mounted after the native share control. Reply cards are independent feed items; `followsSiblingPost` now applies only to legacy `article` markup.
- [ ] **Permalink:** verify the page-URL pin keeps the root card and drops reply cards.

### LinkedIn

- [x] **Feed** (`https://www.linkedin.com/feed/`): 1/1 detected update, 32 px. Current cards are `[role="listitem"]` with `[data-testid="expandable-text-box"]`, a native share control and `licdn.com/dms/image` media.
- [ ] Multi-post feeds, permalinks and the legacy `[data-urn*="urn:li:activity"]` roots still need the live pass.

### Facebook

- [x] **Presence:** 1/1 post with a 32 px button on the home feed.
- [ ] `[role="article"]` discovery, `[data-ad-preview="message"]`, the `/posts/` and `story_fbid` permalinks and the share-button parent remain the highest churn risk.

### Instagram

- [x] **Feed** (`https://www.instagram.com/`): 3/3 posts, 26 px. Caption and action markup are read from the current DOM; chrome images such as profile photos are excluded.
- [ ] Permalinks and reels still need the live pass.

### Mastodon

- [x] **Status permalink** (`https://mastodon.social/@user/<id>`): 3/3 statuses, 32 px, button inside `._comp_status__actions` after the last control. The current React client has no `generator` meta and renders after `document_idle`; `match` now also recognises the `<div id="mastodon">` boot shell. Text, author, URL and media read correctly.
- [ ] Confirm on a second instance and on older server-rendered markup. Timelines (`/home`, `/explore`) and remote-status redirects are not matched by `@match *://*/@*` — a known limitation of federated matching.

### Other adapters

- [x] **Medium** (`medium.com` article): 1/1 button, 30 px. Homepage cards are not articles by design.
- [ ] Medium: paywall hide list and the read-time mount still need the live pass.
- [x] **Habr** (`habr.com/ru/feed/`): 20/20 posts, 28 px.
- [ ] Habr: confirm the live article root `article.tm-article-presenter__content`, body `.article-formatted-body` and feed action row `.tm-articles-list__item-footer`; test the low-confidence `.tm-article-snippet__media`, `.tm-article-snippet__image` and `.article-controls` fallbacks.
- [x] **Bluesky** (`bsky.app`): 20/20 feed items, 32 px. The live root is `div[role="link"][data-testid^="feedItem-by-"]`.
- [ ] Bluesky: post permalinks and embeds still need the live pass.
- [ ] **TikTok:** blocked by the login wall in this pass. Verify `[data-e2e="browse-video"]` and feed card discovery, the description/alt fallback, author, poster media and the share-bar mount.
- [ ] **Pinterest:** blocked by HTTP 403 in this pass. Verify `[data-testid="pin"]`, `/pin/` links, `/564x/` image URLs and the mount point.
- [ ] **YouTube:** feed cards and the `ytd-menu-renderer` fallback still need the live pass (watch page placement and 40 px size are verified).
- [ ] **In-app navigation:** start on each site's feed and navigate into a post without a reload (YouTube home → watch, X timeline → permalink, Reddit feed → post, Threads feed → thread). Confirm the new page gets its button without a duplicate or a reload. The lifecycle detects `yt-navigate-finish`, Turbo/pjax/Inertia events, History API changes and the Navigation API, watches container ancestors for feed-root replacement, and falls back to a 700 ms address poll only while an adapter is active; the live pass confirms which signal each host actually needs.
- [ ] **YouTube:** confirm the watch-page capture node live. `getCaptureNode` now returns `ytd-watch-metadata` (falling back to `#primary`, then `#player`), and the fixture reproduces the "Up next" sidebar and comments so the pipeline tests can prove they are excluded. A live pass should capture one watch page in both themes and check that the picture shows the title, channel, action row and description — and no player, sidebar or comments.
- [ ] **Generic:** verify the 200 collapsed-character minimum, 120 px image minimum, five-post and eight-image caps and mount fallbacks on unusual page shapes.

## Feature follow-ups

- [ ] **YouTube Shorts:** the adapter does not handle Shorts URL shapes yet.
- [ ] **TikTok `/photo/` posts:** the adapter does not handle photo-post URL shapes yet.
- [ ] **Web Share API action:** add an optional action using `navigator.share` with files. It was considered and deferred from 0.1.0 because it adds a second, platform-dependent path next to the clipboard flow.
- [ ] **Custom Medium publications:** custom publication domains (for example `publication.example`) do not resolve the Medium adapter. Only `medium.com` hosts are supported in 0.1.0; this is out of scope for the release.

## Wave 2 sites

Out of scope for 0.1.0; same adapter contract:

- [ ] Tumblr
- [ ] Quora
- [ ] Twitch
- [ ] Dzen
- [ ] OK.ru
- [ ] Weibo
- [ ] Zhihu
- [ ] Lemmy
- [ ] Discord (web)
- [ ] Substack
- [ ] Hacker News
- [ ] Digg
- [ ] Snapchat web

## Working notes

- `.superpowers/` and `docs/superpowers/` hold local SDD artifacts (specs, plans, reports). Both stay gitignored and must never be committed.
- Do not edit the built root artifacts by hand; rebuild with `npm run build` and let the release task stage them.
