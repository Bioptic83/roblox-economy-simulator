'use strict';

/* Recreate the README screenshots with a clean local profile and a reproducible batch. */
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function capture() {
  const channel = process.argv[2] || undefined;
  const browser = await chromium.launch({ channel, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 1.5, offline: true, reducedMotion: 'reduce',
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.evaluate(() => document.fonts.ready);
    await page.click('#seed');
    await page.uncheck('#auto-seed');
    await page.fill('#seed-number', '42');
    await page.click('#confirm');
    await page.click('#run');
    for (const [view, region] of [['rng', '.dashboard'], ['economy', '.plan-main'], ['rebirths', '.plan-main']]) {
      await page.click(`nav a[href="#${view}"]`);
      await page.mouse.move(0, 0);
      const area = page.locator(`#${view}-view ${region}`);
      await area.waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const { y, height } = await area.boundingBox();
      await page.screenshot({
        path: path.resolve(__dirname, `../docs/${view}.png`),
        clip: { x: 0, y: 0, width: 1440, height: Math.round(y + height + 21) },
      });
    }
  } finally {
    await browser.close();
  }
}

capture().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
