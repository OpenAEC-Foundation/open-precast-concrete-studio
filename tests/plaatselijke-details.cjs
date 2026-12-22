// A real studio edit, file round-trip and measured transverse views. The IFC
// reader reuses the same dimensional fixture through --write-fixture.
require('../src/ifc.js');
const editableDesign = globalThis.PrecastIFC.readDesign;
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const ribbonCommand = require('./ribbon.cjs');
const {readView} = require('../scripts/praktijk-editor.cjs');
const project = require('../src/project.js');
const {build} = require('../src/model.js');
require('../src/ifc.js');

const state = {...project.defaults, mark:'BP-X', slope:0, drain:false, railing:false,
  length:2380, depth:1490, thickness:220, cut:0,
  openings:[{kind:'rect',x:1100,y:700,width:600,depth:600},
    {kind:'round',x:2020,y:1080,diameter:80}],
  localProfiles:[{side:'facade',startX:500,endX:1540,width:175,height:40,profile:'step',operation:'add'},
    {side:'free', startX:1540,endX:1980,width:180,height:28,profile:'bevel',operation:'remove'}]
};
const rectangularNet = (2380*1490-600*600)*220/1e9;
const circularArea = 128/2*40**2*Math.sin(2*Math.PI/128);
const detailVolume = rectangularNet-circularArea*220/1e9+(1540-500)*175*40/1e9-(1980-1540)*180*28/2/1e9;
const identity = 'eb3a2ad8-f9bd-4cbc-8db3-000000000001';
const volumeLabel = n=> n.toLocaleString('nl-NL',{minimumFractionDigits:3,maximumFractionDigits:3})+' m³';

async function writeFixture(folder) {
  const custom={...state,mark:'GP-SNEDE','element-type':'gallery',length:3000,depth:1600,thicknessMode:'custom',
    sectionProfile:[[0,230],[160,230],[160,165],[1500,140],[1600,145]],
    openings:[{kind:'rect',x:0,y:0,width:400,depth:320}],
    localProfiles:[{side:'facade',startX:100,endX:600,width:120,height:20,profile:'step',operation:'add'},
      {side:'facade',startX:1700,endX:2100,width:100,height:25,profile:'bevel',operation:'remove',face:'top',inset:220,reverse:true}]};
  for (const [file,fixture] of [['localDetails',state],['customNotch',custom]]) {
    const name=path.join(folder,file);
    await fs.writeFile(name+'.json',JSON.stringify(fixture));
    await fs.writeFile(name+'.ifc',globalThis.PrecastIFC.export(fixture,build(fixture),identity));
  }
}

async function changeRow(row, values) {
  for (const [key,value] of Object.entries(values)) {
    const field = row.locator('[data-key="'+key+'"]');
    if (await field.evaluate(element=>element.tagName==='SELECT')) await field.selectOption(String(value));
    else { await field.fill(String(value)); await field.press('Tab'); }
  }
}

async function download(page,id,dir) {
  const pending=page.waitForEvent('download');
  await ribbonCommand(page,id).click();
  const file=await pending, output=path.join(dir,file.suggestedFilename());
  await file.saveAs(output);
  return output;
}
async function run() {
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'precast-details-'));
  const browser=await chromium.launch({channel:process.env.OPCS_BROWSER||'msedge'});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    const errors=[];
    page.on('pageerror',err=>errors.push(String(err)));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    for(const key of ['length','depth','thickness','slope','mark'])await page.locator('#'+key).fill(String(state[key]));
    await page.locator('#drain').uncheck();
    await page.locator('#railing').uncheck();
    for(const [button,group] of [['add-opening','openings'],['add-local-profile','localProfiles']]) {
      const field=page.locator('#'+button);
      // A collapsed field group is normally opened by its summary.
      const parents=page.locator('details:not([open])').filter({has:field});
      while(await parents.count())await parents.first().locator(':scope > summary').click();
      const rows=page.locator('[data-detail="'+group+'"]');
      for(const [i,values] of state[group].entries()){
        await field.click();
        await changeRow(rows.nth(i),values);
        if(group==='openings'&&i===0)assert.equal(await page.locator('#volume-value').innerText(),volumeLabel(rectangularNet));
      }
    }
    assert.equal(await page.locator('#volume-value').innerText(),volumeLabel(detailVolume));
    await page.locator('[data-view="section"]').click();
    const screen=await readView(page,state);
    assert.equal(screen.holes.length,2);
    assert.equal(screen.stations.find(s=>s.x===1100).rings.length,2);
    assert.equal(screen.stations.find(s=>s.x===2020).rings.length,2);
    assert.equal(screen.stations.find(s=>s.x===state.length/4).rings.length,1);
    // Deliberately move the rectangular opening outside the plate; recover using ordinary controls.
    const rows=page.locator('[data-detail="openings"]');
    await changeRow(rows.nth(0),{x:-1});
    assert.ok(await ribbonCommand(page,'export-ifc').isDisabled());
    await changeRow(rows.nth(0),{x:1100});
    const projectPath=await download(page,'save-project',folder);
    const record=JSON.parse(editableDesign(await fs.readFile(projectPath,'utf8')));
    for(const [key,details] of [['openings',state.openings],['localProfiles',state.localProfiles]]) {
      assert.equal(record.element[key].length,details.length);
      details.forEach((detail,i)=>Object.entries(detail).forEach(([k,v])=>assert.equal(record.element[key][i][k],v)));
    }
    await rows.nth(1).locator('button[data-remove]').click();
    assert.equal(await rows.count(),1);
    const locals=page.locator('[data-detail="localProfiles"]');
    await locals.nth(1).locator('button[data-remove]').click();
    assert.equal(await locals.count(),1);
    await page.locator('#file-input').setInputFiles(projectPath);
    await page.getByText('Geopend · '+path.basename(projectPath),{exact:true}).waitFor();
    assert.equal(await rows.count(),2);
    assert.equal(await locals.count(),2);
    assert.equal(await page.locator('#volume-value').innerText(),volumeLabel(detailVolume));
    const ifc=await download(page,'export-ifc',folder);
    assert.match(await fs.readFile(ifc,'utf8'),/IFCPOLYGONALFACESET/);
    await changeRow(locals.nth(1),{face:'top',inset:30,reverse:true});
    await page.selectOption('#thicknessMode','custom');
    await page.fill('#sectionProfile','0;220\n1000;160');
    assert.ok(await ribbonCommand(page,'export-ifc').isDisabled());
    await page.fill('#sectionProfile','0;220\n200;220\n200;160\n1490;160');
    const customVolume=((200*220+1290*160)*2380-(600*600+circularArea)*160+1040*175*40-440*180*28/2)/1e9;
    assert.equal(await page.locator('#volume-value').innerText(),volumeLabel(customVolume));
    const customProject=JSON.parse(editableDesign(await fs.readFile(await download(page,'save-project',folder),'utf8')));
    assert.deepEqual(customProject.element.sectionProfile,[[0,220],[200,220],[200,160],[1490,160]]);
    assert.deepEqual(['top',30,true],['face','inset','reverse'].map(k=>customProject.element.localProfiles[1][k]));
    // Load the preceding format, then drill both ends using the normal editor controls.
    const example=JSON.parse(await fs.readFile(path.join(__dirname,'../examples/BP-T01.opc.json'),'utf8'));
    delete example.element.sideBores;
    example.schema='open-precast-concrete-studio/0.6';
    await page.locator('#file-input').setInputFiles({name:'vorige.opc.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(example))});
    await page.getByText('Geopend · vorige.opc.json',{exact:true}).waitFor();
    assert.equal(await page.locator('[data-detail="openings"]').count(),2);
    await page.locator('#add-side-bore').click();
    await page.locator('#add-side-bore').click();
    const boreRows=page.locator('[data-detail="sideBores"]');
    assert.equal(await boreRows.count(),2);
    assert.equal(await page.locator('#bore-volume').innerText(),'0,494 L');
    await page.locator('[data-view="section"]').click();
    for (const [station,holes] of [[50,1],[100,0],[150,1],[401,0],[1100,0],[2100,0],[2150,1]]) {
      await page.locator('#section-x').fill(String(station));
      for (const root of ['#section-view','#print-sheet']) {
        assert.equal(await page.locator(root+' polygon[data-section="void"]').count(),holes);
      }
    }
    await boreRows.first().locator('[data-key="z"]').fill('90');
    assert.ok(await ribbonCommand(page,'export-ifc').isDisabled());
    await ribbonCommand(page,'undo-edit').click();
    assert.equal(await boreRows.first().locator('[data-key="z"]').inputValue(),'-57.1');
    const bored=JSON.parse(editableDesign(await fs.readFile(await download(page,'save-project',folder),'utf8')));
    assert.equal(bored.identity,example.identity);
    assert.deepEqual(bored.element.sideBores.map(b=>b.side),['left','right']);
    await boreRows.first().locator('button[data-remove]').click();
    assert.equal(await page.locator('#bore-volume').innerText(),'0,247 L');
    assert.deepEqual(errors,[]);
    console.log('Rechthoekige en ronde sparing, afgebakende randverdikking en afschuining, doorsnede op '+screen.stations.length+' posities, projectbestand en IFC gecontroleerd.');
  }finally{await browser.close();await fs.rm(folder,{recursive:true,force:true})}
}
const [mode,folder]=process.argv.slice(2);
(mode==='--write-fixture'?writeFixture(folder):run()).catch(err=>{console.error(err);process.exitCode=1});
