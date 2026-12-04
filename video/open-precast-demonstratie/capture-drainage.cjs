const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('../../node_modules/playwright');
const project = require('../../src/project.js');

const root = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'assets', 'ui');
fs.mkdirSync(out, { recursive: true });

const galleryFile = fs.readFileSync(path.join(root, 'examples', 'GP-A01.opc.json'), 'utf8');
const gallery = project.decode(galleryFile, () => crypto.randomUUID()).state;
const warning = {
  ...gallery,
  mark: 'GP-V-GOOT-01', channelProfile: 'v', channelWidth: 300,
  channelDepth: 2, channelInset: 60, slope: 2, dripGroove: false,
  drainPosition: 50
};
const balconyFile = fs.readFileSync(path.join(root, 'examples', 'BP-VEBO-D01.opc.json'), 'utf8');
const balcony = project.decode(balconyFile, () => crypto.randomUUID()).state;
const ring = {
  ...balcony,
  mark: 'BP-RINGGOOT-01', ringGutter: true, ringWidth: 100,
  ringDepth: 15, ringInset: 50, drainPosition: 50
};

(async () => {
  const server = http.createServer((request, response) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep)) return response.writeHead(403).end();
    const mime = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript',
      '.css':'text/css', '.wasm':'application/wasm', '.svg':'image/svg+xml', '.ttf':'font/ttf' };
    response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).on('error', () => response.writeHead(404).end()).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'msedge', args:['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const appUrl = `http://127.0.0.1:${server.address().port}/index.html`;
    await page.goto(appUrl);
    const load = async (state, name) => {
      const encoded = project.encode(state, crypto.randomUUID(), name);
      await page.locator('#file-input').setInputFiles({ name: name + '.opc.json', mimeType:'application/json', buffer:Buffer.from(encoded) });
      await page.waitForFunction(mark => document.querySelector('#mark').value === mark, state.mark);
      await page.waitForTimeout(500);
      const metrics = {
        mark: state.mark,
        volume: await page.locator('#volume-value').innerText(),
        cutout: await page.locator('#cutout-value').innerText(),
        drain: await page.locator('#drain-coordinates').innerText(),
        warning: await page.locator('#drain-warning').innerText()
      };
      console.log(metrics);
      return metrics;
    };
    const shot = async name => {
      await page.waitForTimeout(700);
      await page.screenshot({path:path.join(out, name + '.png')});
      await page.locator('#canvas').screenshot({path:path.join(out, name + '-canvas.png')});
    };
    const drainageFields = page.locator('fieldset:has(#channelProfile)');
    const quantities = page.locator('.quantities');

    const galleryMetrics = await load(gallery, 'GP-A01');
    await shot('10-galerij-3d');
    await drainageFields.screenshot({path:path.join(out,'10-afwatering-velden.png')});
    await quantities.screenshot({path:path.join(out,'10-volume-velden.png')});
    await page.locator('.inspector').screenshot({path:path.join(out,'10-galerij-inspector.png')});
    await page.locator('.bim-info').screenshot({path:path.join(out,'10-galerij-bim.png')});
    await page.locator('[data-view="plan"]').click();
    await shot('11-galerij-plan');
    await page.locator('[data-view="section"]').click();
    await page.locator('#section-x').fill('720');
    await shot('12-galerij-doorsnede');
    await page.locator('#section-view').evaluate(svg => svg.setAttribute('viewBox', '55 235 285 185'));
    await shot('12-langsgoot-detail');
    await page.locator('#section-view').evaluate(svg => svg.setAttribute('viewBox', '410 235 285 185'));
    await shot('12-waterhol-detail');
    await page.locator('#section-view').evaluate(svg => svg.setAttribute('viewBox', '0 0 760 440'));
    await page.locator('#print-drawing').click();
    await page.emulateMedia({media:'print'});
    await page.locator('#print-sheet').screenshot({path:path.join(out,'12-galerij-elementblad.png')});
    await page.emulateMedia({media:'screen'});

    const warningMetrics = await load(warning, 'GP-V-GOOT-01');
    if (!warningMetrics.warning.includes('lager')) throw new Error('Waarschuwing voor lagere buitenlip ontbreekt');
    await page.locator('[data-view="section"]').click();
    await page.locator('#section-x').fill('1800');
    await shot('13-vgoot-waarschuwing');
    await drainageFields.screenshot({path:path.join(out,'13-vgoot-velden.png')});
    await page.locator('.inspector').screenshot({path:path.join(out,'13-vgoot-inspector.png')});
    await page.locator('#drain-warning').screenshot({path:path.join(out,'13-vgoot-waarschuwing.png')});

    const retinaContext = await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:2});
    const retina = await retinaContext.newPage();
    await retina.goto(appUrl);
    const retinaLoad = async (state, name) => {
      await retina.locator('#file-input').setInputFiles({name:name+'.opc.json',mimeType:'application/json',buffer:Buffer.from(project.encode(state,crypto.randomUUID(),name))});
      await retina.waitForFunction(mark => document.querySelector('#mark').value === mark, state.mark);
    };
    await retinaLoad(warning, 'GP-V-GOOT-01');
    await retina.locator('#drain-warning').screenshot({path:path.join(out,'13-vgoot-waarschuwing-2x.png')});
    await retina.locator('fieldset:has(#channelProfile)').screenshot({path:path.join(out,'13-vgoot-velden-2x.png')});
    await retinaLoad(balcony, 'BP-VEBO-D01');
    await retina.locator('#edgeDetails .detail-card').first().screenshot({path:path.join(out,'15-kozijn-velden-2x.png')});
    await retinaContext.close();

    const kozMetrics = await load(balcony, 'BP-VEBO-D01');
    await page.locator('[data-view="section"]').click();
    await page.locator('#section-x').fill('1600');
    await shot('14-kozijn-doorsnede');
    await page.locator('#section-view').evaluate(svg => svg.setAttribute('viewBox', '75 60 160 150'));
    await shot('14-kozijn-detail');
    await page.locator('#section-view').evaluate(svg => svg.setAttribute('viewBox', '0 0 760 440'));
    await page.locator('[data-view="iso"]').click();
    await shot('15-kozijn-3d');
    await page.locator('#edgeDetails .detail-card').first().screenshot({path:path.join(out,'15-kozijn-velden.png')});

    const ringMetrics = await load(ring, 'BP-RINGGOOT-01');
    await page.locator('[data-view="plan"]').click();
    await shot('16-ringgoot-plan');
    await drainageFields.screenshot({path:path.join(out,'16-ringgoot-velden.png')});
    await page.locator('[data-view="iso"]').click();
    await shot('17-ringgoot-3d');

    fs.writeFileSync(path.join(out,'drainage-metrics.json'), JSON.stringify({gallery:galleryMetrics,warning:warningMetrics,kozijn:kozMetrics,ring:ringMetrics},null,2));
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
