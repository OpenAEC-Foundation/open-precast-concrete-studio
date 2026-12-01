// Load each documented case as a normal project, read back its SVG and download its IFC.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const project = require('../src/project.js');
const schema = JSON.parse(project.encode(project.defaults,'eb3a2ad8-f9bd-4cbc-8db3-000000000000','')).schema;

function auditStations(state) {
  const xs = new Set([state.length*.25,state.length*.5,state.length*.75]);
  for (const hole of state.openings || []) {
    const radius = (hole.kind === 'round' ? hole.diameter : hole.width)/2;
    xs.add(hole.x);
    xs.add(hole.x+radius*.47);
  }
  for (const profile of state.localProfiles || []) {
    xs.add((profile.startX+profile.endX)/2);
    if (profile.startX > 0) xs.add(profile.startX/2);
    if (profile.endX < state.length) xs.add((profile.endX+state.length)/2);
  }
  for (const bore of state.sideBores || []) {
    const from = bore.side === 'left' ? 0 : state.length;
    const direction = bore.side === 'left' ? 1 : -1;
    for (const offset of [bore.length*.173,bore.length*.817,bore.length-.123,bore.length+.123]) {
      const x = from+direction*offset;
      if (x>0 && x<state.length) xs.add(x);
    }
  }
  return Array.from(xs).sort((a,b)=>a-b);
}

async function readView(page, state) {
  const section = page.locator('#section-x');
  const stations = [];
  for (const x of auditStations(state)) {
    await section.fill(String(x));
    await section.press('Tab');
    await page.waitForFunction(x => Math.abs(Number(document.querySelector('#section-view').dataset.sectionX)-x)<.00001,x);
    const reading = await page.evaluate(() => {
      const svg = document.querySelector('#section-view');
      const polygons = (root,role) => Array.from(root.querySelectorAll('polygon[data-section="'+role+'"]'),
        polygon => Array.from(polygon.points, p=>[p.x,p.y]));
      return {x:Number(svg.dataset.sectionX), scale:Number(svg.dataset.sectionScale),
        origin:[Number(svg.dataset.sectionOriginX),Number(svg.dataset.sectionOriginY)],
        rings:polygons(svg,'whole'), sheet:polygons(document.querySelector('#print-sheet'),'whole'),
        voids:polygons(svg,'void'), sheetVoids:polygons(document.querySelector('#print-sheet'),'void'),
        endDimensions:document.getElementById('end-values').textContent};
    });
    assert.deepEqual(reading.rings,reading.sheet,'Afdrukdoorsnede bij X='+x);
    assert.deepEqual(reading.voids,reading.sheetVoids,'Binnencontouren op afdruk bij X='+x);
    assert.ok(reading.scale>0 && reading.origin.every(Number.isFinite),'Doorsnede mist maatkalibratie');
    delete reading.sheet;
    delete reading.sheetVoids;
    stations.push(reading);
  }
  // IFC and its property lists describe the middle section independently of the view.
  await section.fill('');
  await section.press('Tab');
  await page.waitForFunction(x => Math.abs(Number(document.querySelector('#section-view').dataset.sectionX)-x)<.00001,state.length/2);
  const plan = await page.evaluate(() => {
    function polygons(root,selector) {
      return Array.from(root.querySelectorAll(selector),p=>Array.from(p.points,q=>[q.x,q.y]));
    }
    const read = root => ({outer:polygons(root,'polygon.pc-concrete'),
      holes:polygons(root,'polygon[data-plan="opening"]')});
    return {view:read(document.querySelector('#plan-view')),sheet:read(document.querySelector('#print-sheet figure:first-child')),
      screenVolume:document.getElementById('volume-value').textContent,
      endDimensions:document.getElementById('end-values').textContent};
  });
  assert.deepEqual(plan.view,plan.sheet,'Afdrukplattegrond');
  assert.equal(plan.view.outer.length,1);
  return {plan:plan.view.outer[0],holes:plan.view.holes,stations,screenVolume:plan.screenVolume,endDimensions:plan.endDimensions};
}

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
      const buffer = Buffer.from(JSON.stringify({schema,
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
      const view = await readView(page,state);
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
module.exports = {readView};
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
