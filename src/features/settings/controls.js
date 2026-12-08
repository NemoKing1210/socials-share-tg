/**
 * Reusable form controls for the settings panel.
 *
 * Every control is a plain DOM node built with `el`, styled with `sst-`
 * classes and labelled accessibly: text inputs get an `aria-label` and rows
 * and fields wrap their text in a real `<label>` associated with the control.
 * The helpers never read settings or persist anything; they only report user
 * input through their `onChange` callbacks.
 */
import { el } from '../../utils/dom.js';
import { normalizeHexColor } from '../../utils/color.js';

let controlSeq = 0;

/**
 * Shield a form control from host skins that force colours on every input,
 * textarea or select with `!important`. An injected stylesheet loses that
 * fight regardless of specificity, but an inline `!important` declaration
 * wins it. Each declaration reads a `--sst-field-*` custom property, so the
 * stylesheet's hover and focus rules still work by redefining those tokens.
 *
 * @param {HTMLElement} control
 * @returns {HTMLElement} the same control
 */
export function shieldFieldControl(control) {
  if (!control || typeof control.getAttribute !== 'function'
    || typeof control.setAttribute !== 'function') return control;
  const shield = 'background-color: var(--sst-field-bg) !important; '
    + 'border-color: var(--sst-field-border) !important; '
    + 'color: var(--sst-field-text) !important;';
  const existing = control.getAttribute('style');
  if (existing && existing.includes('--sst-field-bg')) return control;
  // Written as an attribute, not `style.setProperty`, because the DOM CSSOM
  // drops `!important` from custom-property values in some engines.
  control.setAttribute('style', existing ? `${existing.replace(/;?\s*$/, ';')} ${shield}` : shield);
  return control;
}

const TONE_CLASSES = {
  primary: 'sst-btn sst-btn--primary',
  ghost: 'sst-btn sst-btn--ghost',
  danger: 'sst-btn sst-btn--danger',
};

/**
 * Give a control an id and connect the label to it. Buttons are labelable
 * elements, so `for` both names them for assistive technology and forwards a
 * label click natively; that is why no manual forwarding is attached once the
 * association exists. If a host ignores `for` for a button the label would be
 * inert, so the click is forwarded manually as a fallback.
 *
 * @param {HTMLLabelElement} label
 * @param {HTMLElement} control
 */
function associateLabel(label, control) {
  if (!control || typeof control !== 'object') return;
  if (!control.id) control.id = `sst-control-${++controlSeq}`;
  label.htmlFor = control.id;
  if (control.tagName !== 'BUTTON' || label.htmlFor) return;
  // Fallback for a host that does not forward label activation itself.
  label.addEventListener('click', (event) => {
    if (event.target === control || (typeof control.contains === 'function'
      && control.contains(event.target))) return;
    event.preventDefault();
    control.click();
  });
}

/**
 * @param {string} title
 * @param {string} [hint]
 * @param {Element|null} [icon] a leading glyph or avatar for the row
 * @returns {HTMLLabelElement}
 */
function buildLabel(title, hint, icon = null) {
  const label = el('label', icon ? 'sst-row__label sst-row__label--icon' : 'sst-row__label');
  if (icon) label.appendChild(icon);
  const text = el('span', 'sst-row__text');
  text.appendChild(el('span', 'sst-row__title', title));
  if (hint) text.appendChild(el('small', 'sst-hint', hint));
  label.appendChild(text);
  return label;
}

/**
 * A titled group of rows, rendered as a card the way the Telegram settings
 * screens group their options.
 *
 * The returned element is the section itself, but `appendChild`/`append`
 * forward into the card, so a caller can keep appending rows to the value it
 * got back. `section.card` exposes the card directly.
 *
 * @param {{ title?: string, hint?: string, nested?: boolean }} [options]
 * @returns {HTMLDivElement}
 */
export function createSection({ title = '', hint = '', nested = false } = {}) {
  const section = el('div', nested ? 'sst-section sst-section--nested' : 'sst-section');
  if (title) section.appendChild(el('h4', 'sst-section__title', title));
  if (hint) section.appendChild(el('p', 'sst-section__hint', hint));

  const card = el('div', 'sst-section__card');
  section.appendChild(card);

  // Rows belong in the card, not beside the header.
  const baseAppendChild = section.appendChild.bind(section);
  const baseAppend = section.append.bind(section);
  section.appendChild = (node) => {
    if (node === card || node.classList?.contains('sst-section__title')
      || node.classList?.contains('sst-section__hint')) {
      return baseAppendChild(node);
    }
    card.appendChild(node);
    return node;
  };
  section.append = (...nodes) => {
    for (const node of nodes) section.appendChild(node);
  };
  section.card = card;
  return section;
}

/**
 * A horizontal label/control row.
 *
 * @param {{ label?: string, hint?: string, control?: HTMLElement, icon?: Element|null }} [options]
 * @returns {HTMLDivElement}
 */
export function createRow({ label = '', hint = '', control = null, icon = null } = {}) {
  const row = el('div', 'sst-row');
  const labelNode = buildLabel(label, hint, icon);
  row.appendChild(labelNode);
  if (control) {
    row.appendChild(control);
    associateLabel(labelNode, control);
  }
  return row;
}

/**
 * A vertical label/control field for wider inputs.
 *
 * @param {{ label?: string, hint?: string, control?: HTMLElement }} [options]
 * @returns {HTMLDivElement}
 */
export function createField({ label = '', hint = '', control = null } = {}) {
  const field = el('div', 'sst-field');
  const labelNode = buildLabel(label, hint);
  field.appendChild(labelNode);
  if (control) {
    field.appendChild(control);
    associateLabel(labelNode, control);
  }
  return field;
}

/**
 * A row with an on/off switch.
 *
 * @param {object} options
 * @param {boolean} [options.checked]
 * @param {string} [options.label]
 * @param {string} [options.hint]
 * @param {Element|null} [options.icon]
 * @param {Element|null} [options.action] a trailing control beside the switch
 * @param {(checked: boolean) => void} [options.onChange]
 * @returns {HTMLDivElement}
 */
export function createSwitchRow({
  checked = false,
  label = '',
  hint = '',
  icon = null,
  action = null,
  onChange,
} = {}) {
  let state = Boolean(checked);
  const button = el('button', 'sst-switch');
  button.type = 'button';
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-checked', String(state));

  const toggle = () => {
    state = !state;
    button.setAttribute('aria-checked', String(state));
    if (typeof onChange === 'function') onChange(state);
  };

  button.addEventListener('click', toggle);
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      toggle();
    }
  });

  const row = createRow({ label, hint, icon, control: button });
  // A trailing action sits after the switch, never inside the label: a link
  // inside a label would toggle the switch as well as navigate.
  if (action) row.appendChild(action);
  return row;
}

/**
 * @param {object} options
 * @param {Array<{ value: string, label: string }>} [options.options]
 * @param {string} [options.value]
 * @param {string} [options.label]
 * @param {(value: string) => void} [options.onChange]
 * @returns {HTMLSelectElement}
 */
export function createSelect({
  options = [],
  value = '',
  label = '',
  onChange,
} = {}) {
  const select = el('select', 'sst-select');
  select.setAttribute('aria-label', label);
  for (const option of options) {
    if (!option) continue;
    const node = el('option', '', option.label);
    node.value = String(option.value);
    select.appendChild(node);
  }
  select.value = String(value);
  select.addEventListener('change', () => {
    if (typeof onChange === 'function') onChange(select.value);
  });
  return shieldFieldControl(select);
}

/**
 * A colour picker paired with a hex field.
 *
 * The native picker stays the primary control; the text field exists because
 * a hex value can be pasted or typed, and because some platforms style the
 * native swatch poorly. Both keep each other in sync and only report valid
 * colours: a half-typed value never overwrites the draft.
 *
 * @param {object} options
 * @param {string} [options.value]
 * @param {string} [options.label]
 * @param {(value: string) => void} [options.onChange]
 * @returns {HTMLDivElement}
 */
export function createColorInput({
  value = '#000000',
  label = '',
  onChange,
} = {}) {
  const initial = normalizeHexColor(value, '#000000');
  const wrap = el('div', 'sst-color');

  const picker = el('input', 'sst-color__picker');
  picker.type = 'color';
  picker.setAttribute('aria-label', label);
  picker.value = initial;

  const text = el('input', 'sst-input sst-color__text');
  text.type = 'text';
  text.setAttribute('aria-label', label);
  text.setAttribute('spellcheck', 'false');
  text.setAttribute('maxlength', '7');
  text.value = initial;

  const report = (color) => {
    if (typeof onChange === 'function') onChange(color);
  };

  picker.addEventListener('input', () => {
    text.value = picker.value;
    report(picker.value);
  });

  text.addEventListener('input', () => {
    const color = normalizeHexColor(text.value, '');
    if (!color) return;
    picker.value = color;
    report(color);
  });

  // Settle the text field on a complete value when it loses focus, so a short
  // `#abc` stays readable instead of looking like a typo.
  text.addEventListener('blur', () => {
    const color = normalizeHexColor(text.value, '');
    if (!color) {
      text.value = picker.value;
      return;
    }
    text.value = color;
  });

  shieldFieldControl(text);
  wrap.appendChild(picker);
  wrap.appendChild(text);
  return wrap;
}

/**
 * A native number input that clamps to `min`/`max` on change. An empty or
 * unparseable value is ignored so the callback only ever sees numbers.
 *
 * @param {object} options
 * @param {number} [options.value]
 * @param {number} [options.min]
 * @param {number} [options.max]
 * @param {string} [options.label]
 * @param {(value: number) => void} [options.onChange]
 * @returns {HTMLInputElement}
 */
export function createNumberInput({
  value,
  min,
  max,
  label = '',
  onChange,
} = {}) {
  const input = el('input', 'sst-input');
  input.type = 'number';
  input.setAttribute('aria-label', label);
  if (typeof min === 'number' && Number.isFinite(min)) input.setAttribute('min', String(min));
  if (typeof max === 'number' && Number.isFinite(max)) input.setAttribute('max', String(max));
  if (value !== undefined && value !== null) input.value = String(value);

  input.addEventListener('change', () => {
    if (input.value.trim() === '') return;
    const parsed = Number(input.value);
    if (!Number.isFinite(parsed)) return;
    let next = parsed;
    if (typeof min === 'number' && Number.isFinite(min)) next = Math.max(min, next);
    if (typeof max === 'number' && Number.isFinite(max)) next = Math.min(max, next);
    input.value = String(next);
    if (typeof onChange === 'function') onChange(next);
  });
  return shieldFieldControl(input);
}

/**
 * @param {object} options
 * @param {string} [options.value]
 * @param {string} [options.label]
 * @param {string} [options.placeholder]
 * @param {number} [options.maxLength]
 * @param {(value: string) => void} [options.onChange]
 * @returns {HTMLInputElement}
 */
export function createTextInput({
  value = '',
  label = '',
  onChange,
  placeholder = '',
  maxLength,
} = {}) {
  const input = el('input', 'sst-input');
  input.type = 'text';
  input.setAttribute('aria-label', label);
  if (placeholder) input.setAttribute('placeholder', placeholder);
  if (typeof maxLength === 'number' && Number.isFinite(maxLength) && maxLength > 0) {
    input.setAttribute('maxlength', String(maxLength));
  }
  input.value = String(value);
  input.addEventListener('input', () => {
    if (typeof onChange === 'function') onChange(input.value);
  });
  return shieldFieldControl(input);
}

/**
 * @param {object} options
 * @param {string} [options.value]
 * @param {string} [options.label]
 * @param {string} [options.placeholder]
 * @param {number} [options.maxLength]
 * @param {number} [options.rows]
 * @param {(value: string) => void} [options.onChange]
 * @returns {HTMLTextAreaElement}
 */
export function createTextArea({
  value = '',
  label = '',
  onChange,
  placeholder = '',
  maxLength,
  rows = 3,
} = {}) {
  const area = el('textarea', 'sst-input sst-textarea');
  area.setAttribute('aria-label', label);
  if (placeholder) area.setAttribute('placeholder', placeholder);
  if (typeof maxLength === 'number' && Number.isFinite(maxLength) && maxLength > 0) {
    area.setAttribute('maxlength', String(maxLength));
  }
  if (typeof rows === 'number' && Number.isFinite(rows)) area.rows = rows;
  area.value = String(value);
  area.addEventListener('input', () => {
    if (typeof onChange === 'function') onChange(area.value);
  });
  return shieldFieldControl(area);
}

/**
 * @param {object} options
 * @param {string} [options.label]
 * @param {'primary'|'ghost'|'danger'} [options.tone]
 * @param {(event: MouseEvent) => void} [options.onClick]
 * @returns {HTMLButtonElement}
 */
export function createButton({ label = '', tone = '', onClick } = {}) {
  const button = el('button', TONE_CLASSES[tone] ?? 'sst-btn');
  button.type = 'button';
  button.textContent = label;
  if (typeof onClick === 'function') button.addEventListener('click', onClick);
  return button;
}
