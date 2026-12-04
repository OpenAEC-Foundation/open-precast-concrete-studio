const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('../../node_modules/playwright');
const project = require('../../src/project.js');

const root = path.resolve(__dirname, '../..');
const out = path.join(__dirname, 'assets', 'ui');
fs.mkdirSync(out, { recursive: true });
const identity = '786923d0-aa3d-4c7f-9f31-118a72300761';
const base = {
  ...project.defaults,
  mark: 'BP-ROOSTER-01', storey: '02', length: 3200, depth: 1600,
  thickness: 180, slope: 0, isokorbType: 'XT-K-E', isokorbCount: 3,
  reinforcement: true, barDiameter: 10, barSpacing: 150, barCover: 30,
  drain: false, railing: true
};
const withOpening = {
  ...base,
  openings: [{ kind: 'rect', x: 1600, y: 800, width: 400, depth: 300,
    rebate: 'grate', rebateWidth: 40, rebateDepth: 20,
    placeGrate: true, grateHeight: 20, grateSpacing: 33, grateBarWidth: 3 }]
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
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    const shot = async name => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, name + '.png') });
      await page.locator('#canvas').screenshot({ path: path.join(out, name + '-canvas.png') });
      console.log(name, await page.locator('#volume-value').innerText());
    };
    const load = async (state, name) => {
      await page.locator('#file-input').setInputFiles({ name, mimeType: 'application/json',
        buffer: Buffer.from(project.encode(state, identity, 'Demonstratie balkonplaat')) });
      await page.waitForFunction(mark => document.querySelector('#mark').value === mark, state.mark);
    };
    await shot('00-start');
    await load(base, 'BP-ROOSTER-01-basis.opc.json');
    await shot('01-basis');
    await load(withOpening, 'BP-ROOSTER-01.opc.json');
    await page.locator('#openings .detail-card').first().scrollIntoViewIfNeeded();
    await shot('02-sparing-invoer');
    await page.locator('#openings .detail-card').first().screenshot({ path: path.join(out, '02-sparing-velden.png') });
    await page.locator('[data-view="plan"]').click();
    await shot('03-bovenaanzicht');
    await page.locator('[data-view="section"]').click();
    await page.locator('#section-x').fill('1600');
    await shot('04-doorsnede');
    await page.locator('[data-view="iso"]').click();
    await page.waitForFunction(() => !document.querySelector('#gpu-view').hidden);
    await shot('05-3d');
    await page.locator('#gpu-section-toggle').click();
    await page.locator('#gpu-section-settings').click();
    await page.locator('[aria-label="Snijvlak X max (mm)"]').fill('1600');
    await page.locator('[aria-label="Snijvlak X max (mm)"]').press('Tab');
    await page.locator('#gpu-section-settings').click();
    await shot('06-snijbox');
    await page.locator('#gpu-section-toggle').click();
    await page.locator('#gpu-accessories-only').click();
    await shot('07-inbouwdelen');
    await page.locator('#gpu-accessories-only').click();
    await page.locator('#bim-classification').scrollIntoViewIfNeeded();
    await shot('08-bim');
    await page.locator('.bim-info').screenshot({ path: path.join(out, '08-bim-velden.png') });
    await page.locator('#print-drawing').click();
    await page.emulateMedia({ media: 'print' });
    await page.locator('#print-sheet').screenshot({ path: path.join(out, '09-elementblad.png') });
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
