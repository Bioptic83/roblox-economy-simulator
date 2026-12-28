(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build();
  else root.RollFormat = build();
})(globalThis, function () {
  'use strict';

  const chars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escape = s => String(s).replace(/[&<>"']/g, c => chars[c]);
  const numbers = new Map();

  function number(value, precision = 2) {
    if (!numbers.has(precision)) numbers.set(precision, new Intl.NumberFormat('en-US', {
      maximumFractionDigits: precision, minimumFractionDigits: 0,
    }));
    const a = Math.abs(value);
    if (!Number.isFinite(value)) return '—';
    if (a >= 1e12 || (a > 0 && a < 10 ** -precision)) return value.toExponential(2);
    return numbers.get(precision).format(value);
  }

  function compact(value) {
    const a = Math.abs(value);
    if (a >= 1e15) return number(value);
    for (const [size, symbol] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) {
      if (a >= size) return number(value / size, 2) + symbol;
    }
    return number(value, 3);
  }

  function shortInput(value) {
    const rounded = Number(value.toPrecision(3));
    const prefix = rounded === value ? '' : '≈';
    for (const [unit, suffix] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) {
      if (rounded >= unit) return prefix + Number((rounded / unit).toPrecision(3)) + suffix;
    }
    return prefix + String(rounded);
  }

  function percent(p, fixed = false) {
    if (p === 0 || p === 1) return `${p * 100}${fixed ? '.00' : ''}%`;
    if (p < 0.0001) return '<0.01%';
    if (p > 0.9999) return '>99.99%';
    return (fixed ? (p * 100).toFixed(2) : number(p * 100)) + '%';
  }

  function detailedPercent(p) {
    if (p > 0 && p < 0.0001) return Number((p * 100).toPrecision(4)) + '%';
    return percent(p, true);
  }

  function batchChance(perRoll, probability) {
    // A large finite batch can round up to 1 in floating point, even for a non-guaranteed drop.
    return perRoll < 1 && probability > 0.9999 ? '>99.99%' : percent(probability);
  }

  function duration(seconds) {
    if (!seconds) return '0s';
    if (seconds < 10) return number(seconds, 3) + 's';
    if (seconds >= 365 * 86400) return compact(seconds / (365 * 86400)) + 'y';
    const s = Math.round(seconds);
    const units = [[86400, 'd'], [3600, 'h'], [60, 'm'], [1, 's']];
    for (let i = 0; i < units.length; i++) {
      const [size, unit] = units[i];
      if (s < size) continue;
      const primary = `${Math.floor(s / size)}${unit}`;
      if (size === 1) return primary;
      const [nextSize, nextUnit] = units[i + 1];
      const next = Math.floor((s % size) / nextSize);
      return next === 0 ? primary : `${primary} ${next}${nextUnit}`;
    }
  }

  function csv(rows) {
    return rows.map(row => row.map(value => {
      if (typeof value === 'number' && Number.isFinite(value)) return String(value);
      const text = String(value ?? '');
      // Neutralize spreadsheet formulas in user-controlled labels. Leave signed numbers numeric.
      const clean = /^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(text) ? "'" + text : text;
      return `"${clean.replaceAll('"', '""')}"`;
    }).join(',')).join('\r\n') + '\r\n';
  }

  function filename(name) {
    const stem = name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/gu, '')
      .replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '');
    return `rolllab-${stem || 'config'}`;
  }

  return { escape, number, compact, shortInput, percent, detailedPercent, batchChance, duration, csv, filename };
});
