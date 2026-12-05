/* HRA tax decider — the Rule 279 exemption, and old regime against new.

   Exemption: least of (a) HRA received, (b) rent paid minus 10% of salary,
   (c) 50% of salary in the eight named cities or 40% elsewhere.
   Income-tax Act, 2025 (in force 1 April 2026); computation in Rule 279 of the
   Income-tax Rules, 2026 — the provision formerly known as section 10(13A)
   read with Rule 2A. "Salary" is basic pay plus DA (which counts towards
   retirement benefits for government employees) plus commission on turnover.

   New-regime figures match /tools/income-tax-calculator. */
(function () {
  'use strict';

  /* The eight cities where the 50% limb applies. The Income-tax Rules name
     cities; they do not adopt the Department of Expenditure's urban
     agglomerations, so a posting inside an agglomeration is not assumed. */
  var METRO_50 = ['Ahmedabad', 'Bengaluru', 'Chennai', 'Delhi', 'Hyderabad', 'Kolkata', 'Mumbai', 'Pune'];
  var HRA_RATE = { X: 0.30, Y: 0.20, Z: 0.10 };
  var HRA_FLOOR = { X: 5400, Y: 3600, Z: 1800 };

  var OLD_SLABS = [
    { upto: 250000, rate: 0 },
    { upto: 500000, rate: 0.05 },
    { upto: 1000000, rate: 0.20 },
    { upto: Infinity, rate: 0.30 }
  ];
  var NEW_SLABS = [
    { upto: 400000, rate: 0 },
    { upto: 800000, rate: 0.05 },
    { upto: 1200000, rate: 0.10 },
    { upto: 1600000, rate: 0.15 },
    { upto: 2000000, rate: 0.20 },
    { upto: 2400000, rate: 0.25 },
    { upto: Infinity, rate: 0.30 }
  ];
  var OLD_STD = 50000, NEW_STD = 75000;
  var OLD_REBATE_LIMIT = 500000, OLD_REBATE_MAX = 12500;
  var NEW_REBATE_LIMIT = 1200000;

  var CAP_80C = 150000, CAP_80CCD1B = 50000, CAP_80D = 100000, CAP_24B = 200000;

  var city = null, hraTouched = false;

  function el(id) { return document.getElementById(id); }
  function num(id) { var n = parseInt(String(el(id).value).replace(/[^0-9]/g, ''), 10); return n > 0 ? n : 0; }
  function inr(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }

  function slabTax(taxable, slabs) {
    var tax = 0, prev = 0;
    for (var i = 0; i < slabs.length; i++) {
      var upper = Math.min(taxable, slabs[i].upto);
      if (upper > prev) tax += (upper - prev) * slabs[i].rate;
      prev = slabs[i].upto;
      if (taxable <= prev) break;
    }
    return tax;
  }

  function oldSurcharge(taxable, tax) {
    var r = 0;
    if (taxable > 50000000) r = 0.37;
    else if (taxable > 20000000) r = 0.25;
    else if (taxable > 10000000) r = 0.15;
    else if (taxable > 5000000) r = 0.10;
    return tax * r;
  }
  function newSurcharge(taxable, tax) {
    var r = 0;
    if (taxable > 20000000) r = 0.25;
    else if (taxable > 10000000) r = 0.15;
    else if (taxable > 5000000) r = 0.10;
    return tax * r;
  }

  /* Rule 279: least of the three limbs. All figures annual. */
  function exemption(hraYear, rentYear, salaryYear, isMetro) {
    var a = hraYear;
    var b = Math.max(0, rentYear - 0.10 * salaryYear);
    var c = (isMetro ? 0.50 : 0.40) * salaryYear;
    var least = Math.min(a, b, c);
    return { a: a, b: b, c: c, least: Math.max(0, Math.round(least)) };
  }

  function oldTax(grossYear, exemptYear, ded, nps) {
    var income = Math.max(0, grossYear - exemptYear - OLD_STD - nps - ded);
    var tax = slabTax(income, OLD_SLABS);
    if (income <= OLD_REBATE_LIMIT) tax = Math.max(0, tax - OLD_REBATE_MAX);
    var sur = oldSurcharge(income, tax);
    return { income: income, total: Math.round((tax + sur) * 1.04) };
  }

  function newTax(grossYear, nps) {
    var income = Math.max(0, grossYear - NEW_STD - nps);
    var tax = slabTax(income, NEW_SLABS);
    if (income <= NEW_REBATE_LIMIT) tax = 0;
    else {
      var excess = income - NEW_REBATE_LIMIT;
      if (tax > excess) tax = excess;          /* marginal relief */
    }
    var sur = newSurcharge(income, tax);
    return { income: income, total: Math.round((tax + sur) * 1.04) };
  }

  function metroStatus() {
    if (!city) return { metro: false, caution: '' };
    if (METRO_50.indexOf(city.name) > -1) return { metro: true, caution: '' };
    if (city.cls === 'X') {
      return { metro: false, caution: '<strong>' + city.name + '</strong> draws the 30% X class HRA because it sits inside a classified urban agglomeration, but the Income-tax Rules name eight cities and ' + city.name + ' is not one of them. The 40% limb is used here. If your employer certifies otherwise, check with your DDO before filing.' };
    }
    return { metro: false, caution: '' };
  }

  function recalc() {
    var basic = num('htBasic');
    var daPct = parseFloat(el('htDa').value) || 0;
    var hra = num('htHra');
    var rent = num('htRent');
    var other = num('htOther');
    var nps = num('htNps');
    var ded = Math.min(num('htC'), CAP_80C) + Math.min(num('ht1b'), CAP_80CCD1B) +
              Math.min(num('htD'), CAP_80D) + Math.min(num('htLoan'), CAP_24B);

    var ready = basic > 0;
    el('htEmpty').hidden = ready;
    el('htResult').hidden = !ready;
    if (!ready) return;

    var da = Math.round(basic * daPct / 100);
    var salaryYear = (basic + da) * 12;                 /* "salary" for Rule 279 */
    var grossYear = (basic + da + hra) * 12 + other;
    var ms = metroStatus();
    var ex = exemption(hra * 12, rent * 12, salaryYear, ms.metro);

    var o = oldTax(grossYear, ex.least, ded, nps);
    var n = newTax(grossYear, nps);
    var diff = n.total - o.total;                        /* positive = old wins */

    /* Verdict */
    el('htVerdict').textContent = diff > 0 ? 'Old regime' : diff < 0 ? 'New regime' : 'Line ball';
    el('htVerdict').className = 'result-value ' + (diff > 0 ? 'tc-up' : diff < 0 ? 'tc-down' : 'tc-flat');
    el('htVerdictSub').textContent = diff === 0
      ? 'Both regimes cost you exactly the same. Take the new regime — it needs no proof of rent or investments.'
      : 'saves you ' + inr(Math.abs(diff)) + ' this year' +
        (diff > 0 ? ', but only if you can produce the rent receipts and the investment proofs.' : '.');

    /* Exemption breakdown */
    var limbs = [
      ['HRA actually received', ex.a],
      ['Rent paid minus 10% of salary', ex.b],
      [(ms.metro ? '50' : '40') + '% of salary', ex.c]
    ];
    var min = Math.min(ex.a, ex.b, ex.c);
    el('htLimbs').innerHTML = limbs.map(function (l) {
      var win = l[1] === min;
      return '<tr' + (win ? ' class="total-row"' : '') + '><th scope="row">' + l[0] + (win ? ' ← least' : '') +
        '</th><td class="mono">' + inr(l[1]) + '</td></tr>';
    }).join('');
    el('htExempt').textContent = inr(ex.least);
    el('htTaxableHra').textContent = inr(Math.max(0, ex.a - ex.least));

    /* Side by side */
    function r(label, a, b, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + label + '</th>' +
        '<td class="mono">' + inr(a) + '</td><td class="mono">' + inr(b) + '</td></tr>';
    }
    el('htRows').innerHTML =
      r('Gross salary', grossYear, grossYear) +
      r('HRA exemption', ex.least, 0) +
      r('Standard deduction', OLD_STD, NEW_STD) +
      r("Employer's NPS", nps, nps) +
      r('80C, 80CCD(1B), 80D, 24(b)', ded, 0) +
      r('Taxable income', o.income, n.income) +
      r('Tax, cess included', o.total, n.total, 'total-row');

    /* Break-even rent */
    var be = el('htBreakeven');
    if (diff > 0) {
      be.innerHTML = 'At ' + inr(rent) + ' a month you are ahead under the old regime. ' +
        'It stays ahead down to about <strong>' + inr(breakevenRent(basic, da, hra, other, nps, ded, ms.metro, grossYear, n.total)) +
        ' a month</strong> in rent — below that, the new regime takes over.';
    } else {
      var needed = breakevenRent(basic, da, hra, other, nps, ded, ms.metro, grossYear, n.total);
      be.innerHTML = needed === null
        ? 'Higher rent would not change the result. Even with your whole HRA exempt, the old regime does not beat the new one at these deductions — it would take larger deductions.'
        : 'The old regime would need rent of about <strong>' + inr(needed) + ' a month</strong> to beat the new regime at these deductions. ' +
          (rent ? 'You pay ' + inr(rent) + '.' : '');
    }

    el('htCaution').innerHTML = ms.caution;
    el('htCaution').hidden = !ms.caution;
  }

  /* Lowest monthly rent at which the old regime wins. null if it never does. */
  function breakevenRent(basic, da, hra, other, nps, ded, metro, grossYear, newTotal) {
    var salaryYear = (basic + da) * 12;
    for (var m = 0; m <= 300000; m += 250) {
      var ex = exemption(hra * 12, m * 12, salaryYear, metro);
      if (oldTax(grossYear, ex.least, ded, nps).total <= newTotal) return m;
    }
    return null;
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!el('htBasic')) return;

    if (typeof window.cityAutocomplete === 'function') {
      window.cityAutocomplete(el('htCity'), el('htCityList'), function (r) {
        city = r;
        if (r) {
          var basic = num('htBasic');
          if (basic > 0) el('htHra').value = String(Math.max(Math.round(basic * HRA_RATE[r.cls]), HRA_FLOOR[r.cls]));
          el('htCityNote').textContent = r.name + ' — Class ' + r.cls + ', so HRA is ' +
            Math.round(HRA_RATE[r.cls] * 100) + '% of basic pay. ' +
            (METRO_50.indexOf(r.name) > -1
              ? 'It is one of the eight cities where the exemption uses the 50% limb.'
              : 'The exemption uses the 40% limb.');
        } else {
          el('htCityNote').textContent = '';
        }
        recalc();
      });
    }

    el('htHra').addEventListener('input', function () { hraTouched = true; });
    el('htBasic').addEventListener('input', function () {
      var b = num('htBasic');
      if (city && !hraTouched && b > 0) el('htHra').value = String(Math.max(Math.round(b * HRA_RATE[city.cls]), HRA_FLOOR[city.cls]));
    });

    ['htBasic','htDa','htHra','htRent','htOther','htNps','htC','ht1b','htD','htLoan'].forEach(function (id) {
      var e = el(id);
      if (e) e.addEventListener('input', recalc);
    });

    var demo = el('htDemo');
    if (demo) demo.addEventListener('click', function () {
      el('htBasic').value = '67700';
      el('htDa').value = '63';
      el('htHra').value = '20310';
      el('htRent').value = '28000';
      el('htCity').value = 'Delhi';
      el('htC').value = '150000';
      el('ht1b').value = '50000';
      el('htD').value = '25000';
      city = { name: 'Delhi', state: 'Delhi', cls: 'X' };
      el('htCityNote').textContent = 'Delhi — Class X, so HRA is 30% of basic pay. It is one of the eight cities where the exemption uses the 50% limb.';
      recalc();
    });
  });
})();
