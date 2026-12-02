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

Confirm each item against the real signed-in page, not against a fixture. Record the markup version and what changed. The table is the at-a-glance row per site; the detail bullets below it carry the full checklist.

| Site | At a glance |
|------|-------------|
| X (Twitter) | Signed-in timeline, permalink timestamp and show-more link; details below. |
| Reddit | Open-shadow action bar and traversal, including the `[slot="post-actions"]` mount fallback; details below. |
| VK | Wall/feed/mobile selectors; detail below. |
| LinkedIn | Description wrapper and show-more button; detail below. |
| Facebook | `data-ad-preview="message"` and author header; detail below. |
| Instagram | Caption and username containers; detail below. |
| Threads | `followsSiblingPost` heuristic: replies rendered as direct siblings of a nested thread can leak as posts, and feed posts sharing one wrapper div after the first are dropped as replies; details below. |
| YouTube | Watch action-row mount and 40 px size verified live (see Verified fixes); Shorts not handled; detail below. |
| TikTok | Video/feed/post markers; detail below. |
| Pinterest | Hover action bar versus footer; the low-confidence fallback `[class*="action"], [class*="footer"]` is unverified and can match unrelated footer or profile chrome; detail below. |
| Medium | Canonical URL and paywall overlay; detail below. |
| Bluesky | Feed item, handle and embed markers; detail below. |
| Mastodon | `generator` probe and status markers; detail below. |
| Habr | Live markers unconfirmed. The adapter uses `article.tm-article-presenter__content`, `.article-formatted-body`, `.tm-articles-list__item-footer`; the low-confidence fallbacks `.tm-article-snippet__media`, `.tm-article-snippet__image` and `.article-controls` are unverified and can match profile chrome or unrelated article controls; detail below. |
| Generic (opt-in) | Media thresholds and mount fallbacks; detail below. |

### X (Twitter)

- [ ] **Timeline** (`https://x.com/home`): verify against a signed-in session. Check `article[data-testid="tweet"]` cells, the `[data-testid="User-Name"]` name/handle split, `[data-testid="tweetText"]`, the actions `[role="group"]` and its `a[href*="/status/"] > time` timestamp, plus `[data-testid="socialContext"]` and `[data-testid="placementTracking"]` chrome.
- [ ] **Nested quotes and `findPosts`:** confirm the nested quoted `article[data-testid="tweet"]` is still a descendant of the outer article so `findPosts` keeps only the outer post. Note that `closest(selector)` includes the element itself, so a `closest(...) === post` check is a no-op for outermost filtering; the adapter uses a parent-element check. Re-audit any adapter that filters top-level posts with that pattern.
- [ ] **Permalink** (`https://x.com/<user>/status/<id>`): verify the outer article's `User-Name`, `tweetText`, `tweetPhoto img` and the action group timestamp. Confirm the permalink `<a>` still wraps a `<time>` element.
- [ ] **Quote** (a permalink whose post quotes another): confirm the quoted `article[data-testid="tweet"]` is nested inside the outer article, that the outer timestamp link is the only one with a `<time>`, and that the quoted card does not expose a second action group that the mount-point lookup could mistake for the outer one.
- [ ] **`getUrl` fallback:** it currently falls back to `links[0]` and could return a `/photo/1` URL. Scope the lookup to the outer post and require a `<time>` child.
- [ ] **Show-more link:** confirm the live show-more element and its relationship to `[data-testid="tweetText"]`; the current `hideDuringCapture` entry is a hypothesis.

### Reddit

- [ ] Verify the real shadow structure of `shreddit-post` and `shreddit-post-share-button`, the open-shadow traversal and whether the share button is reachable through the open shadow root, the actual `[slot="text-body"]` / `[slot="post-media-container"]` slot names, and the `[slot="post-actions"]` mount fallback used by `getMountPoint`.
- [ ] Replace the inert shadow-root test setup: jsdom does not execute Reddit's custom-element code, so the test attaches the open shadow root itself and a light-DOM duplicate can satisfy the assertion. Exercise shadow traversal against live markup instead.
- [ ] Manually confirm a `shreddit-post` capture (`getCaptureNode`) is styled once shadow styles are collected. If the capture path cannot style it, fall back to a reduced light-DOM text-plus-thumbnail card and record that limitation here.

### VK

- [ ] The VK fixtures (`test/fixtures/vk/wall.html`, `feed.html`, `mobile.html`) are hand-built reduced markup. Verify against live VK: `.wall_item, [data-post-id]` post discovery (the modern desktop feed uses `.feed_row > .post[data-post-id]`), the `a.author` / `.post_author a` author order, `.wall_post_text` / `.wall_text` with the "Показать полностью"/"Show more" markers, the `.like_btns` mount, and the `.post_ad_mark` ad label.

### Threads

- [ ] `followsSiblingPost` (`src/sites/threads.js:101-110,136-138`) treats a later sibling article with its own `time` as a reply. Confirm both failure modes live: replies rendered as direct siblings of a nested thread can leak as posts, and feed posts that share one wrapper div after the first are dropped as replies. Also verify closest-article ownership (`belongsToPost`, `src/sites/threads.js:77-79`), reply siblings, outermost `article` with its own `time`, caption/username containers, the `time` permalink and the action `[role="group"]` mount.

### Other adapters

- [ ] Replace the hand-built fixtures with captures of live signed-in markup for YouTube (`watch`, `feed`), TikTok (`video`, `feed`) and every other adapter: LinkedIn, Facebook, Instagram, Threads, Bluesky, Mastodon, Pinterest, Habr, Medium and the generic adapter.
- [ ] LinkedIn: verify the description wrapper, the show-more button, `[data-urn*="urn:li:activity"]` roots, author, image area and social action bar.
- [ ] Facebook: verify `[role="article"]` discovery, `[data-ad-preview="message"]`, the author header, `/posts/` and `story_fbid` permalinks and the share-button parent (highest churn risk).
- [ ] Instagram: verify outermost `article` discovery, the caption and username containers outside `header`, carousel order (largest `srcset`), the action `section` mount and `/reel/` links.
- [ ] YouTube: verify watch-page and card discovery, canonical URL, poster/thumbnail media, and that the action-row mount after `#top-level-buttons-computed > *:last-child` stays in the row (the placement and 40 px size are already confirmed live; see Verified fixes), and that the `#secondary` sidebar is neither captured nor used as a mount point.
- [ ] TikTok: verify `[data-e2e="browse-video"]` and feed card discovery, the description/alt fallback, author, poster media and share-bar mount.
- [ ] Bluesky: verify `[data-testid="feedItem"]` discovery, `/post/` links, the bare-handle/`@handle` author convention, embed images and avatar exclusion.
- [ ] Mastodon: verify the `meta[name="generator"]` probe on real instances, outermost `.status` selection, own-status filtering, `.account__display-name` handle parsing and the action-bar mount.
- [ ] Pinterest: verify `[data-testid="pin"]` discovery, `/pin/` links, `/564x/` image URLs, and whether the live action bar or the footer is the correct mount point. Explicitly test the low-confidence `[class*="action"], [class*="footer"]` fallback and confirm it cannot match unrelated footer or profile chrome.
- [ ] Medium: verify outermost `article`, canonical URL, `h1`, `a[rel="author"]`, paragraph text, images ≥ 200 px, the read-time mount and the paywall overlay hide list.
- [ ] Habr: confirm the live article root `article.tm-article-presenter__content`, body `.article-formatted-body` and feed action row `.tm-articles-list__item-footer`, then rebuild the fixtures if the live markup disagrees. Explicitly test the low-confidence `.tm-article-snippet__media`, `.tm-article-snippet__image` and `.article-controls` fallbacks and confirm they cannot match profile chrome or unrelated article controls.
- [ ] Generic: verify the 200 collapsed-character minimum, 120 px image minimum, five-post and eight-image caps and mount fallbacks on unusual page shapes.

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
