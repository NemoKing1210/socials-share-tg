/**
 * Sites settings tab.
 *
 * One switch per adapter plus the generic fallback. The generic row carries a
 * warning because it guesses a mount point. Diagnosis is late-bound: Task 19
 * supplies the page probe through `setDiagnose` after the feature is initialised
 * and the button reads the current hook at click time.
 */
import { SITE_IDS } from '../../../core/constants.js';
import { Codes, createLogger } from '../../../core/logger/index.js';
import { t } from '../../../i18n/index.js';
import { createIcon } from '../../../ui/icons.js';
import { el } from '../../../utils/dom.js';
import { toAbsoluteUrl } from '../../../utils/url.js';
import {
  createButton,
  createRow,
  createSection,
  createSwitchRow,
} from '../controls.js';
import { getDraft } from '../panel.js';
import { SITE_ICONS } from '../tabIcons.js';

const log = createLogger('settings-sites');

/** Proper display names for the adapter ids; they are not translated. */
export const SITE_LABELS = Object.freeze({
  twitter: 'X (Twitter)',
  reddit: 'Reddit',
  vk: 'VK',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  threads: 'Threads',
  bluesky: 'Bluesky',
  mastodon: 'Mastodon',
  pinterest: 'Pinterest',
  habr: 'Habr',
  medium: 'Medium',
});

/**
 * The home page of each site, offered as a quick way to visit it from the
 * Sites tab. Mastodon is federated and has no single home, so its row links to
 * the project's join page instead. The generic fallback has no site at all.
 */
export const SITE_HOME_URLS = Object.freeze({
  twitter: 'https://x.com/',
  reddit: 'https://www.reddit.com/',
  vk: 'https://vk.com/',
  linkedin: 'https://www.linkedin.com/',
  facebook: 'https://www.facebook.com/',
  instagram: 'https://www.instagram.com/',
  youtube: 'https://www.youtube.com/',
  tiktok: 'https://www.tiktok.com/',
  threads: 'https://www.threads.com/',
  bluesky: 'https://bsky.app/',
  mastodon: 'https://joinmastodon.org/',
  pinterest: 'https://www.pinterest.com/',
  habr: 'https://habr.com/',
  medium: 'https://medium.com/',
});

/**
 * A link that opens the site in a new tab. Kept as a plain anchor: the dock is
 * a non-modal aside, so navigating in place would also lose the open panel.
 *
 * @param {string} id adapter id
 * @returns {HTMLAnchorElement|null}
 */
function siteLink(id) {
  const href = toAbsoluteUrl(SITE_HOME_URLS[id]);
  if (!href) return null;
  const label = SITE_LABELS[id] || id;
  const link = el('a', 'sst-site-link');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', t('sites.openSite', { site: label }));
  link.setAttribute('title', t('sites.openSite', { site: label }));
  const icon = createIcon('open');
  if (icon) {
    icon.classList.add('sst-site-link__icon');
    link.appendChild(icon);
  } else {
    link.textContent = label;
  }
  return link;
}

/** Late-bound page diagnosis hook installed by `setDiagnose`. */
let diagnoseFn = null;

/**
 * The site's favicon as an embedded PNG. Decorative: the row label already
 * names the site, so the image is hidden from assistive technology.
 *
 * @param {string} id
 * @returns {HTMLImageElement|null}
 */
function siteIcon(id) {
  const src = SITE_ICONS[id];
  if (!src) return null;
  const img = el('img', 'sst-site-icon');
  img.setAttribute('data-site-icon', id);
  img.setAttribute('src', src);
  img.setAttribute('alt', '');
  img.setAttribute('aria-hidden', 'true');
  img.setAttribute('decoding', 'async');
  return img;
}

/**
 * A neutral glyph for the generic fallback, which has no site of its own.
 *
 * @returns {Element|null}
 */
function genericIcon() {
  const glyph = createIcon('globe');
  if (!glyph) return null;
  glyph.classList.add('sst-row__icon');
  glyph.setAttribute('focusable', 'false');
  return glyph;
}

/**
 * Install (or clear) the diagnosis hook used by the Sites tab.
 *
 * @param {(() => unknown)|null} fn
 */
export function setDiagnose(fn) {
  diagnoseFn = typeof fn === 'function' ? fn : null;
}

/** @returns {(() => unknown)|null} */
export function getDiagnose() {
  return diagnoseFn;
}

/**
 * Run the hook and normalise whatever it returns. Task 19's `diagnosePage`
 * resolves `{ siteId, posts, mounted }`; anything missing degrades to the
 * "no adapter" hint.
 *
 * @returns {Promise<{ site: string, posts: unknown, mounted: unknown }>}
 */
async function runDiagnosis() {
  const fn = diagnoseFn;
  if (!fn) {
    return { site: t('sites.noAdapter'), posts: 0, mounted: false };
  }
  try {
    const result = await fn();
    const site = result?.siteId || result?.site || t('sites.noAdapter');
    const posts = result?.posts ?? 0;
    const mounted = result?.mounted ?? false;
    return { site, posts, mounted };
  } catch (error) {
    log.warn(Codes.SITE_RESOLVE, 'settings diagnosis failed', error);
    return { site: t('sites.noAdapter'), posts: 0, mounted: false };
  }
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderSites(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  for (const id of SITE_IDS) {
    section.appendChild(createSwitchRow({
      checked: draft.sites[id] !== false,
      label: SITE_LABELS[id] || id,
      icon: siteIcon(id),
      action: siteLink(id),
      onChange: (value) => {
        draft.sites[id] = value;
      },
    }));
  }

  section.appendChild(createSwitchRow({
    checked: draft.sites.generic === true,
    label: t('sites.generic'),
    hint: `${t('sites.genericDesc')} ${t('sites.genericWarning')}`,
    icon: genericIcon(),
    onChange: (value) => {
      draft.sites.generic = value;
    },
  }));

  const result = el('p', 'sst-hint sst-sites-diagnose-result');
  result.setAttribute('role', 'status');
  result.hidden = true;

  const diagnose = createSection({ nested: true });
  diagnose.appendChild(createRow({
    label: t('sites.diagnose'),
    hint: t('sites.diagnoseDesc'),
    control: createButton({
      label: t('sites.diagnose'),
      onClick: async () => {
        const { site, posts, mounted } = await runDiagnosis();
        result.hidden = false;
        result.textContent = t('sites.diagnosed', { site, posts, mounted });
      },
    }),
  }));
  diagnose.appendChild(result);
  section.appendChild(diagnose);
}
