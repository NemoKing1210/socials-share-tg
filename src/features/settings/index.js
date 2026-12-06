/**
 * Settings feature composition root.
 *
 * Registers the six settings pages once and exposes the panel opener plus the
 * late-bound diagnosis hook. `main.js` (Task 19) wires `openSettings` into the
 * menu/actions and supplies `setDiagnose(diagnosePage)` after boot.
 */
import { ACTION_ICONS } from '../../ui/icons.js';
import { openSettingsPanel, registerPage } from './panel.js';
import { renderAbout } from './tabs/about.js';
import { renderBackup } from './tabs/backup.js';
import { renderGeneral } from './tabs/general.js';
import { renderScreenshot } from './tabs/screenshot.js';
import { renderSharing } from './tabs/sharing.js';
import { renderSites, setDiagnose } from './tabs/sites.js';

export {
  renderAbout,
  renderBackup,
  renderGeneral,
  renderScreenshot,
  renderSharing,
  renderSites,
  setDiagnose,
};

/** Panel page id for each public tab name. */
const PAGE_ALIASES = Object.freeze({
  share: 'sharing',
  about: 'about',
});

let initialized = false;

/**
 * Register (or replace) the six settings pages. Registration is cheap and
 * idempotent because the panel stores pages in a Map keyed by id.
 */
export function registerPages() {
  registerPage({
    id: 'general',
    groupKey: 'group.main',
    icon: ACTION_ICONS.settings,
    labelKey: 'tab.general',
    descKey: 'tab.general.desc',
    render: renderGeneral,
  });
  registerPage({
    id: 'sites',
    groupKey: 'group.main',
    icon: ACTION_ICONS.open,
    labelKey: 'tab.sites',
    descKey: 'tab.sites.desc',
    render: renderSites,
  });
  registerPage({
    id: 'sharing',
    groupKey: 'group.publishing',
    icon: ACTION_ICONS.link,
    labelKey: 'tab.sharing',
    descKey: 'tab.sharing.desc',
    render: renderSharing,
  });
  registerPage({
    id: 'screenshot',
    groupKey: 'group.publishing',
    icon: ACTION_ICONS.screenshot,
    labelKey: 'tab.screenshot',
    descKey: 'tab.screenshot.desc',
    render: renderScreenshot,
  });
  registerPage({
    id: 'backup',
    groupKey: 'group.system',
    icon: ACTION_ICONS.copy,
    labelKey: 'tab.backup',
    descKey: 'tab.backup.desc',
    render: renderBackup,
  });
  registerPage({
    id: 'about',
    groupKey: 'group.system',
    icon: ACTION_ICONS.info,
    labelKey: 'tab.about',
    descKey: 'tab.about.desc',
    render: renderAbout,
  });
}

/** Register the pages exactly once. Safe to call from every boot path. */
export function initSettingsFeature() {
  if (initialized) return;
  initialized = true;
  registerPages();
}

/**
 * Open the settings panel, optionally on a tab.
 *
 * @param {string} [pageId] `share`/`about` aliases map to panel page ids
 */
export function openSettings(pageId) {
  const id = typeof pageId === 'string' && pageId !== ''
    ? (PAGE_ALIASES[pageId] || pageId)
    : undefined;
  openSettingsPanel(id);
}
