/* A separate, reproducible sweep. This never edits the active configuration or main result. */
(function (root) {
  'use strict';
  const { RollModel: M, RollUI: UI, RollFormat: F, icon } = root;
  const { $, modal, readNumber, showError } = UI;

  function open(config, index, lastSeed) {
    const { simulation, drops } = config;
    const seed = simulation.seed ?? lastSeed ?? Math.floor(Math.random() * 2 ** 32);
    const choices = [...new Set([0.5, 1, 2, 5, 10, simulation.luck])].sort((a, b) => a - b);
    let generation = 0;
    let data;

    function invalidate() {
      generation++;
      data = null;
      $('#compare-export').disabled = true;
      $('#confirm').disabled = false;
      $('#comparison').hidden = true;
      $('#compare-status').textContent = 'Run again to update the results.';
      showError($('#modal-error'));
    }

    function start() {
      invalidate();
      const id = generation;
      const results = $('#comparison');
      const progress = $('#compare-status');
      progress.textContent = '';
      const selected = Number($('#compare-drop').value);
      const multipliers = M.parseMultipliers($('#multipliers').value);
      const rolls = readNumber($('#compare-rolls'), 'rolls', 'Roll count');
      const fixed = readNumber($('#compare-seed'), 'seed', 'Seed');
      const streams = multipliers.map(luck => M.createRun(drops, { rolls, luck, seed: fixed }));
      const total = streams.length * rolls;
      let completed = 0;
      let active = 0;
      let part = 0;
      $('#confirm').disabled = true;

      function batch() {
        if (id !== generation || !results.isConnected || !$('#dialog').open) return;
        const stop = completed + 160000;
        while (active < streams.length && completed < stop) {
          const n = Math.min(rolls - part, stop - completed);
          part = streams[active].advance(n);
          completed += n;
          if (part === rolls) {
            active++;
            part = 0;
          }
        }
        if (completed < total) {
          progress.textContent = `Rolling… ${Math.floor(100 * completed / total)}%`;
          requestAnimationFrame(batch);
          return;
        }
        data = streams.map(stream => {
          const result = stream.result();
          const chance = result.chances[selected];
          const hits = result.counts[selected];
          return [drops[selected].name, result.luck, fixed, rolls, chance, hits / rolls, chance * rolls, hits];
        });
        $('#compare-rows').innerHTML = data.map(([, luck, , , p, observed, , hits]) =>
          `<tr><th scope="row" title="${luck}×">${F.shortInput(luck)}×</th><td>${F.escape(F.detailedPercent(p))}</td>
           <td>${F.escape(F.detailedPercent(observed))}</td><td>${F.number(hits)}</td></tr>`).join('');
        results.hidden = false;
        progress.textContent = `${F.number(total)} rolls across ${streams.length} multipliers`;
        $('#confirm').disabled = false;
        $('#compare-export').disabled = false;
      }
      requestAnimationFrame(batch);
      return false;
    }

    modal({
      title: 'Compare luck multipliers', symbol: 'shuffle', submit: 'Run comparison', cancelLabel: 'Close', wide: true,
      body: `<p>Each multiplier uses the same seed and roll count. Your main run stays unchanged.</p>
        <div class="compare-fields fields">
          <div class="field"><label for="compare-drop">Drop</label>
            <select id="compare-drop">${drops.map((drop, i) => `<option value="${i}" ${i === index ? 'selected' : ''}>${F.escape(drop.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="compare-rolls">Rolls per multiplier</label>
            <input type="text" inputmode="numeric" id="compare-rolls" value="${F.number(simulation.rolls)}" autocomplete="off"></div>
          <div class="field"><label for="multipliers">Luck values (2–8)</label>
            <input type="text" id="multipliers" value="${choices.join(', ')}" autocomplete="off"></div>
          <div class="field"><label for="compare-seed">Shared seed</label>
            <input type="text" inputmode="numeric" id="compare-seed" value="${seed}" autocomplete="off"></div>
        </div>
        <div class="compare-summary"><span id="compare-status" role="status"></span>
          <button type="button" class="btn small" id="compare-export" disabled>${icon('download')}Export CSV</button></div>
        <div id="comparison" hidden><table>
          <thead><tr><th scope="col">Luck</th><th scope="col">Expected</th><th scope="col">Simulated</th><th scope="col">Hits</th></tr></thead>
          <tbody id="compare-rows"></tbody>
        </table></div>`,
      setup() {
        $('.compare-fields').oninput = invalidate;
        $('#compare-export').onclick = () => {
          if (!data) return;
          const headers = ['drop', 'luck', 'seed', 'rolls', 'expectedProbability', 'simulatedProbability', 'expectedCount', 'simulatedCount'];
          UI.download(`${F.filename(config.name)}-luck.csv`, F.csv([headers, ...data]), 'text/csv;charset=utf-8');
        };
      },
      onSubmit: start,
    });
    start();
  }

  root.RollCompare = { open };
})(globalThis);
