const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const ribbonCommand = require('./ribbon.cjs');

(async () => {
  const browser = await chromium.launch({channel:process.env.OPCS_BROWSER || 'msedge'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.updateCalls = [];
      window.__TAURI__ = {core:{invoke:async (command,args) => {
        window.updateCalls.push([command,args]);
        if (command === 'check_for_updates') return {
          available:true,currentVersion:'0.10.0',latestVersion:'0.11.0',releaseUrl:'https://github.com/OpenAEC-Foundation/open-precast-concrete-studio/releases/tag/v0.11.0'
        };
        if (command === 'install_update') return null;
        throw Error('Unexpected command: ' + command);
      }}};
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.getByText('Versie 0.11.0 is beschikbaar.',{exact:false}).waitFor();
    assert.equal(await ribbonCommand(page,'check-updates').isVisible(),true);
    assert.equal(await page.locator('#install-update').isVisible(),true);
    await page.locator('#install-update').click();
    await page.getByText('Installer geopend.',{exact:false}).waitFor();
    const calls = await page.evaluate(() => window.updateCalls);
    assert.deepEqual(calls.map(call => call[0]),['check_for_updates','install_update']);
    assert.equal(calls[1][1].version,'0.11.0');
    assert.equal(await page.locator('#update-banner').evaluate(node => getComputedStyle(node).backgroundColor),'rgb(232, 237, 251)');
    assert.equal(await page.locator('.app-icon').getAttribute('src'),'public/stylebook/openaec-symbol-transparent.svg');
    assert.deepEqual(errors,[]);
    console.log('Update notice, action and OpenAEC stylebook assets: pass');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
