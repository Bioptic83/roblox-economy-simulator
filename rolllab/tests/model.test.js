'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const M = require('../src/model.js');
const presets = require('../src/presets.js');
const starter = presets[0];
const fresh = () => structuredClone(starter);
const close = (a, b, tolerance = 1e-12) =>
  assert.ok(Math.abs(a - b) <= tolerance * Math.max(Math.abs(b), 1), `${a} ≈ ${b}`);
const sum = numbers => numbers.reduce((total, n) => total + n, 0);

test('each bundled example matches a valid preset, round-trips and is independent', () => {
  const root = join(__dirname, '..', 'examples');
  const files = readdirSync(root).filter(file => file.endsWith('.json'));
  assert.equal(files.length, presets.length);
  for (const file of files) {
    const example = M.parseConfig(readFileSync(join(root, file), 'utf8'));
    assert.deepEqual(example, presets.find(p => p.name === example.name));
    assert.deepEqual(M.parseConfig('\uFEFF' + JSON.stringify(example)), example);
    const copy = M.validateConfig(example);
    copy.drops[0].weight = 0;
    copy.rebirth.count = 0;
    assert.notDeepEqual(example.drops, copy.drops);
    assert.notDeepEqual(example.rebirth, copy.rebirth);
  }
});

test('errors are actionable and no malformed config is accepted', () => {
  assert.throws(() => M.parseConfig('['), /Invalid JSON/);
  assert.throws(() => M.parseConfig('💜'.repeat(33000)), /128 KiB/);
  assert.throws(() => M.parseConfig('null'), /object/);
  assert.throws(() => M.parseConfig(JSON.stringify(starter).replace(/^{/, '{"__proto__":{},')), /unknown/);
  for (const change of [
    c => c.version++, c => { delete c.rebirth; }, c => c.drops = [], c => c.name = '\t',
    c => c.drops.push(c.drops[1]), c => c.drops[1].name = '  DOG ',
    c => c.drops[0].name = 'x\nz', c => c.drops[0].rarity = '???',
    c => c.drops[0].icon = 'external.svg', c => c.drops[0].weight = Infinity,
    c => c.drops = Array(33).fill(c.drops[1]), c => c.drops.forEach(d => d.weight = 0),
    c => c.simulation.seed = -1, c => c.simulation.seed = 2 ** 32, c => c.simulation.seed = 1.5,
    c => c.simulation.rolls = 0, c => c.simulation.rolls = 1e6 + 1, c => c.simulation.rolls = '10',
    c => c.simulation.luck = 0, c => c.simulation.luck = 10.1, c => c.economy.baseCost = -1,
    c => c.economy.costGrowth = 0.9, c => c.economy.levels = 1.1, c => c.economy.baseIncome = 0,
    c => c.rebirth.count = 51, c => c.rebirth.mode = 'other', c => c.rebirth.firstCost = NaN,
    c => c.rebirth.bonusPercent = -1, c => c.rebirth.costGrowth = 11, c => c.rebirth.extra = {},
    c => c.drops[0].weight = 0.00001,
  ]) {
    const config = fresh();
    change(config);
    assert.throws(() => M.validateConfig(config), Error, change.toString());
  }
});

test('ordinary weights are normalized independently of scale', () => {
  const chances = [0.45, 0.27, 0.15, 0.08, 0.04, 0.01];
  assert.deepEqual(M.distribution(starter.drops), chances);
  assert.deepEqual(M.distribution(starter.drops.map(d => ({ ...d, weight: d.weight / 2 }))), chances);
});

test('rarity exponent changes relative odds, even at luck below one', () => {
  const pair = [starter.drops[0], { ...starter.drops.at(-1), weight: 450 }];
  assert.deepEqual(M.distribution(pair, 2), [1 / 3, 2 / 3]);
  assert.deepEqual(M.distribution(pair, 0.5), [2 / 3, 1 / 3]);
  pair[1].rarity = 'Common';
  assert.deepEqual(M.distribution(pair, 10), [0.5, 0.5]);
  const p = M.distribution(starter.drops, 3);
  close(p[2] / p[0], (150 / 450) * Math.pow(3, 0.4));
});

test('normalized probabilities across randomized valid weights and rarities', () => {
  const random = M.generator(222);
  for (let run = 0; run < 200; run++) {
    const items = Array.from({ length: 1 + Math.floor(random() * 32) }, (_, i) => ({
      name: `Drop ${i}`, rarity: M.RARITIES[Math.floor(random() * 6)], icon: 'egg',
      weight: i && random() < 0.1 ? 0 : 10 ** (random() * 12 - 3),
    }));
    const p = M.distribution(items, 0.1 + random() * 9.9);
    close(sum(p), 1);
    p.forEach((n, i) => {
      assert.ok(n >= 0 && n <= 1);
      assert.equal(n === 0, items[i].weight === 0);
    });
  }
});

test('single active result always wins, including leading/trailing zeros and a single roll', () => {
  const items = fresh().drops;
  items.forEach((d, i) => d.weight = i === 2 ? 0.001 : 0);
  assert.deepEqual(M.simulate(items, { luck: 0.1, rolls: 10000, seed: 0 }).counts,
    [0, 0, 10000, 0, 0, 0]);
  assert.deepEqual(M.simulate([items[2]], { luck: 10, rolls: 1, seed: M.MAX_SEED }).counts, [1]);
});

test('seed zero, automatic seeding, stable sequence and chunk invariance', () => {
  const { drops, simulation } = starter;
  const result = M.simulate(drops, simulation, () => 0);
  assert.equal(result.seed, 0);
  assert.deepEqual(result.counts, [4482, 2764, 1446, 780, 410, 118]);
  const run = M.createRun(drops, { ...simulation, seed: 0 });
  assert.throws(() => run.advance(0));
  assert.equal(run.advance(25), 25);
  assert.throws(() => run.result(), /progress/);
  while (run.advance(99) < simulation.rolls) { /* chunk through the rest */ }
  assert.deepEqual(run.result(), result);
  assert.notDeepEqual(M.simulate(drops, simulation, () => 1).counts, result.counts);
});

test('one million draws conserve count and track the theoretical distribution', () => {
  const result = M.simulate(presets[1].drops, { rolls: 1000000, luck: 2.5, seed: 2026 });
  assert.equal(sum(result.counts), result.rolls);
  result.chances.forEach((p, i) => {
    const sigma = Math.sqrt(result.rolls * p * (1 - p));
    assert.ok(Math.abs(result.counts[i] - result.rolls * p) < 5 * sigma);
  });
});

test('independent roll odds, quantiles, exact boundaries and tiny probabilities', () => {
  assert.equal(M.atLeastOne(1, 0), 0);
  assert.equal(M.atLeastOne(1, 1), 1);
  assert.equal(M.atLeastOne(0, 12000), 0);
  assert.equal(M.atLeastOne(0.5, 2), 0.75);
  close(M.atLeastOne(1e-15, 1000000), 9.999999995e-10, 1e-20);
  assert.equal(M.rollsFor(0), Infinity);
  assert.equal(M.rollsFor(1), 1);
  assert.equal(M.rollsFor(0.5, 0.875), 3);
  assert.equal(M.rollsFor(0.01), 299);
  for (const p of [0.01, 0.1, 0.33, 0.5, 0.951, 1e-8]) {
    const n = M.rollsFor(p);
    assert.ok(M.atLeastOne(p, n - 1) < 0.95);
    assert.ok(M.atLeastOne(p, n) >= 0.95);
  }
});

const economy = { baseCost: 10, costGrowth: 2, baseIncome: 2, incomeGrowth: 2, levels: 2 };
const rebirth = { count: 2, mode: 'additive', bonusPercent: 100, firstCost: 80, costGrowth: 2 };

test('buy using prior income, then increase production without rounding', () => {
  assert.deepEqual(M.progression(economy), [
    { level: 0, cost: 0, spent: 0, income: 2, seconds: 0, elapsed: 0 },
    { level: 1, cost: 10, spent: 10, income: 4, seconds: 5, elapsed: 5 },
    { level: 2, cost: 20, spent: 30, income: 8, seconds: 5, elapsed: 10 },
  ]);
  const boosted = M.progression(economy, 2).at(-1);
  assert.equal(boosted.elapsed, 5);
  assert.equal(boosted.income, 16);
  assert.equal(boosted.spent, 30);
});

test('flat costs and earnings agree with a linear projection', () => {
  const last = M.progression({ ...economy, levels: 100, costGrowth: 1, incomeGrowth: 1 }).at(-1);
  assert.equal(last.spent, 1000);
  assert.equal(last.income, 2);
  assert.equal(last.elapsed, 500);
});

test('rebirth bonus starts after paying the reset price and re-buying upgrades takes time', () => {
  const rows = M.rebirths(economy, rebirth);
  assert.deepEqual(rows.map(r => r.factor), [1, 2, 3]);
  assert.deepEqual(rows.map(r => r.upgradeSeconds), [0, 10, 5]);
  assert.deepEqual(rows.map(r => r.savingSeconds), [0, 10, 10]);
  assert.deepEqual(rows.map(r => r.elapsed), [0, 20, 35]);
  assert.equal(M.multiplier({ ...rebirth, mode: 'compound' }), 4);
  assert.equal(M.multiplier({ ...rebirth, bonusPercent: 0 }), 1);
  assert.equal(M.rebirths(economy, { ...rebirth, count: 0 }).length, 1);
});

test('largest accepted compound inputs still have finite results', () => {
  const config = fresh();
  for (const section of [config.economy, config.rebirth]) {
    for (const key of Object.keys(section)) if (M.bounds[key]) section[key] = M.bounds[key][1];
  }
  config.rebirth.mode = 'compound';
  const { economy: e, rebirth: r } = M.validateConfig(config);
  for (const row of [...M.progression(e, M.multiplier(r)), ...M.rebirths(e, r)]) {
    assert.ok(Object.values(row).every(Number.isFinite));
  }
});
