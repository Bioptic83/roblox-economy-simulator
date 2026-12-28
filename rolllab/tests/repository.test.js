'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join, resolve, dirname } = require('node:path');
const model = require('../src/model.js');
const presets = require('../src/presets.js');
const portable = require('../scripts/portable.cjs');

const root = resolve(__dirname, '..');
const read = file => readFileSync(join(root, file), 'utf8');

test('editor schema matches the runtime contract and supported limits', () => {
  const schema = JSON.parse(read('docs/config.schema.json'));
  const keys = (spec, sample) => {
    assert.deepEqual(spec.required.slice().sort(), Object.keys(sample).sort());
    assert.equal(spec.additionalProperties, false);
  };
  const limits = (key, spec) => {
    const [min, max, whole] = model.bounds[key];
    assert.equal(spec.minimum, min);
    assert.equal(spec.maximum, max);
    assert.equal(spec.type, whole ? 'integer' : 'number');
  };
  keys(schema, presets[0]);
  assert.equal(schema.properties.version.const, presets[0].version);
  assert.equal(schema.properties.drops.maxItems, model.MAX_DROPS);
  assert.equal(schema.properties.drops.minItems, 1);
  assert.deepEqual(schema.$defs.icon.enum, model.ICONS);
  keys(schema.$defs.drop, presets[0].drops[0]);
  assert.deepEqual(schema.$defs.drop.properties.rarity.enum, model.RARITIES);
  const weight = schema.$defs.drop.properties.weight.anyOf;
  assert.equal(weight[0].const, 0);
  assert.equal(weight[1].minimum, 0.001);
  assert.equal(weight[1].maximum, model.bounds.weight[1]);
  for (const section of ['simulation', 'economy', 'rebirth']) {
    const spec = schema.properties[section];
    keys(spec, presets[0][section]);
    for (const [key, def] of Object.entries(spec.properties)) {
      if (key === 'mode') assert.deepEqual(def.enum, ['additive', 'compound']);
      else limits(key, key === 'seed' ? def.anyOf[1] : def);
    }
  }
});

test('worked configuration imports and reproduces the documented projections', () => {
  const code = read('docs/CONFIGURATION.md').match(/```json\s+([\s\S]+?)```/)[1];
  const example = model.parseConfig(code);
  assert.deepEqual(model.distribution(example.drops, 1), [0.75, 0.25]);
  assert.deepEqual(model.distribution(example.drops, 3), [0.5, 0.5]);
  assert.equal(model.rebirths(example.economy, example.rebirth).at(-1).elapsed, 35);
  assert.deepEqual(model.simulate(presets[0].drops, { luck: 1, rolls: 10000, seed: 42 }).counts,
    [4507, 2733, 1521, 771, 382, 86]);
});

test('local documentation links and static resources resolve', () => {
  for (const file of ['README.md', 'CONTRIBUTING.md', 'docs/CONFIGURATION.md']) {
    for (const [, link] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
      if (link.startsWith('https://') || link.startsWith('#')) continue;
      assert.ok(existsSync(resolve(root, dirname(file), link.split('#')[0])), `Missing ${link} in ${file}`);
    }
  }
  const html = read('index.html');
  for (const [, link] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (link.startsWith('#')) continue;
    assert.ok(!link.includes('://') && existsSync(join(root, link)), `Non-local or missing file ${link}`);
  }
  assert.match(html, /connect-src 'none'/);
  assert.ok(read('LICENSE').includes('MIT License'));
  assert.ok(read('assets/OFL.txt').includes('SIL OPEN FONT LICENSE'));
  assert.equal(readFileSync(join(root, 'assets/dm-sans.woff2')).subarray(0, 4).toString(), 'wOF2');
});

test('one-file build is deterministic and embeds resources and license notices', () => {
  const source = portable();
  assert.equal(source, portable());
  assert.doesNotMatch(source, /(?:src|href)="(?:src|assets)\//);
  assert.ok(source.includes('data:font/woff2;base64,'));
  assert.ok(source.includes('data:image/svg+xml;base64,'));
  assert.ok(source.includes('SIL OPEN FONT LICENSE') && source.includes('MIT License'));
  assert.ok(source.includes("connect-src 'none'"));
});
