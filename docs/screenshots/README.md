# Documentation screenshots

Four screenshots are required before the first public release. No images are committed yet; this file is the capture checklist, not a placeholder for the PNGs.

## Required captures

| File | What it shows | Notes |
|------|---------------|-------|
| `menu.png` | The share menu open over a post on a supported site | Show the Telegram button, the open menu with all six actions, and enough of the post to make the context clear |
| `settings.png` | The settings panel, General or Sharing tab | Show the tab rail and a representative set of controls |
| `toast.png` | The toast after a copy action | Use "Screenshot copied" or "Link copied"; include the persistent **Open Telegram** action when present |
| `dark.png` | Any of the above with the interface theme set to Dark | Prefer the menu or the settings panel; show that the injected UI follows the `theme` setting rather than the site |

Suggested layout in the README: `menu.png` and `settings.png` side by side, `toast.png` and `dark.png` side by side.

## Capture instructions

1. Build the userscript with `npm run build` and install the root `socials-share-tg.user.js` in a userscript manager (Violentmonkey or Tampermonkey).
2. Open **one** supported site (for example X, Reddit or Bluesky) and a post with visible text and at least one image.
3. Set the browser viewport to **1440 px width**. Use a clean profile without unrelated extensions, and hide bookmarks bars and developer tools.
4. Capture each of the four states at 1440 px width, at 1× or 2× device pixel ratio. Crop to the relevant region; keep the full-width composition.
5. Use PNG, strip personal data and account names, and name the files exactly as in the table.
6. Save the files in this directory (`docs/screenshots/`) and reference them from `README.md` and the locale READMEs.

Do not fabricate or mock screenshots. If the script cannot be run on a supported site, leave the checklist open and record the blocker in [TODO.md](../../TODO.md).
