// Test complet pentru Vorbă & Co.: un laptop și două telefoane, legate prin WebRTC, cu un server PeerJS local.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { PeerServer } from 'peer';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const shots = join(root, 'test-results');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

await mkdir(shots, { recursive: true });
const web = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
let brokerPort;
const broker = PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, (s) => { brokerPort = s.address().port; });
await new Promise((r) => setTimeout(r, 500));

const browser = await chromium.launch();
const errors = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); });
  return page;
};
// Ca pe GitHub Pages: jocul stă într-un subfolder.
const base = `http://127.0.0.1:${web.address().port}/alias/`;
const laptop = await browser.newContext({ viewport: { width: 1440, height: 810 } });
const central = watch(await laptop.newPage(), 'laptop');
const game = () => central.evaluate(() => JSON.parse(localStorage.getItem('alias-joc')).game);
const until = async (fn, what) => {
  for (let i = 0; i < 150; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`Nu s-a întâmplat: ${what}`);
};
const shot = (page, name) => page.screenshot({ path: join(shots, `alias-${name}.png`) });
// Schimbă starea salvată și reîncarcă laptopul; o tură în curs revine pe pauză.
const edit = async (change) => {
  await central.evaluate((src) => {
    const s = JSON.parse(localStorage.getItem('alias-joc'));
    new Function('g', src)(s.game);
    addEventListener('pagehide', () => localStorage.setItem('alias-joc', JSON.stringify(s)));
  }, change);
  await central.reload();
};

try {
  await central.goto(`${base}?broker=${brokerPort}`);
  const code = await central.evaluate(() => JSON.parse(localStorage.getItem('alias-joc')).code);
  await central.getByText('Gata de conectare.').waitFor();
  assert.ok((await central.locator('.link').innerText()).includes('/alias/telefon.html'), 'codul QR duce la telefonul din alias');

  const phones = [];
  for (const i of [0, 1]) {
    const ctx = await browser.newContext({ ...devices[i ? 'iPhone SE' : 'Pixel 7'], defaultBrowserType: undefined });
    const p = watch(await ctx.newPage(), `telefon ${i + 1}`);
    await p.goto(`${base}telefon.html?broker=${brokerPort}#${code}`);
    await p.locator(`[data-team="${i}"]`).click();
    await p.getByText('Sunteți conectați').waitFor();
    phones.push(p);
  }
  await until(async () => await central.locator('.seat.on').count() === 2, 'ambele telefoane conectate');
  await shot(central, 'laptop-pregatire');
  await central.getByRole('button', { name: 'Începe jocul' }).click();

  // Tura 1: trei ghicite, unul sărit.
  const [a, b] = phones;
  await a.locator('#go').waitFor();
  await shot(a, 'telefon-start');
  await shot(central, 'laptop-start');
  await a.locator('#go').click();
  await a.locator('.row.on .word').waitFor();
  await shot(a, 'telefon-cuvant');
  const secret = await a.locator('.row.on .word').textContent();
  for (const p of [central, b]) assert.ok(!(await p.locator('body').innerText()).includes(secret), 'cuvântul e secret');
  for (const [n, w] of ['0', 'none', '0', '0'].entries()) {
    await a.locator(`[data-winner="${w}"]`).click();
    await until(async () => (await game()).played.length === n + 1, `cuvântul ${n + 1}`);
    await until(async () => await a.locator('.row.on .word').textContent() === (await game()).card[0], 'cuvântul următor');
  }
  await shot(central, 'laptop-timp');

  // Pauza ascunde cuvântul.
  await central.locator('#pause').click();
  await a.locator('#resume').waitFor();
  assert.equal(await a.locator('.word').count(), 0);
  await edit('g.remaining = 1200');
  await a.locator('#resume').click({ timeout: 20000 });
  await a.getByText('Ultimul cuvânt!').waitFor();
  await b.getByText('Ultimul cuvânt!').waitFor();
  await shot(a, 'telefon-ultimul');
  await shot(central, 'laptop-ultimul');
  await a.locator('[data-winner="1"]').click();

  // Verificarea: cuvântul sărit devine ghicit.
  await a.locator('[data-fix="1"]').click();
  await until(async () => (await game()).played[1].winner === 0, 'corectură');
  await shot(a, 'telefon-verificare');
  await shot(central, 'laptop-verificare');
  await a.locator('#done').click();
  await until(async () => (await game()).current === 1, 'rândul echipei 2');
  assert.deepEqual((await game()).teams.map((t) => t.pos), [4, 1]);

  // Anulează și confirmă din nou.
  await central.locator('#undo').click();
  await a.locator('#done').click();
  await until(async () => (await game()).current === 1, 'din nou rândul echipei 2');

  // Rundă deschisă pe un ecran mic, cu 6 echipe.
  await edit(`while (g.teams.length < 6) g.teams.push({ name: 'Echipa foarte ' + (g.teams.length + 1), hex: '#9B5DE5', pos: 0 });
    g.teams.forEach((t, i) => { t.pos = [9, 9, 14, 22, 9, 30][i]; }); g.fields[9].open = true;`);
  await b.locator('.panel .alert').waitFor({ timeout: 20000 });
  await b.locator('#go').click();
  await b.locator('.winners').waitFor();
  assert.ok((await b.locator('.row.on').boundingBox()).height >= 40, 'cuvântul rămâne lizibil pe un telefon mic');
  await shot(b, 'telefon-runda-deschisa');
  await b.locator('[data-winner="0"]').click();
  await until(async () => (await game()).played.length === 1, 'cuvânt luat de altă echipă');

  // Telefonul pică: pauză, apoi revine la echipa lui.
  await b.reload();
  await b.locator('#resume').waitFor({ timeout: 20000 });
  assert.notEqual((await game()).remaining, null);

  // Multe cuvinte la verificare: totul rămâne pe ecran.
  await edit(`g.phase = 'review'; g.remaining = null; g.card = null;
    g.played = Array.from({ length: 22 }, (_, i) => ({ word: 'inteligență artificială', winner: i % 5 ? i % 2 : null, last: i === 21 }));`);
  await b.locator('#done').waitFor({ timeout: 20000 });
  await until(async () => await b.locator('[data-fix]').count() === 22, 'lista lungă');
  await shot(b, 'telefon-lista-lunga');
  await shot(central, 'laptop-lista-lunga');
  const done = await b.locator('#done').boundingBox();
  assert.ok(done.y + done.height <= b.viewportSize().height, 'butonul Gata încape pe telefon');
  await b.locator('#done').click();
  await until(async () => (await game()).current === 2, 'sfârșitul rundei deschise');
  await central.waitForTimeout(5000);
  await shot(central, 'laptop-tabla');

  // Victorie.
  await edit(`g.current = 0; g.teams[0].pos = 40; g.phase = 'review'; g.played = [{ word: 'casă', winner: 0, last: false }];`);
  await a.locator('#done').click({ timeout: 20000 });
  await a.getByText('Ați câștigat!').waitFor();
  await shot(central, 'laptop-final');
  await central.locator('#new').click();
  await a.getByText('Sunteți conectați').waitFor();
  const stock = await central.locator('.stock').innerText();
  const [left, total] = stock.match(/\d+/g).map(Number);
  assert.ok(left < total, 'cuvintele jucate sunt ținute minte');
  await central.reload();
  assert.ok((await central.locator('.stock').innerText()).includes(`${left} din ${total}`));

  assert.deepEqual(errors, []);
  console.log('E2E Vorbă & Co.: totul a trecut');
} catch (e) {
  await shot(central, 'eroare-laptop').catch(() => {});
  for (const c of browser.contexts().slice(1)) await shot(c.pages()[0], `eroare-telefon-${browser.contexts().indexOf(c)}`).catch(() => {});
  console.error('Erori în pagini:', errors);
  throw e;
} finally {
  await browser.close();
  web.close();
  broker.close?.();
}
process.exit(0);
