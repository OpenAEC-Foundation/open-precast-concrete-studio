const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch({channel:process.env.OPCS_BROWSER||'msedge'});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.locator('#slope').fill('0');
    await page.locator('#add-edge-detail').click();
    const first=page.locator('#edgeDetails .detail-card').first();
    assert.equal(await first.locator('[data-key="type"]').inputValue(),'frame');
    assert.equal(await page.locator('#volume-value').innerText(),'0,919 m³');
    await first.locator('[data-key="type"]').selectOption('frame-step');
    assert.equal(await first.locator('[data-keys="underWidth underHeight"]').isVisible(),true);
    assert.equal(await page.locator('#volume-value').innerText(),'0,924 m³');
    await page.locator('#add-edge-detail').click();
    const second=page.locator('#edgeDetails .detail-card').nth(1);
    await second.locator('[data-key="side"]').selectOption('left');
    await second.locator('[data-key="type"]').selectOption('frame-step');
    await second.locator('[data-key="end"]').fill('1600');
    assert.equal(await page.locator('#volume-value').innerText(),'0,925 m³');
    await page.locator('[data-view="plan"]').click();
    assert.ok(await page.locator('#plan-view [data-plan="typed-edge-detail"]').count()>=6);
    await second.locator('[data-key="type"]').selectOption('masonry-step');
    assert.match(await page.locator('#invalid').innerText(),/hoek niet aan/);
    assert.equal(await page.locator('#export-ifc').isDisabled(),true);
    await second.locator('[data-key="type"]').selectOption('frame-step');
    const pending=page.waitForEvent('download');
    await page.locator('#export-ifc').click();
    let ifc='';
    for await (const chunk of await (await pending).createReadStream()) ifc+=chunk;
    assert.match(ifc,/Aantal getypeerde randdetails/);
    assert.match(ifc,/Kozijnsponning met ondersprong/);
    const save=page.waitForEvent('download');
    await page.locator('#save-project').click();
    let json='';
    for await (const chunk of await (await save).createReadStream()) json+=chunk;
    const project=JSON.parse(json);
    assert.equal(project.element.edgeDetails.length,2);
    assert.equal(project.schema,'open-precast-concrete-studio/0.11');
    assert.deepEqual(errors,[]);
    console.log('Edge: gekoppelde randdetails, passende en strijdige hoeken, plan, volume, project en IFC OK.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
