// Test complet: un laptop și două telefoane, legate prin WebRTC, cu un server PeerJS local.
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
const broker = PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, (s) => { brokerPort = s.address().port; });
let brokerPort;
await new Promise((r) => setTimeout(r, 500));

const browser = await chromium.launch();
const errors = [];
const watch = (page, who) => {
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); });
  return page;
};
const base = `http://127.0.0.1:${web.address().port}/`;
const laptop = await browser.newContext({ viewport: { width: 1440, height: 810 } });
const central = watch(await laptop.newPage(), 'laptop');
const game = () => central.evaluate(() => JSON.parse(localStorage.getItem('mima-joc')).game);
const until = async (fn, what) => {
  for (let i = 0; i < 150; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`Nu s-a întâmplat: ${what}`);
};
const shot = (page, name) => page.screenshot({ path: join(shots, `${name}.png`) });

try {
  await central.goto(`${base}?broker=${brokerPort}`);
  const code = await central.evaluate(() => JSON.parse(localStorage.getItem('mima-joc')).code);
  const url = `${base}telefon.html?broker=${brokerPort}#${code}`;
  await central.getByText('Gata de conectare.').waitFor();

  const phones = [];
  for (const i of [0, 1]) {
    const ctx = await browser.newContext({ ...devices[i ? 'iPhone SE' : 'Pixel 7'], defaultBrowserType: undefined });
    const p = watch(await ctx.newPage(), `telefon ${i + 1}`);
    await p.goto(url);
    await p.locator(`[data-team="${i}"]`).waitFor();
    if (!i) await shot(p, 'telefon-echipe');
    await p.locator(`[data-team="${i}"]`).click();
    await p.getByText('Sunteți conectați').waitFor();
    phones.push(p);
  }
  await until(async () => await central.locator('.seat.on').count() === 2, 'ambele telefoane conectate');
  await shot(central, 'laptop-pregatire');
  await central.getByRole('button', { name: 'Începe jocul' }).click();

  // Tura 1: alege 4, schimbă o dată cartonașul, ghicește.
  await phones[0].locator('[data-value="4"]').waitFor();
  await shot(phones[0], 'telefon-alegere');
  await phones[0].locator('[data-value="4"]').click();
  await phones[0].locator('#card').waitFor();
  assert.equal(await phones[0].locator('.actions').isVisible(), false, 'Start apare abia după întoarcere');
  await phones[0].locator('#card').click();
  const first = (await game()).card.id;
  await phones[0].locator('#swap').click();
  await until(async () => (await game()).card.id !== first, 'alt cartonaș');
  await phones[0].locator('#card:not(.open)').click();
  await phones[0].waitForTimeout(800);
  await shot(phones[0], 'telefon-cuvant');
  assert.equal(await phones[0].locator('#swap').isDisabled(), true);
  const wordColor = (sel) => phones[0].locator(sel).first().evaluate((e) => getComputedStyle(e).color);
  assert.equal(await wordColor('.row:not(.red) .word'), 'rgb(36, 31, 33)', 'doar cuvântul rundei deschise e roșu');
  assert.equal(await wordColor('.row.red .word'), 'rgb(211, 18, 27)');
  const secret = await phones[0].locator('.row.on .word').textContent();
  assert.ok(!(await central.locator('body').innerText()).includes(secret), 'laptopul nu arată cuvântul');
  assert.ok(!(await phones[1].locator('body').innerText()).includes(secret), 'celălalt telefon nu arată cuvântul');
  await phones[0].locator('#go').click();
  await phones[0].locator('#clock').waitFor();
  await shot(phones[0], 'telefon-timp');
  await shot(central, 'laptop-timp');
  await phones[0].locator('[data-winner="0"]').click();
  await until(async () => (await game()).current === 1, 'rândul echipei 2');
  let g = await game();
  assert.equal(g.teams[0].pos, g.result.open ? 6 : 4);
  await phones[0].getByText('E rândul: Roșii').waitFor();

  // Anulează, apoi decide „neghicit”.
  await central.locator('#undo').click();
  await phones[0].locator('[data-winner="none"]').click();
  await until(async () => (await game()).current === 1, 'decizia corectată');
  assert.equal((await game()).teams[0].pos, 0);

  // Runda deschisă, pe un ecran mic, cu 6 echipe cu nume lungi, după reîncărcarea laptopului.
  await central.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('mima-joc'));
    const g = s.game;
    while (g.teams.length < 6) g.teams.push({ name: `Echipa foarte ${g.teams.length + 1}`, hex: '#9B5DE5', pos: 0 });
    g.teams.forEach((t, i) => { t.pos = [9, 9, 14, 22, 9, 30][i]; });
    addEventListener('pagehide', () => localStorage.setItem('mima-joc', JSON.stringify(s)));
  });
  await central.reload();
  await until(async () => await central.locator('.score .dot.on').count() === 2, 'telefoanele revin singure');
  await phones[1].locator('[data-value="3"]').click();
  await phones[1].locator('#card').waitFor();
  // Schimbă culoarea câmpului astfel încât cuvântul să fie roșu.
  await central.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('mima-joc'));
    s.game.fields[s.game.teams[1].pos] = s.game.card.red;
    addEventListener('pagehide', () => localStorage.setItem('mima-joc', JSON.stringify(s)));
  });
  await central.reload();
  await phones[1].locator('.isOpen').waitFor({ timeout: 20000 });
  await phones[1].locator('#card').click();
  await phones[1].waitForTimeout(800);
  await phones[1].locator('#go').click();
  await phones[1].locator('.winners').waitFor();
  assert.ok((await phones[1].locator('.row.on').boundingBox()).height >= 40, 'cuvântul rămâne lizibil pe un telefon mic');
  await shot(phones[1], 'telefon-runda-deschisa');
  await shot(phones[0], 'telefon-asteptare');
  await shot(central, 'laptop-runda-deschisa');

  // Telefonul pică în timpul turei: pauză, apoi revine la echipa lui.
  await phones[1].reload();
  await phones[1].locator('#resume').waitFor({ timeout: 20000 });
  assert.notEqual((await game()).remaining, null, 'jocul e pe pauză');
  await phones[1].locator('#resume').click();
  await phones[1].locator('[data-winner="0"]').click();
  await until(async () => (await game()).phase === 'choose', 'sfârșitul rundei deschise');
  g = await game();
  assert.deepEqual([g.teams[0].pos, g.teams[1].pos], [13, 11]);
  await central.waitForTimeout(2200);
  await shot(central, 'laptop-tabla');
  const tools = await central.locator('#new').boundingBox();
  assert.ok(tools.y + tools.height <= 810, 'butoanele încap pe ecran');
  assert.ok(await central.locator('#side').evaluate((e) => e.scrollWidth <= e.clientWidth), 'scorul nu e tăiat');

  // Victorie.
  await central.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('mima-joc'));
    Object.assign(s.game, { current: 0 });
    s.game.teams[0].pos = 46;
    addEventListener('pagehide', () => localStorage.setItem('mima-joc', JSON.stringify(s)));
  });
  await central.reload();
  await phones[0].locator('[data-value="5"]').click({ timeout: 20000 });
  await phones[0].locator('#card').click();
  await phones[0].locator('#go').click();
  await phones[0].locator('[data-winner="0"]').click();
  await phones[0].getByText('Ați câștigat!').waitFor();
  await shot(central, 'laptop-final');
  await central.locator('#new').click();
  await phones[0].getByText('Sunteți conectați').waitFor();

  const left = Number((await central.locator('.stock').innerText()).match(/\d+/)[0]);
  assert.ok(left < 360 && left > 340, 'cartonașele jucate sunt ținute minte');
  await central.reload();
  assert.match(await central.locator('.stock').innerText(), new RegExp(`${left} din 360`));
  await shot(central, 'laptop-joc-nou');

  assert.deepEqual(errors, []);
  console.log('E2E: totul a trecut');
} catch (e) {
  await shot(central, 'eroare-laptop').catch(() => {});
  console.error('Erori în pagini:', errors);
  throw e;
} finally {
  await browser.close();
  web.close();
  broker.close?.();
}
process.exit(0);
