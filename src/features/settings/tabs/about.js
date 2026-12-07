/**
 * About settings tab: what the script is, its version, author, where to get
 * it and how to report problems, its license, the bundled third-party code
 * and the non-affiliation notice.
 *
 * Every row is built from the same card/row vocabulary as the rest of the
 * dock, so this page reads as documentation rather than a list of raw URLs.
 */
import {
  AUTHOR_NAME,
  AUTHOR_URL,
  REPO_URL,
  SCRIPT_NAME,
} from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { el } from '../../../utils/dom.js';
import { createRow, createSection } from '../controls.js';
import { getDraft, getScriptVersion } from '../panel.js';

/**
 * @param {string} href
 * @param {string} [text]
 * @returns {HTMLAnchorElement}
 */
function createLink(href, text = href) {
  const link = el('a', 'sst-about__link', text);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

/**
 * The page's opening block: the script name, its tagline and the version.
 *
 * @param {string} version
 * @returns {HTMLElement}
 */
function createHero(version) {
  const hero = el('div', 'sst-about__hero');

  const mark = el('div', 'sst-about__mark');
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '✈';
  hero.appendChild(mark);

  const text = el('div', 'sst-about__hero-text');
  text.appendChild(el('div', 'sst-about__name', SCRIPT_NAME));
  text.appendChild(el('p', 'sst-about__tagline', t('about.tagline')));
  hero.appendChild(text);

  const badge = el('span', 'sst-about__version', `v${version}`);
  badge.setAttribute('aria-label', `${t('about.version')} ${version}`);
  hero.appendChild(badge);

  return hero;
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderAbout(container, draft = getDraft()) {
  const version = getScriptVersion();

  const overview = createSection({});
  overview.appendChild(createHero(version));
  overview.appendChild(createRow({
    label: t('about.author'),
    hint: t('about.authorDesc'),
    control: createLink(AUTHOR_URL, AUTHOR_NAME),
  }));
  container.appendChild(overview);

  const project = createSection({
    title: t('about.project'),
    hint: t('about.projectDesc'),
  });
  project.appendChild(createRow({
    label: t('about.repo'),
    control: createLink(REPO_URL, t('about.openRepo')),
  }));
  project.appendChild(createRow({
    label: t('about.issues'),
    hint: t('about.issuesDesc'),
    control: createLink(`${REPO_URL}/issues`, t('about.reportBug')),
  }));
  project.appendChild(createRow({
    label: t('about.security'),
    hint: t('about.securityDesc'),
    control: createLink(`${REPO_URL}/security`, t('about.reportSecurity')),
  }));
  container.appendChild(project);

  const legal = createSection({
    title: t('about.legal'),
    hint: t('about.legalDesc'),
  });
  legal.appendChild(createRow({
    label: t('about.license'),
    control: el('span', 'sst-about__license', 'MIT'),
  }));
  legal.appendChild(createRow({
    label: t('about.thirdParty'),
    hint: t('about.thirdPartyDesc'),
    control: el('span', 'sst-about__third-party', 'modern-screenshot 4.7.0'),
  }));
  container.appendChild(legal);

  const notice = createSection({});
  notice.appendChild(el('p', 'sst-hint sst-about__disclaimer', t('about.disclaimer')));
  container.appendChild(notice);
}
