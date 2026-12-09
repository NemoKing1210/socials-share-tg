/**
 * Application composition root.
 *
 * Every bootable step lives here so tests can import this module without the
 * stylesheets that `main.js` pulls in (Node cannot import CSS). `main.js` owns
 * the self-boot; nothing in this file touches the document at import time.
 *
 * The site adapters are imported for their registration side effect. They run
 * before boot, so `resolveSite` already knows every named adapter plus the
 * opt-in generic fallback.
 */
import './sites/generic.js';
import './sites/twitter.js';
import './sites/reddit.js';
import './sites/vk.js';
import './sites/linkedin.js';
import './sites/facebook.js';
import './sites/instagram.js';
import './sites/youtube.js';
import './sites/tiktok.js';
import './sites/threads.js';
import './sites/bluesky.js';
import './sites/mastodon.js';
import './sites/pinterest.js';
import './sites/habr.js';
import './sites/medium.js';

import { on } from './core/bus.js';
import { getSettings } from './core/settings.js';
import { currentTheme } from './core/theme.js';
import { configureLogger } from './core/logger/index.js';
import { configureLocale, t } from './i18n/index.js';
import { resolveSite } from './sites/index.js';
import { closeSettingsPanel } from './features/settings/panel.js';
import {
  initSettingsFeature,
  openSettings,
  setDiagnose,
} from './features/settings/index.js';
import { buildMenuItems, setPanelOpener } from './features/share/actions.js';
import {
  applyShareButtonSettings,
  initShareButtonFeature,
  setMenuOpener,
} from './features/shareButton/index.js';
import { initScreenshotFeature } from './features/screenshot/index.js';
import { diagnosePage } from './features/diagnostics/index.js';
import {
  clearActivePostHighlight,
  initShareHotkeyFeature,
  setHotkeyMenuOpener,
} from './features/shareHotkey/index.js';
import { closePreviewModal } from './ui/previewModal.js';
import { closeShareMenu, openShareMenu } from './ui/shareMenu.js';
import { closeSharePreview } from './ui/sharePreview.js';
import { showToast } from './ui/toast.js';
import { watchNavigation } from './utils/navigation.js';

/** Set once `init()` has completed its first pass. */
let booted = false;
/** Set once the menu commands have been registered with the manager. */
let menuCommandsRegistered = false;
/** Set once the settings subscriptions have been installed. */
let settingsSubscribed = false;

/**
 * Apply the stored `logging.enabled` preference to the diagnostic logger.
 * Called at boot and after every settings save (`settings:general`).
 */
export function applyLoggingSetting() {
  try {
    const logging = getSettings().logging;
    configureLogger(Boolean(logging) && logging.enabled === true);
  } catch {
    /* a settings read failure leaves the logger as it was */
  }
}

/**
 * Apply a stored language preference without a reload. Panels and the share
 * menu read their strings from `t()` when they render, so the next open uses
 * the new locale.
 *
 * @param {string} [language]
 */
export function applyLanguageSetting(language) {
  try {
    configureLocale(typeof language === 'string' ? language : getSettings().language);
  } catch {
    /* a settings read failure keeps the active locale */
  }
}

/** The current location, or null outside a DOM. */
function currentLocation() {
  try {
    return typeof location !== 'undefined' ? location : null;
  } catch {
    return null;
  }
}

/** A finite count, else zero. */
function toCount(value) {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Register the userscript menu entries, once. The settings entry opens the
 * panel; the diagnose entry probes the page and reports the result in a toast.
 *
 * Registration only happens when the script manager exposes
 * `GM_registerMenuCommand`; calling this again (or from a second boot) keeps the
 * single pair of entries.
 *
 * @param {object} [options]
 * @param {Function} [options.openSettings] opens the settings panel
 * @param {Function} [options.diagnose] resolves the page report
 */
export function registerMenuCommands({ openSettings: openPanel, diagnose } = {}) {
  if (menuCommandsRegistered) return;
  const register = globalThis.GM_registerMenuCommand;
  if (typeof register !== 'function') return;
  menuCommandsRegistered = true;

  const open = typeof openPanel === 'function' ? openPanel : () => {};
  const probe = typeof diagnose === 'function' ? diagnose : diagnosePage;

  try {
    register(t('settings.title'), () => open());
  } catch {
    /* one rejected entry must not block the other */
  }

  try {
    register(t('sites.diagnose'), async () => {
      let result = null;
      try {
        result = await probe();
      } catch {
        result = null;
      }
      const siteId = result && typeof result.siteId === 'string' ? result.siteId : '';
      try {
        showToast({
          type: 'info',
          title: t('sites.diagnosed', {
            site: siteId || t('sites.noAdapter'),
            posts: toCount(result?.posts),
            mounted: toCount(result?.mounted),
          }),
        });
      } catch {
        /* a toast failure must not break the menu command */
      }
    });
  } catch {
    /* the manager refused the diagnose entry; leave the settings one */
  }
}

/**
 * Build the menu for one post and open it. Returns whether a popover opened,
 * so the keyboard-shortcut path can clear its highlight when the menu has
 * nothing to show.
 *
 * @param {object} adapter
 * @param {Element} post
 * @param {{ anchor?: Element|null, placement?: 'anchor'|'center'|'post', returnFocus?: Element|null, onClose?: Function }} [options]
 * @returns {boolean}
 */
function openPostMenu(adapter, post, {
  anchor = null,
  placement = 'anchor',
  returnFocus,
  onClose,
} = {}) {
  const items = buildMenuItems({ adapter, post });
  if (items.length === 0) {
    // Nothing to show: explain instead of opening an empty popover.
    let allHidden = false;
    try {
      const actions = getSettings().share.actions;
      allHidden = Object.values(actions).every((value) => value === false);
    } catch {
      /* an unreadable store reads as "nothing applies to this post" */
    }
    showToast({
      type: 'info',
      title: t(allHidden ? 'menu.allHidden' : 'menu.nothingAvailable'),
    });
    return false;
  }

  const menu = openShareMenu({
    // Docking beside a post uses the post's own box; the share button path
    // passes its anchor explicitly.
    anchor: placement === 'post' ? (anchor ?? post) : anchor,
    items,
    theme: currentTheme(),
    placement,
    returnFocus,
    onClose: () => {
      if (placement === 'anchor' && anchor && typeof anchor.setAttribute === 'function') {
        try {
          anchor.setAttribute('aria-expanded', 'false');
        } catch {
          /* a detached anchor must not break teardown */
        }
      }
      if (typeof onClose === 'function') {
        try {
          onClose();
        } catch {
          /* a closing callback must not break teardown */
        }
      }
    },
  });
  return menu !== null;
}

/**
 * Close every injected overlay. Called on in-page navigation so a popover or
 * dialog opened for the previous page never survives into the next one.
 */
export function resetOverlaysOnNavigation() {
  closeShareMenu();
  closeSharePreview();
  closePreviewModal();
  closeSettingsPanel();
  clearActivePostHighlight();
}

/**
 * Boot the script once: resolve the locale, register the settings pages and
 * the page probe, wire the share menu and the settings panel, install the
 * screenshot actions and the menu entries, then mount buttons when this page
 * has a site adapter.
 *
 * Idempotent: a second call returns immediately. When no adapter resolves, the
 * only effects are the locale, the registered menu commands and the feature
 * subscriptions; no DOM node is created and no observer is started.
 */
export function init() {
  if (booted) return;
  booted = true;

  applyLoggingSetting();
  configureLocale(getSettings().language);

  if (!settingsSubscribed) {
    settingsSubscribed = true;
    on('settings:general', applyLoggingSetting);
    on('settings:language', (language) => applyLanguageSetting(language));
  }

  initSettingsFeature();
  setDiagnose(diagnosePage);

  initShareButtonFeature();
  setMenuOpener((adapter, post, anchor) => {
    openPostMenu(adapter, post, { anchor });
  });
  initShareHotkeyFeature();
  setHotkeyMenuOpener((adapter, post, options = {}) => openPostMenu(adapter, post, {
    placement: options.placement === 'post' ? 'post' : 'center',
    returnFocus: options.returnFocus ?? null,
    onClose: options.onClose,
  }));
  setPanelOpener((tab) => openSettings(tab));
  initScreenshotFeature();

  registerMenuCommands({ openSettings, diagnose: diagnosePage });
  watchNavigation(resetOverlaysOnNavigation);

  if (resolveSite(currentLocation())) {
    applyShareButtonSettings();
  }
}
