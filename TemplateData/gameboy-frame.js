/*!
 * GS GamePad UI Framework — vanilla JS helper (window.GSGamepadUI, alias window.GSGameBoyFrame).
 * Builds Bird Box 3D's Game Boy / handheld frame BLANK-SLATED: zero buttons are created by default.
 * Zero dependencies. Works with gameboy-frame.css.
 */
(function (global) {
  'use strict';

  var SLOT_NAMES = ['left', 'right', 'top', 'bottom', 'overlay'];

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  function resolve(container) {
    if (!container) return document.body;
    if (typeof container === 'string') {
      var found = document.querySelector(container);
      if (!found) throw new Error('GSGamepadUI.mount: container not found: ' + container);
      return found;
    }
    return container;
  }

  function slotEl(root, name) {
    if (SLOT_NAMES.indexOf(name) < 0) throw new Error('GSGamepadUI: unknown slot "' + name + '" (use ' + SLOT_NAMES.join(', ') + ')');
    return root.querySelector('.gsgp-slot-' + name);
  }

  /** Build the blank frame markup (no buttons, no text). */
  function buildMarkup() {
    var root = el('div', 'gsgp-device');

    var top = el('div', 'gsgp-topline');
    var topSlot = el('div', 'gsgp-slot gsgp-slot-top');
    topSlot.setAttribute('data-slot', 'top');
    top.appendChild(topSlot);

    var bezel = el('div', 'gsgp-bezel');
    var ledRow = el('div', 'gsgp-led-row');
    var led = el('span', 'gsgp-led');
    led.setAttribute('aria-hidden', 'true');
    ledRow.appendChild(led);

    var screen = el('div', 'gsgp-screen');
    var viewport = el('div', 'gsgp-viewport');
    var overlay = el('div', 'gsgp-slot gsgp-slot-overlay');
    overlay.setAttribute('data-slot', 'overlay');
    screen.appendChild(viewport);
    screen.appendChild(overlay);

    var chin = el('div', 'gsgp-chin');
    chin.setAttribute('aria-hidden', 'true');
    bezel.appendChild(ledRow);
    bezel.appendChild(screen);
    bezel.appendChild(chin);

    var deck = el('div', 'gsgp-deck');
    ['left', 'right', 'bottom'].forEach(function (n) {
      var s = el('div', 'gsgp-slot gsgp-slot-' + n);
      s.setAttribute('data-slot', n);
      deck.appendChild(s);
    });
    var speaker = el('div', 'gsgp-speaker');
    speaker.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 6; i++) speaker.appendChild(el('i'));
    deck.appendChild(speaker);

    root.appendChild(top);
    root.appendChild(bezel);
    root.appendChild(deck);
    return root;
  }

  function makeButton(opts) {
    opts = opts || {};
    var b = document.createElement('button');
    b.type = 'button';
    if (opts.id) b.id = opts.id;
    b.className = 'gsgp-btn' + (opts.className ? ' ' + opts.className : '');
    if (opts.label != null) {
      if (opts.html === true) b.innerHTML = opts.label; else b.textContent = opts.label;
    }
    if (opts.ariaLabel) b.setAttribute('aria-label', opts.ariaLabel);
    if (opts.style) {
      if (typeof opts.style === 'string') b.style.cssText = opts.style;
      else Object.keys(opts.style).forEach(function (k) { b.style[k] = opts.style[k]; });
    }
    if (typeof opts.onClick === 'function') b.addEventListener('click', opts.onClick);

    var down = function (e) {
      b.classList.add('down');
      if (typeof opts.onDown === 'function') opts.onDown(e);
    };
    var up = function (e) {
      if (!b.classList.contains('down')) return;
      b.classList.remove('down');
      if (typeof opts.onUp === 'function') opts.onUp(e);
    };
    b.addEventListener('pointerdown', function (e) { try { b.setPointerCapture(e.pointerId); } catch (_) {} down(e); });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(e); });
    b.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') up(e); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    return b;
  }

  function wrap(root) {
    var viewport = root.querySelector('.gsgp-viewport');
    var slots = {};
    SLOT_NAMES.forEach(function (n) { slots[n] = root.querySelector('.gsgp-slot-' + n); });

    var api = {
      root: root,
      screen: viewport,
      viewport: viewport,
      lens: root.querySelector('.gsgp-screen'),
      slots: slots,
      /** Put a canvas / element / selector into the screen viewport. */
      setScreen: function (content, replace) {
        if (typeof content === 'string') content = document.querySelector(content);
        if (!content) return viewport;
        if (replace !== false) viewport.innerHTML = '';
        viewport.appendChild(content);
        return viewport;
      },
      addButton: function (slot, opts) {
        var s = typeof slot === 'string' ? slotEl(root, slot) : slot;
        var b = makeButton(opts);
        s.appendChild(b);
        return b;
      },
      /** Put any element (joystick, custom control) into a slot. */
      addToSlot: function (slot, node) {
        var s = typeof slot === 'string' ? slotEl(root, slot) : slot;
        s.appendChild(node);
        return node;
      },
      clearSlot: function (slot) {
        var s = typeof slot === 'string' ? slotEl(root, slot) : slot;
        while (s.firstChild) s.removeChild(s.firstChild);
      },
      setLed: function (on) {
        root.classList.toggle('gsgp-led-off', !on);
        return api;
      },
      destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); }
    };
    return api;
  }

  /**
   * mount(container, options) -> frame API
   * options: { screen: Element|selector, led: true, pageBackground: false, replace: true }
   */
  function mount(container, options) {
    options = options || {};
    var host = resolve(container);
    var root = buildMarkup();
    if (options.replace !== false && host !== document.body) host.innerHTML = '';
    host.appendChild(root);
    if (options.pageBackground) document.body.classList.add('gsgp-page');
    var api = wrap(root);
    if (options.screen) api.setScreen(options.screen);
    if (options.led === false) api.setLed(false);
    return api;
  }

  /** Adopt frame markup already present in the page (e.g. static index.html) instead of rebuilding it. */
  function attach(root) {
    root = typeof root === 'string' ? document.querySelector(root) : root;
    if (!root) root = document.querySelector('.gsgp-device');
    if (!root) throw new Error('GSGamepadUI.attach: no .gsgp-device found');
    return wrap(root);
  }

  var GSGamepadUI = {
    name: 'GS GamePad UI Framework',
    version: '1.0.0',
    slots: SLOT_NAMES.slice(),
    mount: mount,
    attach: attach,
    /** Convenience: add a button to a slot of the first (or given) frame on the page. */
    addButton: function (slot, opts, root) { return attach(root).addButton(slot, opts); }
  };

  global.GSGamepadUI = GSGamepadUI;
  global.GSGameBoyFrame = GSGamepadUI; // alias
})(typeof window !== 'undefined' ? window : this);
