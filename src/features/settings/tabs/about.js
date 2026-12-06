/**
 * About settings tab: version, repository links, license and the
 * non-affiliation notice.
 */
import { REPO_URL } from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { el } from '../../../utils/dom.js';
import { createRow, createSection } from '../controls.js';
import { getDraft, getScriptVersion } from '../panel.js';

/** Repository links shown in the tab, in display order. */
const LINKS = Object.freeze([
  REPO_URL,
  `${REPO_URL}/issues`,
  `${REPO_URL}/security`,
]);

/**
 * @param {string} href
 * @returns {HTMLAnchorElement}
 */
function createLink(href) {
  const link = el('a', 'sst-about__link', href);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderAbout(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  section.appendChild(createRow({
    label: t('about.version'),
    control: el('strong', 'sst-about__version', getScriptVersion()),
  }));

  const linksSection = createSection({ title: t('about.links'), nested: true });
  const links = el('div', 'sst-about__links');
  for (const href of LINKS) links.appendChild(createLink(href));
  linksSection.appendChild(links);
  section.appendChild(linksSection);

  section.appendChild(createRow({
    label: t('about.license'),
    control: el('span', 'sst-about__license', 'MIT'),
  }));

  const thirdParty = createSection({ title: t('about.thirdParty'), nested: true });
  thirdParty.appendChild(el('p', 'sst-about__third-party', 'modern-screenshot (MIT)'));
  section.appendChild(thirdParty);

  const notice = createSection({});
  notice.appendChild(el('p', 'sst-hint sst-about__disclaimer', t('about.disclaimer')));
  container.appendChild(notice);
}
