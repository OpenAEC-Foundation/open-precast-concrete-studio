const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const ribbonCommand = require('./ribbon.cjs');

async function checkVersionSixDraft(browser, url) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(url);
    const old = await page.evaluate(() => JSON.parse(PrecastDrafts.entries()[0].content));
    old.schema = 'open-precast-concrete-studio/0.5'; // Desktop release 0.6.0
    Object.assign(old.element,{mark:'OUD-06',length:3010});
    for (const key of ['openings','localProfiles','sectionProfile']) delete old.element[key];
    const bytes = JSON.stringify(old);
    const oldKey = 'openaec.precast.drafts.v2.baseline';
    await page.evaluate(([key,content])=>{
      localStorage.clear(); sessionStorage.clear();
      localStorage.setItem(key,JSON.stringify({savedAt:1,content}));
      localStorage.setItem('openaec.precast.activeDraft.v2',key);
    },[oldKey,bytes]);
    await page.reload();
    assert.equal(await page.locator('#mark').inputValue(),'OUD-06');
    await page.locator('#mark').fill('NIEUW-07');
    await page.locator('#add-opening').click();
    // On a restart, the earlier release updates only its own active slot.
    const edited = JSON.stringify({...old,element:{...old.element,mark:'OUD-BEWERKT',length:4030}});
    await page.evaluate(([key,content])=>{
      sessionStorage.clear();
      localStorage.setItem(key,JSON.stringify({savedAt:Date.now(),content}));
      localStorage.setItem('openaec.precast.activeDraft.v2',key);
    },[oldKey,edited]);
    await page.reload();
    assert.equal(await page.locator('#mark').inputValue(),'NIEUW-07');
    assert.equal(await page.locator('[data-detail="openings"]').count(),1);
    await page.locator('#drafts summary').click();
    await page.locator('#draft-list').selectOption(oldKey);
    await page.locator('#restore-draft').click();
    assert.equal(await page.locator('#length').inputValue(),'4030');
    assert.equal(await page.locator('[data-detail="openings"]').count(),0);
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).content,oldKey),edited);
  } finally { await context.close(); }
}

async function checkUnfinishedDetailsFrom07(browser,url) {
  const context=await browser.newContext();
  try {
    const page=await context.newPage();
    await page.goto(url);
    await page.click('#add-opening');
    await page.fill('[data-detail="openings"] [data-key="width"]','');
    const key='openaec.precast.drafts.v3.incomplete';
    const previous=await page.evaluate(key=>{
      const rec=JSON.parse(PrecastDrafts.entries().find(x=>x.key===PrecastDrafts.current()).content);
      rec.schema='open-precast-concrete-studio/0.6';
      delete rec.element.sideBores;
      delete rec.unfinished.sideBores;
      localStorage.clear(); sessionStorage.clear();
      const content=JSON.stringify(rec);
      localStorage.setItem(key,JSON.stringify({content,savedAt:1}));
      localStorage.setItem('openaec.precast.activeDraft.v3',key);
      return content;
    },key);
    await page.reload();
    const width=page.locator('[data-detail="openings"] [data-key="width"]');
    assert.equal(await width.inputValue(),'');
    assert.ok(await page.locator('#export-ifc').isDisabled());
    await width.fill('200');
    await page.click('#add-side-bore');
    await page.reload();
    assert.equal(await width.inputValue(),'200');
    assert.equal(await page.locator('[data-detail="sideBores"]').count(),1);
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).content,key),previous);
  } finally { await context.close(); }
}

module.exports = async function checkDrafts(browser, url, directory) {
  await checkVersionSixDraft(browser,url);
  await checkUnfinishedDetailsFrom07(browser,url);
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const field = id => ribbonCommand(page, id);
    const example = path.resolve(__dirname,'../examples/GP-A01.opc.json');
    async function importFile(filename) {
      await field('file-input').setInputFiles(filename);
      await page.getByText('Geopend · ' + path.basename(filename),{exact:true}).waitFor();
    }
    async function choose(mark, length) {
      if (!await field('draft-list').isVisible()) await page.locator('#drafts summary').click();
      const option = field('draft-list').getByRole('option').filter({hasText:mark + ' · ' + length + ' mm'});
      const key = await option.first().getAttribute('value');
      await field('draft-list').selectOption(key);
    }
    async function copy(filename) {
      const completed = page.waitForEvent('download');
      await field('export-draft').click();
      await (await completed).saveAs(filename);
      return JSON.parse(await fs.readFile(filename,'utf8')).data[0].attributes['openaec::precast::project'];
    }
    await page.goto(url);
    const initial = await page.evaluate(() => JSON.parse(PrecastDrafts.entries()[0].content).identity);
    await page.reload();
    assert.equal(await page.evaluate(() => JSON.parse(PrecastDrafts.entries()[0].content).identity),initial);
    await field('mark').fill('BP-ONGESLAGEN');
    await field('length').fill('4980');
    await importFile(example);
    const count = await page.evaluate(() => PrecastDrafts.entries().length);
    await importFile(example);
    assert.equal(await page.evaluate(() => PrecastDrafts.entries().length),count);
    await page.reload();
    await choose('BP-ONGESLAGEN',4980);
    await field('restore-draft').click();
    assert.equal(await field('length').inputValue(),'4980');
    await field('depth').fill('');
    await page.reload();
    assert.equal(await field('depth').inputValue(),'');
    assert.ok(await field('export-ifc').isDisabled());
    await field('new-project').click();
    await field('create-element').click();
    await choose('BP-ONGESLAGEN',4980);
    const filename = path.join(directory,'onvolledige-kopie.ifcx');
    assert.equal(JSON.parse(await copy(filename)).unfinished.depth,'');
    await importFile(filename);
    assert.equal(await field('depth').inputValue(),'');
    assert.equal(await field('length').inputValue(),'4980');
    // The previous version also kept raw invalid field text and the manual
    // profile behind the measured Hi-Con preset. Both survive the schema bump.
    const legacyRaw = JSON.parse(JSON.parse(await fs.readFile(filename,'utf8')).data[0].attributes['openaec::precast::project']);
    legacyRaw.schema = 'open-precast-concrete-studio/0.4';
    for (const key of ['facadeRebate','rebateWidth','rebateDepth']) {
      delete legacyRaw.element[key];
      delete legacyRaw.unfinished[key];
    }
    legacyRaw.unfinished.mark = 'WERKVERSIE-04';
    const oldDraft = path.join(directory,'werkversie-04.opc.json');
    await fs.writeFile(oldDraft,JSON.stringify(legacyRaw));
    await importFile(oldDraft);
    assert.equal(await field('depth').inputValue(),'');
    assert.equal(await field('mark').inputValue(),'WERKVERSIE-04');
    assert.ok(await field('export-ifc').isDisabled());
    await field('depth').fill('1600');
    delete legacyRaw.unfinished;
    legacyRaw.manualProfile = Object.fromEntries(Object.entries(legacyRaw.element)
      .map(([key,value])=>[key,typeof value === 'boolean' ? value : String(value)]));
    legacyRaw.manualProfile.depth = '1950';
    legacyRaw.manualProfile.channelProfile = 'v';
    legacyRaw.manualProfile.channelWidth = '';
    Object.assign(legacyRaw.element,{thicknessMode:'reference',slope:1,depth:2210});
    await fs.writeFile(oldDraft,JSON.stringify(legacyRaw));
    await importFile(oldDraft);
    assert.equal(await field('thicknessMode').inputValue(),'reference');
    await field('thicknessMode').selectOption('linear');
    assert.equal(await field('depth').inputValue(),'1950');
    assert.equal(await field('channelWidth').inputValue(),'');
    assert.ok(await field('export-ifc').isDisabled());
    assert.equal(await field('facadeRebate').isChecked(),false);
    await field('channelWidth').fill('100');
    assert.ok(await field('export-ifc').isEnabled());
    await field('depth').fill('1600');

    const second = await context.newPage();
    await second.goto(url);
    await Promise.all([field('length').fill('5110'),second.locator('#length').fill('5330')]);
    await page.reload();
    await second.reload();
    assert.equal(await field('length').inputValue(),'5110');
    assert.equal(await second.locator('#length').inputValue(),'5330');
    await second.close();

    // Both previously released clients save to this key. Simulate the result of an edit in either.
    const oldKey = 'openaec.precast.design.v2';
    const oldFile = JSON.parse(await fs.readFile(example,'utf8'));
    oldFile.element.mark = 'OUD-NA-DOWNGRADE';
    const oldContent = JSON.stringify(oldFile);
    await page.evaluate(([key,content])=>localStorage.setItem(key,content),[oldKey,oldContent]);
    await page.reload();
    assert.equal(await field('length').inputValue(),'5110');
    await choose('OUD-NA-DOWNGRADE',3600);
    await field('restore-draft').click();
    assert.equal(await field('mark').inputValue(),'OUD-NA-DOWNGRADE');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),oldKey),oldContent);

    const unknown = JSON.stringify({...oldFile,schema:'future',element:{...oldFile.element,mark:'ONBEKEND'}});
    await page.evaluate(([key,content])=>{
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem(key,content);
    },[oldKey,unknown]);
    await page.reload();
    assert.match(await field('status').innerText(),/kon niet worden geopend/);
    await field('mark').fill('NIEUW-NA-HERSTEL');
    await choose('ONBEKEND',3600);
    await field('restore-draft').click();
    assert.equal(await field('mark').inputValue(),'NIEUW-NA-HERSTEL');
    assert.equal(await copy(path.join(directory,'origineel.opc.json')),unknown);

    // No space for migration or autosave. The old raw file is still accessible.
    await page.evaluate(([key,content])=>{
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem(key,content);
    },[oldKey,oldContent]);
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key,value) {
        if (this === localStorage) throw new DOMException('Vol','QuotaExceededError');
        return setItem.call(this,key,value);
      };
    });
    await page.reload();
    assert.equal(await field('mark').inputValue(),'OUD-NA-DOWNGRADE');
    await field('length').fill('5880');
    await field('file-input').setInputFiles(example);
    await page.getByText(/Bewaar je huidige ontwerp met Opslaan/).waitFor();
    assert.equal(await field('length').inputValue(),'5880');
    const offered = page.waitForEvent('download');
    await field('save-project').click();
    await (await offered).cancel();
    page.once('dialog',dialog=>dialog.dismiss());
    await field('file-input').setInputFiles(example);
    await page.getByText(/Bewaar je huidige ontwerp met Opslaan/).waitFor();
    assert.equal(await field('length').inputValue(),'5880');
    await choose('OUD-NA-DOWNGRADE',3600);
    assert.equal(await copy(path.join(directory,'volle-opslag.opc.json')),oldContent);
    await field('depth').fill('');
    assert.ok(await field('save-project').isEnabled());
    assert.ok(await field('export-ifc').isDisabled());
    const recoveryFile = path.join(directory,'onvolledige-quota.ifcx');
    const recovery = page.waitForEvent('download');
    await field('save-project').click();
    await (await recovery).saveAs(recoveryFile);
    const savedRecovery = JSON.parse(JSON.parse(await fs.readFile(recoveryFile,'utf8')).data[0].attributes['openaec::precast::project']);
    assert.equal(savedRecovery.unfinished.depth,'');
    page.once('dialog',dialog=>dialog.accept());
    await field('file-input').setInputFiles(example);
    await page.waitForFunction(()=>document.getElementById('mark').value === 'GP-A01');
    await field('file-input').setInputFiles(recoveryFile);
    await page.waitForFunction(()=>document.getElementById('mark').value === 'OUD-NA-DOWNGRADE');
    assert.equal(await field('length').inputValue(),'5880');
    assert.equal(await field('depth').inputValue(),'');
    assert.ok(await field('export-ifc').isDisabled());
  } finally { await context.close(); }
};
