/**
 * AIUNITES phone menu. Adds a menu button when a page's top links do not fit on a narrow window.
 * Include once, at the end of the page: <script src="js/phone-menu.js" defer></script>
 * It copies the links already in the page's top menu, so there is nothing else to set up.
 * Do not add it to a page that already has its own menu button.
 */
(function () {
  'use strict';
  function start() {
    var nav = [].filter.call(document.querySelectorAll('nav,header'), function (n) { return !n.closest('.aiunites-bar,footer') && n.getBoundingClientRect().top < 200 && n.querySelector('a'); })[0];
    if (!nav) return;
    var SUB = '[class*="drop"],[class*="sub-"],[class*="submenu"]';
    var logo = nav.querySelector('[class*="logo"],[class*="brand"]') || nav.querySelector('a');

    // Links the page itself has switched off (for example "Log out" while signed out) stay off.
    function off(el) { for (; el && el !== nav; el = el.parentElement) if (el.hidden || el.style.display === 'none' || el.classList.contains('hidden')) return true; return false; }
    function links() {
      return [].filter.call(nav.querySelectorAll('a'), function (a) { return a !== btn && !logo.contains(a) && !a.contains(logo) && a.textContent.trim().length > 1 && !off(a); });
    }
    function fits(a) {
      var r = a.getBoundingClientRect();
      if (r.width < 3 || r.height < 3 || getComputedStyle(a).visibility === 'hidden' || r.left < -2 || r.right > innerWidth + 2) return false;
      for (var p = a.parentElement; p && p !== document.body; p = p.parentElement) {
        var s = getComputedStyle(p), q;
        if (+s.opacity === 0) return false;
        if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { q = p.getBoundingClientRect(); if (r.right > q.right + 2 || r.left < q.left - 2 || r.top >= q.bottom - 2) return false; }
      }
      return true;
    }

    var css = document.createElement('style');
    css.textContent =
      '.pm-btn{display:none;width:44px;height:44px;padding:0;border:0;background:none;color:inherit;cursor:pointer;align-items:center;justify-content:center;flex:none;z-index:2}' +
      '.pm-btn.pm-on{display:flex}.pm-btn svg{width:26px;height:26px;pointer-events:none}' +
      '.pm-panel{position:fixed;left:0;right:0;z-index:1099;display:none;flex-direction:column;overflow-y:auto;padding:8px 0 14px;box-shadow:0 14px 30px rgba(0,0,0,.45)}' +
      '.pm-panel.pm-on{display:flex}.pm-panel a{display:block;padding:12px 24px;font-size:16px;line-height:1.35;color:inherit;text-decoration:none}' +
      '.pm-panel a.pm-in{padding-left:42px;font-size:15px;opacity:.85}.pm-panel a:hover{background:rgba(128,128,128,.18)}' +
      '.pm-hide{display:none!important}.pm-btn:focus-visible,.pm-panel a:focus-visible{outline:2px solid #22d3ee;outline-offset:-2px}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'pm-btn'; btn.setAttribute('aria-label', 'Menu'); btn.setAttribute('aria-expanded', 'false');
    var LINES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="', OPEN = LINES + 'M4 7h16M4 12h16M4 17h16"/></svg>', CLOSE = LINES + 'M6 6l12 12M18 6L6 18"/></svg>';
    btn.innerHTML = OPEN;
    nav.appendChild(btn);
    var panel = document.createElement('div'); panel.className = 'pm-panel'; panel.id = 'pm-panel';
    document.body.appendChild(panel); btn.setAttribute('aria-controls', 'pm-panel');

    function colors() {
      var bg = [10, 10, 15];
      for (var e = nav; e; e = e.parentElement) { var m = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (m.length && (m.length < 4 || m[3] > .5)) { bg = m.slice(0, 3); break; } }
      var dark = bg[0] * .299 + bg[1] * .587 + bg[2] * .114 < 140;
      panel.style.background = 'rgb(' + bg + ')'; panel.style.color = btn.style.color = dark ? '#f3f4f6' : '#1f2937';
    }
    // Level with the logo at the right edge; moves left if something is already there.
    function place() {
      if (getComputedStyle(nav).position === 'static') nav.style.position = 'relative';
      btn.style.position = 'absolute';
      var n = nav.getBoundingClientRect(), l = logo.getBoundingClientRect(), right = 10, top = l.top + l.height / 2 - 22 - n.top;
      btn.style.top = Math.max(0, top) + 'px'; btn.style.right = right + 'px';
      var others = [].filter.call(nav.querySelectorAll('a,button,input'), function (o) { return o !== btn && !logo.contains(o) && fits(o); });
      for (var i = 0; i < 4; i++) {
        var b = btn.getBoundingClientRect(), hit = others.filter(function (o) { var r = o.getBoundingClientRect(); return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; })[0];
        if (!hit) break;
        var left = hit.getBoundingClientRect().left;
        if (left - 50 < l.right) { hit.classList.add('pm-hide'); others.splice(others.indexOf(hit), 1); continue; } // no room beside the logo: it is in the menu instead
        right = n.right - left + 6; btn.style.right = right + 'px';
      }
    }
    function close() { panel.classList.remove('pm-on'); btn.setAttribute('aria-expanded', 'false'); btn.innerHTML = OPEN; }
    function check() {
      close(); btn.classList.remove('pm-on');
      [].forEach.call(nav.querySelectorAll('.pm-hide'), function (h) { h.classList.remove('pm-hide'); });
      if (innerWidth > 1100) return;
      if (links().some(function (a) { return !a.closest(SUB) && !fits(a); })) { btn.classList.add('pm-on'); colors(); place(); }
    }
    function open() {
      panel.textContent = ''; colors();
      var seen = {};
      links().forEach(function (a) {
        var href = a.getAttribute('href') || '', text = a.textContent.trim().replace(/\s+/g, ' ').replace(/\s*[▾▼]$/, ''), id = text + '|' + href;
        if (seen[id]) return; seen[id] = 1;
        var real = href && href !== '#' && !/^javascript:/i.test(href), c = document.createElement('a');
        if (!real && !a.onclick && a.parentElement.querySelector(SUB)) return; // only opens a drop-down; its links are listed instead
        c.href = real ? a.href : '#'; c.textContent = text; if (a.target) { c.target = a.target; c.rel = 'noopener'; }
        if (a.closest(SUB)) c.className = 'pm-in';
        c.addEventListener('click', function (e) { if (!real) { e.preventDefault(); a.click(); } close(); });
        panel.appendChild(c);
      });
      var b = Math.max(0, Math.round(nav.getBoundingClientRect().bottom));
      panel.style.top = b + 'px'; panel.style.maxHeight = 'calc(100vh - ' + b + 'px)';
      panel.classList.add('pm-on'); btn.setAttribute('aria-expanded', 'true'); btn.innerHTML = CLOSE;
    }
    btn.addEventListener('click', function (e) { e.stopPropagation(); if (panel.classList.contains('pm-on')) close(); else open(); });
    document.addEventListener('click', function (e) { if (!panel.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('pm-on')) { close(); btn.focus(); } });
    var w = innerWidth, t;
    addEventListener('resize', function () { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(check, 120); });
    addEventListener('load', check);
    check();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
