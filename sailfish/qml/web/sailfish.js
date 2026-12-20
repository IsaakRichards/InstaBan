/*
 * InstaBan for Sailfish OS: the page side.
 *
 * Injected ahead of the shared inject.js, after rules.js. It gives inject.js
 * the same window.InstaBan bridge the Android build has, stops links to the
 * banned parts of Instagram before they load, and drives the page with the
 * Callback 8020's d-pad and keypad.
 *
 * Messages to QML travel as a DOM event that framescript.js passes on.
 */
(function () {
  var MODE = window.__instabanMode || 'main';
  var LOCKED = window.__instabanLocked || '';

  function send(msg) {
    try {
      document.dispatchEvent(new CustomEvent('instaban:msg', { detail: JSON.stringify(msg) }));
    } catch (e) { /* page is going away */ }
  }

  window.InstaBan = {
    doom: function () { send({ fn: 'doom' }); },
    openShared: function (url) { send({ fn: 'openShared', url: String(url) }); }
  };

  // ---------------------------------------------------------------------
  // The link wall. Android checks every navigation before it happens; the
  // Sailfish WebView can't, so links are checked here as they're tapped and
  // QML's URL watch catches whatever slips past (in-page navigation).
  // ---------------------------------------------------------------------
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href === '' || href.charAt(0) === '#' || /^javascript:/i.test(href)) return;
    var url;
    try { url = new URL(href, location.href).href; } catch (_) { return; }
    var r = route(url, MODE, LOCKED);
    if (r.action === 'allow') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    switch (r.action) {
      case 'viewer': send({ fn: 'openShared', url: url }); break;
      case 'external': send({ fn: 'open', url: r.target }); break;
      case 'close': send({ fn: 'back' }); break;
      case 'inbox': send({ fn: 'go', where: 'inbox' }); break;
      case 'doom': send({ fn: 'doom' }); break;
      case 'ignore': break;
      default: send({ fn: 'blocked' });
    }
  }, true);

  // ---------------------------------------------------------------------
  // D-pad and keypad.
  //   arrows      move a highlight between the things you can tap
  //               (scrolls when there's nothing further that way)
  //   OK / Enter  taps the highlighted thing, or starts typing in it
  //   back / Esc  leaves a text box, closes a pop-up, or goes back
  //   1 / 2       inbox / notifications (main window, when not typing)
  // ---------------------------------------------------------------------
  var TAPPABLE = [
    'a[href]', 'button', 'input:not([type="hidden"])', 'textarea', 'select',
    '[contenteditable="true"]', '[role="button"]', '[role="link"]', '[role="tab"]',
    '[role="menuitem"]', '[role="option"]', '[role="checkbox"]', '[role="switch"]',
    '[tabindex]:not([tabindex="-1"])', 'video'
  ].join(',');

  var current = null;
  var ring = null;

  function isTyping(el) {
    if (!el || el === document.body) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      return !/^(button|submit|reset|checkbox|radio|range|file|image|color)$/i.test(el.type || 'text');
    }
    return !!el.isContentEditable;
  }

  function rectOf(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
    // A container covering most of the screen isn't a button, whatever its role says.
    if (r.width * r.height > innerWidth * innerHeight * 0.6) return null;
    var cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') return null;
    if (el.closest('[aria-hidden="true"]')) return null;
    return r;
  }

  // Everything tappable on screen, outermost only: a chat row is one stop,
  // not three.
  function candidates() {
    var all = document.querySelectorAll(TAPPABLE);
    var kept = [];
    var keptSet = new Set();
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var r = rectOf(el);
      if (!r) continue;
      var inside = false;
      for (var p = el.parentElement; p; p = p.parentElement) {
        if (keptSet.has(p)) { inside = true; break; }
      }
      if (inside) continue;
      kept.push({ el: el, r: r });
      keptSet.add(el);
    }
    // In an open pop-up (a reel overlay, a menu), stay inside it.
    var dialogs = document.querySelectorAll('[role="dialog"]');
    var dialog = dialogs.length ? dialogs[dialogs.length - 1] : null;
    if (dialog) {
      var inDialog = kept.filter(function (c) { return dialog.contains(c.el); });
      if (inDialog.length) return inDialog;
    }
    return kept;
  }

  function score(dir, from, r) {
    var fx = (from.left + from.right) / 2, fy = (from.top + from.bottom) / 2;
    var cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    var main, side;
    if (dir === 'down' || dir === 'up') {
      main = dir === 'down' ? cy - fy : fy - cy;
      var overlapX = Math.min(from.right, r.right) - Math.max(from.left, r.left);
      side = overlapX > 0 ? 0 : Math.abs(cx - fx);
    } else {
      main = dir === 'right' ? cx - fx : fx - cx;
      var overlapY = Math.min(from.bottom, r.bottom) - Math.max(from.top, r.top);
      side = overlapY > 0 ? 0 : Math.abs(cy - fy);
    }
    if (main <= 2) return -1;
    return main + side * 3;
  }

  function highlight(el) {
    if (ring && ring !== el) {
      ring.style.removeProperty('outline');
      ring.style.removeProperty('outline-offset');
    }
    ring = el;
    if (el) {
      el.style.setProperty('outline', '3px solid #4da3ff', 'important');
      el.style.setProperty('outline-offset', '-3px', 'important');
    }
  }

  function select(el) {
    current = el;
    highlight(el);
    try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) { el.scrollIntoView(false); }
  }

  function scroller(from) {
    var start = from || document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (var n = start; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      var oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 10) return n;
    }
    return document.scrollingElement || document.documentElement;
  }

  function scrollStep(dir) {
    if (dir !== 'up' && dir !== 'down') return;
    var s = scroller(current);
    var page = s === document.scrollingElement || s === document.documentElement ? innerHeight : s.clientHeight;
    s.scrollBy(0, (dir === 'down' ? 1 : -1) * Math.round(page * 0.6));
  }

  function move(dir) {
    var list = candidates();
    var from = current && current.isConnected ? rectOf(current) : null;
    if (!from) {
      // Nothing highlighted yet: start at the edge you're moving away from.
      from = dir === 'up' ? { left: 0, right: innerWidth, top: innerHeight, bottom: innerHeight + 1 }
           : dir === 'left' ? { left: innerWidth, right: innerWidth + 1, top: 0, bottom: innerHeight }
           : dir === 'right' ? { left: -1, right: 0, top: 0, bottom: innerHeight }
           : { left: 0, right: innerWidth, top: -1, bottom: 0 };
    }
    var best = null, bestScore = Infinity;
    for (var i = 0; i < list.length; i++) {
      if (list[i].el === current) continue;
      var s = score(dir, from, list[i].r);
      if (s >= 0 && s < bestScore) { best = list[i].el; bestScore = s; }
    }
    if (best) select(best); else scrollStep(dir);
  }

  function activate() {
    if (!current || !current.isConnected) return false;
    if (isTyping(current) || current.tagName === 'SELECT') {
      current.focus();
      return true;
    }
    if (current.tagName === 'VIDEO') {
      if (current.paused) current.play(); else current.pause();
      return true;
    }
    current.click();
    return true;
  }

  function popupOpen() {
    return document.querySelector('[role="dialog"]') !== null;
  }

  function closePopup() {
    var dialogs = document.querySelectorAll('[role="dialog"]');
    var d = dialogs[dialogs.length - 1];
    var x = d.querySelector('svg[aria-label="Close"], svg[aria-label="Back"]');
    var btn = x && x.closest('button, [role="button"], a');
    if (btn) { btn.click(); return; }
    (document.activeElement || document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }

  var ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
                 Up: 'up', Down: 'down', Left: 'left', Right: 'right' };

  window.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var active = document.activeElement;
    var typing = isTyping(active);
    var dir = ARROWS[e.key];

    if (typing) {
      // Left/right and backspace edit the text; up/down and back leave the box.
      if (dir === 'up' || dir === 'down' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        active.blur();
        current = active;
        if (dir) move(dir); else highlight(active);
      }
      return;
    }

    if (dir) {
      e.preventDefault();
      e.stopPropagation();
      move(dir);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Select') {
      if (activate()) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack' || e.key === 'BrowserBack') {
      // Let Instagram close its own pop-up first.
      if (e.key === 'Escape' && popupOpen()) return;
      e.preventDefault();
      e.stopPropagation();
      if (popupOpen()) {
        closePopup();
        return;
      }
      send({ fn: 'back' });
      return;
    }
    if (MODE === 'main' && (e.key === '1' || e.key === '2')) {
      e.preventDefault();
      send({ fn: 'go', where: e.key === '1' ? 'inbox' : 'activity' });
    }
  }, true);

  // Touching the screen puts the highlight away.
  document.addEventListener('touchstart', function () { highlight(null); }, { capture: true, passive: true });
})();
