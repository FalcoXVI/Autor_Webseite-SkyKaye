/**
 * "Share article" / "Copy link" button. Uses the device's share sheet where the
 * browser offers one (phones, some desktops) and otherwise copies the page URL
 * to the clipboard, confirming the result in a live region.
 *
 * No dependencies. Exposes one global, `SkyShare`.
 */
(function () {
  var canShare = typeof navigator.share === 'function';
  var RESET_AFTER_MS = 2600;

  /** Copies via a hidden textarea — for insecure contexts and older browsers without the Clipboard API. */
  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    area.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  /**
   * Wires a button up. Its label becomes "Share article" or "Copy link",
   * depending on what the browser supports.
   * @param {HTMLButtonElement} button
   * @param {HTMLElement} status Live region (role="status") for the confirmation.
   * @param {function(): {title: string, text: string, url: string}} getData
   *   Called on every click, so it can return the entry that is shown by then.
   */
  function attach(button, status, getData) {
    var label = button.querySelector('[data-share-label]') || button;
    var defaultLabel = canShare ? 'Share article' : 'Copy link';
    var timer;
    label.textContent = defaultLabel;

    function confirm(message) {
      clearTimeout(timer);
      label.textContent = message;
      status.textContent = message;
      timer = setTimeout(function () {
        label.textContent = defaultLabel;
        status.textContent = '';
      }, RESET_AFTER_MS);
    }

    function copyLink(url) {
      copy(url)
        .then(function () { confirm('Link copied'); })
        .catch(function () { confirm('Copy failed — please copy the address bar'); });
    }

    button.addEventListener('click', function () {
      var data = getData();
      if (!canShare) { copyLink(data.url); return; }
      navigator.share(data).catch(function (err) {
        // Closing the share sheet is not an error; anything else falls back to copying.
        if (!err || err.name !== 'AbortError') copyLink(data.url);
      });
    });
  }

  window.SkyShare = { attach: attach };
})();
