// Load each documented case as a normal project, read back its SVG and download its IFC.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const project = require('../src/project.js');

async function runBatch(browser, cases, output, url) {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  try {
    await page.goto(url);
    await page.locator('[data-view="section"]').click();
    const results = [];
    for (const sample of cases) {
      const state = {...project.defaults, ...sample.input, 'element-type':sample.type, mark:sample.id};
      const identity = 'eb3a2ad8-f9bd-4cbc-8db3-' + sample.id.slice(1).padStart(12,'0');
      const name = sample.id + '.opc.json';
      const buffer = Buffer.from(JSON.stringify({schema:'open-precast-concrete-studio/0.5',
        unit:'mm',identity,element:state,name:''}));
      await page.locator('#file-input').setInputFiles({name,buffer,mimeType:'application/json'});
      await page.waitForFunction(([name,id]) => {
        const status = document.getElementById('status').textContent;
        return status === 'Geopend · ' + name && document.getElementById('mark').value === id ||
          status.startsWith('Openen mislukt.');
      },[name,sample.id]);
      if (await page.locator('#mark').inputValue() !== sample.id) {
        results.push({id:sample.id,refused:await page.locator('#status').innerText()});
        // Clear this error before the next asynchronous import.
        await page.locator('#mark').fill('na-' + sample.id);
        continue;
      }
      const view = await page.evaluate(() => {
        const points = selector => Array.from(document.querySelector(selector).points, p => [p.x,p.y]);
        const section = 'polygon[data-section="whole"]';
        return {screen:points('#section-view ' + section), sheet:points('#print-sheet ' + section),
          plan:points('#print-sheet figure:first-child polygon.pc-concrete'),
          screenVolume:document.getElementById('volume-value').textContent,
          endDimensions:document.getElementById('end-values').textContent};
      });
      assert.deepEqual(view.screen,view.sheet,sample.id + ' sheet disagrees with section');
      delete view.sheet;
      const downloading = page.waitForEvent('download');
      await page.locator('#export-ifc').click();
      const file = await downloading;
      assert.equal(file.suggestedFilename(),sample.id + '.ifc');
      await file.saveAs(path.join(output,sample.id + '.ifc'));
      results.push({id:sample.id,identity,state,...view});
    }
    return results;
  } finally { await page.close(); }
}

async function main() {
  const [inventory, output] = process.argv.slice(2);
  const samples = JSON.parse(await fs.readFile(inventory,'utf8'));
  assert.ok(new Set(samples.map(s=>s.id)).size === samples.length, 'Duplicate case IDs');
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({channel:process.env.OPCS_BROWSER || 'msedge'});
  try {
    const url = pathToFileURL(path.resolve(__dirname,'../index.html')).href;
    const queue = [];
    for (let i=0;i<samples.length;i+=40) queue.push(samples.slice(i,i+40));
    const results = [];
    await Promise.all(Array.from({length:Math.min(4,queue.length)},async () => {
      while (queue.length) results.push(...await runBatch(browser,queue.shift(),output,url));
    }));
    results.sort((a,b)=>a.id.localeCompare(b.id));
    await fs.writeFile(path.join(output,'screen.json'),JSON.stringify(results));
    console.log(results.length + ' cases, ' + results.filter(x=>x.refused).length + ' rejected by the editor.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
