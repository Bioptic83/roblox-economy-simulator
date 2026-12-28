/* Two views share one economy and one rebirth policy. */
(function (root) {
  'use strict';
  const { RollModel: M, RollFormat: F, RollCharts: Charts, RollUI: UI, icon } = root;
  const { number, compact, duration, csv } = F;
  const money = n => n >= 1e7 ? compact(n) : number(n);
  const factor = v => `${money(v)}×`;
  const panels = {
    economy: {
      title: 'Upgrade settings', plot: 'Level progression', table: 'Upgrade breakdown',
      fields: [
        ['baseCost', 'First upgrade cost', 'coins'], ['costGrowth', 'Cost growth', '×'],
        ['baseIncome', 'Starting income', '/s'], ['incomeGrowth', 'Income growth', '×'],
        ['levels', 'Target level', 'levels'],
      ],
      metrics: [
        ['income', 'Income', n => `${compact(n)}/s`, n => `${money(n)} coins/s`],
        ['cost', 'Cost', compact, n => `${money(n)} coins`],
        ['elapsed', 'Time', duration, duration],
      ],
      columns: [
        ['level', 'Level'], ['cost', 'Upgrade cost'], ['spent', 'Total spent'],
        ['income', 'Income / s'], ['seconds', 'Time to buy'], ['elapsed', 'Elapsed time'],
      ],
    },
    rebirth: {
      title: 'Rebirth settings', plot: 'Rebirth progression', table: 'Rebirth breakdown',
      fields: [
        ['count', 'Target rebirths', ''], ['bonusPercent', 'Bonus per rebirth', '%'],
        ['firstCost', 'First rebirth cost', 'coins'], ['costGrowth', 'Cost growth', '×'],
        ['mode', 'Bonus stacking'],
      ],
      metrics: [
        ['factor', 'Multiplier', n => compact(n) + '×', factor],
        ['cost', 'Cost', compact, n => `${money(n)} coins`],
        ['seconds', 'Run time', duration, duration],
      ],
      columns: [
        ['count', 'Rebirth'], ['cost', 'Rebirth cost'], ['factor', 'New multiplier'],
        ['upgradeSeconds', 'Upgrading'], ['savingSeconds', 'Saving'], ['seconds', 'Run time'], ['elapsed', 'Elapsed time'],
      ],
    },
  };

  function makePanel(host, section, config, onChange) {
    const isEconomy = section === 'economy';
    const spec = panels[section];
    const settings = config[section];
    const start = `${section}-`;
    const query = selector => host.querySelector(selector);
    let rows;
    let metric = 0;

    function field([key, label, suffix], index) {
      const id = start + key;
      const integer = M.bounds[key]?.[2];
      const input = key === 'mode'
        ? `<select id="${id}"><option value="additive">Additive</option><option value="compound">Compound</option></select>`
        : `<div class="input-wrap"><input id="${id}" class="${suffix.length > 2 ? 'wide-unit' : ''}"
            type="text" inputmode="${integer ? 'numeric' : 'decimal'}" aria-describedby="${start}error"
            autocomplete="off" value="${settings[key]}"><span>${suffix}</span></div>`;
      return `<div class="field ${index === 4 ? 'full' : ''}"><label for="${id}">${label}</label>${input}</div>`;
    }

    if (query('.line-chart')) Charts.release(query('.line-chart'));
    host.innerHTML = `<div class="stats"></div>
      <div class="plan-main">
        <section class="panel plan-form">
          <div class="panel-title"><h2>${icon('sliders')}${spec.title}</h2></div>
          <div class="fields">${spec.fields.map(field).join('')}</div>
          <p class="input-error" id="${start}error" role="alert" hidden></p>
          <a class="linked" href="${isEconomy ? '#rebirths' : '#economy'}"></a>
        </section>
        <section class="panel plan-chart">
          <div class="panel-title">
            <h2>${icon('chart')}${spec.plot}</h2>
            <div class="segments words" role="group" aria-label="Chart metric">
              ${spec.metrics.map(([, label], i) => `<button data-metric="${i}" aria-pressed="${i === 0}">${label}</button>`).join('')}
            </div>
          </div>
          <div class="line-chart"></div>
          <p class="plan-caption"></p>
        </section>
      </div>
      <section class="panel plan-table">
        <div class="panel-title"><h2>${icon('table')}${spec.table}</h2>
          <button class="btn small save-csv">${icon('download')}Export CSV</button></div>
        <div class="scroll-table" tabindex="0" role="region" aria-label="${spec.table}">
          <table class="data-table"><thead><tr>${spec.columns.map(([, label]) => `<th scope="col">${label}</th>`).join('')}</tr></thead>
          <tbody></tbody></table>
        </div>
      </section>`;

    if (!isEconomy) query('select').value = settings.mode;

    function plot() {
      const [key, , yText, describe] = spec.metrics[metric];
      const unit = isEconomy ? 'Level' : 'Rebirth';
      const xKey = spec.columns[0][0];
      const fieldName = spec.columns.find(([field]) => key === field)[1];
      Charts.lineChart(query('.line-chart'), {
        points: rows.map(row => ({ x: row[xKey], y: row[key] })),
        name: `${fieldName} by ${unit.toLowerCase()}`, xText: String, yText,
        detail: ({ x, y }) => `${unit} ${x} · ${describe(y)}`,
      });
      query('.plan-caption').textContent = isEconomy
        ? `Starting at level 0, buy each upgrade as soon as you can afford it. Income includes the ${factor(M.multiplier(config.rebirth))} rebirth multiplier.`
        : `Each run reaches level ${config.economy.levels}, then saves the rebirth cost. Coins and levels reset. The new multiplier applies to the next run.`;
    }

    function redraw() {
      const { economy, rebirth } = config;
      for (const [key] of spec.fields) {
        if (key !== 'mode') UI.previewNumber(query('#' + start + key), settings[key], 7);
      }
      const mult = M.multiplier(rebirth);
      rows = isEconomy ? M.progression(economy, mult) : M.rebirths(economy, rebirth);
      const last = rows.at(-1);
      const stats = isEconomy ? [
        ['currency', 'Total upgrade cost', money(last.spent)],
        ['chart', `Income at level ${economy.levels}`, money(last.income) + '/s'],
        ['clock', `Time to level ${economy.levels}`, duration(last.elapsed)],
      ] : [
        ['currency', 'Next rebirth cost', money(rebirth.firstCost * rebirth.costGrowth ** rebirth.count)],
        ['rebirth', 'Income multiplier', factor(last.factor)],
        ['clock', 'Total time to target', duration(last.elapsed)],
      ];
      query('.stats').innerHTML = stats.map(([symbol, label, value]) =>
        `<div class="stat panel"><span class="stat-mark">${icon(symbol, 24)}</span><dl><dt>${label}</dt><dd>${value}</dd></dl></div>`).join('');
      query('.linked').innerHTML = (isEconomy
        ? `${rebirth.count} ${rebirth.count === 1 ? 'rebirth' : 'rebirths'} · ${factor(mult)} income`
        : `Level ${economy.levels} · ${money(economy.baseIncome)} starting coins/s`) + icon('arrow', 16);
      query('tbody').innerHTML = rows.map((row, i) => `<tr class="${i === rows.length - 1 ? 'target-row' : ''}">` +
        spec.columns.map(([key, label], j) => {
          const n = row[key];
          if (!j) return `<th data-label="${label}" scope="row">${n}</th>`;
          const time = key.toLowerCase().includes('seconds') || key === 'elapsed';
          const value = key === 'factor' ? factor(n) : time ? duration(n) : money(n);
          return `<td data-label="${label}" title="${n}${time ? ' seconds' : ''}">${value}</td>`;
        }).join('') + '</tr>').join('');
      plot();
    }

    for (const [key, label] of spec.fields) {
      const control = query('#' + start + key);
      control.oninput = () => {
        const updates = {};
        let issue;
        for (const [field, name] of spec.fields) {
          const input = query('#' + start + field);
          try {
            updates[field] = field === 'mode' ? input.value : UI.readNumber(input, field, name);
            input.removeAttribute('aria-invalid');
          } catch (error) {
            input.setAttribute('aria-invalid', 'true');
            issue ||= error.message;
          }
          if (field !== 'mode') UI.previewNumber(input, updates[field], 7);
        }
        UI.showError(query('.input-error'), issue ? `${issue} Showing the last valid projection.` : '');
        query('.save-csv').disabled = Boolean(issue);
        if (!issue) {
          Object.assign(settings, updates);
          redraw();
          onChange();
        }
      };
      if (key !== 'mode') control.title = `${label} · ${M.bounds[key][0]} to ${M.bounds[key][1]}`;
    }

    for (const button of host.querySelectorAll('[data-metric]')) {
      button.onclick = () => {
        metric = Number(button.dataset.metric);
        for (const item of host.querySelectorAll('[data-metric]')) item.setAttribute('aria-pressed', item === button);
        plot();
      };
    }
    query('.save-csv').onclick = () => {
      const data = [spec.columns.map(([key]) => key === 'elapsed' ? 'elapsedSeconds' : key),
        ...rows.map(row => spec.columns.map(([key]) => row[key]))];
      UI.download(`${F.filename(config.name)}-${section}.csv`, csv(data), 'text/csv;charset=utf-8');
      UI.notify('CSV download started.');
    };
    return redraw;
  }

  root.RollPlanner = { makePanel };
})(globalThis);
