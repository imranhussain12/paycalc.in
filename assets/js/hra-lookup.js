/* City → HRA class lookup. Progressive enhancement: the mount point is empty in
   the HTML, so without JS the page still reads as the full classification tables. */
(function () {
  'use strict';

  var RATES = { X: 0.30, Y: 0.20, Z: 0.10 };
  var FLOORS = { X: 5400, Y: 3600, Z: 1800 };
  var LABEL = { X: 'Class X', Y: 'Class Y', Z: 'Class Z' };
  var STATE_PAGES = {
    'Kerala': '/hra/kerala',
    'Maharashtra': '/hra/maharashtra',
    'Punjab': '/hra/punjab',
    'Jammu & Kashmir': '/hra/jammu-kashmir',
    'Chandigarh': '/hra/chandigarh'
  };

  function norm(s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  function rupees(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  function build() {
    var mount = document.getElementById('city-lookup');
    if (!mount || !window.HRA_CITIES) return;

    var rows = window.HRA_CITIES.map(function (r) {
      var names = [r[0]].concat(r[3] ? r[3].split('|') : []);
      return {
        name: r[0], state: r[1], cls: r[2], note: r[4] || '',
        keys: names.map(norm), display: names.slice(1).join(', ')
      };
    });

    mount.innerHTML =
      '<div class="cl-head">' +
        '<label class="cl-label" for="cl-q">Find your city</label>' +
        '<p class="cl-sub">Type a city or town. Old and new names both work — Bangalore finds Bengaluru, Trichy finds Tiruchirappalli.</p>' +
      '</div>' +
      '<div class="cl-row">' +
        '<div class="cl-input-wrap">' +
          '<input id="cl-q" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. Nagpur, Trivandrum, Shimla" ' +
            'role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="cl-list"/>' +
          '<ul id="cl-list" class="cl-list" role="listbox" hidden></ul>' +
        '</div>' +
        '<div class="cl-basic">' +
          '<label for="cl-basic-in">Basic pay</label>' +
          '<div class="cl-prefix"><span>₹</span><input id="cl-basic-in" type="text" inputmode="numeric" value="44,900"/></div>' +
        '</div>' +
      '</div>' +
      '<div id="cl-result" class="cl-result" aria-live="polite"></div>';

    var q = document.getElementById('cl-q');
    var list = document.getElementById('cl-list');
    var out = document.getElementById('cl-result');
    var basicIn = document.getElementById('cl-basic-in');
    var matches = [];
    var active = -1;
    var chosen = null;

    function basic() {
      var n = parseInt(String(basicIn.value).replace(/[^0-9]/g, ''), 10);
      return (!n || n <= 0) ? 0 : n;
    }

    function search(term) {
      var t = norm(term);
      if (!t) return [];
      var starts = [], contains = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i], hitStart = false, hitIn = false;
        for (var k = 0; k < r.keys.length; k++) {
          if (r.keys[k].indexOf(t) === 0) { hitStart = true; break; }
          if (r.keys[k].indexOf(t) > -1) hitIn = true;
        }
        if (hitStart) starts.push(r);
        else if (hitIn) contains.push(r);
      }
      return starts.concat(contains).slice(0, 8);
    }

    function renderList() {
      if (!matches.length) { list.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
      list.innerHTML = matches.map(function (r, i) {
        return '<li role="option" id="cl-opt-' + i + '" aria-selected="' + (i === active) + '"' +
          (i === active ? ' class="is-active"' : '') + ' data-i="' + i + '">' +
          '<span class="cl-opt-name">' + r.name + '</span>' +
          '<span class="cl-opt-state">' + r.state + (r.display ? ' · ' + r.display : '') + '</span>' +
          '<span class="cl-badge cl-' + r.cls + '">' + r.cls + '</span></li>';
      }).join('');
      list.hidden = false;
      q.setAttribute('aria-expanded', 'true');
    }

    function renderResult() {
      if (!chosen) { out.innerHTML = ''; return; }
      var b = basic();
      var rate = RATES[chosen.cls];
      var hra = b ? Math.max(Math.round(b * rate), FLOORS[chosen.cls]) : 0;
      var floored = b > 0 && b * rate < FLOORS[chosen.cls];
      var statePage = STATE_PAGES[chosen.state];

      out.innerHTML =
        '<div class="cl-card cl-card-' + chosen.cls + '">' +
          '<div class="cl-card-top">' +
            '<div><p class="cl-city">' + chosen.name + '</p><p class="cl-state">' + chosen.state + '</p></div>' +
            '<div class="cl-class"><span class="cl-badge cl-' + chosen.cls + '">' + LABEL[chosen.cls] + '</span>' +
            '<span class="cl-rate">' + Math.round(rate * 100) + '% of basic pay</span></div>' +
          '</div>' +
          (b ? '<div class="cl-figures">' +
            '<div><span class="cl-fig-label">HRA a month</span><span class="cl-fig mono">' + rupees(hra) + '</span></div>' +
            '<div><span class="cl-fig-label">HRA a year</span><span class="cl-fig mono">' + rupees(hra * 12) + '</span></div>' +
            '<div><span class="cl-fig-label">Basic + HRA</span><span class="cl-fig mono">' + rupees(b + hra) + '</span></div>' +
          '</div>' : '<p class="cl-nobasic">Enter a basic pay to see the amount.</p>') +
          (floored ? '<p class="cl-note">The Class ' + chosen.cls + ' floor of ' + rupees(FLOORS[chosen.cls]) +
            ' a month applies, because ' + Math.round(rate * 100) + '% of this basic is less than that.</p>' : '') +
          (chosen.note ? '<p class="cl-note">' + chosen.note + '</p>' : '') +
          '<p class="cl-src">Central government rate, per the annexure to O.M. No. 2/5/2014-E.II(B) dated 21 July 2015.' +
            (statePage ? ' <a href="' + statePage + '">' + chosen.state + ' state employees follow a different scheme →</a>' : '') +
          '</p>' +
        '</div>';
    }

    function choose(i) {
      if (i < 0 || i >= matches.length) return;
      chosen = matches[i];
      q.value = chosen.name;
      matches = [];
      active = -1;
      renderList();
      renderResult();
    }

    function renderNoMatch(term) {
      var b = basic();
      var hra = b ? Math.max(Math.round(b * RATES.Z), FLOORS.Z) : 0;
      out.innerHTML =
        '<div class="cl-card cl-card-Z">' +
          '<div class="cl-card-top">' +
            '<div><p class="cl-city">' + term.replace(/[<>&]/g, '') + '</p>' +
            '<p class="cl-state">Not named in the annexure</p></div>' +
            '<div class="cl-class"><span class="cl-badge cl-Z">Class Z</span>' +
            '<span class="cl-rate">10% of basic pay</span></div>' +
          '</div>' +
          (b ? '<div class="cl-figures">' +
            '<div><span class="cl-fig-label">HRA a month</span><span class="cl-fig mono">' + rupees(hra) + '</span></div>' +
            '<div><span class="cl-fig-label">HRA a year</span><span class="cl-fig mono">' + rupees(hra * 12) + '</span></div>' +
            '<div><span class="cl-fig-label">Basic + HRA</span><span class="cl-fig mono">' + rupees(b + hra) + '</span></div>' +
          '</div>' : '') +
          '<p class="cl-note">The order ends by classifying every city and town it does not name as Z. So unless your office falls inside a listed urban agglomeration \u2014 check the Y table below for a nearby city marked (UA) \u2014 this posting is Class Z at 10%, with a floor of \u20B91,800 a month. Spelling variants are worth a second try before you take this as final.</p>' +
          '<p class="cl-src">Central government rate, per the annexure to O.M. No. 2/5/2014-E.II(B) dated 21 July 2015.</p>' +
        '</div>';
    }

    q.addEventListener('input', function () {
      matches = search(q.value);
      active = matches.length ? 0 : -1;
      renderList();
      var t = q.value.trim();
      if (!t) { chosen = null; out.innerHTML = ''; }
      else if (!matches.length && t.length >= 3) { chosen = null; renderNoMatch(t); }
    });

    q.addEventListener('keydown', function (e) {
      if (list.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, matches.length - 1); renderList(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); renderList(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape') { matches = []; renderList(); }
    });

    list.addEventListener('mousedown', function (e) {
      var li = e.target.closest('li[data-i]');
      if (li) { e.preventDefault(); choose(parseInt(li.getAttribute('data-i'), 10)); }
    });

    q.addEventListener('blur', function () { setTimeout(function () { matches = []; renderList(); }, 120); });
    basicIn.addEventListener('input', renderResult);

    mount.hidden = false;
  }

  /* Variant used on /tools/hra-calculator: name search that drives the existing
     class <select>, so the calculator keeps working exactly as before. */
  function buildPicker() {
    var mount = document.getElementById('city-picker');
    var sel = document.getElementById('hraCity');
    if (!mount || !sel || !window.HRA_CITIES) return;

    var rows = window.HRA_CITIES.map(function (r) {
      var names = [r[0]].concat(r[3] ? r[3].split('|') : []);
      return { name: r[0], state: r[1], cls: r[2], keys: names.map(norm), display: names.slice(1).join(', ') };
    });

    mount.innerHTML =
      '<label for="cp-q">Your city or town</label>' +
      '<div class="cl-input-wrap">' +
        '<input id="cp-q" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. Nagpur, Trivandrum, Shimla" ' +
          'role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="cp-list"/>' +
        '<ul id="cp-list" class="cl-list" role="listbox" hidden></ul>' +
      '</div>' +
      '<p class="hint" id="cp-hint">Sets the class below. ' + rows.length + ' cities, old names included. Not listed means Class Z.</p>';

    var q = document.getElementById('cp-q');
    var list = document.getElementById('cp-list');
    var hint = document.getElementById('cp-hint');
    var matches = [], active = -1;

    function find(term) {
      var t = norm(term);
      if (!t) return [];
      var a = [], b = [];
      rows.forEach(function (r) {
        var st = false, ins = false;
        r.keys.forEach(function (k) {
          if (k.indexOf(t) === 0) st = true;
          else if (k.indexOf(t) > -1) ins = true;
        });
        if (st) a.push(r); else if (ins) b.push(r);
      });
      return a.concat(b).slice(0, 8);
    }

    function render() {
      if (!matches.length) { list.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
      list.innerHTML = matches.map(function (r, i) {
        return '<li role="option" aria-selected="' + (i === active) + '"' + (i === active ? ' class="is-active"' : '') +
          ' data-i="' + i + '"><span class="cl-opt-name">' + r.name + '</span>' +
          '<span class="cl-opt-state">' + r.state + (r.display ? ' \u00B7 ' + r.display : '') + '</span>' +
          '<span class="cl-badge cl-' + r.cls + '">' + r.cls + '</span></li>';
      }).join('');
      list.hidden = false;
      q.setAttribute('aria-expanded', 'true');
    }

    function pick(i) {
      if (i < 0 || i >= matches.length) return;
      var r = matches[i];
      q.value = r.name;
      sel.value = r.cls;
      matches = []; active = -1; render();
      hint.textContent = r.name + ' is Class ' + r.cls + ' \u2014 ' + Math.round(RATES[r.cls] * 100) + '% of basic pay.';
      if (typeof window.recalc === 'function') window.recalc();
    }

    q.addEventListener('input', function () { matches = find(q.value); active = matches.length ? 0 : -1; render(); });
    q.addEventListener('keydown', function (e) {
      if (list.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, matches.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
      else if (e.key === 'Escape') { matches = []; render(); }
    });
    list.addEventListener('mousedown', function (e) {
      var li = e.target.closest('li[data-i]');
      if (li) { e.preventDefault(); pick(parseInt(li.getAttribute('data-i'), 10)); }
    });
    q.addEventListener('blur', function () { setTimeout(function () { matches = []; render(); }, 120); });

    mount.hidden = false;
  }

  /* Reusable autocomplete, exported for other calculators. Wires an <input> and a
     <ul> into a city search; calls onPick(row) when one is chosen. */
  window.cityAutocomplete = function (input, listEl, onPick) {
    if (!input || !listEl || !window.HRA_CITIES) return;
    var rows = window.HRA_CITIES.map(function (r) {
      var names = [r[0]].concat(r[3] ? r[3].split('|') : []);
      return { name: r[0], state: r[1], cls: r[2], note: r[4] || '', tpta: r[5] === 1,
               keys: names.map(norm), display: names.slice(1).join(', ') };
    });
    var matches = [], active = -1;

    function render() {
      if (!matches.length) { listEl.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
      listEl.innerHTML = matches.map(function (r, i) {
        return '<li role="option" aria-selected="' + (i === active) + '"' + (i === active ? ' class="is-active"' : '') +
          ' data-i="' + i + '"><span class="cl-opt-name">' + r.name + '</span>' +
          '<span class="cl-opt-state">' + r.state + (r.display ? ' \u00B7 ' + r.display : '') + '</span>' +
          '<span class="cl-badge cl-' + r.cls + '">' + r.cls + '</span></li>';
      }).join('');
      listEl.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }
    function pick(i) {
      if (i < 0 || i >= matches.length) return;
      var r = matches[i];
      input.value = r.name;
      matches = []; active = -1; render();
      onPick(r);
    }
    input.addEventListener('input', function () {
      var t = norm(input.value);
      if (!t) { matches = []; active = -1; render(); onPick(null); return; }
      var a = [], b = [];
      rows.forEach(function (r) {
        var st = false, ins = false;
        r.keys.forEach(function (k) {
          if (k.indexOf(t) === 0) st = true; else if (k.indexOf(t) > -1) ins = true;
        });
        if (st) a.push(r); else if (ins) b.push(r);
      });
      matches = a.concat(b).slice(0, 8);
      active = matches.length ? 0 : -1;
      render();
    });
    input.addEventListener('keydown', function (e) {
      if (listEl.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, matches.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
      else if (e.key === 'Escape') { matches = []; render(); }
    });
    listEl.addEventListener('mousedown', function (e) {
      var li = e.target.closest('li[data-i]');
      if (li) { e.preventDefault(); pick(parseInt(li.getAttribute('data-i'), 10)); }
    });
    input.addEventListener('blur', function () { setTimeout(function () { matches = []; render(); }, 120); });
  };

  function init() { build(); buildPicker(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
