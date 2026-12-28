/* RollLab math and configuration contract. No DOM, storage or network dependencies. */
(function (root, build) {
  'use strict';
  const model = build();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.RollModel = model;
})(globalThis, function () {
  'use strict';

  const RARITIES = Object.freeze(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic']);
  const ICONS = Object.freeze([
    'dog', 'bunny', 'fox', 'wolf', 'dragon', 'cat', 'frog', 'bee', 'egg',
    'coin', 'gem', 'potion', 'sword', 'chest', 'star', 'crown', 'crystal', 'box',
  ]);
  const MAX_DROPS = 32;
  const MAX_BYTES = 128 * 1024;
  const MAX_SEED = 0xffffffff;

  // The UI uses these limits too. Keep the largest compounded projection finite.
  const bounds = Object.freeze({
    weight: [0, 1e9], rolls: [1, 1e6, true], luck: [0.1, 10], seed: [0, MAX_SEED, true],
    baseCost: [0.01, 1e9], costGrowth: [1, 10], baseIncome: [0.01, 1e9],
    incomeGrowth: [1, 10], levels: [1, 100, true], count: [0, 50, true],
    bonusPercent: [0, 500], firstCost: [0.01, 1e12],
  });

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  function numeric(field, value, label = field) {
    const [min, max, integer] = bounds[field];
    check(Number.isFinite(value) && value >= min && value <= max &&
      (!integer || Number.isInteger(value)),
    `${label} must be ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`);
    check(field !== 'weight' || value === 0 || value >= 0.001,
      `${label} must be zero or at least 0.001.`);
    return value;
  }

  function shape(object, keys, subject) {
    check(object && typeof object === 'object' && !Array.isArray(object), `${subject} must be an object.`);
    for (const key of keys) {
      check(Object.hasOwn(object, key), `${subject} is missing ${key}.`);
    }
    check(Object.keys(object).every(key => keys.includes(key)), `${subject} contains an unknown field.`);
  }

  function nameOf(value, subject, size) {
    check(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= size &&
      !/[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/u.test(value),
    `${subject} needs a name of 1 to ${size} characters on one line.`);
    return value.trim();
  }

  function validateDrop(drop, label = 'Drop') {
    shape(drop, ['name', 'icon', 'rarity', 'weight'], label);
    const name = nameOf(drop.name, label, 32);
    check(ICONS.includes(drop.icon), `${label} has an unknown icon.`);
    check(RARITIES.includes(drop.rarity), `${label} has an unknown rarity.`);
    numeric('weight', drop.weight, `${label} weight`);
    return { name, icon: drop.icon, rarity: drop.rarity, weight: drop.weight };
  }

  function validateDrops(drops) {
    check(Array.isArray(drops) && drops.length >= 1 && drops.length <= MAX_DROPS,
      `Use 1 to ${MAX_DROPS} drops.`);
    const items = Array.from(drops, (d, i) => validateDrop(d, `Drop ${i + 1}`));
    const names = items.map(item => item.name.normalize().toLowerCase());
    check(new Set(names).size === names.length, 'Give each drop a unique name.');
    check(items.some(item => item.weight > 0), 'At least one drop needs a positive weight.');
    return items;
  }

  function validatedNumbers(object, keys, subject) {
    shape(object, keys, subject);
    return Object.fromEntries(keys.map(k => [k, numeric(k, object[k], `${subject} ${k}`)]));
  }

  function validateConfig(config) {
    shape(config, ['version', 'name', 'icon', 'drops', 'simulation', 'economy', 'rebirth'], 'Configuration');
    check(config.version === 1, 'This file needs configuration version 1.');
    const name = nameOf(config.name, 'Configuration', 48);
    check(ICONS.includes(config.icon), 'Unknown configuration icon.');
    const drops = validateDrops(config.drops);
    const { simulation, rebirth } = config;
    shape(simulation, ['rolls', 'luck', 'seed'], 'Simulation');
    numeric('rolls', simulation.rolls, 'Roll count');
    numeric('luck', simulation.luck, 'Luck');
    if (simulation.seed !== null) numeric('seed', simulation.seed, 'Seed');
    const economy = validatedNumbers(config.economy,
      ['baseCost', 'costGrowth', 'baseIncome', 'incomeGrowth', 'levels'], 'Economy');
    shape(rebirth, ['count', 'bonusPercent', 'mode', 'firstCost', 'costGrowth'], 'Rebirth');
    check(['additive', 'compound'].includes(rebirth.mode), 'Use additive or compound stacking.');
    for (const key of ['count', 'bonusPercent', 'firstCost', 'costGrowth']) {
      numeric(key, rebirth[key], `Rebirth ${key}`);
    }
    return {
      version: 1, name, icon: config.icon, drops, simulation: { ...simulation },
      economy, rebirth: { ...rebirth },
    };
  }

  function parseConfig(text) {
    check(typeof text === 'string' && new TextEncoder().encode(text).length <= MAX_BYTES,
      'Choose a JSON file up to 128 KiB.');
    let object;
    try {
      object = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
      throw new Error('Invalid JSON. Check the quotes, commas and brackets.');
    }
    return validateConfig(object);
  }

  // Multiplying every weight by the same luck factor would cancel on normalization.
  // Instead each successive rarity gets an extra fifth power of luck.
  function distribution(drops, luck = 1) {
    numeric('luck', luck, 'Luck');
    const items = validateDrops(drops);
    const weights = items.map(d => d.weight * luck ** (RARITIES.indexOf(d.rarity) / (RARITIES.length - 1)));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const active = weights.filter(w => w > 0).length;
    return weights.map(w => active === 1 && w > 0 ? 1 : w / total);
  }

  // Mulberry32, with two successive outputs combined into a [0, 1) 53-bit fraction.
  // A simulation stream for repeatable comparisons, not an in-game reward generator.
  function generator(seed) {
    let state = numeric('seed', seed, 'Seed');
    function word() {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 15), state | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return (x ^ (x >>> 14)) >>> 0;
    }
    return () => (word() * 0x200000 + (word() >>> 11)) / 0x20000000000000;
  }

  // Accumulate smallest intervals first, so very small weights retain their precision.
  // The final active entry covers any rounding residue. Disabled drops never win.
  function createRun(drops, { luck, rolls, seed }, newSeed = () => Math.floor(Math.random() * 2 ** 32)) {
    numeric('rolls', rolls, 'Roll count');
    numeric('luck', luck, 'Luck');
    const actualSeed = seed === null ? newSeed() : seed;
    const random = generator(actualSeed);
    const chances = distribution(drops, luck);
    const counts = chances.map(() => 0);
    const order = chances.map((_, i) => i).filter(i => chances[i] > 0).sort((i, j) => chances[i] - chances[j]);
    let total = 0;
    const ends = order.map(i => (total += chances[i]));
    let completed = 0;

    return {
      advance(limit = rolls) {
        check(Number.isSafeInteger(limit) && limit > 0, 'Batch size must be a positive integer.');
        const stop = Math.min(rolls, completed + limit);
        for (; completed < stop; completed++) {
          const value = random();
          let lo = 0;
          let hi = ends.length - 1;
          while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (value < ends[mid]) hi = mid;
            else lo = mid + 1;
          }
          counts[order[lo]]++;
        }
        return completed;
      },
      result() {
        check(completed === rolls, 'The simulation is still in progress.');
        return { seed: actualSeed, rolls, luck, chances: chances.slice(), counts: counts.slice() };
      },
    };
  }

  function simulate(drops, simulation, newSeed) {
    const run = createRun(drops, simulation, newSeed);
    run.advance();
    return run.result();
  }

  function parseMultipliers(text) {
    const values = text.split(',').map(part => part.trim());
    check(values.length >= 2 && values.length <= 8, 'Enter 2 to 8 luck multipliers separated by commas.');
    const numbers = values.map(value => numeric('luck',
      /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN, 'Each multiplier'));
    check(new Set(numbers).size === numbers.length, 'Use a different value for each multiplier.');
    return numbers.sort((a, b) => a - b);
  }

  function atLeastOne(p, n) {
    check(Number.isFinite(p) && p >= 0 && p <= 1 && Number.isInteger(n) && n >= 0, 'Invalid chance or roll count.');
    if (n === 0 || p === 0) return 0;
    if (p === 1) return 1;
    return -Math.expm1(n * Math.log1p(-p));
  }

  function rollsFor(p, goal = 0.95) {
    check(Number.isFinite(p) && p >= 0 && p <= 1 && goal > 0 && goal < 1, 'Invalid chance or target.');
    if (p === 0) return Infinity;
    if (p === 1) return 1;
    const raw = Math.log1p(-goal) / Math.log1p(-p);
    const n = Math.ceil(raw);
    // Guard against a one-roll rounding error at exact boundaries, e.g. 3 rolls at 50%.
    if (n > 1 && atLeastOne(p, n - 1) >= goal) return n - 1;
    return n;
  }

  function multiplier(rebirth, count = rebirth.count) {
    const bonus = rebirth.bonusPercent / 100;
    return rebirth.mode === 'compound' ? (1 + bonus) ** count : 1 + bonus * count;
  }

  // Buy the next upgrade immediately when affordable. Each purchase empties the wallet.
  // Use a finite sum to avoid cancellation near a growth factor of one.
  function progression(economy, factor = 1) {
    const { baseCost, baseIncome, costGrowth, incomeGrowth, levels } = economy;
    const rows = [{ level: 0, cost: 0, spent: 0, income: baseIncome * factor, seconds: 0, elapsed: 0 }];
    for (let level = 1; level <= levels; level++) {
      const previous = rows[level - 1];
      const cost = baseCost * costGrowth ** (level - 1);
      const seconds = cost / previous.income;
      const income = baseIncome * incomeGrowth ** level * factor;
      rows.push({ level, cost, spent: previous.spent + cost, income, seconds, elapsed: previous.elapsed + seconds });
    }
    return rows;
  }

  // Reach the configured level, then save the rebirth price at the final earning rate.
  // The new bonus only applies to the *next* run. All upgrades and coins reset.
  function rebirths(economy, rebirth) {
    const base = progression(economy).at(-1);
    const rows = [{ count: 0, cost: 0, factor: 1, seconds: 0, elapsed: 0, upgradeSeconds: 0, savingSeconds: 0 }];
    for (let count = 1; count <= rebirth.count; count++) {
      const previous = rows[count - 1];
      const cost = rebirth.firstCost * rebirth.costGrowth ** (count - 1);
      const upgradeSeconds = base.elapsed / previous.factor;
      const savingSeconds = cost / (base.income * previous.factor);
      const seconds = upgradeSeconds + savingSeconds;
      rows.push({
        count, cost, factor: multiplier(rebirth, count), seconds, elapsed: previous.elapsed + seconds,
        upgradeSeconds, savingSeconds,
      });
    }
    return rows;
  }

  return Object.freeze({
    RARITIES, ICONS, MAX_DROPS, MAX_BYTES, MAX_SEED, bounds, numeric, validateDrop, validateDrops,
    validateConfig, parseConfig, distribution, generator, createRun, simulate, atLeastOne, rollsFor,
    multiplier, progression, rebirths, parseMultipliers,
  });
});
