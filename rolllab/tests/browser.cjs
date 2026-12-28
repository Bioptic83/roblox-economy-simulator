'use strict';

/* Runs against index.html itself. No local server or live service is involved. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const playwright = require('playwright');
const axe = require('axe-core');
const M = require('../src/model.js');
const presets = require('../src/presets.js');

const entry = process.env.ROLLLAB_HTML || path.resolve(__dirname, '../index.html');
const url = pathToFileURL(path.resolve(entry)).href;
const browserName = process.argv[2] || 'chromium';
const channel = ['chrome', 'msedge'].includes(browserName) ? browserName : undefined;
const engine = channel ? 'chromium' : browserName;
assert.ok(['chromium', 'firefox', 'webkit'].includes(engine), 'Choose chromium, chrome, msedge, firefox or webkit.');
const tests = [];
const test = (label, run) => tests.push({ label, run });
const errors = [];
const requests = [];
let browser;
let context;
let page;

const click = selector => page.locator(selector).click();
const text = selector => page.locator(selector).innerText();
const fill = (selector, value) => page.locator(selector).fill(String(value));
const count = selector => page.locator(selector).count();
const visible = selector => page.locator(selector).isVisible();
const disabled = selector => page.locator(selector).isDisabled();
const press = (selector, key) => page.locator(selector).press(key);
const readCounts = async () => (await page.locator('#result-rows td:nth-child(4)').allTextContents())
  .map(value => Number(value.replaceAll(',', '')));
const option = name => page.locator('#flyout').getByRole('button', { name, exact: true }).click();
const go = async name => {
  await click(`nav a[href="#${name}"]`);
  await page.locator(`#${name}-view`).waitFor({ state: 'visible' });
};
const finishRun = async () => {
  await page.waitForFunction(() => !document.querySelector('#run').disabled);
  assert.match(await text('#run-status'), /rolls · Seed \d+/);
};

async function open(options = {}) {
  await context?.close();
  context = await browser.newContext({
    viewport: { width: 1366, height: 850 }, reducedMotion: 'reduce',
    hasTouch: Boolean(options.touch),
    // WebKit's simulated offline flag blocks file navigation too. Abort all web traffic explicitly.
    offline: engine !== 'webkit',
  });
  await context.route(/^https?:\/\//, route => {
    requests.push(route.request().url());
    return route.abort();
  });
  if (options.init) await context.addInitScript(options.init);
  page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('.weight') !== null);
  await page.evaluate(() => document.fonts.ready);
}

async function download(selector) {
  const [item] = await Promise.all([page.waitForEvent('download'), click(selector)]);
  const chunks = [];
  for await (const chunk of await item.createReadStream()) chunks.push(chunk);
  return { name: item.suggestedFilename(), body: Buffer.concat(chunks).toString('utf8') };
}

async function sendFile(body) {
  await page.setInputFiles('#config-file', {
    name: 'config.json', mimeType: 'application/json', buffer: Buffer.from(body),
  });
}

async function load(config) {
  await click('#import');
  await sendFile(JSON.stringify(config));
  await page.locator('#preview').waitFor();
  await click('#confirm');
  await finishRun();
}

test('launch from disk with complete tables, charts, and local artwork', async () => {
  await open();
  assert.equal(await text('#preset span'), 'Starter Egg');
  assert.equal(await count('.weight'), 6);
  assert.equal(await count('.drop-link .sticker'), 6);
  assert.equal(await count('.donut .sector'), 6);
  assert.equal(await text('#total-weight'), '1,000');
  assert.equal(await text('#total-chance'), '100%');
  assert.equal(await text('#drop-rows tr:first-child .chance'), '45.00%');
  assert.equal(await text('#luck-summary dl:last-child dd'), '299');
  assert.equal(await text('#result-rows tr:first-child td:last-child'), '>99.99%');
  assert.equal((await readCounts()).reduce((a, b) => a + b), 10000);
  assert.ok(await page.evaluate(() => document.fonts.check("16px 'DM Sans'") && document.images[0].naturalWidth > 0));
});

test('export a pinned run, import the actual file contents, and replay', async () => {
  const before = await readCounts();
  await click('#export');
  await page.check('#include-seed');
  const downloaded = await download('#confirm');
  assert.equal(downloaded.name, 'rolllab-starter-egg.json');
  const file = M.parseConfig(downloaded.body);
  assert.equal(typeof file.simulation.seed, 'number');
  assert.deepEqual(M.simulate(file.drops, file.simulation).counts, before);
  await load(file);
  assert.deepEqual(await readCounts(), before);
  await click('#run');
  await finishRun();
  assert.deepEqual(await readCounts(), before);
  const csv = await download('#results-csv');
  assert.equal(csv.name, 'rolllab-starter-egg-rolls.csv');
  const lines = csv.body.trim().split('\r\n');
  assert.equal(lines.length, 7);
  assert.deepEqual(lines.slice(1).map(row => Number(row.split(',')[9])), before);
});

test('adjust luck, compare the distribution, and inspect chart points with the keyboard', async () => {
  await fill('#luck-value', 2);
  assert.equal(await text('#run-status'), 'Run to compare');
  assert.equal(await text('#result-rows tr:first-child td:nth-child(4)'), '—');
  assert.ok(parseFloat(await text('#drop-rows tr:last-child .chance')) > 1);
  await press('#luck', 'Home');
  assert.equal(await page.inputValue('#luck-value'), '0.1');
  await press('#luck', 'End');
  assert.equal(await page.inputValue('#luck-value'), '10.0');
  await click('#roll-options');
  await option(/^50,000 rolls$/);
  await press('#rolls', 'Control+Enter');
  await finishRun();
  assert.equal((await readCounts()).reduce((a, b) => a + b), 50000);
  await click('.legend-row[data-index="1"]');
  assert.equal(await text('.donut-center span'), 'Bunny');
  await press('.legend-row[data-index="1"]', 'Escape');
  assert.equal(await text('.donut-center span'), 'Total rolls');
  await click('#bar-view');
  assert.equal(await count('.tracks span'), 12);
  await click('#donut-view');
  await page.selectOption('#explorer-drop', '0');
  await press('#luck-chart', 'Home');
  assert.match(await text('#luck-chart .plot-value'), /0.1× luck/);
  await press('#luck-chart', 'End');
  assert.match(await text('#luck-chart .plot-value'), /10× luck/);
});

test('multi-luck sweeps reproduce individual runs and leave the active result untouched', async () => {
  const mainCounts = await readCounts();
  await click('#compare');
  await page.locator('#comparison').waitFor();
  assert.equal(await count('#compare-rows tr'), 5);
  await fill('#multipliers', '1,1');
  assert.ok(await disabled('#compare-export'));
  await click('#confirm');
  assert.match(await text('#modal-error'), /different/);
  await page.selectOption('#compare-drop', '5');
  await fill('#multipliers', '10,0.25,2.5,1');
  await fill('#compare-rolls', '25000');
  await fill('#compare-seed', '42');
  await click('#confirm');
  await page.locator('#comparison').waitFor();
  assert.equal(await text('#compare-status'), '100,000 rolls across 4 multipliers');
  const exported = await download('#compare-export');
  const csvRows = exported.body.trim().split('\r\n').slice(1);
  assert.equal(csvRows.length, 4);
  for (const [index, luck] of [0.25, 1, 2.5, 10].entries()) {
    const run = M.simulate(presets[0].drops, { rolls: 25000, luck, seed: 42 });
    const values = csvRows[index].split(',');
    assert.deepEqual(values.slice(0, 4), ['"Void Cat"', String(luck), '42', '25000']);
    assert.equal(Number(values[4]), run.chances[5]);
    assert.equal(Number(values[7]), run.counts[5]);
  }
  await fill('#multipliers', '0.1,0.5,1,2,3,5,8,10');
  await fill('#compare-rolls', '1000000');
  await click('#confirm');
  await page.locator('#comparison').waitFor({ timeout: 20000 });
  assert.equal(await text('#compare-status'), '8,000,000 rolls across 8 multipliers');
  await page.keyboard.press('Escape');
  assert.deepEqual(await readCounts(), mainCounts);
});

test('validation blocks bad roll counts, luck and all-zero weights', async () => {
  for (const n of ['0', '1.5', '1000001', '1,23', 'NaN', '']) {
    await fill('#rolls', n);
    assert.ok(await disabled('#run'));
    assert.ok(await visible('#settings-error'));
  }
  await fill('#rolls', '2,500');
  await fill('#luck-value', 11);
  assert.ok(await disabled('#run'));
  await fill('#luck-value', 1);
  await fill('.weight >> nth=0', -1);
  assert.ok(await disabled('#run'));
  assert.equal(await count('.donut'), 0);
  await click('#export');
  assert.equal(await visible('dialog'), false);
  for (let i = 0; i < 6; i++) await fill(`.weight >> nth=${i}`, 0);
  assert.match(await text('#drop-error'), /positive/);
  await fill('.weight >> nth=3', '0.001');
  assert.equal(await disabled('#run'), false);
  await click('#run');
  await finishRun();
  assert.deepEqual(await readCounts(), [0, 0, 0, 2500, 0, 0]);
  assert.equal(await text('#result-rows tr:nth-child(4) td:last-child'), '100%');
  assert.equal(await text('#luck-summary dl:last-child dd'), 'Never');
});

test('the seed editor accepts zero, preserves the last seed and supports fresh rolls', async () => {
  await load(presets[0]);
  await click('#seed');
  await page.uncheck('#auto-seed');
  await fill('#seed-number', '4294967296');
  await click('#confirm');
  assert.match(await text('#modal-error'), /4294967295/);
  await fill('#seed-number', 0);
  await click('#confirm');
  await click('#run');
  await finishRun();
  assert.deepEqual(await readCounts(), [4482, 2764, 1446, 780, 410, 118]);
  await click('#seed');
  await page.check('#auto-seed');
  await click('#confirm');
  assert.equal(await text('#seed'), 'Auto seed');
  await click('#seed');
  await click('#last-seed');
  await click('#confirm');
  assert.equal(await text('#seed'), 'Seed 0');
});

test('a changed input cancels a pending batch, then one million rolls finish', async () => {
  const busy = await page.evaluate(() => {
    const change = (selector, value) => {
      const input = document.querySelector(selector);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    change('#rolls', '1000000');
    const run = document.querySelector('#run');
    run.click();
    const before = run.disabled;
    change('#luck-value', '2');
    return [before, run.disabled];
  });
  assert.deepEqual(busy, [true, false]);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await text('#run-status'), 'Run to compare');
  await click('#run');
  await finishRun();
  assert.equal((await readCounts()).reduce((a, b) => a + b), 1000000);
});

test('add, edit, duplicate, cancel removal, remove, and reset', async () => {
  await load(presets[0]);
  await click('#add');
  await fill('#drop-name', 'dog');
  await click('#confirm');
  assert.match(await text('#modal-error'), /unique/);
  await fill('#drop-name', 'Moon Pearl');
  await fill('#drop-weight', '2.5');
  await page.selectOption('#drop-rarity', 'Rare');
  await click('[data-sticker="gem"]');
  await click('#confirm');
  assert.equal(await count('.weight'), 7);
  assert.equal(await text('#total-weight'), '1,002.5');
  await click('[data-drop="6"] .drop-link');
  await fill('#drop-name', 'Sun Pearl');
  await click('#confirm');
  await click('[data-drop="6"] [data-action="actions"]');
  await option('Duplicate');
  assert.equal(await count('.weight'), 8);
  assert.equal(await text('[data-drop="7"] .truncated'), 'Sun Pearl 2');
  for (const accept of [false, true]) {
    await click('[data-drop="7"] [data-action="actions"]');
    await option('Remove drop');
    if (accept) await click('#confirm');
    else await page.keyboard.press('Escape');
    assert.equal(await count('.weight'), accept ? 7 : 8);
  }
  await click('#reset');
  await click('#confirm');
  assert.equal(await text('#total-weight'), '1,000');
  assert.equal(await count('.weight'), 6);
});

test('reject invalid imports without mutation and accept pasted JSON', async () => {
  await click('#import');
  await sendFile('{malformed');
  await page.locator('#modal-error').waitFor();
  assert.ok(await disabled('#confirm'));
  assert.match(await text('#modal-error'), /Invalid JSON/);
  await sendFile(' '.repeat(M.MAX_BYTES + 1));
  await page.waitForFunction(() => document.querySelector('#modal-error').textContent.includes('KiB'));
  assert.ok(await disabled('#confirm'));
  await click('#dialog summary');
  await fill('#json-input', JSON.stringify({ ...presets[0], version: 999 }));
  assert.ok(await disabled('#confirm'));
  assert.equal(await count('.weight'), 6);
  await fill('#json-input', JSON.stringify(presets[2]));
  await click('#confirm');
  assert.equal(await text('#preset span'), 'Enchanted Grove');
  assert.deepEqual(await readCounts(), [18194, 4762, 1562, 482]);
});

test('examples, rename, replacement prompt and new configuration', async () => {
  await click('#preset');
  await option('Treasure Chest');
  await finishRun();
  assert.equal(await text('#seed'), 'Seed 12345');
  assert.deepEqual(await readCounts(), [27401, 12552, 6466, 3167, 395, 19]);
  await click('#preset');
  await option('Rename configuration');
  await fill('#config-name', 'Mine');
  await click('#confirm');
  await click('#preset');
  await option('Starter Egg');
  assert.ok(await visible('#dialog'));
  await page.keyboard.press('Escape');
  assert.equal(await text('#preset span'), 'Mine');
  await click('#preset');
  await option('New configuration');
  await fill('#config-name', 'Test egg');
  await click('#confirm');
  assert.equal(await count('.weight'), 1);
  assert.equal(await text('.chance'), '100.00%');
  await click('[data-action="actions"]');
  assert.ok(await page.locator('#flyout button.red').isDisabled());
  await page.keyboard.press('Escape');
});

test('imported names stay inert text and exported CSV neutralizes formula labels', async () => {
  const config = structuredClone(presets[0]);
  config.name = 'A <b>title</b> & "quotes"';
  config.drops[0].name = '=1+1';
  config.drops[1].name = '<img src=x>';
  await load(config);
  assert.equal(await text('#preset span'), config.name);
  assert.equal(await count('#preset b, #drop-rows img, #distribution-chart img'), 0);
  assert.equal(await text('[data-drop="1"] .truncated'), '<img src=x>');
  const result = await download('#results-csv');
  assert.ok(result.body.includes('"\'=1+1"'));
  await click('#export');
  const file = await download('#confirm');
  assert.deepEqual(M.parseConfig(file.body), config);
});

test('linked planners, validated inputs, both stacks, persisted edits and exact CSV rows', async () => {
  await load(presets[0]);
  await go('economy');
  await fill('#economy-baseIncome', 0);
  assert.ok(await visible('#economy-error'));
  assert.ok(await disabled('#economy-view .save-csv'));
  for (const [key, value] of Object.entries({ baseCost: 10, costGrowth: 2, baseIncome: 2, incomeGrowth: 2, levels: 2 })) {
    await fill(`#economy-${key}`, value);
  }
  await click('#economy-view .linked');
  await page.locator('#rebirths-view').waitFor();
  for (const [key, value] of Object.entries({ count: 2, bonusPercent: 100, firstCost: 80, costGrowth: 2 })) {
    await fill(`#rebirth-${key}`, value);
  }
  assert.equal(await text('#rebirths-view .stat:nth-child(2) dd'), '3×');
  assert.equal(await text('#rebirths-view .stat:last-child dd'), '35s');
  await page.selectOption('#rebirth-mode', 'compound');
  assert.equal(await text('#rebirths-view .stat:nth-child(2) dd'), '4×');
  await click('#rebirths-view [data-metric="2"]');
  await press('#rebirths-view .line-chart', 'End');
  assert.match(await text('#rebirths-view .plot-value'), /15s/);
  const reset = await download('#rebirths-view .save-csv');
  assert.equal(reset.body.trim().split('\r\n').at(-1), '2,160,4,5,10,15,35');
  await go('economy');
  assert.equal(await text('#economy-view .stat:nth-child(2) dd'), '32/s');
  const levels = await download('#economy-view .save-csv');
  assert.equal(levels.body.trim().split('\r\n').at(-1), '2,20,30,32,1.25,2.5');
  for (const metric of [0, 1, 2]) {
    await click(`#economy-view [data-metric="${metric}"]`);
    await press('#economy-view .line-chart', 'Home');
    await press('#economy-view .line-chart', 'ArrowRight');
    assert.match(await text('#economy-view .plot-value'), /Level 1/);
  }
  await page.reload();
  await page.locator('#economy-view .linked').waitFor();
  assert.equal(await page.inputValue('#economy-levels'), '2');
  await go('rebirths');
  assert.equal(await page.inputValue('#rebirth-mode'), 'compound');
  await fill('#rebirth-count', 0);
  assert.equal(await count('#rebirths-view tbody tr'), 1);
  assert.equal(await text('#rebirths-view .stat:nth-child(2) dd'), '1×');
  await press('#rebirths-view .line-chart', 'Home');
  assert.ok(!(await text('#rebirths-view .plot-value')).includes('NaN'));
  await go('rng');
  await click('#reset');
  await click('#confirm');
  await go('economy');
  assert.equal(await page.inputValue('#economy-levels'), '25');
  await go('rng');
});

test('maximum table size, long names and extreme legal numeric inputs', async () => {
  const config = structuredClone(presets[1]);
  config.drops = Array.from({ length: 32 }, (_, i) => ({
    name: `Long name for drop number ${i + 1}`, weight: i === 0 ? 1e9 : 0.001,
    icon: M.ICONS[i % M.ICONS.length], rarity: M.RARITIES[i % M.RARITIES.length],
  }));
  config.simulation.luck = 0.1;
  config.economy.levels = 100;
  config.economy.costGrowth = 10;
  config.economy.incomeGrowth = 10;
  config.rebirth.count = 50;
  config.rebirth.bonusPercent = 500;
  await load(config);
  assert.equal(await count('.weight'), 32);
  assert.ok(await disabled('#add'));
  await fill('.weight >> nth=31', 1e9);
  await click('#run');
  await finishRun();
  assert.equal((await readCounts()).reduce((a, b) => a + b), 50000);
  for (const name of ['rng', 'economy', 'rebirths']) {
    await go(name);
    assert.doesNotMatch(await text(`#${name}-view`), /NaN|Infinity|undefined/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('long values remain exact after focus, edit and export', async () => {
  const config = structuredClone(presets[1]);
  config.drops[0].weight = 987654321;
  config.simulation.luck = 3.14159265359;
  config.rebirth.firstCost = 1e12;
  await load(config);
  await go('rng');
  assert.equal(await text('[data-drop="0"] .number-preview'), '≈988M');
  await click('[data-drop="0"] .weight');
  assert.ok(!(await visible('[data-drop="0"] .number-preview')));
  assert.equal(await page.inputValue('[data-drop="0"] .weight'), '987654321');
  assert.equal(await page.inputValue('#luck-value'), String(config.simulation.luck));
  await go('rebirths');
  assert.equal(await text('#rebirth-firstCost + .number-preview'), '1T');
  await fill('#rebirth-count', '1');
  config.rebirth.count = 1;
  await click('#export');
  const file = await download('#confirm');
  assert.deepEqual(M.parseConfig(file.body), config);
  await fill('#rebirth-count', '51');
  await go('rng');
  await click('#export');
  await page.locator('#rebirths-view').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'rebirth-count');
  assert.ok(!(await visible('#dialog')));
});

test('desktop, tablet and phone widths stay within the viewport', async () => {
  await open();
  for (const width of [320, 375, 390, 430, 575, 740, 768, 940, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    for (const name of ['rng', 'economy', 'rebirths']) {
      await go(name);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, `${name} overflows ${width}px by ${overflow}px`);
      const overlaps = await page.evaluate(() => [...document.querySelectorAll('nav a, .panel-title h2, .intro h1')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width && (r.x < -1 || r.right > innerWidth + 1);
      }).map(el => el.textContent));
      assert.deepEqual(overlaps, []);
    }
  }
  await go('rng');
  await page.setViewportSize({ width: 360, height: 720 });
  await click('#add');
  assert.equal(await count('.icon-choices button'), M.ICONS.length);
  assert.ok(await page.evaluate(() => document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth + 1));
  await page.keyboard.press('Escape');
  await click('#help');
  assert.ok(await visible('#dialog .guide'));
  await click('#confirm');
});

test('touch input on a phone layout supports editing, chart selection and simulation', async () => {
  await open({ touch: true });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.tap('[data-drop="0"] .drop-link');
  await fill('#drop-name', 'Pup');
  await page.tap('#confirm');
  assert.equal(await text('[data-drop="0"] .truncated'), 'Pup');
  await page.tap('#roll-options');
  await page.getByRole('button', { name: '1,000 rolls', exact: true }).tap();
  await page.tap('#run');
  await finishRun();
  assert.equal((await readCounts()).reduce((a, b) => a + b), 1000);
  await page.tap('.legend-row[data-index="0"]');
  assert.equal(await text('.donut-center span'), 'Pup');
  await page.tap('#bar-view');
  assert.equal(await count('.tracks'), 6);
  await page.tap('#compare');
  await page.locator('#comparison').waitFor();
  await page.tap('#dialog [aria-label="Close"]');
  await page.tap('nav a[href="#rebirths"]');
  await page.locator('#rebirths-view').waitFor();
  await page.tap('#rebirths-view [data-metric="1"]');
  assert.equal(await page.getAttribute('#rebirths-view [data-metric="1"]', 'aria-pressed'), 'true');
});

test('missing or corrupt local storage does not prevent calculations or export', async () => {
  await open({ init: () => { localStorage.setItem('rolllab.workspace.v1', '{'); } });
  assert.match(await text('#storage-notice'), /restore/);
  assert.equal(await count('.weight'), 6);
  await open({ init: () => Object.defineProperty(window, 'localStorage', {
    get() { throw new Error('Simulated storage denial'); },
  }) });
  await fill('#rolls', '500');
  await click('#run');
  await finishRun();
  assert.match(await text('#storage-notice'), /unavailable/);
  await click('#export');
  const file = await download('#confirm');
  assert.equal(M.parseConfig(file.body).simulation.rolls, 500);
});

if (engine === 'chromium') {
  test('axe automated accessibility checks for views and dialogs', async () => {
    await open();
    await page.evaluate(axe.source);
    async function audit(label) {
      const issues = await page.evaluate(async () => {
        const report = await window.axe.run(document, {
          // Avoid the scanner's XMLHttpRequest to re-fetch CSS on file://.
          preload: false,
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
        });
        return report.violations.map(v => [v.id, v.nodes.map(n => n.target)]);
      });
      assert.deepEqual(issues, [], label + ': ' + JSON.stringify(issues));
    }
    for (const name of ['economy', 'rebirths', 'rng']) {
      await go(name);
      await audit(name);
    }
    for (const selector of ['#add', '#import', '#export', '#seed', '#help', '#compare']) {
      await click(selector);
      await audit(selector);
      await page.keyboard.press('Escape');
    }
    await page.setViewportSize({ width: 360, height: 760 });
    await audit('mobile');
  });
}

test('no network requests and no uncaught browser errors', async () => {
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
});

(async () => {
  browser = await playwright[engine].launch({ headless: true, channel });
  console.log(`Browser tests · ${browserName} ${browser.version()}`);
  try {
    for (const { label, run } of tests) {
      console.log(`→ ${label}`);
      await run();
    }
    console.log(`${tests.length} browser checks passed.`);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
