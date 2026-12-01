const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');

async function serve() {
  const server=http.createServer(async(req,res)=>{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    try {
      const body=await fs.readFile(file);
      const ext=path.extname(file);
      res.setHeader('Content-Type',{
        '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
        '.wasm':'application/wasm','.svg':'image/svg+xml','.ttf':'font/ttf'
      }[ext]||'application/octet-stream');
      res.end(body);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return server;
}
async function run(webgl) {
  const server=await serve();
  const browser=await chromium.launch({channel:process.env.OPCS_BROWSER||'msedge',args:['--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:1360,height:850}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    if(webgl)await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    const address=server.address();
    await page.goto(`http://127.0.0.1:${address.port}/index.html`);
    await page.locator('#gpu-surface canvas').waitFor({timeout:40000});
    await page.locator('#gpu-surface[data-camera]').waitFor();
    const backend=await page.locator('#gpu-surface').getAttribute('data-backend');
    assert.ok(['WebGPU','WebGL2'].includes(backend));
    if(webgl)assert.equal(backend,'WebGL2');
    const before=await page.locator('#gpu-surface').getAttribute('data-camera');
    const volume=await page.evaluate(()=>window.PrecastCurrentModel.volumeM3);
    await page.locator('#gpu-cube-shape [data-direction="0,0,1"]').click();
    await page.waitForFunction(old=>document.querySelector('#gpu-surface').dataset.camera!==old,before);
    await page.locator('#gpu-projection').click();
    await page.waitForFunction(()=>document.querySelector('#gpu-projection').getAttribute('aria-pressed')==='true');
    await page.locator('#gpu-section-toggle').click();
    await page.locator('#gpu-section-grips button').first().waitFor();
    await page.locator('#gpu-section-settings').click();
    assert.ok(await page.locator('#gpu-section-panel').isVisible());
    await page.locator('[aria-label="Snijvlak X max (mm)"]').fill('1600');
    await page.locator('[aria-label="Snijvlak X max (mm)"]').press('Tab');
    await page.locator('#gpu-section-wire line').first().waitFor({state:'attached'});
    assert.equal(await page.evaluate(()=>window.PrecastCurrentModel.volumeM3),volume);
    await page.locator('[data-view="plan"]').click();
    assert.equal(await page.locator('#gpu-view').isHidden(),true);
    assert.equal(await page.locator('#plan-view').isVisible(),true);
    await page.locator('[data-view="iso"]').click();
    assert.equal(await page.locator('#gpu-view').isVisible(),true);
    await page.locator('#gpu-section-toggle').click();
    await page.locator('#isokorbType').selectOption('XT-K-E');
    await page.locator('#reinforcement').check();
    await page.locator('#add-opening').click();
    const opening=page.locator('#openings .detail-card').first();
    await opening.locator('[data-key="width"]').fill('400');
    await opening.locator('[data-key="depth"]').fill('300');
    await opening.locator('[data-key="rebate"]').selectOption('grate');
    await opening.locator('[data-key="placeGrate"]').selectOption('true');
    await page.waitForFunction(()=>Math.abs(window.PrecastCurrentModel?.volumeM3-.898752)<1e-8);
    const detail=await page.evaluate(()=>({bars:PrecastCurrentModel.reinforcementBars.length,
      modules:PrecastCurrentModel.isokorbModules.length,rebates:PrecastCurrentModel.grateRebateRings.length,
      grates:PrecastCurrentModel.grates.length,
      ifc:PrecastIFC.export(PrecastCurrentModel.state,PrecastCurrentModel,'00000000-0000-4000-8000-000000000123')}));
    assert.ok(detail.bars>0);
    assert.equal(detail.modules,3);
    assert.equal(detail.rebates,4);
    assert.equal(detail.grates,1);
    await page.locator('[data-view="plan"]').click();
    assert.ok(await page.locator('#plan-view [data-plan="grate"]').count()>4);
    await page.locator('[data-view="section"]').click();
    assert.ok(await page.locator('#section-view [data-section="grate"]').count()>0);
    await page.locator('[data-view="iso"]').click();
    assert.ok(detail.ifc.includes('IFCREINFORCINGBAR('));
    assert.ok(detail.ifc.includes('IFCDISCRETEACCESSORY('));
    await page.locator('#gpu-surface[data-camera]').waitFor();
    await page.locator('#gpu-accessories-only').click();
    assert.equal(await page.locator('#gpu-accessories-only').getAttribute('aria-pressed'),'true');
    await page.locator('#gpu-section-toggle').click();
    await page.locator('#gpu-section-grips button').first().waitFor();
    assert.equal(await page.evaluate(()=>window.PrecastCurrentModel.volumeM3),.898752);
    if(process.env.OPCS_SCREENSHOT)await page.screenshot({path:`dist/accessories-${webgl?'webgl':'webgpu'}.png`});
    await page.locator('#gpu-accessories-only').click();
    assert.equal(await page.locator('#gpu-accessories-only').getAttribute('aria-pressed'),'false');
    assert.deepEqual(errors,[]);
    console.log((webgl?'WebGL2':'WebGPU/auto')+': Rust 3D, cube, cut box, grate rebate, bars and thermal modules pass');
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
}
run(false).then(()=>run(true)).catch(error=>{console.error(error);process.exitCode=1;});
