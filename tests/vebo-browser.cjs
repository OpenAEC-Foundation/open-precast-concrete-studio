const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const ribbonCommand = require('./ribbon.cjs');

(async()=>{
  const browser=await chromium.launch({channel:process.env.OPCS_BROWSER||'msedge'});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.locator('#slope').fill('0');
    await page.locator('#supplier').selectOption('vebo');
    await page.locator('#ringGutter').check();
    assert.equal(await page.locator('#ring-fields').isVisible(),true);
    assert.equal(await page.locator('#volume-value').innerText(),'0,908 m³');
    assert.equal(await page.locator('#profile-checks [data-level="warning"]').count(),1);
    await page.locator('[data-view="plan"]').click();
    assert.equal(await page.locator('#plan-view [data-plan="ring-gutter"]').count(),4);
    const first=page.waitForEvent('download');
    await ribbonCommand(page,'export-ifc').click();
    const ifc=await (await first).createReadStream();
    let data='';
    for await (const chunk of ifc) data+=chunk;
    assert.match(data,/Uitsparingsvolume ringgoot/);
    await page.locator('#ringGutter').uncheck();
    for (const [shape,volume] of [['inset-left','0,905 m³'],['inset-both','0,889 m³']]) {
      await page.locator('#shape').selectOption(shape);
      assert.equal(await page.locator('#volume-value').innerText(),volume);
      assert.equal(await ribbonCommand(page,'export-ifc').isDisabled(),false);
    }
    await page.locator('#ringGutter').check();
    assert.equal(await page.locator('#volume-value').innerText(),'0,876 m³');
    assert.ok(await page.locator('#plan-view [data-plan="ring-gutter"]').count()>4);
    await page.locator('#ringGutter').uncheck();
    await page.locator('#shape').selectOption('rectangle');
    await page.locator('#add-local-profile').click();
    const profile=page.locator('#localProfiles .detail-card').first();
    await profile.locator('[data-key="side"]').selectOption('left');
    assert.equal(await profile.locator('[data-key="profile"] option[value="bevel"]').evaluate(option=>option.disabled),true);
    await profile.locator('[data-key="operation"]').selectOption('remove');
    await profile.locator('[data-key="face"]').selectOption('top');
    await profile.locator('[data-key="startX"]').fill('300');
    await profile.locator('[data-key="endX"]').fill('900');
    await profile.locator('[data-key="width"]').fill('100');
    await profile.locator('[data-key="height"]').fill('25');
    assert.equal(await page.locator('#volume-value').innerText(),'0,920 m³');
    assert.equal(await ribbonCommand(page,'export-ifc').isDisabled(),false);
    assert.deepEqual(errors,[]);
    console.log('Edge: VEBO-ringgoot, inpandige contouren, profielwaarschuwingen, plan en IFC-knop OK.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
