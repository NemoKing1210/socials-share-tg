# TODO

Tracked follow-ups for Social Share for Telegram. Task 28 folds this file into
the full documentation set.

## X (Twitter) adapter — selectors to verify against live X markup

The fixtures in `test/fixtures/twitter/` were reduced by hand from the public,
logged-out X DOM; no signed-in browser capture was available for this run. The
timeline variant is therefore **unverified** against a signed-in session.
Re-check each selector below before release and update the fixtures if X's
markup has moved.

- **Timeline** (`https://x.com/home`): `article[data-testid="tweet"]` cells,
  `[data-testid="User-Name"]` name/handle split, `[data-testid="tweetText"]`,
  the actions `[role="group"]` and its `a[href*="/status/"] > time` timestamp,
  plus `[data-testid="socialContext"]` and `[data-testid="placementTracking"]`
  chrome. Confirm the nested quoted `article[data-testid="tweet"]` is still a
  descendant of the outer article so `findPosts` keeps only the outer post.
- **Permalink** (`https://x.com/<user>/status/<id>`): the outer article's
  `User-Name`, `tweetText`, `tweetPhoto img` and the action group timestamp.
  Confirm the permalink `<a>` still wraps a `<time>` element.
- **Quote** (a permalink whose post quotes another): confirm the quoted
  `article[data-testid="tweet"]` is nested inside the outer article, that the
  outer timestamp link is the only one with a `<time>`, and that the quoted
  card does not expose a second action group that the mount-point lookup could
  mistake for the outer one.

## Reddit shadow DOM: verify against live markup

The Reddit fixtures (`test/fixtures/reddit/feed.html`, `permalink.html`,
`old.html`) were reduced by hand from public markup; jsdom does not execute
Reddit's custom-element code, so `test/redditAdapter.test.js` attaches the open
shadow root itself (`shreddit-post` → `<div slot="post-actions"><share-button></share-button></div>`)
to represent the live action bar.

- Verify against live Reddit: the real shadow structure of `shreddit-post` and
  `shreddit-post-share-button`, whether the share button is reachable through
  the open shadow root, and the actual `[slot="text-body"]` /
  `[slot="post-media-container"]` slot names.
- Manually confirm a `shreddit-post` capture (`getCaptureNode`) is styled once
  shadow styles are collected (Task 15). If the capture path cannot style it,
  fall back to a reduced light-DOM text-plus-thumbnail card and record that
  limitation here.

- [x] Task 26: Bluesky and Mastodon adapters (`src/sites/bluesky.js`, `src/sites/mastodon.js`).
- [x] Task 24: Instagram and Threads adapters (`src/sites/instagram.js`, `src/sites/threads.js`).
- [ ] Out of 0.1.0: custom Medium publications on their own domains (e.g. `publication.example`) do not resolve the Medium adapter; only `medium.com` hosts are supported.

## X (Twitter) adapter — selectors to verify against live X markup

The fixtures in `test/fixtures/twitter/` were reduced by hand from the public,
logged-out X DOM; no signed-in browser capture was available for this run. The
timeline variant is therefore **unverified** against a signed-in session.
Re-check each selector below before release and update the fixtures if X's
markup has moved.

- **Timeline** (`https://x.com/home`): `article[data-testid="tweet"]` cells,
  the `[data-testid="User-Name"]` name/handle split, `[data-testid="tweetText"]`,
  the actions `[role="group"]` and its `a[href*="/status/"] > time` timestamp,
  plus `[data-testid="socialContext"]` and `[data-testid="placementTracking"]`
  chrome. Confirm the nested quoted `article[data-testid="tweet"]` is still a
  descendant of the outer article so `findPosts` keeps only the outer post.
- **Permalink** (`https://x.com/<user>/status/<id>`): the outer article's
  `User-Name`, `tweetText`, `tweetPhoto img` and the action group timestamp.
  Confirm the permalink `<a>` still wraps a `<time>` element.
- **Quote** (a permalink whose post quotes another): confirm the quoted
  `article[data-testid="tweet"]` is nested inside the outer article, that the
  outer timestamp link is the only one with a `<time>`, and that the quoted
  card does not expose a second action group that the mount-point lookup could
  mistake for the outer one.
- [x] Task 25: YouTube and TikTok adapters (`src/sites/youtube.js`, `src/sites/tiktok.js`).
- [ ] Task 25 follow-up: replace the hand-built YouTube/TikTok fixtures with captures of live markup once the Orca capture step is available.
