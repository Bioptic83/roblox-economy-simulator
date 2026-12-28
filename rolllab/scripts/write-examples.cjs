'use strict';

const fs = require('node:fs');
const path = require('node:path');
const presets = require('../src/presets.js');
const { validateConfig } = require('../src/model.js');

const dir = path.resolve(__dirname, '../examples');
fs.mkdirSync(dir, { recursive: true });
for (const preset of presets) {
  const file = preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json';
  fs.writeFileSync(path.join(dir, file), JSON.stringify(validateConfig(preset), null, 2) + '\n');
}
