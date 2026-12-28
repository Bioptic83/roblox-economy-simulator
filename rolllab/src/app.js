/* RollLab browser controller. Load as a classic script to support local files. */
(function () {
  'use strict';
  const { RollModel: M, RollConfig: Config, RollUI: UI, RollFormat: F, RollCharts: Charts, icon, sticker } = window;
  const { $, $$, modal, menu, notify, readNumber, showError } = UI;
  const { escape: esc, number, percent } = F;
  const { makePanel } = window.RollPlanner;
  const pages = {
    rng: ['RNG Simulator', 'Tune drop rates, adjust luck, and compare simulated rolls with expected odds.'],
    economy: ['Economy Planner', 'Balance upgrade prices, income growth, and the time it takes to level up.'],
    rebirths: ['Rebirth Planner', 'Model reset costs and see how compounding bonuses affect each run.'],
  };
  const state = Config.read();
  let config = state.config;
  let baseline = state.baseline;
  let page = 'rng';
  let renderEconomy;
  let renderRebirths;
  let chartMode = 'donut';
  let chances = [];
  let lastRun;
  let lastKey;
  let activeJob;
  let chosen = 0;
  let inputsOkay = true;
  const persist = () => Config.save(baseline, config);
  const valid = () => inputsOkay && !$('.planner [aria-invalid="true"]');
  const runKey = () => JSON.stringify([config.simulation, config.drops.map(d => [d.weight, d.rarity])]);
  const result = () => inputsOkay && lastKey === runKey() ? lastRun : null;
  const runButton = $('#run');
  const rollsInput = $('#rolls');
  const luckRange = $('#luck');
  const luckValue = $('#luck-value');
  const luckSteps = [
    ...Array.from({ length: 20 }, (_, i) => (i + 1) / 10),
    ...Array.from({ length: 12 }, (_, i) => 2 + (i + 1) / 4),
    ...Array.from({ length: 10 }, (_, i) => 5 + (i + 1) / 2),
  ];
  luckRange.max = luckSteps.length;

  function refreshTitle() {
    $('#preset').innerHTML = `${sticker(config.icon, 27)}<span>${esc(config.name)}</span>${icon('down', 17)}`;
    $('#preset').title = `${config.name} · Choose configuration`;
    $('#preset').setAttribute('aria-label', `Choose configuration, current: ${config.name}`);
  }

  function route() {
    const hash = location.hash.slice(1);
    const next = Object.hasOwn(pages, hash) ? hash : hash === 'main' ? page : 'rng';
    UI.closeMenu(false);
    if ($('#dialog').open) $('#dialog').close();
    page = next;
    const [title, subtitle] = pages[page];
    document.title = `${title} · RollLab`;
    $('#page-title').textContent = title;
    $('#subtitle').textContent = subtitle;
    for (const [key] of Object.entries(pages)) {
      const link = $(`nav a[href="#${key}"]`);
      if (page === key) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      $(`#${key}-view`).hidden = key !== page;
    }
    if (page === 'economy') renderEconomy();
    if (page === 'rebirths') renderRebirths();
    if (hash !== 'main') window.scrollTo(0, 0);
  }

  function badge(rarity, button = false, name = '') {
    const className = 'badge ' + rarity.toLowerCase();
    return button
      ? `<button class="${className}" data-action="rarity" aria-label="Change rarity for ${esc(name)}, ${rarity}">${rarity}</button>`
      : `<span class="${className}">${rarity}</span>`;
  }

  function buildTable() {
    const { drops } = config;
    $('#drop-count').textContent = drops.length;
    $('.drop-table').style.setProperty('--slots', Math.min(6, Math.max(4, drops.length)));
    const hint = $('#table-hint');
    hint.hidden = drops.length > 3;
    hint.innerHTML = drops.length === 1
      ? `<div class="hint-icons">${sticker('frog', 43)}${sticker('star', 46)}${sticker('bee', 43)}</div>
         <h3>One drop always wins</h3><p>Add another animal or item to divide the odds. A weight of 50 next to 100 gives it a one-in-three chance at 1× luck.</p>`
      : `<p>With equal rarities, only the weights affect the odds. Give a drop a higher rarity to make it more sensitive to luck.</p>`;
    $('#add').disabled = drops.length >= M.MAX_DROPS;
    $('#add').title = drops.length >= M.MAX_DROPS ? 'Maximum of 32 drops' : '';
    $('#drop-rows').innerHTML = drops.map(({ name, weight, rarity, icon: key }, i) =>
      `<tr data-drop="${i}">
        <th scope="row">
          <button class="drop-link" data-action="edit" title="Edit ${esc(name)}">
            <span class="sr-only">Edit </span>${sticker(key, 42)}
            <span class="name-stack"><span class="truncated">${esc(name)}</span> ${badge(rarity)}</span>
          </button>
        </th>
        <td class="rarity-col">${badge(rarity, true, name)}</td>
        <td><div class="weight-wrap"><input class="weight" type="text" aria-label="${esc(name)} weight" aria-describedby="drop-error" inputmode="decimal" value="${weight}" autocomplete="off"></div></td>
        <td class="chance"></td>
        <td><button class="icon-btn" data-action="actions" aria-label="${esc(name)} actions" aria-expanded="false">${icon('more', 19)}</button></td>
      </tr>`).join('');
    chosen = Math.max(0, Math.min(drops.length - 1, chosen));
    $('#explorer-drop').innerHTML = drops.map((d, i) => `<option value="${i}">${esc(d.name)}</option>`).join('');
    $('#explorer-drop').value = String(chosen);
  }

  function drawChart() {
    const host = $('#distribution-chart');
    if (chances.length) Charts.distribution(host, { drops: config.drops, result: result(), chances, mode: chartMode });
    else host.innerHTML = '<p class="empty">Enter valid weights and luck to see the distribution.</p>';
  }

  function breakdown() {
    const run = result();
    const n = config.simulation.rolls;
    $('#results-csv').disabled = !inputsOkay;
    $('#run-status').textContent = run
      ? `${number(run.rolls)} rolls · Seed ${run.seed}`
      : inputsOkay ? 'Run to compare' : 'Invalid settings';
    $('#result-rows').innerHTML = config.drops.map((drop, i) => {
      const p = chances[i];
      const delta = run ? run.counts[i] - n * p : 0;
      const difference = Math.abs(delta) < 1e-9 ? 0 : delta;
      return `<tr><th scope="row" data-label="Drop">
        <span class="text-with-dot" title="${esc(drop.name)}"><span class="dot" style="--dot:${Charts.color(i)}"></span>
          <span class="truncated">${esc(drop.name)}</span></span></th>
        <td data-label="Odds">${p ? `1 in ${number(1 / p)}` : '—'}</td>
        <td data-label="Expected">${inputsOkay ? number(n * p) : '—'}</td>
        <td data-label="Simulated">${run ? number(run.counts[i]) : '—'}</td>
        <td data-label="Difference" class="${difference > 0 ? 'positive' : difference < 0 ? 'negative' : ''}">${run ? (difference > 0 ? '+' : '') + number(difference) : '—'}</td>
        <td data-label="At least one">${inputsOkay ? F.batchChance(p, M.atLeastOne(p, n)) : '—'}</td></tr>`;
    }).join('');
  }

  function explore() {
    $('#compare').disabled = !inputsOkay;
    $('#explorer-content').hidden = !chances.length;
    if (!chances.length) return;
    const luck = config.simulation.luck;
    const p = chances[chosen];
    const base = M.distribution(config.drops, 1)[chosen];
    const goal = M.rollsFor(p);
    const stats = [
      ['Base chance at 1×', F.detailedPercent(base)],
      [`Chance at ${number(luck, 4)}× luck`, F.detailedPercent(p)],
      ['Rolls for a 95% chance', p ? number(goal) : 'Never'],
    ];
    $('#luck-summary').innerHTML = stats.map(([label, value]) => `<dl><dt>${label}</dt><dd>${esc(value)}</dd></dl>`).join('');
    const steps = Array.from({ length: 100 }, (_, i) => (i + 1) / 10);
    if (!steps.includes(luck)) steps.push(luck);
    steps.sort((a, b) => a - b);
    Charts.lineChart($('#luck-chart'), {
      points: steps.map(x => ({ x, y: M.distribution(config.drops, x)[chosen] })),
      name: `Chance of ${config.drops[chosen].name} by luck`,
      xText: x => `${number(x, 3)}×`, yText: y => y === 0 ? '0%' : `${number(y * 100, 3)}%`,
      detail: ({ x, y }) => `${number(x, 4)}× luck · ${number(y * 100, 5)}% chance`,
      active: steps.indexOf(luck), ceiling: 1,
    });
  }

  function display() {
    $$('.chance').forEach((cell, i) => {
      cell.textContent = chances.length ? percent(chances[i], true) : '—';
      cell.title = chances.length ? `${number(chances[i] * 100, 8)}% per roll` : '';
    });
    const total = config.drops.reduce((sum, drop) => sum + drop.weight, 0);
    $$('.weight').forEach((input, i) => UI.previewNumber(input, config.drops[i].weight, 5));
    UI.previewNumber(luckValue, config.simulation.luck, 4);
    const weightText = number(total, 3);
    $('#total-weight').textContent = $('#drop-error').hidden ? (weightText.length > 7 ? F.shortInput(total) : weightText) : '—';
    $('#total-weight').title = String(total);
    $('#total-chance').textContent = chances.length ? '100%' : '—';
    runButton.disabled = !inputsOkay || Boolean(activeJob);
    drawChart();
    breakdown();
    explore();
  }

  function syncLuckSlider() {
    const luck = config.simulation.luck;
    const closest = luckSteps.reduce((best, n, i) =>
      Math.abs(n - luck) < Math.abs(luckSteps[best] - luck) ? i : best, 0);
    luckRange.value = String(closest + 1);
    luckRange.setAttribute('aria-valuetext', `${luck} times`);
    luckRange.style.setProperty('--progress', `${100 * closest / (luckSteps.length - 1)}%`);
  }

  function fillLuck() {
    const luck = config.simulation.luck;
    luckValue.value = Number.isInteger(luck) ? luck.toFixed(1) : String(luck);
    luckValue.title = 'Enter a multiplier from 0.1 to 10';
    UI.previewNumber(luckValue, luck, 4);
  }

  function showSeed() {
    const seed = config.simulation.seed;
    $('#seed').innerHTML = `${icon('shuffle', 15)}${seed === null ? 'Auto seed' : `Seed ${seed}`}${icon('down', 15)}`;
    $('#seed').setAttribute('aria-label', `${seed === null ? 'Auto seed' : `Seed ${seed}`}, random seed settings`);
    $('#seed').title = seed === null ? 'Pick a new seed with each run' : `Repeat seed ${seed}`;
  }

  function finishButton() {
    activeJob = undefined;
    runButton.innerHTML = `${icon('play')}Run simulation`;
    runButton.disabled = !inputsOkay;
    runButton.removeAttribute('aria-busy');
  }

  function update() {
    let weightIssue;
    let luckIssue;
    let rollIssue;
    const weights = $$('.weight');
    const numbers = weights.map((input, i) => {
      try {
        const weight = readNumber(input, 'weight', `${config.drops[i].name} weight`);
        input.removeAttribute('aria-invalid');
        return weight;
      } catch (error) {
        input.setAttribute('aria-invalid', 'true');
        weightIssue ||= error.message;
      }
    });
    if (!weightIssue && !numbers.some(n => n > 0)) {
      weightIssue = 'At least one drop needs a positive weight.';
      weights.forEach(input => input.setAttribute('aria-invalid', 'true'));
    }
    if (!weightIssue) numbers.forEach((weight, i) => { config.drops[i].weight = weight; });
    try {
      config.simulation.luck = readNumber(luckValue, 'luck', 'Luck');
      luckValue.removeAttribute('aria-invalid');
      syncLuckSlider();
    } catch (error) {
      luckIssue = error.message;
      luckValue.setAttribute('aria-invalid', 'true');
    }
    try {
      config.simulation.rolls = readNumber(rollsInput, 'rolls', 'Roll count');
      rollsInput.removeAttribute('aria-invalid');
    } catch (error) {
      rollIssue = error.message;
      rollsInput.setAttribute('aria-invalid', 'true');
    }
    inputsOkay = !(weightIssue || rollIssue || luckIssue);
    if (activeJob && (!inputsOkay || activeJob.key !== runKey())) finishButton();
    showError($('#drop-error'), weightIssue);
    showError($('#settings-error'), rollIssue || luckIssue);
    chances = !weightIssue && !luckIssue ? M.distribution(config.drops, config.simulation.luck) : [];
    persist();
    display();
  }

  function run(announce = true) {
    if (activeJob || !inputsOkay) return;
    const simulation = { ...config.simulation };
    const job = { key: runKey(), stream: M.createRun(config.drops, simulation) };
    activeJob = job;
    runButton.disabled = true;
    runButton.setAttribute('aria-busy', 'true');
    const advance = () => {
      if (job !== activeJob) return;
      const done = job.stream.advance(100000);
      if (done < simulation.rolls) {
        runButton.textContent = `Rolling… ${Math.floor(100 * done / simulation.rolls)}%`;
        requestAnimationFrame(advance);
        return;
      }
      lastRun = job.stream.result();
      lastKey = job.key;
      finishButton();
      drawChart();
      breakdown();
      if (announce) notify(`${number(lastRun.rolls)} rolls complete · Seed ${lastRun.seed}`);
    };
    advance();
  }

  function seedSettings() {
    const initial = config.simulation.seed;
    modal({
      title: 'Random seed', symbol: 'shuffle', submit: 'Apply seed',
      body: `<p>Use a fixed seed to repeat a run with the same drops, weights, luck and roll count.</p>
        <label class="checkbox"><input type="checkbox" id="auto-seed" ${initial === null ? 'checked' : ''}>Pick a new seed on every run</label>
        <div class="field"><label for="seed-number">Fixed seed</label>
          <input id="seed-number" type="text" inputmode="numeric" autocomplete="off" value="${initial ?? lastRun?.seed ?? 0}">
        </div>
        ${lastRun ? `<button class="use-last" id="last-seed" type="button">Use last seed · ${lastRun.seed}</button>` : ''}`,
      setup() {
        const auto = $('#auto-seed');
        const input = $('#seed-number');
        input.disabled = auto.checked;
        auto.onchange = () => { input.disabled = auto.checked; };
        if (lastRun) $('#last-seed').onclick = () => {
          auto.checked = input.disabled = false;
          input.value = lastRun.seed;
          input.focus();
        };
      },
      onSubmit() {
        config.simulation.seed = $('#auto-seed').checked ? null : readNumber($('#seed-number'), 'seed', 'Seed');
        showSeed();
        update();
      },
    });
  }

  function saveResults() {
    if (!inputsOkay) return;
    const current = result();
    const { rolls, luck, seed } = config.simulation;
    const rows = [['drop', 'rarity', 'weight', 'luck', 'rolls', 'seed', 'expectedProbability',
      'simulatedProbability', 'expectedCount', 'simulatedCount', 'countDifference', 'probabilityAtLeastOne']];
    config.drops.forEach((drop, i) => {
      const p = chances[i];
      rows.push([drop.name, drop.rarity, drop.weight, luck, rolls, current?.seed ?? seed, p,
        current ? current.counts[i] / rolls : null, p * rolls, current?.counts[i],
        current ? current.counts[i] - p * rolls : null, M.atLeastOne(p, rolls)]);
    });
    UI.download(F.filename(config.name) + '-rolls.csv', F.csv(rows), 'text/csv;charset=utf-8');
    notify('CSV download started.');
  }

  function changeDrops(items, selectedIndex) {
    config.drops = M.validateDrops(items);
    chosen = selectedIndex;
    buildTable();
    update();
  }

  function dropEditor(index, focusRarity = false) {
    const adding = index === undefined;
    const original = config.drops[index] || { name: '', icon: 'box', weight: 1, rarity: 'Common' };
    let image = original.icon;
    modal({
      title: adding ? 'Add drop' : 'Edit drop', symbol: adding ? 'plus' : 'edit',
      submit: adding ? 'Add drop' : 'Save changes',
      body: `<div class="field"><label for="drop-name">Drop name</label>
        <input type="text" id="drop-name" maxlength="32" placeholder="Animal or item name" value="${esc(original.name)}" ${focusRarity ? '' : 'autofocus'}></div>
        <div class="fields">
          <div class="field"><label for="drop-rarity">Rarity</label>
            <select id="drop-rarity" ${focusRarity ? 'autofocus' : ''}>${M.RARITIES.map(r =>
              `<option ${r === original.rarity ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
          <div class="field"><label for="drop-weight">Weight</label>
            <input id="drop-weight" type="text" inputmode="decimal" autocomplete="off" value="${original.weight}"></div>
        </div>
        <fieldset class="icon-choices"><legend>Icon</legend>
          <div>${M.ICONS.map(key =>
            `<button type="button" data-sticker="${key}" aria-label="${key}" aria-pressed="${key === image}">${sticker(key, 32)}</button>`).join('')}</div>
        </fieldset>`,
      setup() {
        for (const b of $$('[data-sticker]')) {
          b.onclick = () => {
            image = b.dataset.sticker;
            for (const item of $$('[data-sticker]')) item.setAttribute('aria-pressed', item === b);
          };
        }
      },
      onSubmit() {
        const items = config.drops.slice();
        const weight = readNumber($('#drop-weight'), 'weight', 'Weight');
        items[index ?? items.length] = { name: $('#drop-name').value, weight, icon: image, rarity: $('#drop-rarity').value };
        changeDrops(items, adding ? items.length - 1 : chosen);
        if (adding) $('.drops-scroll').scrollTop = $('.drops-scroll').scrollHeight;
        notify(adding ? 'Drop added.' : 'Drop updated.');
      },
    });
  }

  function duplicate(index) {
    const items = config.drops.slice();
    const drop = items[index];
    let n = 2;
    let name;
    do {
      name = `${drop.name.slice(0, 27)} ${n++}`;
    } while (items.some(d => d.name.toLowerCase() === name.toLowerCase()));
    items.splice(index + 1, 0, { ...drop, name });
    changeDrops(items, index + 1);
    notify('Drop duplicated.');
  }

  function remove(index) {
    const items = config.drops.filter((_, i) => i !== index);
    UI.confirmChange('Remove drop?', `Remove “${config.drops[index].name}” and recalculate the remaining odds?`,
      'Remove drop', () => {
        changeDrops(items, chosen > index ? chosen - 1 : chosen);
        notify('Drop removed.');
      }, 'trash', true);
  }

  function canEdit() {
    if ($('#drop-error').hidden) return true;
    notify('Correct the highlighted weights before changing the table.');
    $('.weight[aria-invalid="true"]')?.focus();
    return false;
  }

  $('#add').onclick = () => { if (canEdit()) dropEditor(); };
  $('#drop-rows').oninput = update;
  $('#drop-rows').onclick = event => {
    const button = event.target.closest('[data-action]');
    if (!button || !canEdit()) return;
    const i = Number(button.closest('tr').dataset.drop);
    const action = button.dataset.action;
    if (action === 'edit' || action === 'rarity') dropEditor(i, action === 'rarity');
    else menu(button, [
      { label: 'Edit drop', image: icon('edit'), action: () => dropEditor(i) },
      { label: 'Duplicate', image: icon('duplicate'), disabled: config.drops.length >= M.MAX_DROPS, action: () => duplicate(i) },
      { divider: true },
      { label: 'Remove drop', image: icon('trash'), danger: true,
        disabled: !config.drops.some((d, j) => i !== j && d.weight > 0), action: () => remove(i) },
    ]);
  };

  $('#roll-options').onclick = () => menu($('#roll-options'), [100, 1000, 10000, 50000, 100000, 1000000].map(n => ({
    label: `${number(n)} rolls`, active: n === config.simulation.rolls,
    action: () => {
      rollsInput.value = number(n);
      update();
    },
  })));
  rollsInput.oninput = update;
  rollsInput.onfocus = () => {
    if (!rollsInput.hasAttribute('aria-invalid')) {
      rollsInput.value = String(config.simulation.rolls);
      rollsInput.select();
    }
  };
  rollsInput.onblur = () => {
    if (!rollsInput.hasAttribute('aria-invalid')) rollsInput.value = number(config.simulation.rolls);
  };
  luckRange.oninput = () => {
    luckValue.value = luckSteps[Number(luckRange.value) - 1];
    update();
    fillLuck();
  };
  luckValue.oninput = update;
  luckValue.onblur = () => {
    if (!luckValue.hasAttribute('aria-invalid')) fillLuck();
  };
  $('#seed').onclick = seedSettings;
  runButton.onclick = () => run();
  $('#results-csv').onclick = saveResults;
  $('#compare').onclick = () => window.RollCompare.open(config, chosen, result()?.seed);
  $('#explorer-drop').onchange = event => {
    chosen = Number(event.target.value);
    explore();
  };
  for (const type of ['donut', 'bar']) {
    $(`#${type}-view`).onclick = () => {
      chartMode = type;
      $('#donut-view').setAttribute('aria-pressed', type === 'donut');
      $('#bar-view').setAttribute('aria-pressed', type === 'bar');
      drawChart();
    };
  }
  document.addEventListener('keydown', event => {
    if (page === 'rng' && !$('#dialog').open && (event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      run();
    }
  });

  $('#help').onclick = () => modal({
    title: 'RollLab guide', symbol: 'help', wide: true,
    body: `<div class="guide">
      <h3>Build a drop table</h3>
      <p>Select a name to edit the animal or item, its icon and rarity. Weights are relative. Weights of 3 and 1 give 75% and 25% at 1× luck. Use zero to disable an entry.</p>
      <h3>Test luck and run rolls</h3>
      <p>Each roll picks one drop independently. The adjusted weight is <strong>weight × luck<sup>(rank / 5)</sup></strong>. Rank goes from 0 for Common to 5 for Mythic. Divide by the sum of adjusted weights for the final chance.</p>
      <p>Enter 0.1× to 10× luck and up to 1,000,000 rolls. Press <strong>Run simulation</strong> or Ctrl / ⌘ + Enter. A fixed seed repeats the same sequence. Opening a configuration automatically runs it once.</p>
      <h3>Read the results</h3>
      <p>The ring shows simulated shares when available, otherwise expected odds. Select a segment or legend row for details. Pale bars are expected shares and solid bars are simulated. Differences are simulated counts minus expected counts. Use the arrow keys on line charts to inspect points.</p>
      <p>Use <strong>Compare rolls</strong> in the luck explorer to test several multipliers with a shared seed. Each multiplier uses the full roll count.</p>
      <h3>Plan upgrades and rebirths</h3>
      <p>Economy projects one run at the selected rebirth count. Each upgrade costs the previous price times cost growth. Income grows after purchase. Rebirths models every run from scratch, including saving for the reset. Additive bonuses stack on the starting rate, compound bonuses stack on the previous rate.</p>
      <h3>Keep a copy</h3>
      <p>RollLab keeps one working configuration in this browser when local storage is available. Export JSON to move it between devices. No data is sent to Roblox or any external service.</p>
      <p>RollLab is an independent MIT-licensed planning tool. The example rules are customizable assumptions, independent of Roblox and any particular game.</p>
    </div>`,
  });

  function start() {
    finishButton();
    lastKey = lastRun = undefined;
    chosen = Math.max(0, config.drops.length - 1);
    inputsOkay = true;
    showError($('#drop-error'));
    showError($('#settings-error'));
    rollsInput.removeAttribute('aria-invalid');
    luckValue.removeAttribute('aria-invalid');
    rollsInput.value = number(config.simulation.rolls);
    fillLuck();
    syncLuckSlider();
    showSeed();
    refreshTitle();
    buildTable();
    $('.drops-scroll').scrollTop = 0;
    chances = M.distribution(config.drops, config.simulation.luck);
    renderEconomy = makePanel($('#economy-view'), 'economy', config, persist);
    renderRebirths = makePanel($('#rebirths-view'), 'rebirth', config, persist);
    route();
    display();
    run(false);
  }

  Config.bind({
    current: () => config, original: () => baseline, result, valid,
    replace(next) {
      baseline = M.validateConfig(next);
      config = M.validateConfig(next);
      start();
      persist();
      notify(`${config.name} loaded.`);
    },
    rename(name) {
      config.name = name;
      refreshTitle();
      persist();
    },
  });
  window.addEventListener('hashchange', route);
  start();
})();
