# TODO

Open follow-ups for Share to Telegram. Completed implementation tasks are not listed here; this file tracks verification and work that is still outstanding.

> **Hand-built fixtures are not verification.** Every fixture under `test/fixtures/` is a hand-reduced snapshot of public markup. A live-markup review has already shown that invented fixture classes can hide total breakage: on live `habr.com` the Habr adapter's article pages were undiscoverable and its mount point never resolved. Passing adapter tests against a hand-built fixture proves the adapter logic, not that the selectors match the real site. Each adapter needs a live marker pass before release.

## Release blockers

- [ ] **Four documentation screenshots** — menu over a post, settings panel, toast after copy, and dark theme — captured with the built script on one supported site at 1440 px width. Requirements and capture steps: [docs/screenshots/README.md](docs/screenshots/README.md). Do not fabricate or mock them.
- [ ] **Live marker verification** complete for every adapter listed below, with fixtures rebuilt from the verified markup where the live page disagrees.
- [ ] **Habr adapter fix** — the live review proved the current adapter cannot discover article pages and never resolves a mount point. Rework it against `article.tm-article-presenter__content` (article root), `.article-formatted-body` (body), and `.tm-articles-list__item-footer` (feed action row), then replace the hand-built fixtures.

## Live marker verification

Confirm each item against the real signed-in page, not against a fixture. Record the markup version and what changed.

| Site | Must be confirmed live |
|------|------------------------|
| X (Twitter) | Signed-in timeline discovery; permalink action-group timestamp wrapping a `<time>`; show-more link present in the live DOM; nested quote remains inside the outer article. |
| Reddit | The real shadow action bar: `shreddit-post`, `shreddit-post-share-button`, open-shadow traversal, `[slot="post-actions"]`. |
| VK | `.wall_item, [data-post-id]` discovery (modern feed `.feed_row > .post[data-post-id]`), author order, `.wall_post_text`/`.wall_text` markers, `.like_btns` mount, `.post_ad_mark`. |
| LinkedIn | Description wrapper and the show-more button; `[data-urn*="urn:li:activity"]` roots and social action bar. |
| Facebook | `[data-ad-preview="message"]` and the author header; `role="article"` discovery and share-button parent. |
| Instagram | Caption container and username container outside `header`; outermost `article` and action `section`. |
| Threads | Caption/username containers and reply siblings; outermost `article` with its own `time`; reply exclusion. |
| YouTube | Watch `#primary`, the `#secondary` sidebar (must not be captured or mounted into), and the poster/thumbnail media. |
| TikTok | `[data-e2e="browse-video"]` / feed cards, description and author, poster media, share-bar mount. |
| Pinterest | Action bar versus footer: confirm which element is the live pin action bar and which is the footer fallback. |
| Medium | Canonical URL and the paywall overlay; `article`, `h1`, author and read-time mount. |
| Bluesky | `[data-testid="feedItem"]`, `/post/` links, handle convention and embed images. |
| Mastodon | `meta[name="generator"]` on real instances, outermost `.status`, own-status filtering and action-bar mount. |
| Habr | Article root `article.tm-article-presenter__content`, body `.article-formatted-body`, feed action row `.tm-articles-list__item-footer`. The current adapter is known broken on live article pages. |
| Generic (opt-in) | Media thresholds (200 collapsed characters, 120 px images), caps and mount fallbacks on unusual page shapes. |

## Selector verification against live markup

All adapter fixtures under `test/fixtures/` are hand-reduced snapshots of public markup. No signed-in browser capture was performed while the adapters were built. Each adapter must be checked against the live signed-in page before release; replace the fixtures with live-derived markup and update the table above.

### X (Twitter)

- [ ] **Timeline** (`https://x.com/home`): verify against a signed-in session. Check `article[data-testid="tweet"]` cells, the `[data-testid="User-Name"]` name/handle split, `[data-testid="tweetText"]`, the actions `[role="group"]` and its `a[href*="/status/"] > time` timestamp, plus `[data-testid="socialContext"]` and `[data-testid="placementTracking"]` chrome.
- [ ] **Nested quotes and `findPosts`:** confirm the nested quoted `article[data-testid="tweet"]` is still a descendant of the outer article so `findPosts` keeps only the outer post. Note that `closest(selector)` includes the element itself, so a `closest(...) === post` check is a no-op for outermost filtering; the adapter uses a parent-element check. Re-audit any adapter that filters top-level posts with that pattern.
- [ ] **Permalink** (`https://x.com/<user>/status/<id>`): verify the outer article's `User-Name`, `tweetText`, `tweetPhoto img` and the action group timestamp. Confirm the permalink `<a>` still wraps a `<time>` element.
- [ ] **Quote** (a permalink whose post quotes another): confirm the quoted `article[data-testid="tweet"]` is nested inside the outer article, that the outer timestamp link is the only one with a `<time>`, and that the quoted card does not expose a second action group that the mount-point lookup could mistake for the outer one.
- [ ] **`getUrl` fallback:** it currently falls back to `links[0]` and could return a `/photo/1` URL. Scope the lookup to the outer post and require a `<time>` child.
- [ ] **Show-more link:** confirm the live show-more element and its relationship to `[data-testid="tweetText"]`; the current `hideDuringCapture` entry is a hypothesis.

### Reddit

- [ ] Verify the real shadow structure of `shreddit-post` and `shreddit-post-share-button`, whether the share button is reachable through the open shadow root, and the actual `[slot="text-body"]` / `[slot="post-media-container"]` slot names.
- [ ] Replace the inert shadow-root test setup: jsdom does not execute Reddit's custom-element code, so the test attaches the open shadow root itself and a light-DOM duplicate can satisfy the assertion. Exercise shadow traversal against live markup instead.
- [ ] Manually confirm a `shreddit-post` capture (`getCaptureNode`) is styled once shadow styles are collected. If the capture path cannot style it, fall back to a reduced light-DOM text-plus-thumbnail card and record that limitation here.

### VK

- [ ] The VK fixtures (`test/fixtures/vk/wall.html`, `feed.html`, `mobile.html`) are hand-built reduced markup. Verify against live VK: `.wall_item, [data-post-id]` post discovery (the modern desktop feed uses `.feed_row > .post[data-post-id]`), the `a.author` / `.post_author a` author order, `.wall_post_text` / `.wall_text` with the "Показать полностью"/"Show more" markers, the `.like_btns` mount, and the `.post_ad_mark` ad label.

### Other adapters

- [ ] Replace the hand-built fixtures with captures of live signed-in markup for YouTube (`watch`, `feed`), TikTok (`video`, `feed`) and every other adapter: LinkedIn, Facebook, Instagram, Threads, Bluesky, Mastodon, Pinterest, Habr, Medium and the generic adapter.
- [ ] LinkedIn: verify the description wrapper, the show-more button, `[data-urn*="urn:li:activity"]` roots, author, image area and social action bar.
- [ ] Facebook: verify `[role="article"]` discovery, `[data-ad-preview="message"]`, the author header, `/posts/` and `story_fbid` permalinks and the share-button parent (highest churn risk).
- [ ] Instagram: verify outermost `article` discovery, the caption and username containers outside `header`, carousel order (largest `srcset`), the action `section` mount and `/reel/` links.
- [ ] Threads: verify outermost `article` with its own `time`, caption/username containers, reply siblings and closest-article ownership, the `time` permalink and the action `[role="group"]` mount.
- [ ] YouTube: verify watch-page and card discovery, canonical URL, poster/thumbnail media, the `#primary` column mount, and that the `#secondary` sidebar is neither captured nor used as a mount point.
- [ ] TikTok: verify `[data-e2e="browse-video"]` and feed card discovery, the description/alt fallback, author, poster media and share-bar mount.
- [ ] Bluesky: verify `[data-testid="feedItem"]` discovery, `/post/` links, the bare-handle/`@handle` author convention, embed images and avatar exclusion.
- [ ] Mastodon: verify the `meta[name="generator"]` probe on real instances, outermost `.status` selection, own-status filtering, `.account__display-name` handle parsing and the action-bar mount.
- [ ] Pinterest: verify `[data-testid="pin"]` discovery, `/pin/` links, `/564x/` image URLs, and whether the live action bar or the footer is the correct mount point.
- [ ] Medium: verify outermost `article`, canonical URL, `h1`, `a[rel="author"]`, paragraph text, images ≥ 200 px, the read-time mount and the paywall overlay hide list.

## Feature follow-ups

- [ ] **Generic adapter media thresholds:** the heuristic (at least 200 collapsed characters, images ≥ 120 px, five-post and eight-image caps) and its mount fallbacks are unverified on unusual page shapes.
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
