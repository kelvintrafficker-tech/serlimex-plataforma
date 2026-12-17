// Prueba de humo: entra con cada usuario de demostración, en computador y en celular,
// recorre todas las secciones del menú y falla si aparece un error de JavaScript.
// Uso: node tests/humo.mjs   (deja capturas en tests/capturas/)
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8765, URL_BASE = `http://localhost:${PORT}/`;
const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: raiz + 'public', stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
mkdirSync(raiz + 'tests/capturas', { recursive: true });

const usuarios = ['nelson', 'patricia', 'andrea', 'kelvin'];
const pantallas = { computador: { viewport: { width: 1366, height: 860 } }, celular: devices['iPhone 13'] };
const browser = await chromium.launch();
let fallas = 0;
try {
  for (const [modo, opts] of Object.entries(pantallas)) {
    for (const u of usuarios) {
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      const errores = [];
      page.on('pageerror', e => errores.push(e.message));
      // api/datos.php da 404 a propósito: así la app sabe que está en vista previa.
      page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(URL_BASE) && !r.url().includes('api/datos.php')) errores.push(r.status() + ' ' + r.url()); });
      await page.goto(URL_BASE);
      await page.locator('button, a').filter({ hasText: new RegExp(u, 'i') }).first().click();
      await page.waitForSelector(modo === 'celular' ? '#tabbar a' : '#menu a');
      const sel = modo === 'celular' ? '#tabbar a' : '#menu a';
      const secciones = await page.$$eval(sel, as => as.map(a => [a.getAttribute('href'), a.textContent.trim()]));
      for (const [href] of secciones) {
        await page.goto(URL_BASE + href); await page.waitForTimeout(250);
      }
      // subsecciones de Dinero, si existen
      for (const h of await page.$$eval('.subtabs a', as => as.map(a => a.getAttribute('href')))) { await page.goto(URL_BASE + h); await page.waitForTimeout(250); }
      await page.goto(URL_BASE + '#inicio'); await page.waitForTimeout(300);
      await page.screenshot({ path: `${raiz}tests/capturas/${modo}-${u}.png`, fullPage: false });
      const n = modo === 'celular' ? await page.$$eval('#tabbar > *', x => x.length) : secciones.length;
      const ok = errores.length === 0;
      if (!ok) fallas++;
      console.log(`${ok ? 'OK   ' : 'FALLA'} ${modo.padEnd(10)} ${u.padEnd(9)} ${n} botones: ${secciones.map(s => s[1]).join(' · ')}${ok ? '' : '\n      ' + errores.join('\n      ')}`);
      await ctx.close();
    }
  }
} finally { await browser.close(); srv.kill(); }
process.exit(fallas ? 1 : 0);
