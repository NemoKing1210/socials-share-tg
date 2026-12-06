/**
 * Modal confirmation dialog.
 *
 * `confirmDialog` returns a promise that resolves exactly once with `true`
 * when the confirm button is pressed and `false` for Cancel, Escape or a
 * click on the overlay. The overlay is removed and page scrolling plus focus
 * are restored before the promise resolves.
 */
import { t } from '../../i18n/index.js';
import { el } from '../../utils/dom.js';
import { pageTheme } from '../../utils/theme.js';
import { lockPageScroll, unlockPageScroll } from '../../utils/scrollLock.js';

let dialogSeq = 0;

/**
 * Stamp the host page's theme on an injected overlay, so it follows the site
 * rather than the operating system. The class also redefines the `--sst-*`
 * tokens for the overlay's subtree.
 *
 * @param {HTMLElement} node
 */
function applyPageTheme(node) {
  node.classList.add(pageTheme() === 'dark' ? 'sst-theme-dark' : 'sst-theme-light');
}

/**
 * @param {object} [options]
 * @param {string} [options.title]
 * @param {string} [options.message]
 * @param {string} [options.confirmLabel]
 * @returns {Promise<boolean>}
 */
export function confirmDialog({
  title = '',
  message = '',
  confirmLabel = '',
} = {}) {
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(false);

  return new Promise((resolve) => {
    const previouslyFocused = document.activeElement;
    let settled = false;

    const overlay = el('div', 'sst-confirm');
    applyPageTheme(overlay);
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');

    const dialog = el('div', 'sst-confirm__dialog');
    overlay.appendChild(dialog);

    const titleId = `sst-confirm-title-${++dialogSeq}`;
    const titleNode = el('h2', 'sst-confirm__title', title);
    titleNode.id = titleId;
    overlay.setAttribute('aria-labelledby', titleId);
    dialog.appendChild(titleNode);
    if (message) dialog.appendChild(el('p', 'sst-confirm__message', message));

    const actions = el('div', 'sst-confirm__actions');
    const cancelButton = el('button', 'sst-btn sst-btn--ghost sst-confirm__cancel', t('settings.cancel'));
    cancelButton.type = 'button';
    const confirmButton = el('button', 'sst-btn sst-btn--primary sst-confirm__confirm', confirmLabel || t('settings.save'));
    confirmButton.type = 'button';
    actions.append(cancelButton, confirmButton);
    dialog.appendChild(actions);

    function onKeyDown(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      finish(false);
    }

    function finish(value) {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown, true);
      overlay.remove();
      unlockPageScroll();
      try {
        if (previouslyFocused && previouslyFocused.isConnected
          && typeof previouslyFocused.focus === 'function') {
          previouslyFocused.focus();
        }
      } catch {
        /* focus restoration is best-effort */
      }
      resolve(value);
    }

    cancelButton.addEventListener('click', () => finish(false));
    confirmButton.addEventListener('click', () => finish(true));
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) finish(false);
    });

    lockPageScroll();
    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKeyDown, true);
    confirmButton.focus();
  });
}
