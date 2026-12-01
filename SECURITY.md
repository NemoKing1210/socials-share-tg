# Security Policy

## Supported versions

Security fixes are issued for the latest released version of the userscript. Older versions are not supported; update through your userscript manager or reinstall from the raw `main` URL.

| Version | Supported |
|---------|-----------|
| 0.1.x (current) | Yes |
| Earlier | No |

## Reporting a vulnerability

Do **not** open a public issue for a security problem. Use GitHub's private reporting:

<https://github.com/NemoKing1210/socials-share-tg/security/advisories/new>

Please include:

- the userscript version, userscript manager and browser;
- the affected site or module;
- reproduction steps and the impact you expect;
- whether page data, the clipboard, settings or the userscript manager's permissions are involved;
- any suggested fix.

Reports are handled on a best-effort basis. There is no bug bounty and no guaranteed response time. You will be credited in the advisory unless you ask otherwise.

## Data handling

Share to Telegram is a userscript that runs locally in the browser. It has no backend, no account system and no telemetry.

- **No uploads.** Post text, links, screenshots and post images are never sent to the author or to any third party. Screenshots reach Telegram only when the user pastes them into a chat.
- **No analytics.** The script does not collect usage data, identifiers, browsing history or device information.
- **Local settings.** Settings are stored by the userscript manager (`GM_getValue` / `GM_setValue`) under `sst_settings_v1`, with a `localStorage` fallback. Nothing is synced by the script.
- **No page exfiltration.** The injected UI renders labels, a button, a menu and a settings panel. It does not send page content anywhere and it does not read cookies, tokens, passwords or site storage.
- **Clipboard is write-only.** The script writes links, text or PNG images only after an explicit menu action. It never reads the clipboard.

## Network access

There are exactly two kinds of network activity:

1. **Image fetches for a capture or the post-image action.** These use `GM_xmlhttpRequest` and are limited to absolute `http:`/`https:` image URLs discovered in the post the user clicked. The proxy:
   - rejects non-HTTP(S) URLs;
   - sends a `Referer` of the current page so the site's own CDN can serve the image;
   - does not execute fetched content;
   - keeps at most 60 data URLs in memory and never writes them to disk.
2. **Telegram deep-link navigation.** A `t.me` URL opens Telegram Web, or a `tg://` URL opens the desktop app. This happens only after a user click on a share action or on the toast's **Open Telegram** button.

`@connect *` is required for the first case because post images come from arbitrary CDNs that cannot be enumerated in advance. It grants no ability to read page data; it only allows the image proxy to request image URLs found in the clicked post.

## Permissions requested

| Metadata | Why |
|----------|-----|
| `@match` for the 14 supported sites plus `/@*` paths (Mastodon is federated and recognised at run time by `meta[name="generator"]`) | The browser loads the script only on domains it is meant for. `telegram.org`, `web.telegram.org` and the script's own raw URL are excluded. |
| `@exclude *://*.telegram.org/*`, `@exclude *://web.telegram.org/*` | The script must not run inside Telegram Web |
| `@grant GM_getValue`, `GM_setValue` | Read and write settings in manager storage |
| `@grant GM_addStyle` | Inject the `sst-`-scoped stylesheet |
| `@grant GM_registerMenuCommand` | Settings entry point on every site |
| `@grant GM_xmlhttpRequest` | Fetch post images around CORS to avoid a tainted canvas |
| `@grant GM_info` | Show the script version in About |
| `@connect *` | Fetch images from arbitrary CDNs (see above) |
| `@run-at document-idle`, `@noframes` | Avoid blocking page load and avoid running inside iframes |

## Scope

In scope:

- userscript code in this repository (`src/`, `scripts/`, build configuration);
- selector or UI code that could leak page data, execute injected content or write to the clipboard without a user action;
- dependency vulnerabilities that affect the released bundle.

Out of scope:

- vulnerabilities in third-party sites, Telegram clients or userscript managers;
- social engineering and issues that require the user to install a modified script;
- missing features, selector breakage and cosmetic layout bugs (report those as normal issues).

## Disclaimer

This is an independent project and is not affiliated with Telegram or with any supported site. Telegram and the site names are trademarks of their respective owners.
