/* Import, export and persistence. All imported fields go through the same schema validator. */
(function (root) {
  'use strict';
  const { RollModel: M, RollPresets: presets, RollFormat: F, RollUI: UI, icon, sticker } = root;
  const { $, modal, menu, notify, confirmChange } = UI;
  const esc = F.escape;
  const STORAGE = 'rolllab.workspace.v1';

  function read() {
    let baseline = M.validateConfig(presets[0]);
    let config = M.validateConfig(baseline);
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) {
        const saved = JSON.parse(raw);
        const validBaseline = M.validateConfig(saved.baseline);
        config = M.validateConfig(saved.config);
        baseline = validBaseline;
      }
    } catch {
      UI.showError($('#storage-notice'), 'Could not restore local settings. Export JSON to keep a copy.');
    }
    return { baseline, config };
  }

  function save(baseline, config) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify({ baseline, config }));
      UI.showError($('#storage-notice'));
    } catch {
      UI.showError($('#storage-notice'), 'Local saving is unavailable. Export JSON before closing this page.');
    }
  }

  function importFile(replace) {
    let candidate;
    let ticket = 0;
    modal({
      title: 'Import configuration', symbol: 'upload', submit: 'Import configuration',
      body: `<input type="file" id="config-file" accept=".json,application/json" hidden>
        <button id="file-zone" type="button">${icon('upload', 24)}<strong>Choose a JSON file</strong>
          <span>or drop it here · Up to 128 KiB</span></button>
        <details><summary>Paste JSON instead</summary>
          <textarea spellcheck="false" id="json-input" aria-label="Paste JSON" placeholder="Paste a RollLab configuration here"></textarea>
        </details>
        <div id="preview" hidden></div>
        <p>Importing replaces the current configuration on all three tabs. Export first if you want to keep your changes.</p>`,
      setup() {
        const fileInput = $('#config-file');
        const zone = $('#file-zone');
        const preview = $('#preview');
        const submit = $('#confirm');
        const error = $('#modal-error');
        function clear() {
          UI.showError(error);
          submit.disabled = true;
          preview.hidden = true;
          candidate = null;
          return ++ticket;
        }
        function parse(text) {
          if (!text) return UI.showError(error, 'Choose a non-empty JSON configuration.');
          try {
            candidate = M.parseConfig(text);
            preview.textContent = `${candidate.name} · ${candidate.drops.length} ${candidate.drops.length === 1 ? 'drop' : 'drops'} · ${F.number(candidate.simulation.rolls)} rolls`;
            preview.hidden = false;
            submit.disabled = false;
          } catch (e) {
            UI.showError(error, e.message);
          }
        }
        async function select(file) {
          if (!file) return;
          const id = clear();
          $('#json-input').value = '';
          if (file.size > M.MAX_BYTES) return UI.showError(error, 'Choose a JSON file up to 128 KiB.');
          try {
            const text = await file.text();
            if (id === ticket) parse(text);
          } catch {
            if (id === ticket) UI.showError(error, 'The file could not be read.');
          }
        }
        clear();
        zone.onclick = () => fileInput.click();
        fileInput.onchange = () => {
          select(fileInput.files[0]);
          fileInput.value = '';
        };
        zone.ondragover = event => {
          event.preventDefault();
          zone.classList.add('over');
        };
        zone.ondragleave = () => zone.classList.remove('over');
        zone.ondrop = event => {
          event.preventDefault();
          zone.classList.remove('over');
          select(event.dataTransfer.files[0]);
        };
        $('#json-input').oninput = event => {
          clear();
          if (event.target.value.trim()) parse(event.target.value);
        };
      },
      onSubmit() {
        if (!candidate) return false;
        replace(candidate);
      },
    });
  }

  function bind({ current, original, result, valid, replace, rename }) {
    function choose(config) {
      const dirty = !valid() || JSON.stringify(current()) !== JSON.stringify(original());
      if (dirty) {
        confirmChange(`Load ${config.name}?`, 'This replaces your changes on all three tabs. Export first if you want to keep them.',
          'Load configuration', () => replace(config), 'layers');
      } else replace(config);
    }

    function editTitle(isNew) {
      modal({
        title: isNew ? 'New configuration' : 'Rename configuration',
        symbol: isNew ? 'plus' : 'edit',
        body: `<div class="field"><label for="config-name">Configuration name</label>
          <input id="config-name" type="text" value="${isNew ? '' : esc(current().name)}" placeholder="My drop table" maxlength="48" autofocus></div>
          ${isNew ? '<p>Start with one drop and default economy settings. This replaces the current configuration on all tabs. Export first to keep your changes.</p>' : ''}`,
        submit: isNew ? 'Create configuration' : 'Save name',
        onSubmit() {
          const name = $('#config-name').value.trim();
          if (isNew) {
            replace(M.validateConfig({ ...presets[0], name, icon: 'box',
              drops: [{ name: 'First drop', rarity: 'Common', icon: 'box', weight: 100 }] }));
          } else {
            rename(M.validateConfig({ ...current(), name }).name);
          }
        },
      });
    }

    $('#preset').onclick = () => menu($('#preset'), [
      { heading: 'Example configurations' },
      ...presets.map(preset => ({
        label: preset.name, image: sticker(preset.icon, 25),
        active: JSON.stringify(original()) === JSON.stringify(preset), action: () => choose(preset),
      })),
      { divider: true },
      { label: 'Rename configuration', image: icon('edit'), action: () => editTitle(false) },
      { label: 'New configuration', image: icon('plus'), action: () => editTitle(true) },
    ]);

    $('#reset').onclick = () => confirmChange('Reset configuration?',
      `Restore “${original().name}” to the settings it had when loaded? This clears edits on all three tabs.`,
      'Reset configuration', () => replace(original()));
    $('#import').onclick = () => importFile(replace);
    $('#export').onclick = () => {
      if (!valid()) {
        const invalid = $('.view [aria-invalid="true"]');
        const section = invalid?.closest('.view');
        if (section?.hidden) {
          window.addEventListener('hashchange', () => invalid.focus(), { once: true });
          location.hash = section.id.replace('-view', '');
        } else invalid?.focus();
        notify('Correct the highlighted input before exporting.');
        return;
      }
      const config = current();
      const seed = result()?.seed;
      const optionalSeed = config.simulation.seed === null && seed !== undefined;
      modal({
        title: 'Export configuration', symbol: 'download', submit: 'Download JSON',
        body: `<div class="field"><label for="export-name">Configuration name</label>
          <input id="export-name" type="text" maxlength="48" value="${esc(config.name)}" autofocus></div>
          <p>Includes ${config.drops.length} ${config.drops.length === 1 ? 'drop' : 'drops'}, simulation settings, upgrades and rebirths. Use Export CSV on a results table to save its numbers.</p>
          ${optionalSeed ? `<label class="checkbox"><input type="checkbox" id="include-seed">Pin the last seed (${seed}) to replay these rolls</label>` : ''}`,
        onSubmit() {
          const copy = M.validateConfig({ ...config, name: $('#export-name').value });
          if (optionalSeed && $('#include-seed').checked) copy.simulation.seed = seed;
          UI.download(F.filename(copy.name) + '.json', JSON.stringify(copy, null, 2) + '\n', 'application/json');
          notify('Configuration download started.');
        },
      });
    };
  }

  root.RollConfig = { read, save, bind };
})(globalThis);
