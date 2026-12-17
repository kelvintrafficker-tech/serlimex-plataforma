// Prueba del botón "+ Crear": qué opciones ve cada usuario y que cada una abra su formulario.
// Uso: NODE_PATH=$(npm root -g) node tests/crear.mjs
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8767, BASE = `http://localhost:${PORT}/`;
const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: raiz + 'public', stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const b = await chromium.launch();
let fallas = 0;
const ok = (c, t) => { if (!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + t); };
async function entrar(u, opts) {
  const ctx = await b.newContext(opts), p = await ctx.newPage(), errores = [];
  p.on('pageerror', e => errores.push(e.message));
  await p.goto(BASE); await p.locator('button, a').filter({ hasText: new RegExp(u, 'i') }).first().click(); await p.waitForTimeout(400);
  return [p, errores];
}
try {
  for (const [modo, opts] of [['computador', { viewport: { width: 1366, height: 860 } }], ['celular', devices['iPhone 13']]]) {
    for (const u of ['nelson', 'patricia', 'andrea', 'kelvin']) {
      const [p, errores] = await entrar(u, opts);
      const btn = p.locator(modo === 'celular' ? '.top [data-crear]' : '#menu [data-crear]');
      if (!(await btn.count())) { ok(errores.length === 0, `${modo} ${u}: sin botón Crear (no tiene permisos para crear)`); continue; }
      await btn.click(); await p.waitForTimeout(200);
      const ops = await p.$$eval('[data-nuevo] b', x => x.map(e => e.textContent));
      ok(ops.length > 0 && errores.length === 0, `${modo} ${u}: ${ops.join(' · ')}`);
      // cada opción abre su formulario o el selector
      for (let i = 0; i < ops.length; i++) {
        if (i) { await btn.click(); await p.waitForTimeout(150); }
        await p.locator('[data-nuevo]').nth(i).click(); await p.waitForTimeout(250);
        const titulo = await p.$eval('#panel-t', e => e.textContent);
        ok(!(await p.$eval('#panel', e => e.hidden)) && titulo !== 'Crear', `   abre "${titulo}"`);
        await p.keyboard.press('Escape'); await p.waitForTimeout(100);
      }
      if (errores.length) ok(false, '   errores: ' + errores.join(' | '));
    }
  }
  // Flujo completo en celular: Nelson agrega un cliente y sube un documento a un trabajador desde "+ Crear"
  const [p, errores] = await entrar('nelson', devices['iPhone 13']);
  await p.goto(BASE + '#impuestos'); await p.waitForTimeout(300);
  await p.click('.top [data-crear]'); await p.click('[data-nuevo="cliente"]');
  await p.fill('#fc-nombre', 'Edificio Prueba Crear'); await p.fill('#fc-servicio', 'Aseo diario'); await p.click('#fc-guardar'); await p.waitForTimeout(500);
  ok(decodeURIComponent(await p.evaluate(() => location.hash)).startsWith('#clientes/') && (await p.textContent('#vista')).includes('Edificio Prueba Crear'), 'celular nelson: cliente creado desde Impuestos y abre su ficha');
  await p.click('.top [data-crear]'); await p.click('[data-nuevo="doc-trabajador"]'); await p.waitForTimeout(200);
  await p.locator('[data-para]').first().click(); await p.waitForTimeout(800);
  ok(await p.isVisible('#dt-form'), 'celular nelson: documento de trabajador abre su ficha con el formulario de subida listo');
  await p.click('.top [data-crear]'); await p.click('[data-nuevo="doc-cliente"]'); await p.waitForTimeout(200);
  await p.locator('[data-para]').first().click(); await p.waitForTimeout(800);
  ok(await p.isVisible('#doc-form'), 'celular nelson: documento de cliente abre su ficha con el formulario de subida listo');
  await p.screenshot({ path: raiz + 'tests/capturas/crear-celular-doc.png' });
  await p.click('.top [data-crear]'); await p.waitForTimeout(200);
  await p.screenshot({ path: raiz + 'tests/capturas/crear-celular-menu.png' });
  ok(errores.length === 0, 'sin errores de JavaScript ' + errores.join(' | '));
} finally { await b.close(); srv.kill(); }
process.exit(fallas ? 1 : 0);
