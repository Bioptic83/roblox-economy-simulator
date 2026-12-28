'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const F = require('../src/format.js');
const M = require('../src/model.js');

test('several luck values are normalized, ordered and bounded', () => {
  assert.deepEqual(M.parseMultipliers('.5, 10, 1, 0.1'), [0.1, 0.5, 1, 10]);
  for (const text of ['1', '1,1.0', '1,2,3,4,5,6,7,8,9', '0,1', '1,,2', '1,11', '1,2x', '1,0x2']) {
    assert.throws(() => M.parseMultipliers(text), Error);
  }
});

test('percentages and rounded batch odds distinguish certainty and rarity', () => {
  assert.equal(F.percent(0), '0%');
  assert.equal(F.percent(1), '100%');
  assert.equal(F.percent(0.25, true), '25.00%');
  assert.equal(F.percent(1e-7), '<0.01%');
  assert.equal(F.detailedPercent(1e-7), '0.00001%');
  assert.equal(F.detailedPercent(1e-12), '1e-10%');
  assert.equal(F.percent(0.99999), '>99.99%');
  assert.equal(F.batchChance(0.5, 1), '>99.99%');
  assert.equal(F.batchChance(1, 1), '100%');
});

test('very large and very small values remain distinguishable from zero', () => {
  assert.equal(F.number(10000), '10,000');
  assert.equal(F.compact(1520000), '1.52M');
  assert.equal(F.number(0.00000051), '5.10e-7');
  assert.equal(F.number(1e30), '1.00e+30');
  assert.equal(F.number(Infinity), '—');
  assert.equal(F.compact(0), '0');
  assert.equal(F.shortInput(1000000000), '1B');
  assert.equal(F.shortInput(1200000), '1.2M');
  assert.equal(F.shortInput(1234567), '≈1.23M');
  assert.equal(F.shortInput(999999), '≈1M');
});

test('time formatting covers subsecond runs through multiple years', () => {
  assert.equal(F.duration(0), '0s');
  assert.equal(F.duration(0.25), '0.25s');
  assert.equal(F.duration(2.5), '2.5s');
  assert.equal(F.duration(59.8), '1m');
  assert.equal(F.duration(3723), '1h 2m');
  assert.equal(F.duration(90000), '1d 1h');
  assert.equal(F.duration(86400 * 365 * 3), '3y');
});

test('CSV quotes labels, preserves numeric signs and protects formula-like strings', () => {
  const rows = [['dog,cat', 'a "b"', '=1+1', '  +7', '@cmd', '-8', -8, 0, null]];
  assert.equal(F.csv(rows), '"dog,cat","a ""b""","\'=1+1","\'  +7","\'@cmd","\'-8",-8,0,""\r\n');
  assert.equal(F.csv([['\t=1+1']]), '"\'\t=1+1"\r\n');
});

test('text and filenames cannot add markup or paths', () => {
  assert.equal(F.escape(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;');
  assert.equal(F.filename('../../Mystic Égg'), 'rolllab-mystic-egg');
  assert.equal(F.filename('🪄'), 'rolllab-config');
  assert.equal(F.filename('CON'), 'rolllab-con');
});
