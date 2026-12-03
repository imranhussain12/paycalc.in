/* Transfer impact calculator — what a change of posting does to HRA and
   Transport Allowance.

   HRA:  annexure to DoE O.M. No. 2/5/2014-E.II(B), 21 July 2015, at the
         30/20/10 slab restored on 1 January 2024. Floors 5400/3600/1800.
   TA:   DoE O.M. No. 21/5/2017-E.II(B), 7 July 2017, as modified 2 August 2017.
         Paid as a base figure plus DA thereon. */
(function () {
  'use strict';

  var DA = 0.63;                                   /* July 2026, 28 Oct 2026 Cabinet */
  var HRA_RATE = { X: 0.30, Y: 0.20, Z: 0.10 };
  var HRA_FLOOR = { X: 5400, Y: 3600, Z: 1800 };
  var DISABLED_TA_MIN = 2250;
  var LEVELS = ['1','2','3','4','5','6','7','8','9','10','11','12','13','13A','14','15','16','17','18'];

  var from = null, to = null;

  function el(id) { return document.getElementById(id); }
  function num(v) { var n = parseInt(String(v).replace(/[^0-9]/g, ''), 10); return n > 0 ? n : 0; }
  function inr(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function signed(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + inr(Math.abs(n)); }

  function hra(basic, cls) {
    if (!basic) return 0;
    return Math.max(Math.round(basic * HRA_RATE[cls]), HRA_FLOOR[cls]);
  }

  /* Base figure, before DA is added on top. */
  function taBase(level, basic, higher) {
    var n = parseInt(level, 10);
    if (n >= 9) return higher ? 7200 : 3600;
    if (n >= 3) return higher ? 3600 : 1800;
    if (basic >= 24200) return higher ? 3600 : 1800;   /* O.M. of 2 August 2017 */
    return higher ? 1350 : 900;
  }

  function ta(level, basic, higher, doubled) {
    if (!basic) return 0;
    var base = taBase(level, basic, higher);
    if (doubled) base = Math.max(base * 2, DISABLED_TA_MIN);
    return Math.round(base * (1 + DA));
  }

  function row(label, a, b, cls) {
    var d = b - a;
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + label + '</th>' +
      '<td class="mono">' + inr(a) + '</td><td class="mono">' + inr(b) + '</td>' +
      '<td class="mono ' + (d > 0 ? 'tc-up' : d < 0 ? 'tc-down' : 'tc-flat') + '">' + signed(d) + '</td></tr>';
  }

  function reasons(basic, level, doubled) {
    var out = [];

    /* HRA */
    if (from.cls === to.cls) {
      out.push('Both postings are <strong>Class ' + from.cls + '</strong>, so HRA does not move at all — the percentage is identical, and HRA takes no account of what you actually pay in rent.');
    } else {
      out.push('<strong>' + from.name + '</strong> is Class ' + from.cls + ' at ' + Math.round(HRA_RATE[from.cls] * 100) +
        '%; <strong>' + to.name + '</strong> is Class ' + to.cls + ' at ' + Math.round(HRA_RATE[to.cls] * 100) +
        '%. That change alone accounts for ' + signed(hra(basic, to.cls) - hra(basic, from.cls)) + ' a month.');
    }

    /* Transport Allowance */
    if (from.tpta === to.tpta) {
      out.push(from.tpta
        ? 'Both are on the <strong>higher Transport Allowance</strong> list in the annexure to the 2017 order, so TA is unchanged.'
        : 'Neither is on the higher Transport Allowance list — only 19 cities are — so TA is unchanged.');
    } else {
      var gain = to.tpta;
      out.push('<strong>' + (gain ? to.name : from.name) + '</strong> is one of the 19 cities on the higher Transport Allowance list and <strong>' +
        (gain ? from.name : to.name) + '</strong> is not, so TA ' + (gain ? 'rises' : 'falls') + ' by ' +
        signed(ta(level, basic, to.tpta, doubled) - ta(level, basic, from.tpta, doubled)) + ' a month, DA included.');
    }

    /* Where the two orders disagree */
    var odd = [from, to].filter(function (c) { return c.cls === 'Y' && c.tpta; });
    if (odd.length) {
      out.push('Worth knowing: <strong>' + odd.map(function (c) { return c.name; }).join('</strong> and <strong>') +
        '</strong> ' + (odd.length > 1 ? 'are' : 'is') + ' Y class for HRA yet still on the higher Transport Allowance list. ' +
        'Only 11 of the 88 Y class cities are — the two orders were drawn up separately and their lists do not line up.');
    } else if (from.cls === to.cls && from.tpta !== to.tpta) {
      out.push('Same HRA class, different Transport Allowance. That is not an error: the HRA annexure of 2015 and the Transport Allowance annexure of 2017 use different lists.');
    }

    /* HRA floors */
    var fA = basic * HRA_RATE[from.cls] < HRA_FLOOR[from.cls];
    var fB = basic * HRA_RATE[to.cls] < HRA_FLOOR[to.cls];
    if (fA || fB) {
      out.push('At this basic pay the percentage falls below the minimum HRA, so the floor applies ' +
        (fA && fB ? 'at both postings' : 'at ' + (fA ? from.name : to.name)) +
        ' — ₹5,400 in X class, ₹3,600 in Y and ₹1,800 in Z.');
    }

    /* Level-specific rules */
    var n = parseInt(level, 10);
    if (n <= 2 && basic >= 24200) {
      out.push('At Level ' + level + ' with a basic pay of ' + inr(basic) + ' you are at or above the ₹24,200 line set by the modification of 2 August 2017, so TA is calculated at the Level 3–8 figure rather than the Level 1–2 one.');
    }
    if (n >= 14) {
      out.push('At Level 14 and above, if you are entitled to an official car you may instead opt for TA of ₹15,750 plus DA. This calculator shows the ordinary rate.');
    }
    return out;
  }

  function recalc() {
    var basic = num(el('tcBasic').value);
    var level = el('tcLevel').value;
    var doubled = el('tcDouble').checked;
    var ready = basic > 0 && from && to;

    el('tcEmpty').hidden = ready;
    el('tcResult').hidden = !ready;
    if (!ready) return;

    var da = Math.round(basic * DA);
    var hA = hra(basic, from.cls), hB = hra(basic, to.cls);
    var tA = ta(level, basic, from.tpta, doubled), tB = ta(level, basic, to.tpta, doubled);
    var gA = basic + da + hA + tA, gB = basic + da + hB + tB;
    var delta = gB - gA;

    el('tcHeadline').textContent = delta === 0 ? 'No change' : signed(delta);
    el('tcHeadline').className = 'result-value ' + (delta > 0 ? 'tc-up' : delta < 0 ? 'tc-down' : 'tc-flat');
    el('tcSub').textContent = delta === 0
      ? 'Moving from ' + from.name + ' to ' + to.name + ' leaves your pay exactly where it is.'
      : 'a month, and ' + signed(delta * 12) + ' a year — ' + from.name + ' → ' + to.name + ', with no change to basic pay.';

    el('tcFromHead').textContent = from.name;
    el('tcToHead').textContent = to.name;
    el('tcFromSub').textContent = 'Class ' + from.cls + (from.tpta ? ' · higher TA' : '');
    el('tcToSub').textContent = 'Class ' + to.cls + (to.tpta ? ' · higher TA' : '');

    el('tcRows').innerHTML =
      row('Basic pay', basic, basic) +
      row('Dearness Allowance (63%)', da, da) +
      row('House Rent Allowance', hA, hB) +
      row('Transport Allowance (incl. DA)', tA, tB) +
      row('Gross of these four', gA, gB, 'total-row');

    el('tcWhy').innerHTML = reasons(basic, level, doubled).map(function (r) { return '<li>' + r + '</li>'; }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var sel = el('tcLevel');
    if (!sel) return;
    LEVELS.forEach(function (lv) {
      var o = document.createElement('option');
      o.value = lv;
      o.textContent = 'Level ' + lv;
      if (lv === '7') o.selected = true;
      sel.appendChild(o);
    });

    if (typeof window.cityAutocomplete === 'function') {
      window.cityAutocomplete(el('tcFrom'), el('tcFromList'), function (r) { from = r; recalc(); });
      window.cityAutocomplete(el('tcTo'), el('tcToList'), function (r) { to = r; recalc(); });
    }
    ['tcBasic', 'tcLevel', 'tcDouble'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener(e.type === 'checkbox' ? 'change' : 'input', recalc);
    });

    var demo = el('tcDemo');
    if (demo) demo.addEventListener('click', function () {
      el('tcBasic').value = '44900';
      el('tcLevel').value = '7';
      el('tcFrom').value = 'Patna';
      el('tcTo').value = 'Mumbai';
      from = { name: 'Patna', state: 'Bihar', cls: 'Y', tpta: true };
      to = { name: 'Mumbai', state: 'Maharashtra', cls: 'X', tpta: true };
      recalc();
    });
  });
})();
