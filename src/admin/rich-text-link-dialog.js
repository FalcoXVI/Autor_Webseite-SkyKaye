/**
 * "Link einfügen" panel of the author's editor: a small form below the toolbar
 * with the link text and the address. Replaces the browser's prompt(), which
 * could not show the text and was easy to overlook.
 *
 * Only http(s) and mailto addresses are accepted; the website sanitizes the
 * stored HTML again when rendering (assets/js/rich-text.js).
 */

const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:'];

/**
 * Turns what the author typed into a safe link address.
 * "example.com" becomes "https://example.com", an e-mail address becomes "mailto:…".
 * @param {string} input
 * @returns {?string} The address, or null if it is not a web or e-mail link.
 */
export function normalizeHref(input) {
  let value = String(input || '').trim();
  if (!value) return null;
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(value)) value = 'mailto:' + value;
  else if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value.replace(/^\/+/, '');
  let url;
  try { url = new URL(value); } catch (e) { return null; }
  if (!ALLOWED_PROTOCOLS.includes(url.protocol)) return null;
  if (url.protocol !== 'mailto:' && !url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  return value;
}

function field(labelText, type) {
  const label = document.createElement('label');
  label.className = 'sky-link-panel__field';
  const caption = document.createElement('span');
  caption.textContent = labelText;
  const input = document.createElement('input');
  input.type = type;
  input.className = 'sky-link-panel__input';
  label.append(caption, input);
  return { label, input };
}

function actionButton(text, className) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'sky-link-panel__button ' + (className || '');
  el.textContent = text;
  return el;
}

/**
 * Creates the panel. It stays hidden until `open()` is called.
 * @param {import('@tiptap/core').Editor} editor
 * @returns {{el: HTMLElement, open: function(): void}}
 */
export function createLinkPanel(editor) {
  const el = document.createElement('div');
  el.className = 'sky-link-panel';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Link einfügen');

  const text = field('Text, der verlinkt wird', 'text');
  const address = field('Link-Adresse', 'text');
  address.input.placeholder = 'https://… oder name@beispiel.at';
  address.input.inputMode = 'url';
  const error = document.createElement('p');
  error.className = 'sky-link-panel__error';
  error.setAttribute('role', 'alert');
  error.hidden = true;

  const apply = actionButton('Übernehmen', 'is-primary');
  const remove = actionButton('Link entfernen');
  const cancel = actionButton('Abbrechen');
  const actions = document.createElement('div');
  actions.className = 'sky-link-panel__actions';
  actions.append(apply, remove, cancel);
  el.append(text.label, address.label, error, actions);

  let range = null;
  let originalText = '';

  function close() {
    el.hidden = true;
    editor.chain().focus().setTextSelection(range || editor.state.selection).run();
  }

  function showError(message) {
    error.textContent = message;
    error.hidden = false;
  }

  function submit() {
    const href = normalizeHref(address.input.value);
    const label = text.input.value.trim() || (href ? href.replace(/^mailto:/, '') : '');
    if (!href) {
      showError('Bitte eine Web-Adresse (z. B. https://instagram.com/…) oder eine E-Mail-Adresse eingeben.');
      address.input.focus();
      return;
    }
    const chain = editor.chain().focus().setTextSelection(range);
    if (range.from !== range.to && label === originalText) {
      // Same text: only set the link, so bold, italics etc. on it stay.
      chain.setLink({ href }).run();
    } else {
      chain.insertContentAt(range, { type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] }).run();
    }
    el.hidden = true;
  }

  apply.addEventListener('click', submit);
  cancel.addEventListener('click', close);
  remove.addEventListener('click', () => {
    editor.chain().focus().setTextSelection(range).unsetLink().run();
    el.hidden = true;
  });
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  });

  /** Opens the panel for the selection, or for the whole link the cursor is in. */
  function open() {
    if (editor.isActive('link')) editor.commands.extendMarkRange('link');
    const { from, to } = editor.state.selection;
    range = { from, to };
    originalText = editor.state.doc.textBetween(from, to, ' ');
    text.input.value = originalText;
    address.input.value = editor.getAttributes('link').href || '';
    remove.hidden = !editor.isActive('link');
    error.hidden = true;
    el.hidden = false;
    (originalText ? address.input : text.input).focus();
  }

  return { el, open };
}
