const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch({channel:process.env.OPCS_BROWSER||'msedge'});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const control=id=>page.locator('#'+id);
    assert.ok(await control('isokorbType').isVisible());
    await control('support').selectOption('console');
    assert.ok(await control('isokorbType').isHidden());
    await control('support').selectOption('isokorf');
    assert.ok(await control('isokorbType').isVisible());
    await control('thickness').fill('150');
    assert.ok(await control('isokorbType').isHidden());
    await control('thickness').fill('180');
    assert.ok(await control('isokorbType').isVisible());

    await control('shape').selectOption('chamfer');
    assert.ok(await control('ringGutter').isHidden());
    assert.ok(await control('typed-details-fieldset').isHidden());
    await control('shape').selectOption('rectangle');
    assert.ok(await control('ringGutter').isVisible());
    await control('ringGutter').check();
    for(const id of ['upstand','facadeRebate','channelProfile'])assert.ok(await control(id).isHidden(),id);
    await control('ringGutter').uncheck();
    for(const id of ['upstand','facadeRebate','channelProfile'])assert.ok(await control(id).isVisible(),id);
    await control('facadeRebate').check();
    assert.ok(await control('upstand').isHidden());
    await control('facadeRebate').uncheck();
    assert.ok(await control('upstand').isVisible());

    await control('isokorbType').selectOption('XT-K-E');
    assert.ok(await control('edgeSide').locator('option[value="facade"]').evaluate(option=>option.disabled));
    await control('isokorbType').selectOption('none');
    assert.ok(!await control('edgeSide').locator('option[value="facade"]').evaluate(option=>option.disabled));
    await control('thicknessMode').selectOption('reference');
    for(const id of ['depth','slope','edgeProfile','upstand','facadeRebate','ringGutter',
      'channelProfile','dripGroove','isokorbType','reinforcement'])assert.ok(await control(id).isHidden(),id);
    await control('thicknessMode').selectOption('constant');
    assert.ok(await control('depth').isVisible());
    assert.ok(await control('isokorbType').isVisible());

    await control('add-opening').click();
    const opening=page.locator('#openings .detail-card').first();
    assert.ok(await opening.locator('[data-key="rebate"]').isVisible());
    await opening.locator('[data-key="kind"]').selectOption('round');
    assert.ok(await opening.locator('[data-key="rebate"]').isHidden());
    await opening.locator('[data-key="kind"]').selectOption('rect');
    assert.ok(await opening.locator('[data-key="rebate"]').isVisible());
    assert.deepEqual(errors,[]);
    console.log('Conditional controls disappear and return after compatible choices.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
