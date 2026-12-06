/**
 * Sharing settings tab.
 *
 * Telegram target, the text template with a live preview, the post-text limit
 * and the per-action menu switches. `applyTemplate` comes from `utils/text.js`
 * so this tab never imports the share feature.
 *
 * The preview is a small Telegram chat mock: an incoming sample line and an
 * outgoing bubble that shows the rendered template. It is explicitly labelled
 * as a preview — it never pretends to be a real conversation.
 */
import { SHARE_TEXT_TRIM_MAX } from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { applyTemplate } from '../../../utils/text.js';
import { el } from '../../../utils/dom.js';
import { telegramIcon } from '../../../ui/icons.js';
import {
  createField,
  createNumberInput,
  createRow,
  createSection,
  createSelect,
  createSwitchRow,
  createTextArea,
} from '../controls.js';
import { getDraft } from '../panel.js';

/** Representative post used by the template preview. */
export const SAMPLE_VARS = Object.freeze({
  text: 'Hello world',
  title: 'Title',
  author: 'Ann',
  handle: '@ann',
  site: 'X (Twitter)',
});

/**
 * Build the Telegram-styled preview card.
 *
 * @param {string} template
 * @returns {{ chat: HTMLElement, preview: HTMLElement }}
 */
function createChatPreview(template) {
  const chat = el('div', 'sst-chat');

  const head = el('div', 'sst-chat__head');
  const mark = el('span', 'sst-chat__mark');
  mark.setAttribute('aria-hidden', 'true');
  const icon = telegramIcon();
  if (icon) {
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    mark.appendChild(icon);
  }
  head.appendChild(mark);
  head.appendChild(el('span', 'sst-chat__name', t('share.previewChat')));
  chat.appendChild(head);

  const stream = el('div', 'sst-chat__stream');
  const incoming = el('div', 'sst-chat__bubble sst-chat__bubble--in', t('share.previewSample'));
  incoming.setAttribute('aria-hidden', 'true');
  stream.appendChild(incoming);

  const preview = el('div', 'sst-chat__bubble sst-chat__bubble--out sst-share-preview');
  preview.dataset.sstSettingsOnly = 'true';
  preview.setAttribute('aria-live', 'polite');
  preview.textContent = applyTemplate(template, SAMPLE_VARS);
  stream.appendChild(preview);

  chat.appendChild(stream);
  return { chat, preview };
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderSharing(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  section.appendChild(createRow({
    label: t('share.target'),
    hint: t('share.targetDesc'),
    control: createSelect({
      options: [
        { value: 'web', label: t('share.targetWeb') },
        { value: 'desktop', label: t('share.targetDesktop') },
      ],
      value: draft.share.target,
      label: t('share.target'),
      onChange: (value) => {
        draft.share.target = value;
      },
    }),
  }));

  const { chat, preview } = createChatPreview(draft.share.textTemplate);

  section.appendChild(createField({
    label: t('share.template'),
    hint: `${t('share.templateDesc')} ${t('share.templateHint')}`,
    control: createTextArea({
      value: draft.share.textTemplate,
      label: t('share.template'),
      onChange: (value) => {
        draft.share.textTemplate = value;
        preview.textContent = applyTemplate(value, SAMPLE_VARS);
      },
    }),
  }));

  section.appendChild(createField({
    label: t('share.preview'),
    control: chat,
  }));

  section.appendChild(createRow({
    label: t('share.trim'),
    hint: t('share.trimDesc'),
    control: createNumberInput({
      value: draft.share.textTrim,
      min: 0,
      max: SHARE_TEXT_TRIM_MAX,
      label: t('share.trim'),
      onChange: (value) => {
        draft.share.textTrim = value;
      },
    }),
  }));

  const actions = createSection({
    title: t('share.actions'),
    hint: t('share.actionsDesc'),
    nested: true,
  });
  section.appendChild(actions);

  for (const key of Object.keys(draft.share.actions)) {
    actions.appendChild(createSwitchRow({
      checked: draft.share.actions[key] !== false,
      label: t(`share.action.${key}`),
      onChange: (value) => {
        draft.share.actions[key] = value;
      },
    }));
  }
}
