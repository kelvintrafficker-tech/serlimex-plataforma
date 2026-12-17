/* Plataforma Serlimex: interfaz.
   Con servidor: cada usuario entra con su clave y el servidor entrega solo la información que tiene permitida.
   Sin servidor (vista previa): usa los datos de ejemplo y tres usuarios de demostración. */
{
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clp = n => (n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('es-CL');
const clpS = n => (n > 0 ? '+' : '') + clp(n);
const mill = n => (n / 1e6).toLocaleString('es-CL', {maximumFractionDigits: 1});
const fecha = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fLarga = s => { const d = fecha(s); return d.getDate() + ' de ' + MESES[d.getMonth()]; };
const mesNombre = ym => { const m = +ym.slice(5, 7); return MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1); };
const dias = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
const sinTilde = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const iniciales = s => s.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('serlimex.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('serlimex.' + k, JSON.stringify(v)); } catch {} }
};

/* ---------- permisos (el servidor aplica los mismos en app/permisos.php) ---------- */
const PERMISOS = {
  ver_dinero: 'Ver información financiera: saldos en cuentas, ingresos, egresos, montos facturados y margen por cliente',
  ver_facturas: 'Ver facturación: a qué cliente se facturó, fechas y estado de pago',
  aprobar_facturas: 'Aprobar o rechazar facturas y correos de cobranza',
  ver_trabajadores: 'Ver personal: nombre, cargo y cliente asignado',
  ver_sueldos: 'Ver remuneraciones: sueldos, cotizaciones y costo empresa de cada trabajador',
  ver_impuestos: 'Ver impuestos: F29, IVA y retenciones',
  documentos_clientes: 'Documentos de clientes: ver, subir y descargar contratos, órdenes de compra y otros archivos de cada cliente',
  gestionar_clientes: 'Gestionar clientes: agregar, editar y eliminar clientes y asignarles personal',
  gestionar_personal: 'Gestionar personal: agregar, editar y dar de baja trabajadores',
  usar_asistente: 'Usar el asistente: responde solo con la información que este usuario tiene permitida',
  administrar_usuarios: 'Administrar usuarios: crear usuarios y asignar permisos'
};
const PLANTILLAS = {
  dueno: {nombre: 'Gerente general', permisos: Object.keys(PERMISOS)},
  supervision: {nombre: 'Supervisión', permisos: ['ver_facturas', 'aprobar_facturas', 'ver_trabajadores', 'usar_asistente']},
  administracion: {nombre: 'Administración', permisos: ['ver_facturas', 'ver_trabajadores', 'usar_asistente']},
  desarrollador: {nombre: 'Desarrollador', permisos: ['ver_facturas', 'ver_trabajadores', 'usar_asistente', 'administrar_usuarios']}
};
const SOLO_DUENO = ['ver_dinero', 'administrar_usuarios'];
// Roles con nombre. El servidor guarda los suyos en data/roles.json; estos son los iniciales.
const ROLES_INICIALES = [
  {id: 'supervisor', nombre: 'Supervisor', permisos: ['ver_facturas', 'aprobar_facturas', 'ver_trabajadores', 'usar_asistente']},
  {id: 'administrador', nombre: 'Administrador', permisos: ['ver_facturas', 'aprobar_facturas', 'ver_trabajadores', 'documentos_clientes', 'gestionar_clientes', 'gestionar_personal', 'usar_asistente']},
  {id: 'contadora', nombre: 'Contadora', permisos: ['ver_facturas', 'ver_trabajadores', 'ver_sueldos', 'ver_impuestos', 'usar_asistente']},
  {id: 'administrativo', nombre: 'Administrativo', permisos: ['ver_facturas', 'ver_trabajadores', 'usar_asistente']}
];
let ROLES = [];
const CAMPOS_CLIENTE = ['id', 'nombre', 'tipo', 'servicio', 'rut', 'comuna', 'direccion', 'inicio', 'contacto', 'notas', 'archivado'];
const CAMPOS_TRABAJADOR = ['id', 'nombre', 'cargo', 'cliente', 'ingreso', 'telefono', 'correo', 'archivado'];
function filtrar(d, p) {
  const puede = x => p.includes(x), quitar = (o, ks) => { const c = {...o}; ks.forEach(k => delete c[k]); return c; }, solo = (o, ks) => Object.fromEntries(ks.filter(k => k in o).map(k => [k, o[k]]));
  const out = {aviso: d.aviso, hoy: d.hoy, empresa: {nombre: d.empresa.nombre}}, basicos = () => d.clientes.map(c => solo(c, CAMPOS_CLIENTE));
  if (puede('ver_dinero')) Object.assign(out, {empresa: d.empresa, movimientos: d.movimientos, historia: d.historia, saldos: d.saldos});
  if (puede('ver_facturas') || puede('ver_dinero')) {
    out.clientes = d.clientes.map(c => puede('ver_dinero') ? c : quitar(c, ['mensual']));
    const sin = x => puede('ver_dinero') ? x : quitar(x, ['neto', 'iva', 'total']);
    out.facturas = d.facturas.map(sin); out.recurrentes = (d.recurrentes || []).map(sin); out.borradores = (d.borradores || []).map(sin);
    if (puede('ver_dinero')) out.avisos = d.avisos;
  }
  if (puede('ver_trabajadores') || puede('ver_sueldos') || puede('gestionar_personal')) {
    const campos = [...CAMPOS_TRABAJADOR, ...(puede('gestionar_personal') ? ['rut'] : [])];
    out.empleados = d.empleados.map(e => puede('ver_sueldos') ? e : solo(e, campos));
    out.clientes ||= basicos();
  }
  if (puede('documentos_clientes') || puede('gestionar_clientes')) out.clientes ||= basicos();
  if (puede('ver_sueldos')) Object.assign(out, {honorarios: d.honorarios, remuneraciones: d.remuneraciones});
  if (puede('ver_impuestos')) Object.assign(out, {f29: d.f29, f29_historia: d.f29_historia});
  out.aprobar = (d.aprobar || []).filter(a => a.tipo === 'f29' && puede('ver_impuestos'));
  return out;
}
/* Aplica decisiones y configuración de recurrentes; el servidor hace lo mismo en aplicar_decisiones(). */
function aplicarDecisiones(d, dec, recurrentes) {
  if (recurrentes) d.recurrentes = recurrentes;
  const activos = new Set(d.recurrentes.filter(r => r.activo).map(r => r.id));
  let folio = Math.max(...d.facturas.map(f => f.folio));
  const quedan = [];
  for (const b of d.borradores || []) {
    const x = dec['factura:' + b.id];
    if (!x) { if (activos.has(b.recurrente)) quedan.push(b); continue; }
    if (x.decision !== 'aprobar') continue;
    const v = fecha(b.fecha); v.setDate(v.getDate() + 30);
    d.facturas.push({folio: ++folio, cliente: b.cliente, emision: b.fecha, vencimiento: `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`, neto: b.neto, iva: b.iva, total: b.total, estado: 'por_cobrar', pagada_el: null, glosa: b.glosa, aprobada_por: x.por, correo: 'listo'});
  }
  d.borradores = quedan;
  d.facturas.forEach(f => {
    const c = dec['cobro:' + f.folio], p = dec['posponer:' + f.folio];
    if (c && c.decision === 'aprobar') f.recordatorio = {fecha: c.cuando.slice(0, 10), por: c.por};
    if (p) f.pospuesto = p.cuando.slice(0, 10);
  });
  d.aprobar = (d.aprobar || []).filter(a => !dec[a.tipo + ':' + (a.ref ?? '')]);
  return d;
}

const ICON = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  flujo: '<path d="M7 4v16M7 20l-4-4M7 20l4-4M17 20V4M17 4l-4 4M17 4l4 4"/>',
  cobrar: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>',
  equipo: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  asistente: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
  usuarios: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  clientes: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18M8 8h3M8 12h3M8 16h3"/>',
  impuestos: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 15l6-6M9.5 9.5h.01M14.5 14.5h.01"/>',
  mas: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/>',
  subir: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
  bajar: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
  dinero: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
  alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  volver: '<path d="M15 6l-6 6 6 6"/>',
  basura: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  parlante: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  flecha: '<path d="M9 6l6 6-6 6"/>',
  mas_crear: '<path d="M12 5v14M5 12h14"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>'
};
ICON.personal = ICON.equipo;
// Avatar: la foto del usuario si tiene, o sus iniciales.
const avatar = (u, cls = 'ava') => u?.foto ? `<img class="${cls} foto" alt="" src="${SERVIDOR ? 'api/foto.php?id=' + encodeURIComponent(u.id) + '&v=' + u.foto : esc(u.foto)}">` : `<span class="${cls}">${esc(iniciales(u?.nombre || '?'))}</span>`;
const LOGO = '<img class="logo" src="https://serlimex.cl/wp-content/uploads/2024/03/SERLIMEX-LOGO-PNG-SIN-FONDO.png-optim1.png" alt="Serlimex" onerror="this.remove()"><span class="wordmark">Serlimex</span>';
const marcoIngreso = (id, html) => `<form class="card" id="${id}" style="max-width:440px;margin:6vh auto 0;width:100%"><div class="brand brand-login">${LOGO}</div>${html}</form>`;
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

// Nombre del asistente. En el servidor viene de app/permisos.php (ASISTENTE_NOMBRE); este es el de la demostración.
const ASISTENTE_DEMO = 'Serlimito';
const nombreAsistente = () => D?.asistente || ASISTENTE_DEMO;
let D = null, RAW = null, SERVIDOR = false;
let ui = {mes: null, tipo: 'todo', cat: '', q: '', fCob: 'pendientes', chat: [], qp: '', qc: '', tabCli: 'resumen', tabEmp: 'perfil', comuna: '', zoom: true, per: {tipo: 'mes', mes: '', anio: '', desde: '', hasta: ''}};
const catCambios = store.get('categorias', {});
const puede = p => !!D?.usuario?.permisos?.includes(p);
const esDueno = () => D?.usuario?.id === 'dueno';
const resumenPermisos = p => p.includes('ver_dinero') ? 'Con acceso financiero' : 'Sin acceso financiero';

/* ---------- secciones según permisos: [id, título, nombre corto] ---------- */
const verClientes = () => puede('ver_facturas') || puede('ver_dinero') || puede('ver_trabajadores') || puede('documentos_clientes') || puede('gestionar_clientes');
function vistas() {
  const v = [['inicio', 'Hoy', 'Hoy']];
  if (puede('ver_dinero')) v.push(['flujo', 'Flujo de caja', 'Caja']);
  if (puede('ver_facturas')) v.push(['cobrar', puede('ver_dinero') ? 'Cuentas por cobrar' : 'Facturación', puede('ver_dinero') ? 'Cobranza' : 'Facturas']);
  if (verClientes()) v.push(['clientes', 'Clientes', 'Clientes']);
  if (puede('ver_trabajadores') || puede('ver_sueldos') || puede('gestionar_personal')) v.push(['personal', 'Equipo', 'Equipo']);
  if (puede('ver_impuestos')) v.push(['impuestos', 'Impuestos', 'Impuestos']);
  if (puede('usar_asistente')) v.push(['asistente', nombreAsistente(), nombreAsistente()]);
  if (puede('administrar_usuarios')) v.push(['usuarios', 'Usuarios y permisos', 'Ajustes']);
  return v;
}
/* Menú: 4 secciones (Hoy, Clientes, Equipo, Dinero) y Ajustes aparte. Cada sección agrupa una o más vistas:
   [id de la sección, título, nombre corto, vistas que agrupa]. Flujo de caja, Cobranza e Impuestos son pestañas de Dinero.
   Sin acceso financiero, Dinero se llama Facturas, porque esa persona no ve montos. */
const DINERO = ['flujo', 'cobrar', 'impuestos'];
function secciones() {
  const ids = vistas().map(v => v[0]), s = [];
  const hay = id => ids.includes(id);
  s.push(['inicio', 'Hoy', 'Hoy', ['inicio']]);
  if (hay('clientes')) s.push(['clientes', 'Clientes', 'Clientes', ['clientes']]);
  if (hay('personal')) s.push(['personal', 'Equipo', 'Equipo', ['personal']]);
  const din = DINERO.filter(hay);
  if (din.length) s.push([din[0], puede('ver_dinero') ? 'Dinero' : 'Facturas', puede('ver_dinero') ? 'Dinero' : 'Facturas', din]);
  return s;
}
const seccionDe = vista => secciones().find(s => s[3].includes(vista));
const iconoSeccion = id => DINERO.includes(id) ? 'dinero' : id;
// Pestañas dentro de una sección que agrupa varias vistas (hoy solo Dinero).
const NOMBRE_PESTANA = {flujo: () => 'Flujo de caja', cobrar: () => puede('ver_dinero') ? 'Cobranza' : 'Facturación', impuestos: () => 'Impuestos'};
function pestanas() {
  const v = (location.hash.slice(1) || 'inicio').split('/')[0], s = seccionDe(v);
  if (!s || s[3].length < 2) return '';
  return `<nav class="seg subtabs" aria-label="${esc(s[1])}">${s[3].map(id => `<a href="#${id}"${id === v ? ' aria-current="page"' : ''}>${esc(NOMBRE_PESTANA[id]())}</a>`).join('')}</nav>`;
}

/* ---------- Botón "+ Crear": lo que cada persona puede crear desde cualquier pantalla ---------- */
function opcionesCrear() {
  const o = [];
  if (puede('gestionar_clientes')) o.push(['cliente', 'Cliente', 'Una empresa o edificio al que le prestamos servicio', 'clientes', () => formCliente()]);
  if (puede('gestionar_personal')) o.push(['trabajador', 'Trabajador', 'Una persona que se suma al equipo', 'equipo', () => formEmpleado()]);
  if (puede('ver_dinero')) o.push(['movimiento', 'Ingreso o gasto', 'Un movimiento que no vino del banco', 'dinero', () => formMovimiento()]);
  if (puede('documentos_clientes') && D.clientes?.length) o.push(['doc-cliente', 'Documento de un cliente', 'Contrato, orden de compra u otro archivo', 'doc', () => elegirPara('cliente')]);
  if (puede('ver_sueldos') && D.empleados?.length) o.push(['doc-trabajador', 'Documento de un trabajador', 'Contrato, liquidación o cotizaciones', 'subir', () => elegirPara('trabajador')]);
  return o;
}
function crear() {
  const o = opcionesCrear();
  abrir('Crear', `<div class="list">${o.map(([k, t, d, ico]) => `<button class="row" type="button" data-nuevo="${k}"><span class="ava cli">${svg(ico)}</span><span class="who"><b>${esc(t)}</b><span>${esc(d)}</span></span>${svg('flecha')}</button>`).join('')}</div>`,
    () => $$('[data-nuevo]').forEach(b => b.onclick = () => { cerrar(); o.find(x => x[0] === b.dataset.nuevo)[4](); }));
}
// Para subir un documento primero se elige a quién; luego se abre su ficha con el formulario listo.
function elegirPara(tipo) {
  const cli = tipo === 'cliente', lista = (cli ? D.clientes : D.empleados).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const filas = l => l.map(x => `<button class="row" type="button" data-para="${esc(x.id)}"><span class="ava">${esc(iniciales(x.nombre))}</span><span class="who"><b>${esc(x.nombre)}</b><span>${esc(cli ? (x.servicio || '') : (x.cargo || ''))}</span></span>${svg('flecha')}</button>`).join('') || vacio('Sin resultados', 'Pruebe con otro nombre.');
  const enlazarFilas = () => $$('[data-para]').forEach(b => b.onclick = () => irASubir(tipo, b.dataset.para));
  abrir(cli ? '¿De qué cliente es el documento?' : '¿De qué trabajador es el documento?', `
    ${lista.length > 6 ? `<label class="field buscar"><span class="sr">Buscar</span><input class="input" id="para-q" type="search" placeholder="Buscar por nombre"></label>` : ''}
    <div class="list" id="para-l">${filas(lista)}</div>`, () => {
    enlazarFilas();
    const q = $('#para-q'); if (!q) return;
    q.focus();
    q.oninput = () => { const t = sinTilde(q.value); $('#para-l').innerHTML = filas(lista.filter(x => sinTilde(x.nombre).includes(t))); enlazarFilas(); };
  });
}
function irASubir(tipo, id) {
  cerrar();
  const cli = tipo === 'cliente', destino = (cli ? '#clientes/' : '#personal/') + encodeURIComponent(id);
  if (cli) ui.tabCli = 'documentos'; else ui.tabEmp = 'docs';
  if (location.hash === destino) ruta(); else location.hash = destino;
  // Los documentos se cargan aparte: espera a que aparezca el botón "Subir documento" y lo abre.
  const boton = cli ? '#doc-abrir' : '#dt-abrir';
  let n = 0; const t = setInterval(() => { const b = $(boton); if (b || ++n > 40) { clearInterval(t); if (b) { b.click(); b.closest('.card, #vista')?.scrollIntoView({block: 'start'}); } } }, 100);
}

/* ---------- carga e ingreso ---------- */
async function cargar() {
  let r;
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 4000);
    r = await fetch('api/datos.php', {signal: c.signal, headers: {Accept: 'application/json'}, credentials: 'same-origin'});
    clearTimeout(t);
  } catch { r = null; }
  const json = r && (r.headers.get('content-type') || '').includes('json');
  if (r && json && r.status === 401) { SERVIDOR = true; return ingreso(); }
  if (r && json && r.ok) { SERVIDOR = true; D = await r.json(); normalizar(); return iniciar(); }
  if (!window.SERLIMEX_EJEMPLO) return fallo();
  SERVIDOR = false; RAW = structuredClone(window.SERLIMEX_EJEMPLO);
  RAW.movimientos.forEach(m => { if (catCambios[m.id]) m.categoria = catCambios[m.id]; });
  const F = window.SERLIMEX_FICHAS || {}; ['clientes', 'empleados'].forEach(k => RAW[k] = RAW[k].map(x => ({...x, ...(F[k]?.[x.id] || {})})));
  let id = null; try { id = sessionStorage.getItem('serlimex.demo'); } catch {}
  const u = usuariosDemo().find(x => x.id === id);
  u ? entrarDemo(u) : ingreso();
}
function fallo() { $('#vista').innerHTML = '<div class="empty"><b>No fue posible cargar la información</b><span>Revise la conexión y vuelva a abrir la página.</span><button class="btn" type="button" onclick="location.reload()">Reintentar</button></div>'; }
function usuariosDemo() {
  return store.get('usuarios-demo', null) || [
    {id: 'dueno', usuario: 'nelson', nombre: 'Nelson', correo: 'nelson@ejemplo.cl', cargo: 'Gerente general', rol: 'Gerente general', permisos: PLANTILLAS.dueno.permisos, activo: true, dueno: true, foto: 'assets/demo-nelson.jpg'},
    {id: 'u-patricia', usuario: 'patricia', nombre: 'Patricia R.', correo: 'patricia@ejemplo.cl', cargo: 'Supervisora', rol: 'Supervisor', rol_id: 'supervisor', permisos: ROLES_INICIALES[0].permisos, activo: true},
    {id: 'u-andrea', usuario: 'andrea', nombre: 'Andrea V.', correo: 'andrea@ejemplo.cl', cargo: 'Contadora', rol: 'Contadora', rol_id: 'contadora', permisos: ROLES_INICIALES[2].permisos, activo: true},
    {id: 'u-dev', usuario: 'kelvin', nombre: 'Kelvin', correo: '', cargo: 'Desarrollador', rol: 'Desarrollador', permisos: PLANTILLAS.desarrollador.permisos, activo: true, desarrollador: true}
  ];
}
const decisionesDemo = () => store.get('decisiones', {});
function entrarDemo(u) {
  try { sessionStorage.setItem('serlimex.demo', u.id); } catch {}
  reconstruir(u); iniciar();
}
function reconstruir(u = D.usuario) {
  const base = aplicarDecisiones(structuredClone(RAW), decisionesDemo(), store.get('recurrentes', null));
  base.movimientos = [...store.get('manuales', []), ...base.movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  ['clientes', 'empleados'].forEach(k => { const l = store.get(k + '-demo', null); if (l) base[k] = l; });
  D = filtrar(base, u.permisos); D.usuario = u; D._fuente = 'ejemplo'; normalizar();
}
function iniciar() {
  $$('.tabbar,.side,.top').forEach(e => e.hidden = false);
  ui.mes = D.hoy.slice(0, 7); ui.chat = [];
  menu(); ruta();
}
function ingreso(error = '') {
  $$('.tabbar,.side').forEach(e => e.hidden = true); cerrar(); cerrarSerlimito(); if ($('#sl-fab')) $('#sl-fab').hidden = true;
  if (!SERVIDOR) {
    const us = usuariosDemo().filter(u => u.activo);
    $('#vista').innerHTML = `<div style="max-width:560px;margin:4vh auto 0;width:100%;display:flex;flex-direction:column;gap:16px">
      <h1>Ingresar a la demostración</h1><p class="muted">Seleccione un usuario. Cada perfil ve solo la información que tiene permitida; la información financiera está restringida al gerente general.</p>
      <div class="list card">${us.map(u => `<button class="row" type="button" data-demo="${esc(u.id)}">${avatar(u)}<span class="who"><b>${esc(u.nombre)}</b><span>${esc(u.rol || 'Sin rol')} · ${u.permisos.includes('ver_dinero') ? 'con acceso financiero' : 'sin acceso financiero'}</span></span><span class="btn" aria-hidden="true">Ingresar</span></button>`).join('')}</div>
      <p class="small muted">Datos de ejemplo. En la versión real cada persona ingresa con su usuario y clave.</p>
      <button class="btn" type="button" id="reset-demo" style="align-self:flex-start">Restablecer la demostración</button></div>`;
    $('#reset-demo').onclick = () => { ['decisiones', 'usuarios-demo', 'recurrentes', 'categorias', 'manuales'].forEach(k => { try { localStorage.removeItem('serlimex.' + k); } catch {} }); location.reload(); };
    $$('[data-demo]').forEach(b => b.onclick = () => entrarDemo(usuariosDemo().find(u => u.id === b.dataset.demo)));
    return;
  }
  const codigo = new URLSearchParams(location.search).get('clave');
  if (codigo && !ingreso.enlace) { ingreso.enlace = true; return claveConEnlace(codigo); }
  if (!error && !ingreso.revisado) {
    ingreso.revisado = true;
    api('instalar.php').then(r => { if (r.ok && r.j.disponible) primeraClave(r.j); }).catch(() => {});
  }
  $('#vista').innerHTML = marcoIngreso('login', `
    <h1>Ingresar</h1><p class="muted">Plataforma de gestión de Serlimex</p>
    <label class="field">Correo o usuario<input class="input" id="l-usuario" autocomplete="username" autocapitalize="none" inputmode="email" required></label>
    <label class="field">Clave<input class="input" id="l-clave" type="password" autocomplete="current-password" required></label>
    ${error ? `<p class="neg">${esc(error)}</p>` : ''}
    <button class="btn primary" type="submit">Ingresar</button>
    <button class="link" type="button" id="l-olvido">¿Olvidó su clave?</button>`);
  $('#l-olvido').onclick = () => olvido($('#l-usuario').value.includes('@') ? $('#l-usuario').value : '');
  $('#login').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Ingresando…';
    try {
      const r = await api('sesion.php', 'POST', {usuario: $('#l-usuario').value, clave: $('#l-clave').value});
      if (!r.ok) return ingreso(r.j.error || 'No fue posible ingresar');
      cargar();
    } catch { ingreso('Sin conexión con el servidor'); }
  };
  $('#l-usuario').focus();
}
function olvido(correo = '', error = '', listo = '') {
  $('#vista').innerHTML = marcoIngreso('olvido', listo ? `<h1>Revise su correo</h1><p>${esc(listo)}</p><button class="btn primary" type="button" id="o-volver">Volver a ingresar</button>` : `
    <h1>Recuperar la clave</h1><p class="muted">Escriba el correo con el que ingresa. Le enviaremos un enlace para crear una clave nueva.</p>
    <label class="field">Correo<input class="input" id="o-correo" type="email" autocomplete="email" value="${esc(correo)}" required></label>
    ${error ? `<p class="neg">${esc(error)}</p>` : ''}
    <button class="btn primary" type="submit">Enviar enlace</button>
    <button class="link" type="button" id="o-volver">Volver a ingresar</button>`);
  $('#o-volver').onclick = () => ingreso();
  if (listo) return;
  $('#olvido').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Enviando…';
    try { const r = await api('clave.php', 'POST', {correo: $('#o-correo').value}); r.ok ? olvido('', '', r.j.mensaje) : olvido($('#o-correo').value, r.j.error || 'No fue posible enviar el enlace'); }
    catch { olvido($('#o-correo').value, 'Sin conexión con el servidor'); }
  };
  $('#o-correo').focus();
}
async function claveConEnlace(codigo, error = '') {
  let info = null;
  try { const r = await api('clave.php?codigo=' + encodeURIComponent(codigo)); info = r.ok ? r.j : null; if (!r.ok) error = r.j.error; } catch { error = 'Sin conexión con el servidor'; }
  history.replaceState(null, '', location.pathname);
  if (!info) { $('#vista').innerHTML = marcoIngreso('enlace', `<h1>Enlace no válido</h1><p class="muted">${esc(error || 'El enlace no es válido o ya venció.')}</p><button class="btn primary" type="button" id="e-nuevo">Pedir un enlace nuevo</button><button class="link" type="button" id="e-volver">Volver a ingresar</button>`); $('#e-nuevo').onclick = () => olvido(); $('#e-volver').onclick = () => ingreso(); return; }
  formClave({titulo: info.tipo === 'invitacion' ? 'Bienvenido a la plataforma' : 'Crear una clave nueva', texto: info.tipo === 'invitacion' ? `Hola, ${info.nombre}. Cree su clave para ingresar con su correo ${info.correo}.` : `Cree una clave nueva para ${info.correo || info.usuario}.`,
    enviar: (clave, clave2) => api('clave.php', 'POST', {codigo, clave, clave2}), listo: r => { ingreso.revisado = true; ingreso(); $('#l-usuario').value = r.j.usuario; $('#l-clave').focus(); aviso('Clave creada. Ya puede ingresar.'); }});
}
function formClave({titulo, texto, correo = false, enviar, listo}, error = '') {
  $('#vista').innerHTML = marcoIngreso('form-clave', `<h1>${esc(titulo)}</h1><p class="muted">${texto}</p>
    ${correo ? '<label class="field">Correo, para recuperar la clave si la olvida<input class="input" id="p-correo" type="email" autocomplete="email"></label>' : ''}
    <label class="field">Clave nueva<input class="input" id="p-clave" type="password" autocomplete="new-password" minlength="10" required></label>
    <label class="field">Repita la clave<input class="input" id="p-clave2" type="password" autocomplete="new-password" minlength="10" required></label>
    <p class="small muted">Mínimo 10 caracteres.</p>
    ${error ? `<p class="neg">${esc(error)}</p>` : ''}
    <button class="btn primary" type="submit">Guardar clave</button>`);
  $('#form-clave').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Guardando…';
    try {
      const r = await enviar($('#p-clave').value, $('#p-clave2').value, $('#p-correo')?.value || '');
      if (!r.ok) return formClave({titulo, texto, correo, enviar, listo}, r.j.error || 'No fue posible guardar la clave');
      listo(r);
    } catch { formClave({titulo, texto, correo, enviar, listo}, 'Sin conexión con el servidor'); }
  };
  ($('#p-correo') || $('#p-clave')).focus();
}
function primeraClave(p) {
  const dev = p.cuenta === 'desarrollador';
  formClave({titulo: dev ? 'Crear la clave del desarrollador' : 'Crear la clave del gerente general', correo: true,
    texto: dev ? `Cree la clave de la cuenta de soporte <b>${esc(p.usuario)}</b>. El gerente general puede ver y desactivar esta cuenta en Usuarios y permisos. Solo se puede hacer una vez.` : `Es la primera vez que se usa la plataforma. Cree la clave con la que ingresará el usuario <b>${esc(p.usuario)}</b>. Solo se puede hacer una vez.`,
    enviar: (clave, clave2, correo) => api('instalar.php', 'POST', {clave, clave2, correo}),
    listo: async r => {
      const x = await api('instalar.php').catch(() => null);
      if (x?.ok && x.j.disponible) return primeraClave(x.j);
      ingreso.revisado = true; ingreso(); $('#l-usuario').value = r.j.usuario; $('#l-clave').focus();
    }});
}
async function api(ruta, metodo = 'GET', cuerpo) {
  const r = await fetch('api/' + ruta, {method: metodo, credentials: 'same-origin', headers: cuerpo ? {'Content-Type': 'application/json'} : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined});
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && ruta !== 'sesion.php') { ingreso('Su sesión expiró. Vuelva a ingresar.'); throw new Error('sesion'); }
  return {ok: r.ok, status: r.status, j};
}
async function salir() {
  if (SERVIDOR) { try { await api('sesion.php', 'DELETE'); } catch {} } else { try { sessionStorage.removeItem('serlimex.demo'); } catch {} }
  history.replaceState(null, '', location.pathname); D = null; ui.chat = []; ingreso();
}

/* ---------- navegación ---------- */
function menu() {
  const pend = porAprobar().length + (puede('aprobar_facturas') ? vencidas().filter(f => !f.recordatorio && f.pospuesto !== D.hoy).length : 0), u = D.usuario, ejemplo = /ejemplo/i.test(D.aviso || '');
  const sec = secciones(), cuenta = id => id === 'inicio' && pend ? `<span class="count">${pend}</span>` : '', hayCrear = opcionesCrear().length > 0;
  $('#menu').innerHTML = (hayCrear ? `<button class="btn primary crear" type="button" data-crear>${svg('mas_crear')}<span>Crear</span></button>` : '') + sec.map(([id, t]) => `<a href="#${id}" data-v="${id}">${svg(iconoSeccion(id))}<span>${esc(t)}</span>${cuenta(id)}</a>`).join('')
    + (puede('administrar_usuarios') ? `<a href="#usuarios" data-v="usuarios" class="ajustes">${svg('ajustes')}<span>Ajustes</span></a>` : '');
  // En el celular: las mismas secciones abajo, sin botón "Más". Ajustes queda en el botón de la cuenta, arriba a la derecha.
  $('#tabbar').innerHTML = sec.map(([id, , c]) => `<a href="#${id}" data-v="${id}">${svg(iconoSeccion(id))}<span>${esc(c)}</span>${cuenta(id)}</a>`).join('');
  $('#tabbar').style.gridTemplateColumns = `repeat(${sec.length},minmax(0,1fr))`;
  $('.side-foot').innerHTML = `${ejemplo ? '<span class="sample">Datos de ejemplo</span>' : ''}<button class="cuenta" type="button" data-cuenta>${avatar(u)}<span class="who"><b>${esc(u.nombre)}</b><span>${esc(u.rol || '')}</span></span></button>`;
  $('.top').innerHTML = `${hayCrear ? `<button class="icon-btn crear-btn" type="button" data-crear aria-label="Crear">${svg('mas_crear')}</button>` : '<span aria-hidden="true"></span>'}<a class="brand" href="#inicio" aria-label="Serlimex, inicio">${LOGO}</a><button class="icon-btn cuenta-btn" type="button" data-cuenta aria-label="Cuenta de ${esc(u.nombre)}">${avatar(u)}</button>`;
  $$('[data-cuenta]').forEach(b => b.onclick = verCuenta);
  $$('[data-crear]').forEach(b => b.onclick = crear);
}
function ruta() {
  if (!D) return;
  const ids = [...vistas().map(v => v[0]), 'perfil'];
  let [v, sub] = (location.hash.slice(1) || 'inicio').split('/');
  if (v === 'sueldos' || v === 'equipo') v = 'personal';
  if (v === 'hoy') v = 'inicio';
  if (v === 'ajustes') v = 'usuarios';
  if (v === 'dinero') v = DINERO.find(x => ids.includes(x)) || 'inicio';
  const vista = ids.includes(v) ? v : 'inicio', marcada = seccionDe(vista)?.[0] || vista;
  if (['hoy', 'ajustes', 'dinero'].includes(location.hash.slice(1).split('/')[0])) history.replaceState(null, '', '#' + vista);
  $$('[data-v]').forEach(a => { if (a.dataset.v === marcada) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const id = sub ? decodeURIComponent(sub) : '';
  document.title = (vista === 'perfil' ? 'Mi perfil' : vista === 'clientes' && id ? nombreCliente(id) : vista === 'personal' && id ? ((D.empleados || []).find(e => e.id === id)?.nombre || 'Equipo') : vistas().find(x => x[0] === vista)[1]) + ' · Serlimex';
  if (vista === 'clientes' && id) fichaCliente(id);
  else if (vista === 'personal' && id) fichaEmpleado(id);
  else ({inicio, flujo, cobrar, clientes, personal, impuestos, asistente, usuarios, perfil})[vista]();
  prepararSerlimito(); pintarSerlimito();
  $('#vista').focus({preventScroll: true});
  scrollTo(0, 0);
}
addEventListener('hashchange', ruta);

/* ---------- cálculos ---------- */
const nombreCliente = id => !id ? 'Sin asignar' : (D.clientes?.find(c => c.id === id) || D.archivados?.clientes?.find(c => c.id === id) || {}).nombre || (id === 'varios' ? 'Varios clientes' : id === 'oficina' ? 'Oficina central' : id);
const movsMes = ym => (D.movimientos || []).filter(m => m.fecha.startsWith(ym));
const esTraspaso = m => m.categoria === 'Traspaso entre cuentas propias';
function resumen(ym) {
  const ms = movsMes(ym).filter(m => !esTraspaso(m));
  const ing = ms.filter(m => m.monto > 0).reduce((a, m) => a + m.monto, 0);
  const egr = -ms.filter(m => m.monto < 0).reduce((a, m) => a + m.monto, 0);
  const cats = {};
  ms.filter(m => m.monto < 0).forEach(m => cats[m.categoria] = (cats[m.categoria] || 0) - m.monto);
  return {ing, egr, res: ing - egr, cats: Object.entries(cats).sort((a, b) => b[1] - a[1])};
}
const pendientes = () => (D.facturas || []).filter(f => f.estado === 'por_cobrar');
const atraso = f => dias(f.vencimiento, D.hoy);
function estadoFactura(f) {
  if (f.estado === 'pagada') return ['Pagada', 'ok'];
  const a = atraso(f);
  return a > 0 ? ['Vencida hace ' + a + ' días', 'late'] : ['Vence el ' + fLarga(f.vencimiento), 'due'];
}
const mesAnterior = ym => { let [y, m] = ym.split('-').map(Number); m--; if (!m) { m = 12; y--; } return y + '-' + String(m).padStart(2, '0'); };
const sumaTotal = fs => fs.reduce((a, f) => a + (f.total || 0), 0);
function porAprobar() {
  const l = [];
  if (puede('aprobar_facturas')) (D.borradores || []).forEach(b => l.push({tipo: 'factura', ref: b.id, titulo: 'Factura recurrente: ' + nombreCliente(b.cliente), detalle: `Borrador del ${fLarga(b.fecha)}${b.total != null ? ' · ' + clp(b.total) : ''}`}));
  (D.aprobar || []).forEach(a => l.push(a));
  return l;
}
const vencidas = () => pendientes().filter(f => atraso(f) > 0).sort((a, b) => atraso(b) - atraso(a));
function textoAviso(f) {
  const n = atraso(f);
  return `${nombreCliente(f.cliente)} tiene la factura N° ${f.folio} vencida hace ${n} día${n === 1 ? '' : 's'}${f.total != null ? ' por ' + clp(f.total) : ''}.`;
}
function tarjetasAvisos(max = 9) {
  const l = vencidas().slice(0, max);
  if (!l.length) return vacio('Sin facturas vencidas', 'Todas las facturas pendientes están dentro de plazo.');
  return l.map(f => {
    const hecho = f.recordatorio ? `<span class="chip ok">Recordatorio enviado el ${fLarga(f.recordatorio.fecha)} por ${esc(f.recordatorio.por)}</span>` : f.pospuesto === D.hoy ? '<span class="chip">Pospuesto hasta mañana</span>' : '';
    const acciones = !hecho && puede('aprobar_facturas') ? `<p>¿Enviamos un recordatorio de pago?</p><div class="btns"><button class="btn primary" type="button" data-recordar="${f.folio}">Enviar recordatorio</button><button class="btn" type="button" data-posponer="${f.folio}">Ahora no</button></div>` : '';
    return `<div class="alerta ${atraso(f) > 30 ? 'grave' : ''}"><div class="alerta-t"><span class="ava">${esc(iniciales(nombreCliente(f.cliente)))}</span><p><b>${esc(textoAviso(f))}</b></p></div>${hecho}${acciones}<button class="link" type="button" data-fac="${f.folio}">Ver factura</button></div>`;
  }).join('');
}

/* ---------- gráficos ---------- */
const graficos = [];
function dibujar(el, fn) { if (!el) return; const go = () => fn(el, el.clientWidth || 320); const ro = new ResizeObserver(go); ro.observe(el); graficos.push(ro); go(); }
function limpiarGraficos() { while (graficos.length) graficos.pop().disconnect(); }
function lineaSaldo(el, w) {
  const pts = D.saldos, h = 240, pl = 8, pr = 8, pt = 16, pb = 30;
  const vals = pts.map(p => p[1]), lo = Math.min(...vals) * .9, hi = Math.max(...vals) * 1.05;
  const x = i => pl + i * (w - pl - pr) / (pts.length - 1), y = v => pt + (1 - (v - lo) / (hi - lo)) * (h - pt - pb);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
  const etq = pts.map((p, i) => `<text x="${x(i)}" y="${h - 8}" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${p[0].length > 7 ? 'Hoy' : mesNombre(p[0]).slice(0, 3)}</text>`).join('');
  const last = pts.length - 1;
  el.setAttribute('viewBox', `0 0 ${w} ${h}`);
  el.innerHTML = `<defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".18"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${x(last)} ${h - pb} L${x(0)} ${h - pb} Z" fill="url(#ga)"/><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="${x(last)}" cy="${y(pts[last][1])}" r="5" fill="var(--accent)"/>${etq}`;
}
function barrasMes(el, w) {
  const H = D.historia, h = 200, pb = 30, pt = 22;
  const max = Math.max(...H.flatMap(r => [r[1], r[2]])) * 1.12;
  const gw = w / H.length, bw = Math.min(26, gw / 3.2), y = v => pt + (1 - v / max) * (h - pt - pb);
  let s = `<line x1="0" x2="${w}" y1="${h - pb}" y2="${h - pb}" stroke="var(--line)"/>`;
  H.forEach((r, i) => {
    const cx = gw * i + gw / 2;
    s += `<rect x="${cx - bw - 2}" y="${y(r[1])}" width="${bw}" height="${h - pb - y(r[1])}" rx="4" fill="var(--pos)"/><rect x="${cx + 2}" y="${y(r[2])}" width="${bw}" height="${h - pb - y(r[2])}" rx="4" fill="var(--muted)" opacity=".45"/><text x="${cx}" y="${h - 8}" text-anchor="middle">${mesNombre(r[0]).slice(0, 3)}</text>`;
    if (i === H.length - 1) s += `<text x="${cx - bw / 2 - 2}" y="${y(r[1]) - 6}" text-anchor="middle" style="fill:var(--ink);font-weight:700">${mill(r[1])}</text>`;
  });
  el.setAttribute('viewBox', `0 0 ${w} ${h}`); el.innerHTML = s;
}

/* ---------- piezas ---------- */
const kpi = (lbl, val, sub = '', cls = '', ico = '', tono = '') => `<div class="card kpi ${tono}">${ico ? `<span class="ico">${svg(ico)}</span>` : ''}<span class="txt"><span class="lbl">${esc(lbl)}</span><span class="val num ${cls}">${val}</span>${sub ? `<span class="sub muted">${sub}</span>` : ''}</span></div>`;
const encabezado = (titulo, sobre = '', extra = '') => `<div class="head"><div>${sobre ? `<p class="eyebrow">${esc(sobre)}</p>` : ''}<h1>${esc(titulo)}</h1></div>${extra}</div>`;
const plural = (n, s, p = s + 's') => n + ' ' + (n === 1 ? s : p);
const mesActual = () => mesNombre(D.hoy.slice(0, 7)).toLowerCase();
const vacio = (t, s) => `<div class="empty"><b>${esc(t)}</b><span>${esc(s)}</span></div>`;
const restringido = t => `<p class="note">${esc(t)} está disponible solo para el gerente general.</p>`;
function filaMov(m) {
  const ent = m.monto > 0;
  return `<button class="row" type="button" data-mov="${esc(m.id)}"><span class="ava ${ent ? 'in' : ''}">${esc(iniciales(m.contraparte))}</span>
    <span class="who"><b>${esc(m.contraparte)}${m.manual ? ' <span class="chip manual">Manual</span>' : ''}</b><span>${esc(m.categoria)}${m.detalle ? ' · ' + esc(m.detalle) : ''}</span></span>
    <span class="amt num ${ent ? 'pos' : ''}">${clpS(m.monto)}</span></button>`;
}
function filaFactura(f) {
  const [t, c] = estadoFactura(f);
  return `<button class="row" type="button" data-fac="${f.folio}"><span class="ava">${esc(iniciales(nombreCliente(f.cliente)))}</span>
    <span class="who"><b>${esc(nombreCliente(f.cliente))}</b><span>Factura N° ${f.folio} · ${esc(f.glosa)} · ${fLarga(f.emision)}</span></span>
    <span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${f.total != null ? `<span class="amt num">${clp(f.total)}</span>` : ''}<span class="chip ${c}">${esc(t)}</span></span></button>`;
}
function render(html) { limpiarGraficos(); $('#vista').innerHTML = pestanas() + html; enlazar(); }
function enlazar(r = document) {
  $$('[data-mov]', r).forEach(b => b.onclick = () => verMovimiento(b.dataset.mov));
  $$('[data-fac]', r).forEach(b => b.onclick = () => verFactura(+b.dataset.fac));
  $$('[data-emp]', r).forEach(b => b.onclick = () => verEmpleado(b.dataset.emp));
  $$('[data-cli]', r).forEach(b => b.onclick = () => verCliente(b.dataset.cli));
  $$('[data-apr]', r).forEach(b => b.onclick = () => verAprobacion(+b.dataset.apr));
  $$('[data-f29]', r).forEach(b => b.onclick = verF29);
  $$('[data-usr]', r).forEach(b => b.onclick = () => verUsuario(b.dataset.usr));
  $$('[data-recordar]', r).forEach(b => b.onclick = () => verFactura(+b.dataset.recordar));
  $$('[data-posponer]', r).forEach(b => b.onclick = async () => { if (await decidir({tipo: 'posponer', ref: +b.dataset.posponer}, 'posponer')) aviso('Aviso pospuesto. Volverá a aparecer mañana.'); });
  $$('[data-rec]', r).forEach(b => b.onclick = () => verRecurrente(b.dataset.rec));
  $$('[data-todo]', r).forEach(b => b.onclick = () => abrir('Requiere atención', `<div class="list">${atencion.todas.join('')}</div>`));
}

/* ---------- Inicio ---------- */
// Accesos directos a las secciones, con una línea de resumen cada uno.
function atajos() {
  const a = [];
  if (verClientes() && D.clientes) { const conPend = new Set(pendientes().map(f => f.cliente)).size; a.push(['clientes', 'Clientes', plural(D.clientes.length, 'cliente activo', 'clientes activos'), D.facturas ? (conPend ? conPend + ' con facturas pendientes' : 'Todos al día') : 'Fichas y documentos']); }
  if (D.empleados) a.push(['personal', 'Equipo', plural(D.empleados.length, 'trabajador', 'trabajadores'), puede('ver_sueldos') ? 'Sueldos de ' + mesNombre(D.remuneraciones.periodo).toLowerCase() : 'Cargo y cliente de cada uno']);
  if (puede('ver_impuestos') && D.f29) a.push(['impuestos', 'Impuestos', 'F29 de noviembre', 'Vence el ' + fLarga(D.f29.vence)]);
  return a.length ? `<div class="grid g3">${a.map(([id, t, l1, l2]) => `<a class="card atajo" href="#${id}"><span class="ico">${svg(id)}</span><span class="txt"><b>${t}</b><span>${esc(l1)}</span><span class="muted">${esc(l2)}</span></span><span class="flecha">${svg('flecha')}</span></a>`).join('')}</div>` : '';
}
// Lo que necesita una acción: borradores por aprobar y facturas vencidas.
function atencion() {
  const lista = porAprobar().map((a, i) => ({...a, i})), venc = puede('ver_facturas') ? vencidas() : [];
  if (!puede('aprobar_facturas') && !lista.length && !venc.length) return '';
  const filas = [...lista.map(a => `<button class="row" type="button" data-apr="${a.i}"><span class="ava cli">${svg('doc')}</span><span class="who"><b>${esc(a.titulo)}</b><span>${esc(a.detalle)}</span></span><span class="chip info">Revisar</span></button>`),
    ...venc.map(f => `<button class="row" type="button" data-fac="${f.folio}"><span class="ava ${atraso(f) > 30 ? 'late' : 'due'}">${svg('alerta')}</span><span class="who"><b>${esc(nombreCliente(f.cliente))}</b><span>Factura N° ${f.folio} · vencida hace ${plural(atraso(f), 'día')}</span></span>${f.total != null ? `<span class="amt num">${clp(f.total)}</span>` : ''}</button>`)];
  atencion.todas = filas;
  const n = filas.length, vista = n > 4 ? [...filas.slice(0, 3), ...filas.slice(lista.length).slice(0, 1)] : filas;
  return `<div class="card"><div class="card-h"><h2>Requiere atención</h2><span class="chip ${n ? 'due' : 'ok'}">${n ? n : 'Al día'}</span></div>
    <div class="list">${vista.join('') || vacio('Todo al día', 'Sin aprobaciones ni facturas vencidas.')}</div>${n > vista.length ? `<button class="link" type="button" data-todo>Ver las ${n} pendientes</button>` : ''}</div>`;
}
function inicio() {
  const d = fecha(D.hoy), ejemplo = /ejemplo/i.test(D.aviso || '');
  const dia = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][d.getDay()] + ' ' + fLarga(D.hoy);
  let html = encabezado('Hola, ' + D.usuario.nombre.split(' ')[0], dia, ejemplo ? '<span class="sample">Datos de ejemplo</span>' : '');
  const pend = pendientes(), venc = pend.filter(f => atraso(f) > 0);
  if (puede('ver_dinero')) {
    const r = resumen(D.hoy.slice(0, 7)), ant = resumen(mesAnterior(D.hoy.slice(0, 7))), varMes = D.empresa.saldo - D.saldos[D.saldos.length - 2][1];
    html += `<div class="grid g-main">
      <div class="card hero"><div class="card-h"><span class="muted">${esc(D.empresa.cuenta)}</span><a href="#flujo">Ver caja</a></div>
        <span class="val num">${clp(D.empresa.saldo)}</span><span class="chip ${varMes >= 0 ? 'ok' : 'late'}" style="align-self:flex-start">${clpS(varMes)} en ${mesActual()}</span>
        <svg class="chart" id="g-saldo" role="img" aria-label="Saldo al cierre de cada mes, de junio a hoy"></svg></div>
      ${atencion()}</div>
      <div class="grid g3">${kpi('Ingresos de ' + mesActual(), clp(r.ing), 'Noviembre: ' + clp(ant.ing), 'pos', 'dinero')}${kpi('Egresos de ' + mesActual(), clp(r.egr), 'Noviembre: ' + clp(ant.egr), '', 'flujo')}${kpi('Por cobrar', clp(sumaTotal(pend)), `${plural(pend.length, 'factura')} · ${plural(venc.length, 'vencida')}`, venc.length ? 'warn' : '', 'cobrar', venc.length ? 'warn-k' : '')}</div>
      ${atajos()}
      <div class="grid g2">${D.f29 ? `<div class="card"><h2>Próximos vencimientos</h2><div class="list">
          <button class="row" type="button" data-f29><span class="ava due">${svg('impuestos')}</span><span class="who"><b>F29 de noviembre</b><span>Vence el ${fLarga(D.f29.vence)}</span></span><span class="amt num">${clp(D.f29.total)}</span></button>
          ${D.remuneraciones ? `<div class="row"><span class="ava cli">${svg('personal')}</span><span class="who"><b>Sueldos de diciembre</b><span>Pago el 30 de diciembre</span></span><span class="amt num">${clp(D.remuneraciones.liquidos)}</span></div>
          <div class="row"><span class="ava in">${svg('personal')}</span><span class="who"><b>Cotizaciones de noviembre</b><span>Previred, pagadas el ${fLarga(D.remuneraciones.previred_pagado)}</span></span><span class="chip ok">Pagado</span></div>` : ''}</div></div>` : ''}
        <div class="card"><div class="card-h"><h2>Últimos movimientos</h2><a href="#flujo">Ver todos</a></div><div class="list">${D.movimientos.slice(0, 4).map(filaMov).join('')}</div></div></div>`;
  } else {
    const mes = (D.facturas || []).filter(f => f.emision.startsWith(D.hoy.slice(0, 7)));
    const ks = (puede('ver_facturas') ? kpi('Facturas de ' + mesActual(), String(mes.length), 'Emitidas en el mes', '', 'cobrar') + kpi('Pendientes de pago', String(pend.length), plural(venc.length, 'vencida'), venc.length ? 'warn' : '', 'alerta', venc.length ? 'warn-k' : '') : '') + (D.empleados ? kpi('Trabajadores', String(D.empleados.length), 'Con contrato vigente', '', 'personal') : '');
    const at = atencion(), rec = puede('ver_facturas') ? `<div class="card"><div class="card-h"><h2>Facturas recientes</h2><a href="#cobrar">Ver todas</a></div><div class="list">${[...D.facturas].sort((a, b) => b.folio - a.folio).slice(0, 4).map(filaFactura).join('')}</div></div>` : '';
    html += `${ks ? `<div class="grid g3">${ks}</div>` : ''}${atajos()}${at || rec ? `<div class="grid g2">${at}${rec}</div>` : ''}`;
  }
  render(html);
  if (puede('ver_dinero')) dibujar($('#g-saldo'), lineaSaldo);
}

/* ---------- Flujo de caja (solo con ver_dinero) ---------- */
const isoFecha = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const finMes = ym => { const [y, m] = ym.split('-').map(Number); return isoFecha(new Date(y, m, 0)); };
const fCorta = s => { const d = fecha(s); return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
// Período elegido: [desde, hasta, etiqueta]
function periodo() {
  const hoy = D.hoy, p = ui.per, y = hoy.slice(0, 4);
  if (p.tipo === 'hoy') return [hoy, hoy, 'Hoy, ' + fLarga(hoy)];
  if (p.tipo === 'semana') { const d = fecha(hoy); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return [isoFecha(d), hoy, 'Esta semana']; }
  if (p.tipo === 'anio') { const a = p.anio || y; return [a + '-01-01', a === y ? hoy : a + '-12-31', 'Año ' + a]; }
  if (p.tipo === 'rango') { let a = p.desde || hoy, b = p.hasta || a; if (b < a) [a, b] = [b, a]; return [a, b, a === b ? fLarga(a) + ' de ' + a.slice(0, 4) : `${fCorta(a)} al ${fCorta(b)} de ${b.slice(0, 4)}`]; }
  const ym = p.mes || hoy.slice(0, 7); return [ym + '-01', ym === hoy.slice(0, 7) ? hoy : finMes(ym), mesNombre(ym) + ' ' + ym.slice(0, 4)];
}
// Totales del período: movimientos del banco y manuales; para meses sin detalle usa el resumen mensual.
function totalesPeriodo(desde, hasta) {
  const ms = (D.movimientos || []).filter(m => m.fecha >= desde && m.fecha <= hasta);
  const cuenta = ms.filter(m => !esTraspaso(m));
  let ing = cuenta.filter(m => m.monto > 0).reduce((a, m) => a + m.monto, 0), egr = -cuenta.filter(m => m.monto < 0).reduce((a, m) => a + m.monto, 0);
  const conDetalle = new Set((D.movimientos || []).map(m => m.fecha.slice(0, 7)));
  (D.historia || []).forEach(([ym, i, e]) => { if (!conDetalle.has(ym) && ym + '-01' >= desde && finMes(ym) <= hasta) { ing += i; egr += e; } });
  return {ms, ing, egr, res: ing - egr};
}
// Serie del gráfico: por día si el período es de hasta 31 días, por mes si es más largo.
function seriePeriodo(desde, hasta) {
  const dias = Math.round((fecha(hasta) - fecha(desde)) / 864e5) + 1, s = [];
  if (dias <= 31) {
    for (let d = fecha(desde); isoFecha(d) <= hasta; d.setDate(d.getDate() + 1)) { const t = totalesPeriodo(isoFecha(d), isoFecha(d)); s.push({lbl: String(d.getDate()), ing: t.ing, egr: t.egr}); }
  } else {
    for (let d = new Date(+desde.slice(0, 4), +desde.slice(5, 7) - 1, 1); isoFecha(d) <= hasta; d.setMonth(d.getMonth() + 1)) {
      const ym = isoFecha(d).slice(0, 7), t = totalesPeriodo(ym + '-01' < desde ? desde : ym + '-01', finMes(ym) > hasta ? hasta : finMes(ym));
      s.push({lbl: mesNombre(ym).slice(0, 3), ing: t.ing, egr: t.egr});
    }
  }
  return s;
}
function graficoPeriodo(el, w) {
  const S = flujo.serie || [], h = 220, pb = 28, pt = 14, max = Math.max(1, ...S.flatMap(r => [r.ing, r.egr])) * 1.1;
  const gw = w / Math.max(1, S.length), bw = Math.max(2, Math.min(22, gw / 2.6)), y = v => pt + (1 - v / max) * (h - pt - pb), cada = Math.ceil(S.length / 12);
  let s = `<line x1="0" x2="${w}" y1="${h - pb}" y2="${h - pb}" stroke="var(--line)"/>`;
  S.forEach((r, i) => {
    const cx = gw * i + gw / 2;
    if (r.ing) s += `<rect x="${cx - bw - 1}" y="${y(r.ing)}" width="${bw}" height="${h - pb - y(r.ing)}" rx="3" fill="var(--accent)"><title>${r.lbl}: entró ${clp(r.ing)}</title></rect>`;
    if (r.egr) s += `<rect x="${cx + 1}" y="${y(r.egr)}" width="${bw}" height="${h - pb - y(r.egr)}" rx="3" fill="var(--lima)"><title>${r.lbl}: salió ${clp(r.egr)}</title></rect>`;
    if (i % cada === 0 || i === S.length - 1) s += `<text x="${cx}" y="${h - 8}" text-anchor="middle">${r.lbl}</text>`;
  });
  el.setAttribute('viewBox', `0 0 ${w} ${h}`); el.innerHTML = s;
}
function flujo() {
  const [desde, hasta, etiqueta] = periodo(), t = totalesPeriodo(desde, hasta), p = ui.per;
  flujo.serie = seriePeriodo(desde, hasta);
  let ms = t.ms;
  if (ui.tipo === 'ing') ms = ms.filter(m => m.monto > 0);
  if (ui.tipo === 'egr') ms = ms.filter(m => m.monto < 0);
  if (ui.q) { const q = sinTilde(ui.q); ms = ms.filter(m => sinTilde(m.contraparte + ' ' + m.detalle + ' ' + m.categoria).includes(q)); }
  const porDia = {}; ms.forEach(m => (porDia[m.fecha] ||= []).push(m));
  const cats = {}; t.ms.filter(m => m.monto < 0 && !esTraspaso(m)).forEach(m => cats[m.categoria] = (cats[m.categoria] || 0) - m.monto);
  const topCats = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const meses = [...new Set([...(D.movimientos || []).map(m => m.fecha.slice(0, 7)), ...(D.historia || []).map(h => h[0])])].sort().reverse();
  const anios = [...new Set(meses.map(m => m.slice(0, 4)))];
  const nIng = t.ms.filter(m => m.monto > 0 && !esTraspaso(m)).length, nEgr = t.ms.filter(m => m.monto < 0 && !esTraspaso(m)).length;
  const extra = p.tipo === 'mes' ? `<label class="field compacto"><span class="sr">Mes</span><select class="input" id="f-mes">${meses.map(m => `<option value="${m}" ${m === (p.mes || D.hoy.slice(0, 7)) ? 'selected' : ''}>${mesNombre(m)} ${m.slice(0, 4)}</option>`).join('')}</select></label>`
    : p.tipo === 'anio' ? `<label class="field compacto"><span class="sr">Año</span><select class="input" id="f-anio">${anios.map(a => `<option ${a === (p.anio || D.hoy.slice(0, 4)) ? 'selected' : ''}>${a}</option>`).join('')}</select></label>`
    : p.tipo === 'rango' ? `<label class="field compacto">Desde<input class="input" type="date" id="f-desde" value="${desde}" max="${D.hoy}"></label><label class="field compacto">Hasta<input class="input" type="date" id="f-hasta" value="${hasta}" max="${D.hoy}"></label>` : '';
  render(`
  <div class="head"><div><p class="eyebrow">${esc(D.empresa.cuenta)}</p><h1>Flujo de caja</h1></div><button class="btn primary" type="button" id="f-nuevo">+ Agregar movimiento</button></div>
  <div class="periodo">
    <div class="seg" role="group" aria-label="Período">${[['hoy', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Mes'], ['anio', 'Año'], ['rango', 'Fechas']].map(([k, tx]) => `<button type="button" data-per="${k}" aria-pressed="${p.tipo === k}">${tx}</button>`).join('')}</div>
    ${extra}
  </div>
  <p class="periodo-lbl">${esc(etiqueta)}</p>
  <div class="grid g3 tres">
    <div class="card numero"><span class="ico in">${svg('bajar')}</span><span class="lbl">Entró</span><span class="val num pos">${clp(t.ing)}</span><span class="sub">${plural(nIng, 'ingreso')}</span></div>
    <div class="card numero"><span class="ico out">${svg('subir')}</span><span class="lbl">Salió</span><span class="val num">${clp(t.egr)}</span><span class="sub">${plural(nEgr, 'egreso')}</span></div>
    <div class="card numero ${t.res >= 0 ? 'bien' : 'mal'}"><span class="ico">${svg('dinero')}</span><span class="lbl">Saldo del período</span><span class="val num">${clpS(t.res)}</span><span class="sub">${t.res >= 0 ? 'Entró más de lo que salió' : 'Salió más de lo que entró'}</span></div>
  </div>
  <div class="card"><div class="card-h"><h2>Entradas y salidas</h2><div class="legend"><span><i class="dot" style="background:var(--accent)"></i>Entró</span><span><i class="dot" style="background:var(--lima)"></i>Salió</span></div></div>
    <svg class="chart" id="g-periodo" style="height:220px" role="img" aria-label="Entradas y salidas del período"></svg></div>
  <div class="grid g-main">
    <div class="card"><div class="card-h"><h2>Movimientos</h2><div class="seg" role="group" aria-label="Tipo de movimiento">${[['todo', 'Todos'], ['ing', 'Entradas'], ['egr', 'Salidas']].map(([k, tx]) => `<button type="button" data-tipo="${k}" aria-pressed="${ui.tipo === k}">${tx}</button>`).join('')}</div></div>
      <label class="field"><span class="sr">Buscar</span><input class="input" id="f-q" type="search" placeholder="Buscar por nombre, categoría o nota" value="${esc(ui.q)}"></label>
      <div class="list">${ms.length ? Object.keys(porDia).sort().reverse().map(d => { const tot = porDia[d].filter(m => !esTraspaso(m)).reduce((a, m) => a + m.monto, 0); return `<div class="day"><span>${fLarga(d)}</span><span class="num ${tot >= 0 ? 'pos' : ''}">${clpS(tot)}</span></div>` + porDia[d].map(filaMov).join(''); }).join('') : vacio('Sin movimientos', 'No hay movimientos en este período o con esta búsqueda.')}</div></div>
    <div class="card"><h2>En qué se gastó</h2>${topCats.length ? dona(topCats) : vacio('Sin gastos', 'No hay egresos en este período.')}</div>
  </div>`);
  dibujar($('#g-periodo'), graficoPeriodo);
  $('#f-nuevo').onclick = () => formMovimiento();
  $$('[data-per]').forEach(b => b.onclick = () => { ui.per.tipo = b.dataset.per; if (b.dataset.per === 'rango' && !ui.per.desde) { ui.per.desde = D.hoy.slice(0, 8) + '01'; ui.per.hasta = D.hoy; } flujo(); });
  $('#f-mes') && ($('#f-mes').onchange = e => { ui.per.mes = e.target.value; flujo(); });
  $('#f-anio') && ($('#f-anio').onchange = e => { ui.per.anio = e.target.value; flujo(); });
  $('#f-desde') && ($('#f-desde').onchange = e => { ui.per.desde = e.target.value; flujo(); });
  $('#f-hasta') && ($('#f-hasta').onchange = e => { ui.per.hasta = e.target.value; flujo(); });
  $$('[data-tipo]').forEach(b => b.onclick = () => { ui.tipo = b.dataset.tipo; flujo(); });
  let tm; $('#f-q').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { ui.q = e.target.value; const pos = e.target.selectionStart; flujo(); const i = $('#f-q'); i.focus(); i.setSelectionRange(pos, pos); }, 250); };
}
// Formulario para agregar o editar un ingreso o egreso a mano.
function formMovimiento(m = null) {
  const cats = [...new Set([...(D.movimientos || []).map(x => x.categoria), 'Otros ingresos', 'Otros gastos'])].filter(c => c !== 'Traspaso entre cuentas propias').sort();
  const nombres = [...new Set([...(D.clientes || []).map(c => c.nombre), ...(D.movimientos || []).map(x => x.contraparte)])].sort();
  const ing = m ? m.monto > 0 : true;
  abrir(m ? 'Editar movimiento' : 'Agregar movimiento', `
    <div class="seg ancho" role="group" aria-label="Tipo"><button type="button" data-t="ingreso" aria-pressed="${ing}">Ingreso</button><button type="button" data-t="egreso" aria-pressed="${!ing}">Egreso</button></div>
    <label class="field">Monto<input class="input grande num" id="mv-monto" inputmode="numeric" placeholder="$0" value="${m ? Math.abs(m.monto).toLocaleString('es-CL') : ''}"></label>
    <div class="grid g2"><label class="field">Fecha<input class="input" type="date" id="mv-fecha" value="${m ? m.fecha : D.hoy}"></label>
    <label class="field">Categoría<input class="input" id="mv-cat" list="mv-cats" value="${esc(m ? m.categoria : '')}" placeholder="Elija o escriba"></label></div>
    <datalist id="mv-cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <label class="field">Cliente o proveedor<input class="input" id="mv-quien" list="mv-nombres" value="${esc(m ? m.contraparte : '')}" placeholder="Por ejemplo, Ferretería del barrio"></label>
    <datalist id="mv-nombres">${nombres.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <label class="field">Nota<textarea class="input" id="mv-nota" rows="2" maxlength="300" placeholder="Opcional">${esc(m ? m.detalle : '')}</textarea></label>
    <label class="field">Respaldo (opcional)<input class="input" type="file" id="mv-adj" accept=".pdf,.jpg,.jpeg,.png"><span class="small muted">${m?.adjunto ? 'Ya tiene un respaldo. Si elige otro, lo reemplaza.' : 'Boleta, factura o foto. PDF, JPG o PNG, hasta 4 MB.'}</span></label>
    <p class="neg" id="mv-error" hidden></p>
    <div class="btns"><button class="btn primary" type="button" id="mv-guardar">${m ? 'Guardar cambios' : 'Agregar'}</button><button class="btn" type="button" id="mv-cancelar">Cancelar</button></div>`, () => {
    let tipo = ing ? 'ingreso' : 'egreso';
    $$('[data-t]').forEach(b => b.onclick = () => { tipo = b.dataset.t; $$('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#mv-monto').oninput = e => { const n = e.target.value.replace(/\D/g, ''); e.target.value = n ? (+n).toLocaleString('es-CL') : ''; };
    $('#mv-cancelar').onclick = cerrar;
    $('#mv-guardar').onclick = async () => {
      const err = $('#mv-error'), malo = x => { err.textContent = x; err.hidden = false; };
      const cuerpo = {tipo, monto: +$('#mv-monto').value.replace(/\D/g, ''), fecha: $('#mv-fecha').value, categoria: $('#mv-cat').value.trim(), contraparte: $('#mv-quien').value.trim(), nota: $('#mv-nota').value.trim()};
      if (!cuerpo.monto) return malo('Ingrese el monto');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cuerpo.fecha)) return malo('Ingrese la fecha');
      if (!cuerpo.categoria) return malo('Indique la categoría');
      if (!cuerpo.contraparte) return malo('Indique el cliente o proveedor');
      const f = $('#mv-adj').files[0];
      if (f) {
        const ext = (f.name.split('.').pop() || '').toLowerCase();
        if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) return malo('El respaldo debe ser PDF, JPG o PNG');
        if (f.size > 4 * 1048576) return malo('El respaldo supera los 4 MB');
        cuerpo.adjunto = {ext, archivo: await leerArchivo(f)};
      }
      const b = $('#mv-guardar'); b.disabled = true; b.textContent = 'Guardando…';
      if (SERVIDOR) {
        const r = await api('movimientos.php', m ? 'PATCH' : 'POST', m ? {...cuerpo, id: m.id} : cuerpo).catch(() => null);
        if (!r || !r.ok) { b.disabled = false; b.textContent = m ? 'Guardar cambios' : 'Agregar'; return malo(r?.j?.error || 'No fue posible guardar'); }
        await recargar();
      } else {
        const l = store.get('manuales', []), nuevo = {id: m ? m.id : 'x' + Date.now().toString(36), manual: true, fecha: cuerpo.fecha, monto: tipo === 'ingreso' ? cuerpo.monto : -cuerpo.monto, categoria: cuerpo.categoria, contraparte: cuerpo.contraparte, detalle: cuerpo.nota, por: m ? m.por : D.usuario.nombre, creado: m ? m.creado : new Date().toISOString(), adjunto: f ? {ext: cuerpo.adjunto.ext, bytes: f.size} : (m ? m.adjunto : null), factura: null};
        if (f) ADJ_DEMO[nuevo.id] = cuerpo.adjunto.archivo;
        store.set('manuales', m ? l.map(x => x.id === m.id ? nuevo : x) : [nuevo, ...l]); reconstruir();
      }
      cerrar(); menu(); ruta(); aviso(m ? 'Movimiento actualizado.' : (tipo === 'ingreso' ? 'Ingreso agregado.' : 'Egreso agregado.'));
    };
  });
}
const ADJ_DEMO = {};

/* ---------- Cuentas por cobrar / Facturación ---------- */
function cobrar() {
  const dinero = puede('ver_dinero'), pend = pendientes(), total = sumaTotal(pend);
  let lista = [...D.facturas].sort((a, b) => b.folio - a.folio);
  if (ui.fCob === 'pendientes') lista = lista.filter(f => f.estado === 'por_cobrar');
  if (ui.fCob === 'vencidas') lista = lista.filter(f => f.estado === 'por_cobrar' && atraso(f) > 0);
  if (ui.fCob === 'pagadas') lista = lista.filter(f => f.estado === 'pagada');
  const porCliente = D.clientes.map(c => {
    const p = pend.filter(f => f.cliente === c.id);
    return {...c, saldo: sumaTotal(p), n: p.length, venc: p.some(f => atraso(f) > 0)};
  }).sort((a, b) => (b.saldo - a.saldo) || (b.n - a.n));
  let cabeza;
  if (dinero) {
    const tramos = [['Vigente', f => atraso(f) <= 0, 'var(--pos)'], ['1 a 30 días', f => atraso(f) > 0 && atraso(f) <= 30, 'var(--warn)'], ['31 a 60 días', f => atraso(f) > 30 && atraso(f) <= 60, 'var(--neg)'], ['Más de 60 días', f => atraso(f) > 60, '#6B1A12']].map(([t, fn, c]) => [t, sumaTotal(pend.filter(fn)), c]);
    cabeza = `<div class="card hero"><span class="muted">Saldo por cobrar</span><span class="val num">${clp(total)}</span><span class="small muted">${pend.length} facturas pendientes de pago</span>
      <div class="stack" role="img" aria-label="Antigüedad de la deuda">${tramos.filter(t => t[1]).map(t => `<span style="width:${t[1] / total * 100}%;background:${t[2]}"></span>`).join('')}</div>
      <div class="legend">${tramos.map(t => `<span><i class="dot" style="background:${t[2]}"></i>${t[0]}: <b class="num">${clp(t[1])}</b></span>`).join('')}</div></div>`;
  } else {
    const venc = pend.filter(f => atraso(f) > 0).length;
    cabeza = `<div class="card hero"><span class="muted">Facturas pendientes de pago</span><span class="val num">${pend.length}</span><span class="small muted">${venc} vencida${venc === 1 ? '' : 's'} · los montos están disponibles solo para el gerente general</span></div>`;
  }
  render(`
  ${encabezado(dinero ? 'Cuentas por cobrar' : 'Facturación', 'Facturas')}
  <div class="grid g-main">${cabeza}
    <div class="card"><h2>Clientes</h2><div class="list">${porCliente.map(c => `<button class="row" type="button" data-cli="${esc(c.id)}"><span class="ava">${esc(iniciales(c.nombre))}</span><span class="who"><b>${esc(c.nombre)}</b><span>${esc(c.servicio)}</span></span><span class="amt num ${c.n ? (c.venc ? 'neg' : 'warn') : 'muted'}">${c.n ? (dinero ? clp(c.saldo) : c.n + (c.n > 1 ? ' pendientes' : ' pendiente')) : 'Al día'}</span></button>`).join('')}</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><div class="card-h"><h2>Facturas vencidas</h2><span class="chip ${vencidas().length ? 'late' : 'ok'}">${vencidas().length}</span></div><div class="alertas">${tarjetasAvisos()}</div>
      ${D.avisos ? `<div class="note"><b>Avisos automáticos al gerente general</b><br>Por ${[D.avisos.whatsapp && 'WhatsApp', D.avisos.correo && 'correo'].filter(Boolean).join(' y ')} cuando una factura cumple ${D.avisos.dias.join(', ').replace(/, (\d+)$/, ' y $1')} días de vencida.</div>
      <div class="wa" aria-label="Vista previa del aviso por WhatsApp"><span class="wa-h">Serlimex · Aviso de cobranza</span>${vencidas()[0] ? esc(textoAviso(vencidas()[0])) + ' ¿Enviamos un recordatorio? Responda desde la plataforma.' : 'Sin facturas vencidas.'}<span class="wa-t">09:00</span></div>` : ''}</div>
    <div class="card"><div class="card-h"><h2>Facturación recurrente</h2>${puede('ver_dinero') ? '<button class="btn" type="button" data-rec="">Nueva</button>' : ''}</div>
      <div class="list">${(D.recurrentes || []).map(r => `<button class="row" type="button" data-rec="${esc(r.id)}"><span class="ava">${r.dia}</span><span class="who"><b>${esc(nombreCliente(r.cliente))}</b><span>${esc(r.glosa)} · día ${r.dia} de cada mes</span></span><span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${r.total != null ? `<span class="amt num">${clp(r.total)}</span>` : ''}<span class="chip ${r.activo ? 'ok' : ''}">${r.activo ? 'Activa' : 'Pausada'}</span></span></button>`).join('') || vacio('Sin facturas recurrentes', 'Configure la primera para que se genere cada mes.')}</div>
      <p class="small muted">Cada mes se genera un borrador en la fecha indicada. Se emite en el SII solo después de su aprobación.</p></div>
  </div>
  <div class="card"><div class="card-h"><h2>Facturas</h2>
    <div class="seg" role="group" aria-label="Filtrar facturas">${[['pendientes','Pendientes'],['vencidas','Vencidas'],['pagadas','Pagadas'],['todas','Todas']].map(([k, t]) => `<button type="button" data-fc="${k}" aria-pressed="${ui.fCob === k}">${t}</button>`).join('')}</div></div>
    <div class="list">${lista.length ? lista.map(filaFactura).join('') : vacio('Sin facturas', 'No hay facturas con este filtro.')}</div></div>`);
  $$('[data-fc]').forEach(b => b.onclick = () => { ui.fCob = b.dataset.fc; cobrar(); });
}

/* ---------- Personal ---------- */
// Busca dentro de la vista sin perder el foco del campo.
function buscador(id, valor, ph, alCambiar) {
  return {html: `<label class="field buscar"><span class="sr">Buscar</span><input class="input" id="${id}" type="search" placeholder="${esc(ph)}" value="${esc(valor)}"></label>`,
    enlazar() { let t; $('#' + id).oninput = e => { clearTimeout(t); t = setTimeout(() => { const pos = e.target.selectionStart; alCambiar(e.target.value); const i = $('#' + id); i.focus(); i.setSelectionRange(pos, pos); }, 200); }; }};
}
function barrasH(filas, titulo, nota = '') {
  const max = Math.max(1, ...filas.map(f => f[1]));
  return `<div class="card"><h2>${esc(titulo)}</h2><div class="bars">${filas.map(([t, v, txt]) => `<div><div class="bar-l"><span>${esc(t)}</span><b class="num">${txt ?? clp(v)}</b></div><div class="track"><div class="fill" style="width:${Math.max(2, v / max * 100)}%"></div></div></div>`).join('')}</div>${nota ? `<p class="small muted">${esc(nota)}</p>` : ''}</div>`;
}
/* ---------- Impuestos ---------- */
function impuestos() {
  const F = D.f29;
  render(`${encabezado('Impuestos', 'SII')}
  <div class="grid g3">${kpi('F29 de noviembre', clp(F.total), 'Vence el ' + fLarga(F.vence), '', 'impuestos', 'warn-k')}${kpi('IVA a pagar', clp(F.iva_pagar), 'Débito menos crédito', '', 'cobrar')}${D.remuneraciones ? kpi('Cotizaciones', clp(D.remuneraciones.previred), 'Pagadas en Previred', 'pos', 'personal', 'lima') : kpi('Retenciones y PPM', clp(F.retencion_honorarios + F.impuesto_unico + F.ppm), 'Incluidas en el F29', '', 'dinero')}</div>
  <div class="grid g2"><div class="card"><div class="card-h"><h2>Detalle del F29</h2><span class="chip due">Vence el ${fLarga(F.vence)}</span></div>${tablaF29(F)}<button class="btn" type="button" data-f29>Ver detalle</button></div>
    ${barrasH(D.f29_historia.map(([m, v]) => [mesNombre(m), v]), 'Impuestos pagados por mes', 'Formulario 29 de cada período.')}</div>`);
}

/* ---------- Fichas de clientes y personal: utilidades ---------- */
const COMUNAS = () => Object.keys(window.SERLIMEX_COMUNAS?.c || {}).sort((a, b) => a.localeCompare(b, 'es'));
const TIPOS_CLIENTE = ['Condominio', 'Edificio', 'Oficinas', 'Empresa', 'Constructora', 'Colegio', 'Clínica', 'Comercio', 'Industria', 'Otro'];
const SERVICIOS = ['Aseo diario', 'Aseo de oficinas', 'Aseo diario y jardín', 'Aseo y desinfección', 'Aseo de obra y entrega', 'Ventanas en altura', 'Limpieza profunda', 'Aseo industrial'];
// "1 año y 3 meses", "8 meses", "menos de un mes".
function antiguedad(desde, hasta = D.hoy) {
  if (!desde) return '';
  const a = fecha(desde), b = fecha(hasta);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) m--;
  if (m < 1) return 'menos de un mes';
  const y = Math.floor(m / 12), r = m % 12;
  return [y ? plural(y, 'año') : '', r ? plural(r, 'mes', 'meses') : ''].filter(Boolean).join(' y ');
}
const fechaLarga = s => s ? `${fLarga(s)} de ${s.slice(0, 4)}` : '';
const n0 = v => v || 0;
const telLink = t => t ? `<a href="tel:${esc(t.replace(/[^+\d]/g, ''))}">${esc(t)}</a>` : '';
const mailLink = c => c ? `<a href="mailto:${esc(c)}">${esc(c)}</a>` : '';
// Separa lo archivado: no aparece en las listas, pero su nombre sigue disponible para facturas antiguas.
function normalizar() {
  D.archivados = {clientes: (D.clientes || []).filter(c => c.archivado), empleados: (D.empleados || []).filter(e => e.archivado)};
  if (D.clientes) D.clientes = D.clientes.filter(c => !c.archivado);
  if (D.empleados) D.empleados = D.empleados.filter(e => !e.archivado);
}
async function recargar() {
  if (!SERVIDOR) { reconstruir(); return; }
  const r = await api('datos.php');
  if (r.ok) { D = r.j; normalizar(); }
}
// En el modo de demostración los cambios quedan en este navegador.
const listaDemo = k => store.get(k + '-demo', null) || structuredClone(RAW[k]);
function slug(t) { return sinTilde(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'cliente'; }
async function guardarFicha(api_, metodo, cuerpo) {
  if (SERVIDOR) {
    const r = await api(api_ + '.php', metodo, cuerpo);
    if (!r.ok) throw new Error(r.j.error || 'No fue posible guardar');
    await recargar(); return r.j;
  }
  const ahora = new Date().toISOString(), yo = D.usuario.nombre;
  if (api_ === 'clientes') {
    const l = listaDemo('clientes');
    if (metodo === 'POST') { let id = slug(cuerpo.nombre), i = 2; const b = id; while (l.some(c => c.id === id)) id = b + '-' + i++; l.push({...cuerpo, id, creado: ahora, creado_por: yo, mensual: n0(cuerpo.mensual)}); cuerpo.id = id; }
    else if (metodo === 'PATCH') { const c = l.find(x => x.id === cuerpo.id); if (!puede('ver_dinero')) delete cuerpo.mensual; Object.assign(c, cuerpo, {editado: ahora, editado_por: yo}); }
    else { const c = l.find(x => x.id === cuerpo.id); c.archivado = ahora; const g = listaDemo('empleados'); g.forEach(e => { if (e.cliente === c.id) e.cliente = ''; }); store.set('empleados-demo', g); }
    store.set('clientes-demo', l);
  } else {
    const l = listaDemo('empleados');
    if (metodo === 'POST') { cuerpo.id = 't' + Date.now().toString(36); l.push({...cuerpo, creado: ahora, creado_por: yo}); }
    else if (metodo === 'PATCH') Object.assign(l.find(x => x.id === cuerpo.id), cuerpo.solo_cliente ? {cliente: cuerpo.cliente} : cuerpo);
    else l.find(x => x.id === cuerpo.id).archivado = ahora;
    store.set('empleados-demo', l);
  }
  reconstruir(); return {cliente: cuerpo, empleado: cuerpo};
}
// Formatea el RUT mientras se escribe: 12.345.678-9.
function formatoRut(v) {
  const s = v.toUpperCase().replace(/[^0-9K]/g, ''); if (s.length < 2) return s;
  const cuerpo = s.slice(0, -1).replace(/K/g, ''), dv = s.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + dv;
}

/* ---------- Mapa de comunas ---------- */
// Dibuja la Región Metropolitana con las comunas donde hay clientes en verde, y un número con la cantidad.
function mapaComunas(info, zoom) {
  const M = window.SERLIMEX_COMUNAS; if (!M) return '';
  const cuenta = {}; info.forEach(c => { if (c.comuna) cuenta[c.comuna] = (cuenta[c.comuna] || 0) + 1; });
  const max = Math.max(1, ...Object.values(cuenta)), vb = zoom ? vistaClientes(Object.keys(cuenta)) : M.vb, esc_ = vb[2] / 430;
  const tono = n => ['#CFE3D8', '#9CC5B0', '#6FA58A', '#37755C'][Math.min(3, Math.round((n / max) * 3))];
  let s = '';
  for (const [nombre, [d]] of Object.entries(M.c)) {
    const n = cuenta[nombre] || 0, sel = ui.comuna === nombre;
    s += `<path d="${d}" class="comuna${n ? ' con' : ''}${sel ? ' sel' : ''}" fill="${n ? tono(n) : '#F3F6F2'}" data-comuna="${esc(nombre)}"${n ? ' tabindex="0" role="button"' : ''}><title>${esc(nombre)}${n ? ': ' + plural(n, 'cliente') : ''}</title></path>`;
  }
  for (const [nombre, n] of Object.entries(cuenta)) {
    const c = M.c[nombre]; if (!c) continue;
    const [x, y] = c[1], r = 9.5 * esc_;
    s += `<g class="pin" data-comuna="${esc(nombre)}" aria-hidden="true"><circle cx="${x}" cy="${y}" r="${r}" /><text x="${x}" y="${y}" dy="${3.8 * esc_}" style="font-size:${11 * esc_}px">${n}</text></g>`;
  }
  return `<svg class="mapa" viewBox="${vb.join(' ')}" role="img" aria-label="Mapa de la Región Metropolitana con clientes en ${Object.keys(cuenta).length} comunas">${s}</svg>`;
}
// Encuadre del mapa alrededor de las comunas con clientes, con margen para ver el contexto.
function vistaClientes(nombres) {
  const M = window.SERLIMEX_COMUNAS; if (!nombres.length) return M.gs;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  nombres.forEach(n => { const v = (M.c[n]?.[0].match(/[\d.]+/g) || []).map(Number); for (let i = 0; i < v.length; i += 2) { x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]); y0 = Math.min(y0, v[i + 1]); y1 = Math.max(y1, v[i + 1]); } });
  const pad = Math.max(x1 - x0, y1 - y0) * 0.3 + 30, k = 1.25;
  let W = Math.max(x1 - x0 + 2 * pad, (y1 - y0 + 2 * pad) * k, 220), H = W / k;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [cx - W / 2, cy - H / 2, W, H].map(v => Math.round(v * 10) / 10);
}
function tarjetaMapa(info) {
  const cuenta = {}; info.forEach(c => { if (c.comuna) cuenta[c.comuna] = (cuenta[c.comuna] || 0) + 1; });
  const comunas = Object.entries(cuenta).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')), sin = info.filter(c => !c.comuna).length;
  return `<div class="card mapa-card"><div class="card-h"><div><h2>Dónde están nuestros clientes</h2><p class="small muted">${comunas.length ? `${plural(info.length - sin, 'cliente')} en ${plural(comunas.length, 'comuna')}` : 'Agregue la comuna en cada ficha para verlos aquí'}</p></div>
    <div class="seg" role="group" aria-label="Zona del mapa"><button type="button" data-zoom="1" aria-pressed="${ui.zoom !== false}">Gran Santiago</button><button type="button" data-zoom="0" aria-pressed="${ui.zoom === false}">Toda la región</button></div></div>
    <div class="mapa-wrap">${mapaComunas(info, ui.zoom !== false)}</div>
    <div class="comunas">${comunas.map(([c, n]) => `<button type="button" class="chip comuna-chip" data-comuna="${esc(c)}" aria-pressed="${ui.comuna === c}"><i class="dot"></i>${esc(c)} <b>${n}</b></button>`).join('')}${sin ? `<span class="chip">Sin comuna: ${sin}</span>` : ''}</div></div>`;
}

/* ---------- Gráfico de facturación por cliente (mosaico) ---------- */
// Cada cliente es un rectángulo de tamaño proporcional a lo que factura al mes.
function mosaico(filas, w, h) {
  const total = filas.reduce((a, f) => a + f.v, 0) || 1, out = [];
  const lay = (items, x, y, w, h) => {
    if (!items.length) return;
    if (items.length === 1) { out.push({...items[0], x, y, w, h}); return; }
    const sum = items.reduce((a, f) => a + f.v, 0); let acc = 0, i = 0;
    while (i < items.length - 1 && acc + items[i].v <= sum / 2) acc += items[i++].v;
    if (i === 0) acc = items[i++].v;
    const a = items.slice(0, i), b = items.slice(i), k = acc / sum;
    if (w >= h) { lay(a, x, y, w * k, h); lay(b, x + w * k, y, w * (1 - k), h); }
    else { lay(a, x, y, w, h * k); lay(b, x, y + h * k, w, h * (1 - k)); }
  };
  lay([...filas].sort((a, b) => b.v - a.v), 0, 0, w, h);
  const colores = ['#245641', '#37755C', '#4E8A70', '#6FA58A', '#8FBBA3', '#B6D73E', '#C9E27A', '#DCEBB0'];
  return out.map((r, i) => ({...r, color: colores[i % colores.length], claro: i >= 4, pct: Math.round(r.v / total * 100)}));
}
function tarjetaFacturacion(info) {
  const filas = info.filter(c => c.mensual > 0).map(c => ({id: c.id, nombre: c.nombre, v: c.mensual}));
  if (!filas.length) return '';
  const total = filas.reduce((a, f) => a + f.v, 0), top = [...filas].sort((a, b) => b.v - a.v);
  return `<div class="card"><div class="card-h"><div><h2>Quién aporta más cada mes</h2><p class="small muted">Valor mensual de cada contrato con IVA. Total ${clp(total)}</p></div></div>
    <div class="mosaico" id="g-mosaico" role="img" aria-label="Facturación mensual por cliente"></div>
    <ol class="ranking">${top.map((f, i) => `<li><button type="button" data-cli="${esc(f.id)}"><span class="pos-n">${i + 1}</span><span class="nom">${esc(f.nombre)}</span><span class="bar"><i style="width:${Math.max(3, f.v / top[0].v * 100)}%"></i></span><b class="num">${clp(f.v)}</b><span class="pct">${Math.round(f.v / total * 100)}%</span></button></li>`).join('')}</ol></div>`;
}
function dibujarMosaico(el, info) {
  const filas = info.filter(c => c.mensual > 0).map(c => ({id: c.id, nombre: c.nombre, v: c.mensual}));
  dibujar(el, (el, w) => {
    const h = w < 520 ? 240 : 280;
    el.style.height = h + 'px';
    el.innerHTML = mosaico(filas, w, h).map(r => `<button type="button" class="tesela${r.claro ? ' claro' : ''}${r.w < 130 ? ' angosta' : ''}" data-cli="${esc(r.id)}" style="left:${r.x}px;top:${r.y}px;width:${Math.max(0, r.w - 4)}px;height:${Math.max(0, r.h - 4)}px;background:${r.color}" title="${esc(r.nombre)}: ${clp(r.v)}">
      ${r.w > 96 && r.h > 70 ? `<b>${esc(r.nombre)}</b><span class="num">${clp(r.v)}</span><span class="pct">${r.pct}%</span>` : r.w > 96 && r.h > 40 ? `<b class="una">${esc(r.nombre)}</b><span class="pct">${r.pct}%</span>` : r.w > 44 && r.h > 30 ? `<span class="pct">${r.pct}%</span>` : ''}</button>`).join('');
    enlazar(el);
  });
}

/* ---------- Clientes ---------- */
function infoClientes() {
  const pend = pendientes();
  return (D.clientes || []).map(c => { const p = pend.filter(f => f.cliente === c.id); return {...c, n: p.length, venc: p.filter(f => atraso(f) > 0).length, saldo: sumaTotal(p), gente: (D.empleados || []).filter(e => e.cliente === c.id).length}; });
}
const chipEstado = c => !D.facturas ? '' : c.venc ? `<span class="chip late">${plural(c.venc, 'factura vencida', 'facturas vencidas')}</span>` : c.n ? `<span class="chip due">${plural(c.n, 'factura pendiente', 'facturas pendientes')}</span>` : '<span class="chip ok">Al día</span>';
function clientes() {
  const dinero = puede('ver_dinero'), info = infoClientes(), q = sinTilde(ui.qc);
  const lista = info.filter(c => (!q || sinTilde([c.nombre, c.tipo, c.servicio, c.comuna, c.contacto?.nombre].join(' ')).includes(q)) && (!ui.comuna || c.comuna === ui.comuna));
  const b = buscador('c-q', ui.qc, 'Buscar por nombre, comuna o contacto', v => { ui.qc = v; clientes(); });
  const conPend = info.filter(c => c.n).length, conVenc = info.filter(c => c.venc).length;
  const meses = info.filter(c => c.inicio).map(c => dias(c.inicio, D.hoy) / 30.44), prom = meses.length ? meses.reduce((a, m) => a + m, 0) / meses.length : 0;
  let ks = kpi('Clientes activos', String(info.length), plural(new Set(info.map(c => c.comuna).filter(Boolean)).size, 'comuna'), '', 'clientes');
  if (dinero) ks += kpi('Facturación mensual', clp(info.reduce((a, c) => a + n0(c.mensual), 0)), 'Contratos vigentes con IVA', 'pos', 'dinero', 'lima');
  if (D.facturas) ks += kpi('Con facturas pendientes', String(conPend), conVenc ? plural(conVenc, 'con atraso', 'con atraso') : 'Ninguno con atraso', conVenc ? 'warn' : '', 'alerta', conVenc ? 'warn-k' : '');
  if (meses.length) ks += kpi('Antigüedad promedio', prom >= 12 ? (prom / 12).toLocaleString('es-CL', {maximumFractionDigits: 1}) + ' años' : Math.round(prom) + ' meses', 'Tiempo que llevan con Serlimex', '', 'inicio');
  const nk = ks.split('class="card kpi').length - 1;
  const agregar = puede('gestionar_clientes') ? '<button class="btn primary" type="button" id="c-nuevo">+ Agregar cliente</button>' : '';
  render(`${encabezado('Clientes', 'Cartera', agregar)}
  <div class="grid ${nk >= 4 ? 'g4' : 'g3'}">${ks}</div>
  <div class="grid ${dinero ? 'g-mapa' : ''}">${tarjetaMapa(info)}${dinero ? tarjetaFacturacion(info) : ''}</div>
  <div class="seccion"><div class="card-h"><h2>Fichas de clientes</h2>${b.html}</div>
    ${ui.comuna ? `<div class="filtro">Mostrando clientes de <b>${esc(ui.comuna)}</b><button class="link" type="button" id="c-todas">Ver todas las comunas</button></div>` : ''}
    ${lista.length ? `<div class="cards">${lista.map(tarjetaCliente).join('')}</div>` : info.length ? vacio('Sin resultados', 'Pruebe con otro nombre o comuna.') : vacio('Todavía no hay clientes', 'Agregue el primero con el botón de arriba.')}</div>`);
  b.enlazar();
  if (dinero) dibujarMosaico($('#g-mosaico'), info);
  $('#c-nuevo') && ($('#c-nuevo').onclick = () => formCliente());
  $('#c-todas') && ($('#c-todas').onclick = () => { ui.comuna = ''; clientes(); });
  $$('[data-zoom]').forEach(x => x.onclick = () => { ui.zoom = x.dataset.zoom === '1'; clientes(); });
  $$('[data-comuna]').forEach(x => { const ir = () => { if (!info.some(c => c.comuna === x.dataset.comuna)) return; ui.comuna = ui.comuna === x.dataset.comuna ? '' : x.dataset.comuna; clientes(); $('.seccion')?.scrollIntoView({behavior: 'smooth'}); }; x.onclick = ir; x.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } }; });
}
function tarjetaCliente(c) {
  return `<button class="pcard" type="button" data-cli="${esc(c.id)}"><span class="pcard-h"><span class="ava big cli">${esc(iniciales(c.nombre))}</span><span class="who"><b>${esc(c.nombre)}</b><span>${esc(c.tipo)} · ${esc(c.servicio)}</span></span></span>
    <span class="tags">${c.comuna ? `<span class="chip lugar">${esc(c.comuna)}</span>` : ''}${chipEstado(c)}${c.gente ? `<span class="chip">${svg('personal')}${plural(c.gente, 'persona', 'personas')}</span>` : ''}</span>
    <span class="pcard-n">${c.mensual != null ? `<span><span class="lbl">Facturación mensual</span><span class="big num">${clp(n0(c.mensual))}</span></span>` : `<span><span class="lbl">Contacto</span><b>${esc(c.contacto?.nombre || 'Sin contacto')}</b></span>`}${c.inicio ? `<span class="der"><span class="lbl">Cliente hace</span><b>${esc(antiguedad(c.inicio))}</b></span>` : `<span class="ir">${svg('flecha')}</span>`}</span></button>`;
}
function verCliente(id) {
  cerrar(); ui.tabCli = 'resumen';
  const destino = '#clientes/' + encodeURIComponent(id);
  if (location.hash === destino) ruta(); else location.hash = destino;
}
function fichaCliente(id) {
  const c = infoClientes().find(x => x.id === id); if (!c) { location.hash = '#clientes'; return; }
  const fs = (D.facturas || []).filter(f => f.cliente === id), gente = (D.empleados || []).filter(e => e.cliente === id), dinero = c.mensual != null;
  const tabs = [['resumen', 'Ficha']];
  if (D.empleados) tabs.push(['personal', 'Personal asignado']);
  if (puede('documentos_clientes')) tabs.push(['documentos', 'Facturas y documentos']);
  if (D.facturas) tabs.push(['facturas', 'Facturas emitidas']);
  if (!tabs.some(t => t[0] === ui.tabCli)) ui.tabCli = 'resumen';
  let ks = '';
  if (c.inicio) ks += kpi('Cliente hace', esc(antiguedad(c.inicio)), 'Desde el ' + fechaLarga(c.inicio), 'texto', 'inicio');
  if (dinero) ks += kpi('Valor mensual', clp(n0(c.mensual)), clp(Math.round(n0(c.mensual) / 1.19)) + ' neto', '', 'dinero', 'lima');
  if (D.facturas) ks += kpi('Por cobrar', dinero ? (c.n ? clp(c.saldo) : 'Al día') : String(c.n), c.n ? plural(c.n, 'factura pendiente', 'facturas pendientes') : 'Sin facturas pendientes', c.venc ? 'warn' : '', 'cobrar', c.venc ? 'warn-k' : '');
  ks += kpi('Personal asignado', String(gente.length), gente.length ? plural(gente.length, 'persona', 'personas') + ' en terreno' : 'Sin personal asignado', '', 'personal');
  const nk = ks.split('class="card kpi').length - 1;
  const acciones = puede('gestionar_clientes') ? `<div class="btns ficha-acc"><button class="btn" type="button" id="c-editar">Editar ficha</button><button class="btn peligro-suave" type="button" id="c-borrar">Eliminar</button></div>` : '';
  render(`<a class="volver" href="#clientes">${svg('volver')}Clientes</a>
  <div class="ficha-h"><span class="ava xl cli">${esc(iniciales(c.nombre))}</span><div class="ficha-t"><h1>${esc(c.nombre)}</h1><p class="muted">${esc(c.tipo)} · ${esc(c.servicio)}${c.comuna ? ' · ' + esc(c.comuna) : ''}</p><div class="tags">${chipEstado(c)}</div></div>${acciones}</div>
  <div class="grid ${nk >= 4 ? 'g4' : 'g3'}">${ks}</div>
  <div class="card"><div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${ui.tabCli === k}">${t}</button>`).join('')}</div><div id="tab-cli"></div></div>`);
  $$('[data-tab]').forEach(b => b.onclick = () => { ui.tabCli = b.dataset.tab; $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); pestanaCliente(c, fs, gente); });
  $('#c-editar') && ($('#c-editar').onclick = () => formCliente(c));
  $('#c-borrar') && ($('#c-borrar').onclick = () => borrarCliente(c, gente));
  pestanaCliente(c, fs, gente);
}
function pestanaCliente(c, fs, gente) {
  const el = $('#tab-cli'), dinero = c.mensual != null; if (!el) return;
  if (ui.tabCli === 'facturas') {
    const orden = [...fs].sort((a, b) => b.folio - a.folio);
    el.innerHTML = orden.length ? `<div class="list">${orden.map(filaFactura).join('')}</div><p class="small muted">Abra una factura para ver su detalle y descargarla.</p>` : vacio('Sin facturas', 'Este cliente todavía no tiene facturas emitidas.');
  } else if (ui.tabCli === 'documentos') {
    el.innerHTML = '<p class="muted">Cargando documentos…</p>';
    documentosDe(c.id).then(l => { if (ui.tabCli === 'documentos' && $('#tab-cli') === el) vistaDocumentos(el, c, l); }).catch(() => { el.innerHTML = vacio('No fue posible cargar los documentos', 'Revise la conexión e intente de nuevo.'); });
    return;
  } else if (ui.tabCli === 'personal') {
    const asigna = puede('gestionar_clientes') || puede('gestionar_personal');
    const libres = (D.empleados || []).filter(e => e.cliente !== c.id);
    el.innerHTML = `${asigna ? `<form class="asignar" id="as-form"><label class="field"><span>Asignar a este cliente</span><select class="input" id="as-emp"><option value="">Elija un trabajador</option>${libres.map(e => `<option value="${esc(e.id)}">${esc(e.nombre)} · ${esc(e.cargo)}${e.cliente ? ' (hoy en ' + esc(nombreCliente(e.cliente)) + ')' : ''}</option>`).join('')}</select></label><button class="btn primary" type="submit">Asignar</button></form>` : ''}
      ${gente.length ? `<div class="list">${gente.map(e => `<div class="row"><span class="ava">${esc(iniciales(e.nombre))}</span><span class="who"><b>${esc(e.nombre)}</b><span>${esc(e.cargo)}${e.telefono ? ' · ' + esc(e.telefono) : ''}</span></span>
        <button class="btn chico" type="button" data-emp="${esc(e.id)}">Ver perfil</button>${asigna ? `<button class="btn chico" type="button" data-quitar="${esc(e.id)}">Quitar</button>` : ''}</div>`).join('')}</div>` : vacio('Sin personal asignado', asigna ? 'Asigne a un trabajador con el selector de arriba.' : 'Este cliente todavía no tiene personal asignado.')}`;
    if (asigna) {
      $('#as-form').onsubmit = async e => { e.preventDefault(); const id = $('#as-emp').value; if (!id) return aviso('Elija un trabajador.'); await asignarTrabajador(id, c.id, c); };
      $$('[data-quitar]', el).forEach(b => b.onclick = () => asignarTrabajador(b.dataset.quitar, '', c));
    }
  } else {
    const costo = puede('ver_sueldos') ? gente.reduce((a, e) => a + n0(e.costo), 0) : null, neto = dinero ? Math.round(n0(c.mensual) / 1.19) : 0, margen = neto - (costo || 0);
    const ult = [...fs].sort((a, b) => b.folio - a.folio)[0], k = c.contacto || {};
    const fila = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '';
    el.innerHTML = `<div class="grid g2 ficha-datos">
      <div><h3>Datos del cliente</h3><dl class="kv">${fila('Razón social o nombre', esc(c.nombre))}${fila('RUT', esc(c.rut))}${fila('Tipo de cliente', esc(c.tipo))}${fila('Servicio', esc(c.servicio))}${fila('Comuna', esc(c.comuna))}${fila('Dirección', esc(c.direccion))}${fila('Cliente desde', c.inicio ? fechaLarga(c.inicio) : '')}${dinero ? fila('Valor mensual del contrato', `<span class="num">${clp(n0(c.mensual))}</span>`) : ''}
        ${D.facturas ? fila('Facturas emitidas', String(fs.length)) + (ult ? fila('Última factura', `N° ${ult.folio}, ${fLarga(ult.emision)}`) : '') : ''}</dl></div>
      <div><h3>Contacto directo</h3>${k.nombre || k.telefono || k.correo ? `<div class="contacto"><span class="ava big">${esc(iniciales(k.nombre || '?'))}</span><span class="who"><b>${esc(k.nombre || 'Sin nombre')}</b><span>${esc(k.cargo || '')}</span></span></div>
        <dl class="kv">${fila('Teléfono', telLink(k.telefono))}${fila('Correo', mailLink(k.correo))}</dl>` : vacio('Sin contacto', puede('gestionar_clientes') ? 'Agréguelo con Editar ficha.' : 'Todavía no se registra un contacto.')}
        ${c.notas ? `<h3 style="margin-top:18px">Notas</h3><p class="notas">${esc(c.notas)}</p>` : ''}</div></div>
      ${dinero && costo ? `<div class="margen"><div class="card-h"><b>Margen mensual estimado</b><b class="num ${margen >= 0 ? 'pos' : 'neg'}">${clp(margen)}</b></div>
        <div class="stack" role="img" aria-label="Facturación neta dividida en costo del personal y margen"><span style="width:${Math.min(100, costo / neto * 100)}%;background:var(--muted);opacity:.35"></span><span style="width:${Math.max(0, margen / neto * 100)}%;background:var(--accent)"></span></div>
        <div class="legend"><span><i class="dot" style="background:var(--muted);opacity:.35"></i>Personal: <b class="num">${clp(costo)}</b></span><span><i class="dot" style="background:var(--accent)"></i>Margen: <b class="num">${Math.round(margen / neto * 100)}%</b></span></div></div>` : ''}`;
  }
  enlazar(el);
}
async function asignarTrabajador(id, cliente, c) {
  try {
    await guardarFicha('personal', 'PATCH', {id, cliente, solo_cliente: true});
    const e = [...(D.empleados || [])].find(x => x.id === id);
    aviso(cliente ? `${e?.nombre || 'La persona'} ahora trabaja en ${c.nombre}.` : `${e?.nombre || 'La persona'} ya no trabaja en ${c.nombre}.`);
    ui.tabCli = 'personal'; fichaCliente(c.id);
  } catch (x) { if (x.message !== 'sesion') aviso(x.message); }
}
function formCliente(c = null) {
  const k = c?.contacto || {}, dinero = puede('ver_dinero');
  abrir(c ? 'Editar cliente' : 'Agregar cliente', `
    <h3>Datos del cliente</h3>
    <label class="field">Razón social o nombre *<input class="input" id="fc-nombre" maxlength="90" value="${esc(c?.nombre || '')}" placeholder="Por ejemplo, Edificio Los Álamos"></label>
    <div class="grid g2"><label class="field">RUT<input class="input" id="fc-rut" maxlength="12" value="${esc(c?.rut || '')}" placeholder="76.123.456-7"></label>
    <label class="field">Cliente desde<input class="input" type="date" id="fc-inicio" value="${esc(c?.inicio || '')}"></label></div>
    <div class="grid g2"><label class="field">Tipo de cliente<input class="input" id="fc-tipo" list="fc-tipos" maxlength="40" value="${esc(c?.tipo || '')}" placeholder="Condominio, oficinas…"></label>
    <label class="field">Tipo de servicio *<input class="input" id="fc-servicio" list="fc-servicios" maxlength="60" value="${esc(c?.servicio || '')}" placeholder="Aseo diario…"></label></div>
    <datalist id="fc-tipos">${TIPOS_CLIENTE.map(t => `<option value="${t}">`).join('')}</datalist><datalist id="fc-servicios">${[...new Set([...SERVICIOS, ...(D.clientes || []).map(x => x.servicio)])].map(t => `<option value="${esc(t)}">`).join('')}</datalist>
    <div class="grid g2"><label class="field">Comuna<select class="input" id="fc-comuna"><option value="">Elija la comuna</option>${COMUNAS().map(x => `<option ${x === c?.comuna ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="field">Dirección<input class="input" id="fc-dir" maxlength="120" value="${esc(c?.direccion || '')}" placeholder="Calle, número, oficina"></label></div>
    ${dinero ? `<label class="field">Valor mensual del contrato, con IVA<input class="input num" id="fc-mensual" inputmode="numeric" value="${c?.mensual ? (+c.mensual).toLocaleString('es-CL') : ''}" placeholder="$0"></label>` : ''}
    <h3>Contacto directo</h3><p class="small muted" style="margin-top:-6px">La persona con la que hablamos: encargado, administrador o dueño.</p>
    <div class="grid g2"><label class="field">Nombre<input class="input" id="fk-nombre" maxlength="60" value="${esc(k.nombre || '')}"></label><label class="field">Cargo<input class="input" id="fk-cargo" maxlength="60" value="${esc(k.cargo || '')}" placeholder="Administrador, dueño…"></label></div>
    <div class="grid g2"><label class="field">Teléfono<input class="input" id="fk-tel" type="tel" maxlength="20" value="${esc(k.telefono || '')}" placeholder="+56 9 1234 5678"></label><label class="field">Correo<input class="input" id="fk-correo" type="email" maxlength="120" value="${esc(k.correo || '')}"></label></div>
    <label class="field">Notas<textarea class="input" id="fc-notas" rows="3" maxlength="600" placeholder="Horarios, accesos, indicaciones importantes">${esc(c?.notas || '')}</textarea></label>
    <p class="neg" id="fc-error" hidden></p>
    <div class="btns"><button class="btn primary" type="button" id="fc-guardar">${c ? 'Guardar cambios' : 'Agregar cliente'}</button><button class="btn" type="button" id="fc-cancelar">Cancelar</button></div>`, () => {
    $('#fc-cancelar').onclick = cerrar;
    $('#fc-rut').oninput = e => { e.target.value = formatoRut(e.target.value); };
    $('#fc-mensual') && ($('#fc-mensual').oninput = e => { const n = e.target.value.replace(/\D/g, ''); e.target.value = n ? (+n).toLocaleString('es-CL') : ''; });
    $('#fc-guardar').onclick = async () => {
      const err = $('#fc-error'), malo = x => { err.textContent = x; err.hidden = false; };
      const v = id => $(id).value.trim();
      const cuerpo = {nombre: v('#fc-nombre'), rut: v('#fc-rut'), inicio: v('#fc-inicio'), tipo: v('#fc-tipo'), servicio: v('#fc-servicio'), comuna: $('#fc-comuna').value, direccion: v('#fc-dir'), notas: v('#fc-notas'),
        contacto: {nombre: v('#fk-nombre'), cargo: v('#fk-cargo'), telefono: v('#fk-tel'), correo: v('#fk-correo')}};
      if (dinero) cuerpo.mensual = +v('#fc-mensual').replace(/\D/g, '');
      if (cuerpo.nombre.length < 2) return malo('Escriba el nombre o razón social del cliente');
      if (!cuerpo.servicio) return malo('Escriba el tipo de servicio');
      if (cuerpo.rut && !/^\d{1,2}\.\d{3}\.\d{3}-[\dK]$/.test(cuerpo.rut)) return malo('El RUT debe tener el formato 12.345.678-9');
      if (cuerpo.contacto.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cuerpo.contacto.correo)) return malo('El correo del contacto no es válido');
      if (c) cuerpo.id = c.id;
      const b = $('#fc-guardar'); b.disabled = true; b.textContent = 'Guardando…';
      try {
        const r = await guardarFicha('clientes', c ? 'PATCH' : 'POST', cuerpo);
        cerrar(); menu(); aviso(c ? 'Ficha actualizada.' : 'Cliente agregado: ' + cuerpo.nombre);
        ui.tabCli = 'resumen'; const id = r.cliente?.id || cuerpo.id;
        if (location.hash === '#clientes/' + encodeURIComponent(id)) ruta(); else location.hash = '#clientes/' + encodeURIComponent(id);
      } catch (x) { if (x.message !== 'sesion') { b.disabled = false; b.textContent = c ? 'Guardar cambios' : 'Agregar cliente'; malo(x.message); } }
    };
  });
}
function borrarCliente(c, gente) {
  abrir('Eliminar cliente', `<p>¿Eliminar a <b>${esc(c.nombre)}</b> de la lista de clientes?</p>
    <p class="small muted">Sus facturas y documentos se conservan.${gente.length ? ` ${plural(gente.length, 'trabajador asignado queda', 'trabajadores asignados quedan')} sin cliente.` : ''} Queda anotado en el registro de actividad.</p>
    <div class="btns"><button class="btn peligro" type="button" id="b-si">Eliminar</button><button class="btn" type="button" id="b-no">Cancelar</button></div>`, () => {
    $('#b-no').onclick = cerrar;
    $('#b-si').onclick = async () => {
      try { await guardarFicha('clientes', 'DELETE', {id: c.id}); cerrar(); menu(); aviso(c.nombre + ' ya no está en la lista de clientes.'); location.hash = '#clientes'; }
      catch (x) { if (x.message !== 'sesion') aviso(x.message); }
    };
  });
}

/* ---------- Personal ---------- */
function tarjetaEmpleado(e, rem) {
  return `<button class="pcard" type="button" data-emp="${esc(e.id)}"><span class="pcard-h"><span class="ava big">${esc(iniciales(e.nombre))}</span><span class="who"><b>${esc(e.nombre)}</b><span>${esc(e.cargo)}</span></span></span>
    <span class="tags"><span class="chip">${svg('clientes')}${esc(nombreCliente(e.cliente))}</span>${e.telefono ? `<span class="chip">${esc(e.telefono)}</span>` : ''}</span>
    ${rem && e.liquido != null ? `<span class="pcard-n"><span><span class="lbl">Sueldo líquido</span><span class="big num">${clp(e.liquido)}</span></span><span class="der"><span class="lbl">Costo empresa</span><b class="num">${clp(e.costo)}</b></span></span>`
      : `<span class="pcard-n"><span><span class="lbl">Trabaja con nosotros hace</span><b>${esc(antiguedad(e.ingreso))}</b></span><span class="ir">${svg('flecha')}</span></span>`}</button>`;
}
function personal() {
  const E = D.empleados || [], rem = puede('ver_sueldos'), q = sinTilde(ui.qp);
  const lista = E.filter(e => !q || sinTilde(e.nombre + ' ' + e.cargo + ' ' + nombreCliente(e.cliente)).includes(q));
  const b = buscador('p-q', ui.qp, 'Buscar por nombre, cargo o cliente', v => { ui.qp = v; personal(); });
  const agregar = puede('gestionar_personal') ? '<button class="btn primary" type="button" id="p-nuevo">+ Agregar trabajador</button>' : '';
  let html = encabezado('Equipo', 'Personal', `<div class="btns">${rem && D.remuneraciones ? `<span class="chip info">Sueldos de ${mesNombre(D.remuneraciones.periodo).toLowerCase()}</span>` : ''}${agregar}</div>`);
  const sinCliente = E.filter(e => !e.cliente).length;
  if (rem) {
    const costo = E.reduce((a, e) => a + n0(e.costo), 0) + n0(D.honorarios?.bruto), liq = E.reduce((a, e) => a + n0(e.liquido), 0);
    html += `<div class="grid g3">${kpi('Trabajadores', String(E.length), D.honorarios ? 'Más 1 persona a honorarios' : 'Con contrato vigente', '', 'personal')}${kpi('Sueldos líquidos', clp(liq), 'Lo que recibe el equipo', '', 'dinero', 'lima')}${kpi('Costo empresa', clp(costo), 'Con cotizaciones y aportes', '', 'cobrar')}</div>`;
    const porCli = {}; E.forEach(e => porCli[e.cliente] = (porCli[e.cliente] || 0) + n0(e.costo));
    personal.grafico = barrasH(Object.entries(porCli).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([c, v]) => [nombreCliente(c), v]), 'Costo del personal por cliente');
  } else {
    personal.grafico = '';
    html += `<div class="grid g3">${kpi('Trabajadores', String(E.length), 'Con contrato vigente', '', 'personal')}${kpi('Clientes atendidos', String(new Set(E.map(e => e.cliente).filter(c => c && c !== 'oficina')).size), 'Con personal asignado', '', 'clientes')}${kpi('Sin cliente asignado', String(sinCliente), sinCliente ? 'Asígnelos desde su perfil' : 'Todos tienen cliente', sinCliente ? 'warn' : '', 'alerta')}</div>`;
  }
  const H = rem && D.honorarios && !q ? `<div class="pcard"><span class="pcard-h"><span class="ava big">${esc(iniciales(D.honorarios.nombre))}</span><span class="who"><b>${esc(D.honorarios.nombre)}</b><span>Boleta de honorarios</span></span></span><span class="tags"><span class="chip">${svg('clientes')}Oficina central</span></span><span class="pcard-n"><span><span class="lbl">Monto bruto</span><span class="big num">${clp(D.honorarios.bruto)}</span></span></span></div>` : '';
  html += `<div class="seccion"><div class="card-h"><h2>Trabajadores</h2>${b.html}</div>
    ${lista.length ? `<div class="cards">${lista.map(e => tarjetaEmpleado(e, rem)).join('')}${H}</div>` : vacio(E.length ? 'Sin resultados' : 'Todavía no hay trabajadores', E.length ? 'Pruebe con otro nombre.' : 'Agregue el primero con el botón de arriba.')}</div>${personal.grafico}`;
  render(html); b.enlazar();
  $('#p-nuevo') && ($('#p-nuevo').onclick = () => formEmpleado());
}
function verEmpleado(id) {
  cerrar(); ui.tabEmp = 'perfil';
  const destino = '#personal/' + encodeURIComponent(id);
  if (location.hash === destino) ruta(); else location.hash = destino;
}
function fichaEmpleado(id) {
  const e = (D.empleados || []).find(x => x.id === id); if (!e) { location.hash = '#personal'; return; }
  const rem = e.bruto != null, tabs = [['perfil', 'Perfil']];
  if (rem) tabs.push(['sueldo', 'Liquidación del mes']);
  if (puede('ver_sueldos')) tabs.push(['docs', 'Contrato y documentos']);
  if (!tabs.some(t => t[0] === ui.tabEmp)) ui.tabEmp = 'perfil';
  const acciones = puede('gestionar_personal') ? `<div class="btns ficha-acc"><button class="btn" type="button" id="e-editar">Editar perfil</button><button class="btn peligro-suave" type="button" id="e-baja">Dar de baja</button></div>` : '';
  let ks = kpi('Trabaja con nosotros hace', esc(antiguedad(e.ingreso)), 'Desde el ' + fechaLarga(e.ingreso), 'texto', 'inicio');
  ks += kpi('Cliente asignado', esc(nombreCliente(e.cliente)), e.cliente && D.clientes?.find(c => c.id === e.cliente)?.comuna ? esc(D.clientes.find(c => c.id === e.cliente).comuna) : (e.cliente ? '' : 'Asígnelo desde Editar perfil'), e.cliente ? 'texto' : 'texto warn', 'clientes');
  if (rem) ks += kpi('Costo empresa', clp(e.costo), 'Sueldo líquido ' + clp(e.liquido), '', 'dinero', 'lima');
  render(`<a class="volver" href="#personal">${svg('volver')}Personal</a>
  <div class="ficha-h"><span class="ava xl">${esc(iniciales(e.nombre))}</span><div class="ficha-t"><h1>${esc(e.nombre)}</h1><p class="muted">${esc(e.cargo)}</p><div class="tags">${e.telefono ? `<span class="chip">${esc(e.telefono)}</span>` : ''}</div></div>${acciones}</div>
  <div class="grid g3">${ks}</div>
  <div class="card"><div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${ui.tabEmp === k}">${t}</button>`).join('')}</div><div id="tab-emp"></div></div>`);
  $$('[data-tab]').forEach(b => b.onclick = () => { ui.tabEmp = b.dataset.tab; $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); pestanaEmpleado(e); });
  $('#e-editar') && ($('#e-editar').onclick = () => formEmpleado(e));
  $('#e-baja') && ($('#e-baja').onclick = () => bajaEmpleado(e));
  pestanaEmpleado(e);
}
function pestanaEmpleado(e) {
  const el = $('#tab-emp'); if (!el) return;
  const fila = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '';
  if (ui.tabEmp === 'sueldo') {
    el.innerHTML = `<div class="grid g2"><div><h3>Liquidación de ${mesNombre(D.remuneraciones.periodo).toLowerCase()}</h3><dl class="kv"><div><dt>Sueldo bruto</dt><dd class="num">${clp(e.bruto)}</dd></div><div><dt>AFP</dt><dd class="num">−${clp(e.descuentos.afp)}</dd></div><div><dt>Salud</dt><dd class="num">−${clp(e.descuentos.salud)}</dd></div><div><dt>Seguro de cesantía</dt><dd class="num">−${clp(e.descuentos.cesantia)}</dd></div><div><dt>Impuesto único</dt><dd class="num">${clp(e.descuentos.impuesto)}</dd></div><div><dt><b>Sueldo líquido</b></dt><dd class="num total">${clp(e.liquido)}</dd></div></dl></div>
      <div><h3>Aportes del empleador</h3><dl class="kv"><div><dt>Seguro de invalidez y sobrevivencia</dt><dd class="num">${clp(e.aportes.sis)}</dd></div><div><dt>Seguro de cesantía</dt><dd class="num">${clp(e.aportes.cesantia)}</dd></div><div><dt>Mutual de seguridad</dt><dd class="num">${clp(e.aportes.mutual)}</dd></div><div><dt>Cotización reforma de pensiones</dt><dd class="num">${clp(e.aportes.reforma)}</dd></div><div><dt><b>Costo empresa</b></dt><dd class="num total">${clp(e.costo)}</dd></div></dl></div></div>
      <p class="small muted">Cifras de ejemplo. En la versión real provienen del Libro de Remuneraciones Electrónico de cada mes.</p>`;
  } else if (ui.tabEmp === 'docs') {
    el.innerHTML = '<p class="muted">Cargando documentos…</p>';
    docsTrabajador(e.id).then(l => { if (ui.tabEmp === 'docs' && $('#tab-emp') === el) vistaDocsTrabajador(el, e, l); }).catch(() => { el.innerHTML = vacio('No fue posible cargar los documentos', 'Revise la conexión e intente de nuevo.'); });
    return;
  } else {
    const cli = D.clientes?.find(c => c.id === e.cliente);
    el.innerHTML = `<div class="grid g2"><div><h3>Datos personales</h3><dl class="kv">${fila('Nombre', esc(e.nombre))}${fila('RUT', esc(e.rut))}${fila('Función', esc(e.cargo))}${fila('Fecha de ingreso', fechaLarga(e.ingreso))}</dl></div>
      <div><h3>Contacto y asignación</h3><dl class="kv">${fila('Teléfono', telLink(e.telefono))}${fila('Correo', mailLink(e.correo))}${fila('Cliente asignado', esc(nombreCliente(e.cliente)))}${cli?.direccion ? fila('Dirección de trabajo', esc(cli.direccion + (cli.comuna ? ', ' + cli.comuna : ''))) : ''}</dl>
      ${cli ? `<button class="btn" type="button" data-cli="${esc(cli.id)}" style="margin-top:12px">Ver ficha de ${esc(cli.nombre)}</button>` : ''}</div></div>
      ${puede('ver_sueldos') ? '' : '<p class="small muted">El contrato, las liquidaciones y las cotizaciones los ve solo quien tiene permiso de remuneraciones.</p>'}`;
  }
  enlazar(el);
}
function formEmpleado(e = null) {
  abrir(e ? 'Editar trabajador' : 'Agregar trabajador', `
    <label class="field">Nombre completo *<input class="input" id="fe-nombre" maxlength="70" value="${esc(e?.nombre || '')}"></label>
    <div class="grid g2"><label class="field">RUT<input class="input" id="fe-rut" maxlength="12" value="${esc(e?.rut || '')}" placeholder="12.345.678-9"></label>
    <label class="field">Función o cargo *<input class="input" id="fe-cargo" list="fe-cargos" maxlength="60" value="${esc(e?.cargo || '')}" placeholder="Auxiliar de aseo…"></label></div>
    <datalist id="fe-cargos">${[...new Set(['Auxiliar de aseo', 'Supervisora', 'Supervisor', 'Limpieza en altura', 'Jardinero', 'Conductor', 'Administración', ...(D.empleados || []).map(x => x.cargo)])].map(t => `<option value="${esc(t)}">`).join('')}</datalist>
    <div class="grid g2"><label class="field">Teléfono<input class="input" id="fe-tel" type="tel" maxlength="20" value="${esc(e?.telefono || '')}" placeholder="+56 9 1234 5678"></label>
    <label class="field">Correo<input class="input" id="fe-correo" type="email" maxlength="120" value="${esc(e?.correo || '')}"></label></div>
    <div class="grid g2"><label class="field">Cliente asignado<select class="input" id="fe-cliente"><option value="">Sin asignar</option>${(D.clientes || []).map(c => `<option value="${esc(c.id)}" ${c.id === e?.cliente ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}<option value="varios" ${e?.cliente === 'varios' ? 'selected' : ''}>Varios clientes</option><option value="oficina" ${e?.cliente === 'oficina' ? 'selected' : ''}>Oficina central</option></select></label>
    <label class="field">Fecha de ingreso *<input class="input" type="date" id="fe-ingreso" value="${esc(e?.ingreso || D.hoy)}"></label></div>
    ${puede('ver_sueldos') ? '<p class="small muted">El contrato, las liquidaciones y las cotizaciones se suben en la pestaña Contrato y documentos del perfil.</p>' : ''}
    <p class="neg" id="fe-error" hidden></p>
    <div class="btns"><button class="btn primary" type="button" id="fe-guardar">${e ? 'Guardar cambios' : 'Agregar trabajador'}</button><button class="btn" type="button" id="fe-cancelar">Cancelar</button></div>`, () => {
    $('#fe-cancelar').onclick = cerrar;
    $('#fe-rut').oninput = x => { x.target.value = formatoRut(x.target.value); };
    $('#fe-guardar').onclick = async () => {
      const err = $('#fe-error'), malo = x => { err.textContent = x; err.hidden = false; }, v = id => $(id).value.trim();
      const cuerpo = {nombre: v('#fe-nombre'), rut: v('#fe-rut'), cargo: v('#fe-cargo'), telefono: v('#fe-tel'), correo: v('#fe-correo'), cliente: $('#fe-cliente').value, ingreso: v('#fe-ingreso')};
      if (cuerpo.nombre.length < 2) return malo('Escriba el nombre del trabajador');
      if (!cuerpo.cargo) return malo('Escriba la función o cargo');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cuerpo.ingreso)) return malo('Escriba la fecha de ingreso');
      if (cuerpo.rut && !/^\d{1,2}\.\d{3}\.\d{3}-[\dK]$/.test(cuerpo.rut)) return malo('El RUT debe tener el formato 12.345.678-9');
      if (cuerpo.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cuerpo.correo)) return malo('El correo no es válido');
      if (e) cuerpo.id = e.id;
      const b = $('#fe-guardar'); b.disabled = true; b.textContent = 'Guardando…';
      try {
        const r = await guardarFicha('personal', e ? 'PATCH' : 'POST', cuerpo);
        cerrar(); menu(); aviso(e ? 'Perfil actualizado.' : 'Trabajador agregado: ' + cuerpo.nombre);
        ui.tabEmp = 'perfil'; const id = r.empleado?.id || cuerpo.id;
        if (location.hash === '#personal/' + encodeURIComponent(id)) ruta(); else location.hash = '#personal/' + encodeURIComponent(id);
      } catch (x) { if (x.message !== 'sesion') { b.disabled = false; b.textContent = e ? 'Guardar cambios' : 'Agregar trabajador'; malo(x.message); } }
    };
  });
}
function bajaEmpleado(e) {
  abrir('Dar de baja', `<p>¿Dar de baja a <b>${esc(e.nombre)}</b>?</p><p class="small muted">Deja de aparecer en Personal y en su cliente. Su ficha y sus documentos se conservan, y queda anotado en el registro de actividad.</p>
    <div class="btns"><button class="btn peligro" type="button" id="b-si">Dar de baja</button><button class="btn" type="button" id="b-no">Cancelar</button></div>`, () => {
    $('#b-no').onclick = cerrar;
    $('#b-si').onclick = async () => {
      try { await guardarFicha('personal', 'DELETE', {id: e.id}); cerrar(); menu(); aviso('Se dio de baja a ' + e.nombre + '.'); location.hash = '#personal'; }
      catch (x) { if (x.message !== 'sesion') aviso(x.message); }
    };
  });
}

/* ---------- Documentos del trabajador (contrato, liquidaciones, cotizaciones) ---------- */
const DOCS_T = {};
const TIPOS_DOC_T = ['Contrato', 'Liquidación', 'Cotizaciones', 'Anexo', 'Finiquito', 'Otro'];
const GRUPOS_T = {Contrato: 'Contrato y anexos', Anexo: 'Contrato y anexos', 'Liquidación': 'Liquidaciones de sueldo', Cotizaciones: 'Cotizaciones previsionales', Finiquito: 'Otros documentos', Otro: 'Otros documentos'};
function docsTrabajadorEjemplo(id) {
  const e = (D.empleados || []).find(x => x.id === id); if (!e || !e.bruto) return [];
  return [
    {id: id + '-c', nombre: 'Contrato de trabajo (ejemplo)', tipo: 'Contrato', periodo: '', ext: 'pdf', bytes: 182000, subido: e.ingreso + 'T10:00:00', por: 'Nelson'},
    {id: id + '-l11', nombre: 'Liquidación noviembre 2026 (ejemplo)', tipo: 'Liquidación', periodo: '2026-11', ext: 'pdf', bytes: 64000, subido: '2026-12-01T09:00:00', por: 'Andrea V.'},
    {id: id + '-l10', nombre: 'Liquidación octubre 2026 (ejemplo)', tipo: 'Liquidación', periodo: '2026-10', ext: 'pdf', bytes: 63000, subido: '2026-11-02T09:00:00', por: 'Andrea V.'},
    {id: id + '-p11', nombre: 'Certificado de cotizaciones noviembre 2026 (ejemplo)', tipo: 'Cotizaciones', periodo: '2026-11', ext: 'pdf', bytes: 51000, subido: '2026-12-11T12:00:00', por: 'Andrea V.'}
  ];
}
async function docsTrabajador(id, fresco = false) {
  if (DOCS_T[id] && !fresco) return DOCS_T[id];
  if (!SERVIDOR) return DOCS_T[id] ||= docsTrabajadorEjemplo(id);
  const r = await api('documentos.php?trabajador=' + encodeURIComponent(id));
  if (!r.ok) throw new Error(r.j.error || 'error');
  return DOCS_T[id] = r.j.documentos;
}
function vistaDocsTrabajador(el, e, l) {
  const grupos = [...new Set(Object.values(GRUPOS_T))].filter(g => l.some(d => GRUPOS_T[d.tipo] === g));
  const orden = (a, b) => (b.periodo || '').localeCompare(a.periodo || '') || b.subido.localeCompare(a.subido);
  el.innerHTML = `<p class="note">Documentos privados. Solo los ve quien tiene permiso de remuneraciones y cada descarga queda en el registro de actividad.</p>
    <button class="btn primary" type="button" id="dt-abrir" style="align-self:flex-start">${svg('subir')}Subir documento</button>
    <form class="subir" id="dt-form" hidden>
      <div class="subir-h"><span class="ico">${svg('subir')}</span><span><b>Subir un documento de ${esc(e.nombre)}</b><span class="small muted">PDF, Word, Excel, JPG o PNG, hasta 4 MB</span></span></div>
      <input class="input" id="dt-archivo" type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" required>
      <div class="grid g3"><label class="field">Tipo<select class="input" id="dt-tipo">${TIPOS_DOC_T.map(t => `<option>${t}</option>`).join('')}</select></label>
      <label class="field" id="dt-mes-l">Mes<input class="input" type="month" id="dt-mes" value="${D.hoy.slice(0, 7)}" max="${D.hoy.slice(0, 7)}"></label>
      <label class="field">Nombre<input class="input" id="dt-nombre" maxlength="90" placeholder="Por ejemplo, Contrato indefinido"></label></div>
      <p class="neg" id="dt-error" hidden></p>
      <button class="btn primary" type="submit">${svg('subir')}Subir documento</button></form>
    ${l.length ? grupos.map(g => `<div><h3 class="grupo">${g}</h3><div class="list">${l.filter(d => GRUPOS_T[d.tipo] === g).sort(orden).map(d => `<div class="doc"><span class="ico">${esc(d.ext.toUpperCase())}</span><span class="who"><b>${esc(d.nombre)}</b><span>${d.periodo ? esc(mesNombre(d.periodo) + ' ' + d.periodo.slice(0, 4)) + ' · ' : ''}subido el ${fLarga(d.subido)} · ${esc(d.por)} · ${pesoArchivo(d.bytes)}</span></span>
      <button class="icon-btn" type="button" data-bajar="${esc(d.id)}" aria-label="Descargar ${esc(d.nombre)}">${svg('bajar')}</button>${esDueno() || d.por === D.usuario.nombre ? `<button class="icon-btn" type="button" data-borrar="${esc(d.id)}" aria-label="Eliminar ${esc(d.nombre)}">${svg('basura')}</button>` : ''}</div>`).join('')}</div></div>`).join('') : vacio('Sin documentos', 'Suba el contrato, las liquidaciones de cada mes y los certificados de cotizaciones.')}`;
  const sugerir = () => { const t = $('#dt-tipo').value, m = $('#dt-mes').value, conMes = ['Liquidación', 'Cotizaciones'].includes(t); $('#dt-mes-l').hidden = !conMes;
    if (!$('#dt-nombre').dataset.tocado) $('#dt-nombre').value = conMes && m ? `${t === 'Liquidación' ? 'Liquidación' : 'Cotizaciones'} ${mesNombre(m).toLowerCase()} ${m.slice(0, 4)}` : t === 'Contrato' ? 'Contrato de trabajo' : ''; };
  $('#dt-abrir').onclick = () => { $('#dt-form').hidden = false; $('#dt-abrir').hidden = true; sugerir(); $('#dt-archivo').focus(); };
  $('#dt-tipo').onchange = sugerir; $('#dt-mes').onchange = sugerir; $('#dt-nombre').oninput = x => { x.target.dataset.tocado = '1'; };
  $('#dt-form').onsubmit = async x => { x.preventDefault(); await subirDocTrabajador(e); };
  $$('[data-bajar]', el).forEach(b => b.onclick = () => { const d = l.find(x => x.id === b.dataset.bajar); if (!d) return; const url = SERVIDOR ? `api/documentos.php?trabajador=${encodeURIComponent(e.id)}&id=${encodeURIComponent(d.id)}&descargar=1` : d.url; if (!url) return aviso('Documento de ejemplo: en la versión real se descarga el archivo.'); const a = document.createElement('a'); a.href = url; a.download = d.nombre + '.' + d.ext; document.body.append(a); a.click(); a.remove(); });
  $$('[data-borrar]', el).forEach(b => b.onclick = () => { const d = l.find(x => x.id === b.dataset.borrar); if (!d) return;
    abrir('Eliminar documento', `<p>¿Eliminar <b>${esc(d.nombre)}</b> de ${esc(e.nombre)}? No se puede recuperar.</p><div class="btns"><button class="btn peligro" type="button" id="b-si">Eliminar</button><button class="btn" type="button" id="b-no">Cancelar</button></div>`, () => {
      $('#b-no').onclick = cerrar;
      $('#b-si').onclick = async () => {
        if (SERVIDOR) { const r = await api('documentos.php', 'DELETE', {trabajador: e.id, id: d.id}); if (!r.ok) return aviso(r.j.error || 'No fue posible eliminar el documento'); await docsTrabajador(e.id, true); }
        else DOCS_T[e.id] = DOCS_T[e.id].filter(x => x.id !== d.id);
        cerrar(); aviso('Documento eliminado.'); ui.tabEmp = 'docs'; fichaEmpleado(e.id);
      };
    }); });
}
async function subirDocTrabajador(e) {
  const f = $('#dt-archivo').files[0], tipo = $('#dt-tipo').value, conMes = ['Liquidación', 'Cotizaciones'].includes(tipo), periodo = conMes ? $('#dt-mes').value : '', nombre = $('#dt-nombre').value.trim(), err = $('#dt-error');
  const malo = t => { err.textContent = t; err.hidden = false; };
  if (!f) return malo('Elija un archivo');
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (!EXT_DOC.includes(ext)) return malo('Solo se aceptan archivos PDF, Word, Excel, JPG o PNG');
  if (f.size > 4 * 1048576) return malo('El archivo supera los 4 MB');
  if (conMes && !periodo) return malo('Elija el mes');
  if (!nombre) return malo('Escriba un nombre para el documento');
  const b = $('#dt-form button[type=submit]'); b.disabled = true; b.textContent = 'Subiendo…';
  try {
    const archivo = await leerArchivo(f);
    if (SERVIDOR) {
      const r = await api('documentos.php', 'POST', {trabajador: e.id, nombre, tipo, periodo, ext, archivo});
      if (!r.ok) { b.disabled = false; b.textContent = 'Subir documento'; return malo(r.j.error || 'No fue posible subir el documento'); }
      await docsTrabajador(e.id, true);
    } else (DOCS_T[e.id] ||= docsTrabajadorEjemplo(e.id)).unshift({id: 'n' + Date.now().toString(36), nombre, tipo, periodo, ext: ext === 'jpeg' ? 'jpg' : ext, bytes: f.size, subido: new Date().toISOString(), por: D.usuario.nombre, url: archivo});
    aviso('Documento subido: ' + nombre); ui.tabEmp = 'docs'; fichaEmpleado(e.id);
  } catch (x) { if (x.message !== 'sesion') { b.disabled = false; b.textContent = 'Subir documento'; malo(x.message || 'No fue posible subir el documento'); } }
}

/* ---------- Dona de gastos por categoría ---------- */
const COLORES_DONA = ['#245641', '#37755C', '#6FA58A', '#B6D73E', '#D9E87F', '#9BB7A8', '#CBD8CF'];
function dona(cats) {
  const total = cats.reduce((a, c) => a + c[1], 0); if (!total) return '';
  const top = cats.slice(0, 6), resto = cats.slice(6).reduce((a, c) => a + c[1], 0);
  const filas = resto ? [...top, ['Otros gastos', resto]] : top;
  const R = 80, r = 52, C = 100; let ang = -Math.PI / 2, s = '';
  filas.forEach(([n, v], i) => {
    const a = v / total * Math.PI * 2, a2 = ang + a, grande = a > Math.PI ? 1 : 0, p = (rad, ra) => `${(C + ra * Math.cos(rad)).toFixed(2)},${(C + ra * Math.sin(rad)).toFixed(2)}`;
    const d = filas.length === 1 ? `M${C},${C - R}A${R},${R} 0 1 1 ${C - 0.01},${C - R}L${C - 0.01},${C - r}A${r},${r} 0 1 0 ${C},${C - r}Z`
      : `M${p(ang, R)}A${R},${R} 0 ${grande} 1 ${p(a2, R)}L${p(a2, r)}A${r},${r} 0 ${grande} 0 ${p(ang, r)}Z`;
    s += `<path d="${d}" fill="${COLORES_DONA[i]}" stroke="#fff" stroke-width="2"><title>${esc(n)}: ${clp(v)} (${Math.round(v / total * 100)}%)</title></path>`;
    ang = a2;
  });
  const mayor = filas[0];
  return `<div class="dona"><svg viewBox="0 0 200 200" role="img" aria-label="Gastos por categoría">${s}<text x="100" y="94" class="d-lbl">Total gastado</text><text x="100" y="116" class="d-val">${clp(total)}</text></svg>
    <ul class="dona-ley">${filas.map(([n, v], i) => `<li><i style="background:${COLORES_DONA[i]}"></i><span>${esc(n)}</span><b class="num">${clp(v)}</b><span class="pct">${Math.round(v / total * 100)}%</span></li>`).join('')}</ul></div>
    <p class="small muted">Donde más se gastó: <b>${esc(mayor[0])}</b>, el ${Math.round(mayor[1] / total * 100)}% de los egresos del período.</p>`;
}

/* ---------- Documentos de clientes ---------- */
const DOCS = {};
const TIPOS_DOC = ['Contrato', 'Orden de compra', 'Factura', 'Anexo', 'Otro'];
const EXT_DOC = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx'];
const pesoArchivo = b => b >= 1048576 ? (b / 1048576).toLocaleString('es-CL', {maximumFractionDigits: 1}) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function documentosEjemplo(id) {
  return [
    {id: id + '-d1', nombre: 'Contrato de prestación de servicios (ejemplo)', tipo: 'Contrato', ext: 'pdf', bytes: 248000, subido: '2026-03-02T10:00:00', por: 'Nelson'},
    {id: id + '-d2', nombre: 'Anexo de tarifas 2026 (ejemplo)', tipo: 'Anexo', ext: 'pdf', bytes: 96000, subido: '2026-03-02T10:05:00', por: 'Nelson'},
    {id: id + '-d3', nombre: 'Orden de compra diciembre (ejemplo)', tipo: 'Orden de compra', ext: 'xlsx', bytes: 31000, subido: '2026-12-01T09:12:00', por: 'Patricia R.'}
  ];
}
async function documentosDe(id, fresco = false) {
  if (DOCS[id] && !fresco) return DOCS[id];
  if (!SERVIDOR) return DOCS[id] ||= documentosEjemplo(id);
  const r = await api('documentos.php?cliente=' + encodeURIComponent(id));
  if (!r.ok) throw new Error(r.j.error || 'error');
  return DOCS[id] = r.j.documentos;
}
function vistaDocumentos(el, c, l) {
  const k = $('#k-docs'); if (k) k.textContent = l.length;
  const tipos = TIPOS_DOC.filter(t => l.some(d => d.tipo === t));
  el.innerHTML = `<button class="btn primary" type="button" id="doc-abrir" style="align-self:flex-start">${svg('subir')}Subir documento</button><form class="subir" id="doc-form" hidden>
      <div class="subir-h"><span class="ico">${svg('subir')}</span><span><b>Subir un documento</b><span class="small muted">PDF, Word, Excel, JPG o PNG, hasta 4 MB</span></span></div>
      <input class="input" id="doc-archivo" type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" required>
      <div class="grid g2"><label class="field">Nombre<input class="input" id="doc-nombre" maxlength="90" placeholder="Por ejemplo, Contrato 2026" required></label>
      <label class="field">Tipo<select class="input" id="doc-tipo">${TIPOS_DOC.map(t => `<option>${t}</option>`).join('')}</select></label></div>
      <p class="neg" id="doc-error" hidden></p>
      <button class="btn primary" type="submit">${svg('subir')}Subir documento</button></form>
    ${l.length ? tipos.map(t => `<div><h3 class="grupo">${t}s</h3><div class="list">${l.filter(d => d.tipo === t).map(d => `<div class="doc"><span class="ico">${esc(d.ext.toUpperCase())}</span><span class="who"><b>${esc(d.nombre)}</b><span>${fLarga(d.subido)} de ${d.subido.slice(0, 4)} · ${esc(d.por)} · ${pesoArchivo(d.bytes)}</span></span>
      <button class="icon-btn" type="button" data-bajar="${esc(d.id)}" aria-label="Descargar ${esc(d.nombre)}">${svg('bajar')}</button>${esDueno() || d.por === D.usuario.nombre ? `<button class="icon-btn" type="button" data-borrar="${esc(d.id)}" aria-label="Eliminar ${esc(d.nombre)}">${svg('basura')}</button>` : ''}</div>`).join('')}</div></div>`).join('').replace(/<h3 class="grupo">(Orden de compra)s</, '<h3 class="grupo">Órdenes de compra<').replace(/<h3 class="grupo">Otros<\/h3>/, '<h3 class="grupo">Otros documentos</h3>') : vacio('Sin documentos', 'Suba el contrato y los documentos importantes de este cliente.')}`;
  $('#doc-abrir').onclick = () => { $('#doc-form').hidden = false; $('#doc-abrir').hidden = true; $('#doc-archivo').focus(); };
  $('#doc-archivo').onchange = e => { const f = e.target.files[0]; if (f && !$('#doc-nombre').value) $('#doc-nombre').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 90); if (f && /contrato/i.test(f.name)) $('#doc-tipo').value = 'Contrato'; };
  $('#doc-form').onsubmit = async e => { e.preventDefault(); await subirDocumento(c); };
  $$('[data-bajar]', el).forEach(b => b.onclick = () => descargarDocumento(c.id, l.find(d => d.id === b.dataset.bajar)));
  $$('[data-borrar]', el).forEach(b => b.onclick = () => borrarDocumento(c, l.find(d => d.id === b.dataset.borrar)));
}
function leerArchivo(f) { return new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error('No fue posible leer el archivo')); r.readAsDataURL(f); }); }
async function subirDocumento(c) {
  const f = $('#doc-archivo').files[0], nombre = $('#doc-nombre').value.trim(), tipo = $('#doc-tipo').value, err = $('#doc-error');
  const malo = t => { err.textContent = t; err.hidden = false; };
  if (!f) return malo('Elija un archivo');
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (!EXT_DOC.includes(ext)) return malo('Solo se aceptan archivos PDF, Word, Excel, JPG o PNG');
  if (f.size > 4 * 1048576) return malo('El archivo supera los 4 MB');
  if (!nombre) return malo('Escriba un nombre para el documento');
  const b = $('#doc-form button[type=submit]'); b.disabled = true; b.textContent = 'Subiendo…';
  try {
    const archivo = await leerArchivo(f);
    if (SERVIDOR) {
      const r = await api('documentos.php', 'POST', {cliente: c.id, nombre, tipo, ext, archivo});
      if (!r.ok) { b.disabled = false; b.textContent = 'Subir documento'; return malo(r.j.error || 'No fue posible subir el documento'); }
      await documentosDe(c.id, true);
    } else {
      (DOCS[c.id] ||= documentosEjemplo(c.id)).unshift({id: 'n' + Date.now().toString(36), nombre, tipo, ext: ext === 'jpeg' ? 'jpg' : ext, bytes: f.size, subido: new Date().toISOString(), por: D.usuario.nombre, url: archivo});
    }
    aviso('Documento subido: ' + nombre); ui.tabCli = 'documentos'; fichaCliente(c.id);
  } catch (x) { if (x.message !== 'sesion') { b.disabled = false; b.textContent = 'Subir documento'; malo(x.message || 'No fue posible subir el documento'); } }
}
function descargarDocumento(cliente, d) {
  if (!d) return;
  const url = SERVIDOR ? `api/documentos.php?cliente=${encodeURIComponent(cliente)}&id=${encodeURIComponent(d.id)}&descargar=1` : d.url;
  if (!url) return aviso('Documento de ejemplo: en la versión real se descarga el archivo.');
  const a = document.createElement('a'); a.href = url; a.download = d.nombre + '.' + d.ext; document.body.append(a); a.click(); a.remove();
}
function borrarDocumento(c, d) {
  if (!d) return;
  abrir('Eliminar documento', `<p>¿Eliminar <b>${esc(d.nombre)}</b> de ${esc(c.nombre)}? No se puede recuperar.</p>
    <div class="btns"><button class="btn peligro" type="button" id="b-si">Eliminar</button><button class="btn" type="button" id="b-no">Cancelar</button></div>`, () => {
    $('#b-no').onclick = cerrar;
    $('#b-si').onclick = async () => {
      if (SERVIDOR) { const r = await api('documentos.php', 'DELETE', {cliente: c.id, id: d.id}); if (!r.ok) return aviso(r.j.error || 'No fue posible eliminar el documento'); await documentosDe(c.id, true); }
      else DOCS[c.id] = DOCS[c.id].filter(x => x.id !== d.id);
      cerrar(); aviso('Documento eliminado.'); ui.tabCli = 'documentos'; fichaCliente(c.id);
    };
  });
}
// Comprobante imprimible de una factura (se guarda como PDF desde el diálogo de impresión).
function descargarFactura(f) {
  const w = open('', '_blank'); if (!w) return aviso('Permita las ventanas emergentes para descargar la factura.');
  const dinero = f.total != null, ej = /ejemplo/i.test(D.aviso || '');
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Factura N° ${f.folio} · ${esc(nombreCliente(f.cliente))}</title>
  <style>body{font:15px/1.5 system-ui,sans-serif;color:#0B1712;max-width:720px;margin:40px auto;padding:0 24px}header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #37755C;padding-bottom:16px}img{height:70px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:20px}td{padding:10px 0;border-bottom:1px solid #E4EAE2}td:last-child{text-align:right;font-weight:700}.t td{font-size:18px;border-bottom:0}.ej{background:#FFF4D6;color:#9A5A00;padding:8px 12px;border-radius:8px;display:inline-block;margin-top:16px}p.n{color:#5F6B64;font-size:13px;margin-top:28px}</style></head><body>
  <header><img src="https://serlimex.cl/wp-content/uploads/2024/03/SERLIMEX-LOGO-PNG-SIN-FONDO.png-optim1.png" alt="Serlimex"><div style="text-align:right"><h1>Factura N° ${f.folio}</h1><div>Emitida el ${fLarga(f.emision)} de ${f.emision.slice(0, 4)}</div></div></header>
  ${ej ? '<span class="ej">Datos de ejemplo</span>' : ''}
  <table><tr><td>Cliente</td><td>${esc(nombreCliente(f.cliente))}</td></tr><tr><td>Detalle</td><td>${esc(f.glosa)}</td></tr><tr><td>Vencimiento</td><td>${fLarga(f.vencimiento)} de ${f.vencimiento.slice(0, 4)}</td></tr><tr><td>Estado</td><td>${esc(estadoFactura(f)[0])}</td></tr>
  ${dinero ? `<tr><td>Monto neto</td><td>${clp(f.neto)}</td></tr><tr><td>IVA</td><td>${clp(f.iva)}</td></tr><tr class="t"><td>Total</td><td>${clp(f.total)}</td></tr>` : ''}</table>
  <p class="n">Comprobante generado por la plataforma de Serlimex. La factura electrónica oficial es la emitida en el SII.</p>
  <script>addEventListener('load',()=>setTimeout(()=>print(),300))<\/script></body></html>`);
  w.document.close();
}
const tablaF29 = F => `<dl class="kv"><div><dt>IVA débito fiscal</dt><dd class="num">${clp(F.iva_debito)}</dd></div><div><dt>IVA crédito fiscal</dt><dd class="num">−${clp(F.iva_credito)}</dd></div><div><dt>IVA a pagar</dt><dd class="num">${clp(F.iva_pagar)}</dd></div><div><dt>Retención de honorarios</dt><dd class="num">${clp(F.retencion_honorarios)}</dd></div><div><dt>Impuesto único</dt><dd class="num">${clp(F.impuesto_unico)}</dd></div><div><dt>PPM</dt><dd class="num">${clp(F.ppm)}</dd></div><div><dt><b>Total a pagar</b></dt><dd class="num total">${clp(F.total)}</dd></div></dl>`;

/* ---------- Asistente ---------- */
// Voz: dictado y lectura con las funciones del propio navegador (sin costo). Si el navegador no las tiene, los botones no aparecen.
const Reconocer = window.SpeechRecognition || window.webkitSpeechRecognition;
const puedeHablar = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
let nSerlimito = 0;
function serlimito(clase = '') {
  const id = 'sl' + (++nSerlimito);
  return `<span class="serlimito ${clase}" role="img" aria-label="${esc(nombreAsistente())}, asistente virtual"><svg viewBox="0 0 64 64" aria-hidden="true">
    <defs><radialGradient id="${id}c" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFF8EC"/><stop offset="1" stop-color="#F5E3C8"/></radialGradient>
      <clipPath id="${id}p"><circle cx="32" cy="21" r="6.2"/></clipPath></defs>
    <path class="sl-brillo" d="M55 33l1.3 3.3L59.6 38l-3.3 1.4L55 43l-1.4-3.6L50 38l3.6-1.7z" fill="#B6D73E"/>
    <ellipse cx="32" cy="60" rx="13" ry="3" fill="#0B1712" opacity=".08"/>
    <path d="M18 58c1-7 7-10 14-10s13 3 14 10z" fill="#37755C"/><path d="M27 49l5 5 5-5" fill="none" stroke="#B6D73E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="32" cy="34" r="17.5" fill="url(#${id}c)" stroke="#E8D3B4" stroke-width="1"/>
    <path d="M14 30c0-11 8-18 18-18s18 7 18 18z" fill="#37755C"/>
    <path d="M32 13Q23 17 20.5 29.5M32 13Q41 17 43.5 29.5" fill="none" stroke="#245641" stroke-width=".9" opacity=".45"/>
    <path d="M14 34.2Q32 40.6 50 34.2" fill="none" stroke="#0B1712" stroke-width="1.6" opacity=".08"/>
    <path d="M13 30Q32 26 51 30Q54 31.5 51.5 33Q32 38 12.5 33Q10 31.5 13 30z" fill="#245641"/>
    <path d="M14.5 30.4Q32 27 49.5 30.4" fill="none" stroke="#4E8A70" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <circle cx="32" cy="12.6" r="2" fill="#B6D73E"/>
    <circle cx="32" cy="21" r="7" fill="#fff"/>
    <image href="https://serlimex.cl/wp-content/uploads/2024/03/SERLIMEX-LOGO-PNG-SIN-FONDO.png-optim1.png" x="25.6" y="15.1" width="12.8" height="11.8" clip-path="url(#${id}p)" preserveAspectRatio="xMidYMid meet"/>
    <g class="sl-ojos"><ellipse class="sl-ojo" cx="25.5" cy="39" rx="2.8" ry="3.4" fill="#0B1712"/><ellipse class="sl-ojo" cx="38.5" cy="39" rx="2.8" ry="3.4" fill="#0B1712"/>
      <g class="sl-pupilas"><circle cx="26.4" cy="37.8" r="1" fill="#fff"/><circle cx="39.4" cy="37.8" r="1" fill="#fff"/></g></g>
    <ellipse cx="20.5" cy="43.5" rx="3" ry="1.8" fill="#F2A7A0" opacity=".65"/><ellipse cx="43.5" cy="43.5" rx="3" ry="1.8" fill="#F2A7A0" opacity=".65"/>
    <path class="sl-sonrisa" d="M27 44.5q5 4.5 10 0" fill="none" stroke="#7A3B2E" stroke-width="2" stroke-linecap="round"/>
    <ellipse class="sl-boca" cx="32" cy="46" rx="3.6" ry="2.8" fill="#7A3B2E"/>
    <g class="sl-puntos"><circle cx="47" cy="22" r="1.6" fill="#37755C"/><circle cx="52" cy="18" r="1.9" fill="#37755C"/><circle cx="57.5" cy="13" r="2.2" fill="#37755C"/></g>
  </svg></span>`;
}
function marcarHablando(i, si) {
  $$('.serlimito.grande, .fila-ia[data-i="' + i + '"] .serlimito').forEach(el => el.classList.toggle('hablando', si));
  const b = $(`[data-oir="${i}"]`); if (b) b.lastChild.textContent = si ? 'Detener' : 'Escuchar';
  leerEnVoz.activo = si ? i : null;
}
function leerEnVoz(t, i = ui.chat.length - 1) {
  if (!puedeHablar) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t.replace(/•/g, '').replace(/\$/g, '').replace(/N° /g, 'número '));
  const voces = speechSynthesis.getVoices(), v = voces.find(x => /^es[-_](CL|419|US|MX)/i.test(x.lang)) || voces.find(x => /^es/i.test(x.lang));
  u.lang = v ? v.lang : 'es-CL'; if (v) u.voice = v; u.rate = 1;
  if (leerEnVoz.activo != null) marcarHablando(leerEnVoz.activo, false);
  u.onstart = () => marcarHablando(i, true);
  u.onend = u.onerror = () => marcarHablando(i, false);
  speechSynthesis.speak(u);
}
function dictar(boton) {
  if (!Reconocer) return aviso('Este navegador no permite dictar. Pruebe con Chrome o Safari actualizados.');
  if (dictar.activo) { dictar.activo.stop(); return; }
  const r = new Reconocer(); r.lang = 'es-CL'; r.interimResults = true; r.maxAlternatives = 1;
  let texto = '';
  r.onresult = e => { texto = [...e.results].map(x => x[0].transcript).join(''); const i = boton?.closest('form')?.querySelector('[data-pregunta]'); if (i) i.value = texto; };
  r.onerror = e => aviso(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Permita el uso del micrófono para dictar la consulta.' : e.error === 'no-speech' ? 'No se escuchó nada. Intente de nuevo.' : 'No fue posible usar el micrófono.');
  r.onend = () => { dictar.activo = null; boton?.classList.remove('grabando'); boton?.setAttribute('aria-pressed', 'false'); const t = texto.trim(); if (t) { ui.voz = true; preguntar(t); } };
  try { r.start(); dictar.activo = r; boton?.classList.add('grabando'); boton?.setAttribute('aria-pressed', 'true'); aviso('Escuchando… hable ahora.'); }
  catch { aviso('No fue posible usar el micrófono.'); }
}
// Conversación con Serlimito: la misma en la sección Asistente y en la ventana flotante de cada sección.
function saludoChat() {
  if (!ui.chat.length) ui.chat.push({de: 'ia', t: `Hola, ${D.usuario.nombre.split(' ')[0]}. Soy ${nombreAsistente()}, el asistente de Serlimex. Pregúnteme lo que necesite, por escrito${Reconocer ? ' o con el micrófono' : ''}.`});
}
const pensando = () => ui.chat.at(-1)?.t === 'Revisando…';
function chatLista() {
  return `<div class="chat">${ui.chat.map((m, i) => `${m.de === 'ia' ? `<div class="fila-ia" data-i="${i}">${serlimito(m.t === 'Revisando…' ? 'pensando' : '')}` : ''}<div class="msg ${m.de}">${m.t === 'Revisando…' ? `${esc(nombreAsistente())} está pensando…` : esc(m.t)}${m.demo ? '<span class="tag">Respuesta de demostración, calculada con los datos de ejemplo</span>' : ''}${m.de === 'ia' && puedeHablar && m.t !== 'Revisando…' ? `<button class="escuchar" type="button" data-oir="${i}">${svg('parlante')}<span>Escuchar</span></button>` : ''}</div>${m.de === 'ia' ? '</div>' : ''}`).join('')}</div>`;
}
const chatForm = () => `<form class="ask" data-ask>${Reconocer ? `<button class="btn mic" type="button" data-mic aria-pressed="false" aria-label="Dictar la consulta">${svg('mic')}</button>` : ''}<input class="input" data-pregunta autocomplete="off" aria-label="Consulta para ${esc(nombreAsistente())}" placeholder="Escriba su consulta"><button class="btn primary" type="submit">Enviar</button></form>`;
function enlazarChat(root) {
  const c = root.querySelector('.chat'); if (c) { c.scrollTop = c.scrollHeight; c.lastElementChild?.scrollIntoView?.({block: 'nearest'}); }
  root.querySelectorAll('[data-oir]').forEach(b => b.onclick = () => { const i = +b.dataset.oir; if (leerEnVoz.activo === i) { speechSynthesis.cancel(); marcarHablando(i, false); } else leerEnVoz(ui.chat[i].t, i); });
  root.querySelectorAll('[data-mic]').forEach(b => b.onclick = e => dictar(e.currentTarget));
  root.querySelectorAll('[data-ask]').forEach(f => f.onsubmit = e => { e.preventDefault(); const i = f.querySelector('[data-pregunta]'), v = i.value.trim(); if (v) { ui.voz = false; preguntar(v); } });
}
function asistente() {
  saludoChat(); cerrarSerlimito();
  render(`
  <div class="sl-head">${serlimito('grande' + (pensando() ? ' pensando' : ''))}<div><p class="eyebrow">Asistente virtual de Serlimex</p><h1>${esc(nombreAsistente())}</h1><p class="muted small"><span class="en-linea"></span>Disponible · datos de la empresa según sus permisos</p></div></div>
  <div class="card">${chatLista()}</div>${chatForm()}`);
  enlazarChat($('#vista'));
}
// Sección en la que está el usuario, para que Serlimito responda con ese contexto.
function seccionActual() {
  const [v, sub] = (location.hash.slice(1) || 'inicio').split('/');
  if (v === 'clientes' && sub) return 'Ficha del cliente ' + nombreCliente(decodeURIComponent(sub));
  if (v === 'perfil') return 'Mi perfil';
  return (vistas().find(x => x[0] === v) || vistas()[0])[1];
}
/* Botón flotante y ventana de Serlimito, disponibles en todas las secciones */
function prepararSerlimito() {
  if (!$('#sl-fab')) {
    document.body.insertAdjacentHTML('beforeend', `<button class="sl-fab" id="sl-fab" type="button" hidden><span class="sl-fab-txt">¿Le ayudo?</span></button>
      <section class="sl-panel" id="sl-panel" role="dialog" aria-modal="false" aria-labelledby="sl-panel-t" hidden><header class="sl-panel-h"><span id="sl-panel-cara"></span><div><b id="sl-panel-t"></b><span class="small muted" id="sl-panel-sub"></span></div><button class="icon-btn" type="button" id="sl-cerrar" aria-label="Cerrar">${'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'}</button></header><div class="sl-panel-b" id="sl-panel-b"></div></section>`);
    $('#sl-fab').onclick = abrirSerlimito;
    $('#sl-cerrar').onclick = cerrarSerlimito;
  }
  const fab = $('#sl-fab'), activo = D && puede('usar_asistente');
  fab.setAttribute('aria-label', 'Preguntarle a ' + nombreAsistente());
  if (!fab.querySelector('.serlimito')) fab.insertAdjacentHTML('afterbegin', serlimito());
  fab.hidden = !activo || location.hash.slice(1) === 'asistente' || !$('#sl-panel').hidden;
  if (!activo) cerrarSerlimito();
}
function pintarSerlimito() {
  const b = $('#sl-panel-b'); if (!b || $('#sl-panel').hidden) return;
  $('#sl-panel-cara').innerHTML = serlimito(pensando() ? 'pensando' : '');
  $('#sl-panel-t').textContent = nombreAsistente();
  $('#sl-panel-sub').textContent = 'Le ayudo con ' + (s => s[0].toLowerCase() + s.slice(1))(seccionActual());
  b.innerHTML = chatLista() + chatForm();
  enlazarChat(b);
}
function abrirSerlimito() {
  saludoChat(); $('#sl-panel').hidden = false; $('#sl-fab').hidden = true; document.body.classList.add('sl-abierto');
  pintarSerlimito(); $('#sl-panel-b [data-pregunta]')?.focus();
}
function cerrarSerlimito() {
  const p = $('#sl-panel'); if (!p || p.hidden) return;
  p.hidden = true; document.body.classList.remove('sl-abierto');
  if (D && puede('usar_asistente') && location.hash.slice(1) !== 'asistente') $('#sl-fab').hidden = false;
}
function refrescarChat() {
  if (location.hash.slice(1) === 'asistente') asistente();
  pintarSerlimito();
}
async function preguntar(p) {
  const seccion = seccionActual();
  ui.chat.push({de: 'yo', t: p}, {de: 'ia', t: 'Revisando…'}); refrescarChat();
  let resp = null, demo = false;
  if (SERVIDOR) {
    try { const r = await api('asistente.php', 'POST', {pregunta: p, seccion, historial: ui.chat.slice(-8, -2)}); resp = r.ok ? r.j.respuesta : (r.j.sin_llave ? null : (r.j.error || null)); } catch {}
  }
  if (!resp) { resp = responderLocal(p); demo = true; }
  ui.chat[ui.chat.length - 1] = {de: 'ia', t: resp, demo};
  refrescarChat();
  if (ui.voz) { ui.voz = false; leerEnVoz(resp, ui.chat.length - 1); }
}
function responderLocal(p) {
  const q = sinTilde(p), NO = 'Esa información está disponible solo para el gerente general.';
  const emp = (D.empleados || []).find(e => q.includes(sinTilde(e.nombre.split(' ')[0])));
  const [vh, sh] = location.hash.slice(1).split('/');
  const cli = (D.clientes || []).find(c => { const n = sinTilde(c.nombre).split(' '); return q.includes(n.slice(-2).join(' ')) || q.includes(n[n.length - 1]); }) || (vh === 'clientes' && sh && !emp ? (D.clientes || []).find(c => c.id === decodeURIComponent(sh)) : null);
  const financiero = /plata|dinero|cuanto|monto|saldo|ingres|egres|gast|margen|deja|gana|costo|cuesta|sueldo|pag|deb|iva|impuesto|f29/.test(q);
  if (emp) {
    if (puede('ver_sueldos') && emp.costo != null) return `${emp.nombre} (${emp.cargo.toLowerCase()}) tiene un costo empresa de ${clp(emp.costo)} mensuales: sueldo bruto de ${clp(emp.bruto)} más ${clp(emp.costo - emp.bruto)} en aportes del empleador. Su remuneración líquida es de ${clp(emp.liquido)}.`;
    return `${emp.nombre} se desempeña como ${emp.cargo.toLowerCase()} y trabaja en ${nombreCliente(emp.cliente)}.${financiero ? ' La información de remuneraciones está disponible solo para el gerente general.' : ''}`;
  }
  if (cli) {
    const fs = (D.facturas || []).filter(f => f.cliente === cli.id).sort((a, b) => b.folio - a.folio), pend = fs.filter(f => f.estado === 'por_cobrar');
    const gente = (D.empleados || []).filter(e => e.cliente === cli.id);
    if (/contacto|telefono|correo|encargad|direccion|donde/.test(q)) { const k = cli.contacto || {}; return `${cli.nombre}${cli.direccion ? ` está en ${cli.direccion}${cli.comuna ? ', ' + cli.comuna : ''}` : cli.comuna ? ` está en ${cli.comuna}` : ''}.${k.nombre ? ` Su contacto directo es ${k.nombre}${k.cargo ? ', ' + k.cargo.toLowerCase() : ''}${k.telefono ? ', teléfono ' + k.telefono : ''}${k.correo ? ', correo ' + k.correo : ''}.` : ' No tiene contacto registrado.'}`; }
    if (puede('ver_dinero')) {
      const neto = Math.round(n0(cli.mensual) / 1.19), costo = puede('ver_sueldos') ? gente.reduce((a, e) => a + n0(e.costo), 0) : 0;
      return `${cli.nombre} factura ${clp(cli.mensual)} mensuales con IVA (${clp(neto)} neto).${costo ? ` El costo del personal asignado es de ${clp(costo)}, por lo que el margen mensual es de aproximadamente ${clp(neto - costo)} antes de insumos y traslados.` : ''} ${pend.length ? `Saldo pendiente de pago: ${clp(sumaTotal(pend))}.` : 'No registra facturas pendientes.'}`;
    }
    if (/trabaj|quien|personal|asign/.test(q) && gente.length) return `En ${cli.nombre} están asignados ${gente.map(e => e.nombre).join(', ')}.`;
    if (puede('ver_facturas') && fs.length) return `A ${cli.nombre} se le han emitido ${fs.length} facturas. La más reciente es la N° ${fs[0].folio}, del ${fLarga(fs[0].emision)}, en estado: ${estadoFactura(fs[0])[0].toLowerCase()}. ${pend.length ? `Registra ${pend.length} factura${pend.length > 1 ? 's' : ''} pendiente${pend.length > 1 ? 's' : ''} de pago.` : 'No registra facturas pendientes.'}${financiero ? ' Los montos están disponibles solo para el gerente general.' : ''}`;
  }
  if (/vencid|atras|pendiente|deb|cobrar/.test(q) && puede('ver_facturas')) {
    const pend = pendientes(), lista = /vencid|atras/.test(q) ? pend.filter(f => atraso(f) > 0) : pend;
    if (!lista.length) return 'No hay facturas vencidas.';
    return (puede('ver_dinero') ? `El saldo por cobrar es de ${clp(sumaTotal(lista))}:\n` : `Hay ${lista.length} factura${lista.length > 1 ? 's' : ''} en esa situación:\n`) + lista.map(f => `• ${nombreCliente(f.cliente)}, factura N° ${f.folio}${f.total != null ? ', ' + clp(f.total) : ''}: ${estadoFactura(f)[0].toLowerCase()}`).join('\n');
  }
  if (/iva|impuesto|f29|sii/.test(q)) return puede('ver_impuestos') ? `El F29 de noviembre suma ${clp(D.f29.total)} y vence el ${fLarga(D.f29.vence)}: ${clp(D.f29.iva_pagar)} de IVA, ${clp(D.f29.retencion_honorarios)} de retención de honorarios y ${clp(D.f29.ppm)} de PPM.` : NO;
  if (/sueldo|previred|cotiza|remunera|costo/.test(q)) return puede('ver_sueldos') ? `En noviembre las remuneraciones líquidas sumaron ${clp(D.remuneraciones.liquidos)} y las cotizaciones previsionales ${clp(D.remuneraciones.previred)}, pagadas en Previred el ${fLarga(D.remuneraciones.previred_pagado)}.` : NO;
  if (/gast|egres|ingres|saldo|banco|cuenta|plata|dinero|resultado|caja/.test(q)) {
    if (!puede('ver_dinero')) return NO;
    const ym = D.hoy.slice(0, 7), r = resumen(ym), ant = resumen(mesAnterior(ym));
    if (/gast|egres/.test(q)) { const me = ant.cats.find(c => c[0] === 'Gastos menores'); return `En noviembre los egresos sumaron ${clp(ant.egr)}. Las principales partidas fueron ${ant.cats.slice(0, 3).map(([c, v]) => `${c.toLowerCase()} (${clp(v)})`).join(', ')}.${me ? ` Los gastos menores alcanzaron ${clp(me[1])} y son el principal foco de ahorro.` : ''}`; }
    if (/saldo|banco|cuenta/.test(q)) return `El saldo disponible en la ${D.empresa.cuenta.toLowerCase()} es de ${clp(D.empresa.saldo)}.`;
    return `En diciembre, a la fecha, los ingresos suman ${clp(r.ing)}. En noviembre los ingresos totales fueron de ${clp(ant.ing)}.`;
  }
  return 'No tengo una respuesta para esa consulta con los datos disponibles. Puede preguntar, por ejemplo, por facturas, clientes, personal o impuestos.';
}

/* ---------- Usuarios y permisos ---------- */
let USUARIOS = [];
async function cargarUsuarios() {
  if (!SERVIDOR) { ROLES = store.get('roles-demo', null) || structuredClone(ROLES_INICIALES); USUARIOS = usuariosDemo(); return; }
  const r = await api('usuarios.php'); USUARIOS = r.ok ? [r.j.dueno, ...r.j.usuarios] : []; ROLES = r.ok ? r.j.roles : [];
}
async function guardarRol(cambio, metodo) {
  if (!SERVIDOR) {
    let l = store.get('roles-demo', null) || structuredClone(ROLES_INICIALES);
    if (metodo === 'POST') { if (l.some(r => r.nombre.toLowerCase() === cambio.nombre.toLowerCase())) return {error: 'Ya existe un rol con ese nombre'}; l.push({...cambio, id: 'r-' + Date.now().toString(36)}); }
    else if (metodo === 'DELETE') { if (usuariosDemo().some(u => u.rol_id === cambio.id)) return {error: 'Hay usuarios con este rol. Asígneles otro rol antes de eliminarlo.'}; l = l.filter(r => r.id !== cambio.id); }
    else { l = l.map(r => r.id === cambio.id ? {...r, ...cambio} : r); const rol = l.find(r => r.id === cambio.id); store.set('usuarios-demo', usuariosDemo().map(u => u.rol_id === rol.id ? {...u, rol: rol.nombre, permisos: rol.permisos} : u)); }
    store.set('roles-demo', l); return {};
  }
  const r = await api('roles.php', metodo, cambio);
  return r.ok ? r.j : {error: r.j.error || 'No fue posible guardar'};
}
async function guardarUsuario(cambio, nuevo = false) {
  if (!SERVIDOR) {
    let l = usuariosDemo();
    const rol = ROLES.find(r => r.id === cambio.rol_id); if (rol) Object.assign(cambio, {rol: rol.nombre, permisos: rol.permisos}); else if ('rol_id' in cambio) cambio.rol_id = null;
    if (nuevo) { if (l.some(u => (u.correo || '') === cambio.correo)) return {error: 'Ese correo ya tiene una cuenta'}; l.push({...cambio, usuario: cambio.correo.split('@')[0], id: 'u-' + Date.now().toString(36), activo: true}); }
    else l = l.map(u => u.id === cambio.id ? {...u, ...cambio} : u);
    store.set('usuarios-demo', l); return {demo: true};
  }
  const r = await api('usuarios.php', nuevo ? 'POST' : 'PATCH', cambio);
  return r.ok ? r.j : {error: r.j.error || 'No fue posible guardar'};
}
// Resultado de una invitación: si el hosting no pudo enviar el correo, el enlace se entrega a mano.
function resultadoInvitacion(u, r) {
  if (r.demo) { cerrar(); aviso('Usuario creado. En la versión real recibe un correo para crear su clave.'); return usuarios(); }
  if (r.correo_enviado) { cerrar(); aviso(`Le enviamos un correo a ${u.correo} para que cree su clave. El enlace vence en 72 horas.`); return usuarios(); }
  abrir(u.nombre, `<p class="note">No fue posible enviar el correo a ${esc(u.correo)}. Copie este enlace y entrégueselo personalmente. Sirve una sola vez y vence en 72 horas.</p>
    <label class="field">Enlace para crear la clave<input class="input" id="inv-enlace" readonly value="${esc(r.enlace)}"></label>
    <div class="btns"><button class="btn primary" type="button" id="inv-copiar">Copiar enlace</button><button class="btn" type="button" id="inv-cerrar">Listo</button></div>`, () => {
    $('#inv-copiar').onclick = async () => { try { await navigator.clipboard.writeText(r.enlace); aviso('Enlace copiado.'); } catch { $('#inv-enlace').select(); } };
    $('#inv-cerrar').onclick = () => { cerrar(); usuarios(); };
  });
}
async function usuarios() {
  render(`<div class="head"><div><h1>Usuarios y permisos</h1><p class="muted">Acceso a la plataforma, roles y permisos de cada usuario</p></div><button class="btn primary" type="button" id="nuevo-u">Nuevo usuario</button></div>
    <div class="card"><div class="list" id="lista-u"><div class="sk" style="height:64px"></div></div></div>
    <div class="card"><div class="card-h"><div><h2>Roles</h2><p class="muted small">Cada rol tiene su conjunto de permisos. Si cambia un rol, cambia para todos los usuarios que lo tienen.</p></div><button class="btn" type="button" id="nuevo-r">Nuevo rol</button></div><div class="list" id="lista-r"></div></div>`);
  $('#nuevo-u').onclick = () => verUsuario(null);
  $('#nuevo-r').onclick = () => verRol(null);
  await cargarUsuarios();
  if (location.hash.slice(1) !== 'usuarios') return;
  $('#lista-u').innerHTML = USUARIOS.map(u => `<button class="row" type="button" data-usr="${esc(u.id)}">${avatar(u)}
    <span class="who"><b>${esc(u.nombre)}</b><span>${esc(u.rol || 'Sin rol')} · ${esc(u.correo || 'usuario ' + u.usuario)}</span></span>
    <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${u.desarrollador ? '<span class="chip info">Desarrollador</span>' : ''}${u.permisos.includes('ver_dinero') ? '<span class="chip ok">Acceso financiero</span>' : '<span class="chip">Sin acceso financiero</span>'}${u.pendiente && u.activo ? '<span class="chip due">Invitación pendiente</span>' : ''}${u.activo ? '' : '<span class="chip late">Desactivado</span>'}</span></button>`).join('')
    + `<p class="small muted" style="margin-top:12px">${SERVIDOR ? 'Cada cambio queda registrado con el usuario que lo realizó y la fecha.' : 'En la demostración, los cambios se guardan solo en este equipo.'}</p>`;
  $('#lista-r').innerHTML = ROLES.map(r => { const n = USUARIOS.filter(u => u.rol_id === r.id).length; return `<button class="row" type="button" data-rol="${esc(r.id)}"><span class="who"><b>${esc(r.nombre)}</b><span>${r.permisos.length} permiso${r.permisos.length === 1 ? '' : 's'} · ${n} usuario${n === 1 ? '' : 's'}</span></span><span class="chip ${r.permisos.includes('ver_dinero') ? 'ok' : ''}">${resumenPermisos(r.permisos)}</span></button>`; }).join('') || vacio('Sin roles', 'Cree el primer rol con el botón Nuevo rol.');
  enlazar($('#lista-u'));
  $$('[data-rol]').forEach(b => b.onclick = () => verRol(b.dataset.rol));
}
function verUsuario(id) {
  const u = id ? USUARIOS.find(x => x.id === id) : null, dueno = u?.id === 'dueno', yo = u?.id === D.usuario.id;
  const dev = !!u?.desarrollador, bloqueadoDev = dev && !esDueno() && !yo;
  const marcados = u ? u.permisos : (ROLES[0]?.permisos || []);
  abrir(u ? u.nombre : 'Nuevo usuario', `
    ${dueno ? '<p class="note">El gerente general tiene todos los permisos y es el único con acceso a la información financiera. Sus datos se cambian en Mi perfil.</p>' : ''}
    ${dev ? '<p class="note">Cuenta de soporte técnico de la agencia que desarrolló la plataforma. Solo el gerente general puede cambiarla o desactivarla.</p>' : ''}
    ${yo && !dueno ? '<p class="note">Esta es su propia cuenta: sus datos se cambian en Mi perfil y sus permisos los cambia otro administrador.</p>' : ''}
    ${u ? `<div class="perfil-mini">${avatar(u, 'ava big')}<div><b>${esc(u.nombre)}</b><span class="muted small">${esc(u.cargo || u.rol || '')}</span></div></div>
      <dl class="kv"><div><dt>Correo</dt><dd>${esc(u.correo || 'Sin correo')}</dd></div>${u.telefono ? `<div><dt>Teléfono</dt><dd>${esc(u.telefono)}</dd></div>` : ''}<div><dt>Usuario</dt><dd>${esc(u.usuario)}</dd></div>${u.pendiente ? '<div><dt>Estado</dt><dd class="warn">Aún no crea su clave</dd></div>' : ''}</dl>
      ${!dueno && !yo && !bloqueadoDev ? `<label class="field">Correo<input class="input" id="u-correo" type="email" value="${esc(u.correo || '')}"></label>` : ''}` : `
      <label class="field">Nombre<input class="input" id="u-nombre" autocomplete="off" placeholder="Por ejemplo, Patricia Rojas"></label>
      <label class="field">Correo<input class="input" id="u-correo" type="email" autocomplete="off" placeholder="patricia@serlimex.cl"></label>
      <p class="small muted">Le enviaremos un correo con un enlace para que cree su propia clave. Con ese mismo correo podrá recuperarla si la olvida.</p>`}
    ${dueno || yo || bloqueadoDev ? `<dl class="kv"><div><dt>Rol</dt><dd>${esc(u.rol || 'Sin rol')}</dd></div></dl>` : `
    <label class="field">Rol<select class="input" id="u-rolsel">${ROLES.map(r => `<option value="${esc(r.id)}" ${(u ? u.rol_id === r.id : r.id === ROLES[0]?.id) ? 'selected' : ''} ${!esDueno() && r.permisos.some(p => SOLO_DUENO.includes(p)) ? 'disabled' : ''}>${esc(r.nombre)}</option>`).join('')}<option value="" ${u && !u.rol_id ? 'selected' : ''}>Personalizado</option></select></label>
    <label class="field" id="u-rolnom-c">Nombre del rol personalizado<input class="input" id="u-rol" value="${esc(u && !u.rol_id ? (u.rol || '') : '')}" placeholder="Por ejemplo, Jefa de turno"></label>`}
    <fieldset class="perms"><legend>Permisos</legend>${Object.entries(PERMISOS).map(([k, t]) => {
      const bloqueado = dueno || yo || bloqueadoDev || (SOLO_DUENO.includes(k) && !esDueno()), [tit, det] = t.split(': ');
      return `<label class="perm"><input type="checkbox" id="p-${k}" value="${k}" ${marcados.includes(k) ? 'checked' : ''} ${bloqueado ? 'disabled' : ''}><span><b>${esc(tit)}</b>${det ? `<span class="muted small">${esc(det[0].toUpperCase() + det.slice(1))}</span>` : ''}${k === 'ver_dinero' ? '<span class="warn small">Recomendado solo para el gerente general</span>' : ''}</span></label>`;
    }).join('')}</fieldset>
    ${u && !dueno && !yo && !bloqueadoDev ? `<label class="perm"><input type="checkbox" id="u-activo" ${u.activo ? 'checked' : ''}><span><b>Acceso habilitado</b><span class="muted small">Desmarque para revocar el acceso sin eliminar el usuario</span></span></label>` : ''}
    <p class="neg" id="u-error" hidden></p>
    ${dueno || yo || bloqueadoDev ? (yo ? '<a class="btn" href="#perfil" id="u-perfil">Ir a Mi perfil</a>' : '') : `<div class="btns"><button class="btn primary" type="button" id="u-guardar">${u ? 'Guardar cambios' : 'Crear e invitar'}</button>${u?.pendiente && u.correo ? '<button class="btn" type="button" id="u-invitar">Reenviar invitación</button>' : ''}<button class="btn" type="button" id="u-cancelar">Cancelar</button></div>`}`, () => {
    $('#u-perfil') && ($('#u-perfil').onclick = cerrar);
    // Con un rol, los permisos son los del rol; con Personalizado, se marcan uno por uno.
    const aplicarRol = () => {
      const sel = $('#u-rolsel'); if (!sel) return;
      const rol = ROLES.find(r => r.id === sel.value);
      $('#u-rolnom-c').hidden = !!rol;
      $$('.perms input').forEach(i => { if (rol) i.checked = rol.permisos.includes(i.value); i.disabled = !!rol || (SOLO_DUENO.includes(i.value) && !esDueno()); });
    };
    $('#u-rolsel') && ($('#u-rolsel').onchange = aplicarRol); aplicarRol();
    if (!$('#u-guardar')) return;
    const err = $('#u-error'), mal = t => { err.textContent = t; err.hidden = false; };
    $('#u-cancelar').onclick = cerrar;
    $('#u-invitar') && ($('#u-invitar').onclick = async () => { const r = await guardarUsuario({id: u.id, invitar: true}).catch(() => ({error: 'Sin conexión con el servidor'})); r.error ? mal(r.error) : resultadoInvitacion(u, r); });
    $('#u-guardar').onclick = async () => {
      const permisos = $$('.perms input:checked').map(i => i.value), correo = ($('#u-correo')?.value || '').trim().toLowerCase();
      const correoOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
      let cambio;
      const rolId = $('#u-rolsel').value, acceso = rolId ? {rol_id: rolId} : {rol_id: null, rol: $('#u-rol').value.trim() || 'Personalizado', permisos};
      if (u) { cambio = {id: u.id, ...acceso, activo: $('#u-activo').checked}; if ($('#u-correo')) { if (!correoOk) return mal('Ingrese un correo válido'); cambio.correo = correo; } }
      else {
        cambio = {nombre: $('#u-nombre').value.trim(), correo, ...acceso};
        if (!cambio.nombre) return mal('Ingrese el nombre');
        if (!correoOk) return mal('Ingrese un correo válido');
      }
      const b = $('#u-guardar'); b.disabled = true; b.textContent = 'Guardando…';
      const r = await guardarUsuario(cambio, !u).catch(() => ({error: 'Sin conexión con el servidor'}));
      if (r.error) { mal(r.error); b.disabled = false; b.textContent = u ? 'Guardar cambios' : 'Crear e invitar'; return; }
      if (!u) return resultadoInvitacion(r.usuario || cambio, r);
      cerrar(); aviso('Cambios guardados. Se aplican desde la próxima pantalla del usuario.'); usuarios();
    };
  });
}
function verRol(id) {
  const r = id ? ROLES.find(x => x.id === id) : null, protegido = r && !esDueno() && r.permisos.some(p => SOLO_DUENO.includes(p));
  const usan = r ? USUARIOS.filter(u => u.rol_id === r.id) : [];
  abrir(r ? r.nombre : 'Nuevo rol', `
    ${protegido ? '<p class="note">Este rol incluye acceso financiero o administración de usuarios. Solo el gerente general puede cambiarlo.</p>' : ''}
    <label class="field">Nombre del rol<input class="input" id="r-nombre" value="${esc(r?.nombre || '')}" placeholder="Por ejemplo, Contadora" ${protegido ? 'disabled' : ''}></label>
    ${r ? `<p class="small muted">${usan.length ? 'Lo tienen: ' + usan.map(u => esc(u.nombre)).join(', ') + '.' : 'Ningún usuario tiene este rol todavía.'}</p>` : ''}
    <fieldset class="perms"><legend>Permisos del rol</legend>${Object.entries(PERMISOS).map(([k, t]) => {
      const [tit, det] = t.split(': '), bloqueado = protegido || (SOLO_DUENO.includes(k) && !esDueno());
      return `<label class="perm"><input type="checkbox" value="${k}" ${r?.permisos.includes(k) ? 'checked' : ''} ${bloqueado ? 'disabled' : ''}><span><b>${esc(tit)}</b>${det ? `<span class="muted small">${esc(det[0].toUpperCase() + det.slice(1))}</span>` : ''}${k === 'ver_dinero' ? '<span class="warn small">Recomendado solo para el gerente general</span>' : ''}</span></label>`;
    }).join('')}</fieldset>
    <p class="neg" id="r-error" hidden></p>
    ${protegido ? '' : `<div class="btns"><button class="btn primary" type="button" id="r-guardar">${r ? 'Guardar rol' : 'Crear rol'}</button>${r ? '<button class="btn" type="button" id="r-borrar">Eliminar rol</button>' : ''}<button class="btn" type="button" id="r-cancelar">Cancelar</button></div>`}`, () => {
    if (protegido) return;
    const mal = t => { $('#r-error').textContent = t; $('#r-error').hidden = false; };
    $('#r-cancelar').onclick = cerrar;
    $('#r-guardar').onclick = async () => {
      const nombre = $('#r-nombre').value.trim(), permisos = $$('.perms input:checked').map(i => i.value);
      if (!nombre) return mal('Ingrese el nombre del rol');
      const x = await guardarRol(r ? {id: r.id, nombre, permisos} : {nombre, permisos}, r ? 'PATCH' : 'POST').catch(() => ({error: 'Sin conexión con el servidor'}));
      if (x.error) return mal(x.error);
      cerrar(); aviso(r ? 'Rol actualizado. Los usuarios con este rol tienen ahora sus nuevos permisos.' : 'Rol creado. Ya puede asignarlo a los usuarios.'); usuarios();
    };
    $('#r-borrar') && ($('#r-borrar').onclick = async () => {
      const x = await guardarRol({id: r.id}, 'DELETE').catch(() => ({error: 'Sin conexión con el servidor'}));
      if (x.error) return mal(x.error);
      cerrar(); aviso('Rol eliminado.'); usuarios();
    });
  });
}
function verCuenta() {
  const u = D.usuario;
  abrir(u.nombre, `<div class="perfil-mini">${avatar(u, 'ava big')}<div><b>${esc(u.nombre)}</b><span class="muted small">${esc(u.cargo || u.rol || '')}</span></div></div>
    <dl class="kv"><div><dt>Rol</dt><dd>${esc(u.rol || 'Sin rol')}</dd></div><div><dt>Correo</dt><dd>${esc(u.correo || 'Sin correo')}</dd></div></dl>
    <div><h3>Permisos</h3><ul class="small" style="margin:8px 0 0;padding-left:20px">${u.permisos.map(p => `<li>${esc(PERMISOS[p].split(':')[0])}</li>`).join('')}</ul></div>
    <div class="btns"><a class="btn" href="#perfil" id="c-perfil">Mi perfil</a>${puede('administrar_usuarios') ? '<a class="btn" href="#usuarios" id="c-usr">Usuarios y permisos</a>' : ''}<button class="btn primary" type="button" id="c-salir">${SERVIDOR ? 'Cerrar sesión' : 'Cambiar de usuario'}</button></div>`, () => {
    $('#c-salir').onclick = salir; $('#c-usr') && ($('#c-usr').onclick = cerrar); $('#c-perfil').onclick = cerrar;
  });
}

/* ---------- Mi perfil ---------- */
async function guardarPerfil(metodo, cuerpo) {
  if (!SERVIDOR) {
    if (metodo === 'POST' && !cuerpo.foto) return {error: 'En la demostración no hay claves. En la versión real se cambia aquí.'};
    const cambio = metodo === 'DELETE' ? {foto: null} : cuerpo;
    store.set('usuarios-demo', usuariosDemo().map(u => u.id === D.usuario.id ? {...u, ...cambio} : u));
    D.usuario = {...D.usuario, ...cambio}; try { sessionStorage.setItem('serlimex.demo', D.usuario.id); } catch {}
    return {usuario: D.usuario};
  }
  const r = await api('perfil.php', metodo, cuerpo);
  if (!r.ok) return {error: r.j.error || 'No fue posible guardar'};
  if (r.j.usuario) D.usuario = r.j.usuario;
  return r.j;
}
// Achica la foto en el equipo antes de subirla: cuadrada, 320 píxeles, JPEG.
function prepararFoto(archivo) {
  return new Promise((ok, mal) => {
    if (!/^image\//.test(archivo.type)) return mal(new Error('Elija una imagen'));
    const img = new Image(), url = URL.createObjectURL(archivo);
    img.onload = () => {
      const t = 320, c = document.createElement('canvas'); c.width = c.height = t;
      const lado = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - lado) / 2, sy = (img.naturalHeight - lado) / 2;
      c.getContext('2d').drawImage(img, sx, sy, lado, lado, 0, 0, t, t);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No fue posible leer la imagen')); };
    img.src = url;
  });
}
function perfil() {
  const u = D.usuario;
  render(`<div class="head"><div><h1>Mi perfil</h1><p class="muted">Sus datos y su clave de acceso</p></div></div>
  <div class="grid g-main">
    <div class="card">
      <div class="perfil-foto">${avatar(u, 'ava xl')}<div class="btns"><label class="btn" for="pf-archivo">${u.foto ? 'Cambiar foto' : 'Agregar foto'}</label><input id="pf-archivo" type="file" accept="image/*" class="sr">${u.foto ? '<button class="btn" type="button" id="pf-quitar">Quitar foto</button>' : ''}</div></div>
      <form id="pf-datos" class="grid">
        <label class="field">Nombre<input class="input" id="pf-nombre" value="${esc(u.nombre)}" autocomplete="name" required></label>
        <label class="field">Correo<input class="input" id="pf-correo" type="email" value="${esc(u.correo || '')}" autocomplete="email" ${u.id === 'dueno' || SERVIDOR ? '' : ''}></label>
        <label class="field">Teléfono<input class="input" id="pf-telefono" type="tel" value="${esc(u.telefono || '')}" autocomplete="tel" placeholder="+56 9 1234 5678"></label>
        <label class="field">Cargo<input class="input" id="pf-cargo" value="${esc(u.cargo || '')}" autocomplete="organization-title" placeholder="Por ejemplo, Supervisora"></label>
        <p class="neg" id="pf-error" hidden></p>
        <div class="btns"><button class="btn primary" type="submit">Guardar datos</button></div>
      </form>
    </div>
    <div class="card">
      <h2>Cambiar clave</h2>
      ${SERVIDOR ? `<form id="pf-clave" class="grid">
        <label class="field">Clave actual<input class="input" id="pf-actual" type="password" autocomplete="current-password" required></label>
        <label class="field">Clave nueva<input class="input" id="pf-nueva" type="password" autocomplete="new-password" minlength="10" required></label>
        <label class="field">Repita la clave nueva<input class="input" id="pf-nueva2" type="password" autocomplete="new-password" minlength="10" required></label>
        <p class="small muted">Mínimo 10 caracteres. Si olvida su clave, puede recuperarla con su correo desde la pantalla de ingreso.</p>
        <p class="neg" id="pf-cerror" hidden></p>
        <div class="btns"><button class="btn primary" type="submit">Cambiar clave</button></div></form>` : '<p class="note">En la demostración no hay claves. En la versión real cada persona cambia aquí su clave y la recupera con su correo.</p>'}
    </div>
  </div>`);
  const mal = (id, t) => { const e = $(id); e.textContent = t; e.hidden = !t; };
  $('#pf-archivo').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const foto = await prepararFoto(f); const r = await guardarPerfil('POST', {foto}); if (r.error) return aviso(r.error); menu(); perfil(); aviso('Foto actualizada.'); }
    catch (x) { aviso(x.message || 'No fue posible subir la foto'); }
  };
  $('#pf-quitar') && ($('#pf-quitar').onclick = async () => { const r = await guardarPerfil('DELETE'); if (r.error) return aviso(r.error); menu(); perfil(); aviso('Foto quitada.'); });
  $('#pf-datos').onsubmit = async e => {
    e.preventDefault();
    const datos = {nombre: $('#pf-nombre').value.trim(), correo: $('#pf-correo').value.trim().toLowerCase(), telefono: $('#pf-telefono').value.trim(), cargo: $('#pf-cargo').value.trim()};
    if (!datos.nombre) return mal('#pf-error', 'Ingrese su nombre');
    if (datos.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) return mal('#pf-error', 'Ingrese un correo válido');
    if (!datos.correo) delete datos.correo;
    const r = await guardarPerfil('PATCH', datos).catch(() => ({error: 'Sin conexión con el servidor'}));
    if (r.error) return mal('#pf-error', r.error);
    mal('#pf-error', ''); menu(); aviso('Datos guardados.');
  };
  $('#pf-clave') && ($('#pf-clave').onsubmit = async e => {
    e.preventDefault();
    const r = await guardarPerfil('POST', {actual: $('#pf-actual').value, nueva: $('#pf-nueva').value, nueva2: $('#pf-nueva2').value}).catch(() => ({error: 'Sin conexión con el servidor'}));
    if (r.error) return mal('#pf-cerror', r.error);
    e.target.reset(); mal('#pf-cerror', ''); aviso('Clave cambiada. Úsela la próxima vez que ingrese.');
  });
}

/* ---------- Panel de detalle ---------- */
let ultimoFoco = null;
function abrir(titulo, html, alAbrir) {
  ultimoFoco = document.activeElement;
  $('#panel-t').textContent = titulo; $('#panel-b').innerHTML = html;
  $('#panel').hidden = false; $('#veil').hidden = false; document.body.style.overflow = 'hidden';
  $('#panel-x').focus(); enlazar($('#panel-b')); alAbrir?.();
}
function cerrar() { if ($('#panel').hidden) return; $('#panel').hidden = true; $('#veil').hidden = true; document.body.style.overflow = ''; ultimoFoco?.focus?.(); }
$('#panel-x').onclick = cerrar; $('#veil').onclick = cerrar;
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('#panel').hidden) cerrar(); else cerrarSerlimito(); });
function aviso(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => el.hidden = true, 4500); }

async function decidir(a, decision, motivo = '') {
  if (SERVIDOR) {
    const r = await api('aprobar.php', 'POST', {tipo: a.tipo, ref: String(a.ref ?? ''), decision, motivo});
    if (!r.ok) { aviso(r.j.error || 'No fue posible registrar la decisión'); return false; }
    await recargar();
  } else {
    const dec = decisionesDemo(); dec[a.tipo + ':' + (a.ref ?? '')] = {decision, motivo, por: D.usuario.nombre, cuando: D.hoy}; store.set('decisiones', dec);
    reconstruir();
  }
  menu(); ruta(); cerrar(); return true;
}
function botonesDecision(a) {
  const ok = a.tipo === 'cobro' ? 'Aprobar y enviar recordatorio' : a.tipo === 'factura' ? 'Aprobar y emitir' : 'Aprobar';
  if (a.tipo === 'cobro') return `<div class="btns"><button class="btn primary" type="button" id="d-ok">${ok}</button><button class="btn" type="button" id="d-ahora">Ahora no</button></div>`;
  return `<div class="btns"><button class="btn primary" type="button" id="d-ok">${ok}</button><button class="btn" type="button" id="d-no">Rechazar</button></div>
    <div id="d-motivo" hidden class="field"><label for="d-texto">Motivo del rechazo</label><input class="input" id="d-texto" placeholder="Por ejemplo, el detalle no corresponde"><button class="btn" type="button" id="d-confirmar" style="margin-top:8px">Confirmar rechazo</button></div>`;
}
function enlazarDecision(a) {
  if (!$('#d-ok')) return;
  $('#d-ok').onclick = async () => { if (await decidir(a, 'aprobar')) aviso(a.tipo === 'factura' ? 'Factura aprobada y emitida (simulado). El correo al cliente quedó listo para enviar.' : a.tipo === 'cobro' ? 'Recordatorio aprobado. En el prototipo no se envía; en la versión real sale desde el correo de Serlimex.' : 'Aprobado por ' + D.usuario.nombre + '.'); };
  if ($('#d-ahora')) { $('#d-ahora').onclick = async () => { if (await decidir({tipo: 'posponer', ref: a.ref}, 'posponer')) aviso('Aviso pospuesto. Volverá a aparecer mañana.'); }; return; }
  $('#d-no').onclick = () => { $('#d-motivo').hidden = false; $('#d-texto').focus(); };
  $('#d-confirmar').onclick = async () => { if (await decidir(a, 'rechazar', $('#d-texto').value)) aviso('Rechazo registrado con su nombre y el motivo.'); };
}

function verMovimiento(id) {
  const m = D.movimientos.find(x => x.id === id); if (!m) return;
  const cats = [...new Set(D.movimientos.map(x => x.categoria))].sort();
  if (m.manual) {
    abrir(m.monto > 0 ? 'Ingreso manual' : 'Egreso manual', `
      <div><p class="muted">${esc(m.contraparte)}</p><p class="num" style="font-size:36px;font-weight:700">${clpS(m.monto)}</p><span class="chip manual">Registro manual</span></div>
      <dl class="kv"><div><dt>Fecha</dt><dd>${fLarga(m.fecha)} de ${m.fecha.slice(0, 4)}</dd></div><div><dt>Categoría</dt><dd>${esc(m.categoria)}</dd></div>${m.detalle ? `<div><dt>Nota</dt><dd>${esc(m.detalle)}</dd></div>` : ''}<div><dt>Registrado por</dt><dd>${esc(m.por || '')}</dd></div>${m.editado_por ? `<div><dt>Editado por</dt><dd>${esc(m.editado_por)}</dd></div>` : ''}</dl>
      ${m.adjunto ? `<button class="btn" type="button" id="mv-bajar">${svg('bajar')}Descargar respaldo</button>` : ''}
      <div class="btns"><button class="btn" type="button" id="mv-editar">Editar</button><button class="btn peligro" type="button" id="mv-borrar">Eliminar</button></div>`, () => {
      $('#mv-editar').onclick = () => formMovimiento(m);
      $('#mv-bajar') && ($('#mv-bajar').onclick = () => { const url = SERVIDOR ? 'api/movimientos.php?id=' + encodeURIComponent(m.id) + '&adjunto=1' : ADJ_DEMO[m.id]; if (!url) return aviso('En la demostración el respaldo no se guarda entre visitas.'); const a = document.createElement('a'); a.href = url; a.download = 'respaldo-' + m.fecha + '.' + m.adjunto.ext; document.body.append(a); a.click(); a.remove(); });
      $('#mv-borrar').onclick = () => abrir('Eliminar movimiento', `<p>¿Eliminar el ${m.monto > 0 ? 'ingreso' : 'egreso'} de <b>${esc(m.contraparte)}</b> por <b>${clp(Math.abs(m.monto))}</b> del ${fLarga(m.fecha)}?</p><div class="btns"><button class="btn peligro" type="button" id="b-si">Eliminar</button><button class="btn" type="button" id="b-no">Cancelar</button></div>`, () => {
        $('#b-no').onclick = cerrar;
        $('#b-si').onclick = async () => {
          if (SERVIDOR) { const r = await api('movimientos.php', 'DELETE', {id: m.id}); if (!r.ok) return aviso(r.j.error || 'No fue posible eliminar'); await recargar(); }
          else { store.set('manuales', store.get('manuales', []).filter(x => x.id !== m.id)); reconstruir(); }
          cerrar(); menu(); ruta(); aviso('Movimiento eliminado.');
        };
      });
    });
    return;
  }
  abrir(m.monto > 0 ? 'Ingreso' : 'Egreso', `
    <div><p class="muted">${esc(m.contraparte)}</p><p class="num" style="font-size:36px;font-weight:700">${clpS(m.monto)}</p></div>
    <dl class="kv"><div><dt>Fecha</dt><dd>${fLarga(m.fecha)}</dd></div><div><dt>Cuenta</dt><dd>${esc(D.empresa.cuenta)}</dd></div>${m.detalle ? `<div><dt>Glosa</dt><dd>${esc(m.detalle)}</dd></div>` : ''}${m.factura ? `<div><dt>Factura asociada</dt><dd><button class="btn" type="button" data-fac="${m.factura}">Ver factura N° ${m.factura}</button></dd></div>` : ''}</dl>
    <label class="field">Categoría<select class="input" id="m-cat">${cats.map(c => `<option ${c === m.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <p class="small muted">La categoría se asigna automáticamente. Si la corrige, el sistema la aplica en los próximos movimientos similares.</p>`, () => {
    $('#m-cat').onchange = e => { m.categoria = e.target.value; catCambios[m.id] = m.categoria; store.set('categorias', catCambios); aviso('Categoría actualizada: ' + m.categoria); if (location.hash.slice(1) === 'flujo') flujo(); };
  });
}
function borradorCobro(f) {
  return `Para: Administración de ${nombreCliente(f.cliente)}\nAsunto: Factura N° ${f.folio} pendiente de pago\n\nEstimados:\n\nJunto con saludar, les escribimos respecto de la factura N° ${f.folio}, emitida el ${fLarga(f.emision)}${f.total != null ? ` por un total de ${clp(f.total)}` : ''}, cuyo vencimiento fue el ${fLarga(f.vencimiento)}. Agradeceremos confirmar la fecha de pago.\n\nSi el pago ya fue realizado, por favor omitan este mensaje.\n\nSaludos cordiales,\n${D.usuario.nombre.split(' ')[0]}\nSerlimex`;
}
function verFactura(folio) {
  const f = (D.facturas || []).find(x => x.folio === folio); if (!f) return;
  const [t, c] = estadoFactura(f), dinero = f.total != null;
  const pendiente = f.estado === 'por_cobrar' && atraso(f) > 0 && !f.recordatorio && puede('aprobar_facturas') ? {tipo: 'cobro', ref: f.folio} : null;
  abrir('Factura N° ' + f.folio, `
    <div><p class="muted">${esc(nombreCliente(f.cliente))}</p>${dinero ? `<p class="num" style="font-size:36px;font-weight:700">${clp(f.total)}</p>` : `<p style="font-size:26px;font-weight:700">${esc(f.glosa)}</p>`}<span class="chip ${c}">${esc(t)}</span></div>
    <dl class="kv">${dinero ? `<div><dt>Glosa</dt><dd>${esc(f.glosa)}</dd></div>` : ''}<div><dt>Fecha de emisión</dt><dd>${fLarga(f.emision)}</dd></div><div><dt>Fecha de vencimiento</dt><dd>${fLarga(f.vencimiento)}</dd></div>${dinero ? `<div><dt>Monto neto</dt><dd class="num">${clp(f.neto)}</dd></div><div><dt>IVA</dt><dd class="num">${clp(f.iva)}</dd></div><div><dt><b>Total</b></dt><dd class="num total">${clp(f.total)}</dd></div>` : ''}</dl>
    ${dinero ? '' : restringido('El monto de la factura')}
    <div><h3>Historial</h3><div class="timeline" style="margin-top:10px"><div><i class="on"></i><span>Emitida y aceptada por el SII el ${fLarga(f.emision)}</span></div>${f.correo === 'listo' ? '<div><i></i><span>Correo al cliente listo para enviar</span></div>' : '<div><i class="on"></i><span>Enviada al cliente por correo electrónico</span></div>'}${f.estado === 'pagada' ? `<div><i class="on"></i><span>Pagada el ${fLarga(f.pagada_el)}, conciliada con la cartola bancaria</span></div>` : '<div><i></i><span>Pendiente de pago</span></div>'}</div></div>
    ${f.recordatorio ? `<p class="note">Recordatorio de pago enviado el ${fLarga(f.recordatorio.fecha)} por ${esc(f.recordatorio.por)}.</p>` : ''}${f.correo === 'listo' ? `<p class="note">Factura aprobada por ${esc(f.aprobada_por)}. El correo con el PDF y el XML quedó listo para enviarse al cliente.</p>` : ''}
    ${pendiente ? `<div><h3>Recordatorio de pago</h3><p class="small muted" style="margin:6px 0 10px">Preparado por el asistente. Revíselo antes de aprobar su envío.</p><div class="draft">${esc(borradorCobro(f))}</div></div>${botonesDecision(pendiente)}` : ''}
    <div class="btns"><button class="btn" type="button" id="f-bajar">${svg('bajar')}Descargar</button><button class="btn" type="button" data-cli="${esc(f.cliente)}">Ver ficha del cliente</button></div>`, () => { $('#f-bajar').onclick = () => descargarFactura(f); pendiente && enlazarDecision(pendiente); });
}
function verF29() {
  const F = D.f29, a = (D.aprobar || []).find(x => x.tipo === 'f29');
  abrir('F29 de noviembre', `
    <div><p class="muted">Declaración mensual y pago simultáneo de impuestos</p><p class="num" style="font-size:36px;font-weight:700">${clp(F.total)}</p><span class="chip due">Vence el ${fLarga(F.vence)}</span></div>
    ${tablaF29(F)}<p class="note">La declaración y el pago se realizan en el SII, por el gerente general o la contadora. La plataforma avisa antes del vencimiento y muestra el origen de cada cifra.</p>
    ${a ? '<button class="btn" type="button" id="f29-ok">Marcar como revisado</button>' : ''}`, () => {
    if (a) $('#f29-ok').onclick = async () => { if (await decidir(a, 'revisado')) aviso('F29 marcado como revisado.'); };
  });
}
function verAprobacion(i) {
  const a = porAprobar()[i]; if (!a) return;
  if (a.tipo === 'f29') return verF29();
  const b = (D.borradores || []).find(x => x.id === a.ref); if (!b) return;
  const dinero = b.total != null, r = (D.recurrentes || []).find(x => x.id === b.recurrente);
  abrir('Borrador de factura', `
    <div><p class="muted">${esc(nombreCliente(b.cliente))}</p>${dinero ? `<p class="num" style="font-size:36px;font-weight:700">${clp(b.total)}</p>` : ''}<span class="chip due">Pendiente de aprobación</span></div>
    <dl class="kv"><div><dt>Glosa</dt><dd>${esc(b.glosa)}</dd></div><div><dt>Fecha de emisión</dt><dd>${fLarga(b.fecha)}</dd></div><div><dt>Recurrencia</dt><dd>Día ${r ? r.dia : ''} de cada mes</dd></div>${dinero ? `<div><dt>Monto neto</dt><dd class="num">${clp(b.neto)}</dd></div><div><dt>IVA</dt><dd class="num">${clp(b.iva)}</dd></div><div><dt><b>Total</b></dt><dd class="num total">${clp(b.total)}</dd></div>` : ''}</dl>
    ${dinero ? '' : restringido('El monto')}
    <div class="timeline"><div><i class="on"></i><span>Borrador generado automáticamente el ${fLarga(b.fecha)}</span></div><div><i></i><span>Aprobación</span></div><div><i></i><span>Emisión en el SII (folio asignado)</span></div><div><i></i><span>Envío del PDF y XML al correo del cliente</span></div></div>
    ${botonesDecision(a)}`, () => enlazarDecision(a));
}
function verRecurrente(id) {
  const r = id ? D.recurrentes.find(x => x.id === id) : null, edita = puede('ver_dinero');
  if (!edita) return r && abrir('Factura recurrente', `<dl class="kv"><div><dt>Cliente</dt><dd>${esc(nombreCliente(r.cliente))}</dd></div><div><dt>Glosa</dt><dd>${esc(r.glosa)}</dd></div><div><dt>Emisión</dt><dd>Día ${r.dia} de cada mes</dd></div><div><dt>Estado</dt><dd>${r.activo ? 'Activa' : 'Pausada'}</dd></div></dl>${restringido('El monto y la configuración')}`);
  const libres = D.clientes.filter(c => !D.recurrentes.some(x => x.cliente === c.id));
  abrir(r ? 'Factura recurrente' : 'Nueva factura recurrente', `
    ${r ? `<dl class="kv"><div><dt>Cliente</dt><dd>${esc(nombreCliente(r.cliente))}</dd></div></dl>` : `<label class="field">Cliente<select class="input" id="r-cliente">${libres.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('')}</select></label>`}
    <label class="field">Glosa<input class="input" id="r-glosa" value="${esc(r ? r.glosa : 'Servicio de aseo')}"></label>
    <div class="grid g2"><label class="field">Día de emisión<input class="input" id="r-dia" type="number" min="1" max="28" inputmode="numeric" value="${r ? r.dia : 15}"></label>
    <label class="field">Monto total con IVA<input class="input" id="r-total" inputmode="numeric" value="${r ? r.total.toLocaleString('es-CL') : ''}" placeholder="$0"></label></div>
    ${r ? `<label class="perm"><input type="checkbox" id="r-activo" ${r.activo ? 'checked' : ''}><span><b>Activa</b><span class="muted small">Desmarque para pausar la generación mensual</span></span></label>` : ''}
    <p class="neg" id="r-error" hidden></p>
    <div class="btns"><button class="btn primary" type="button" id="r-guardar">${r ? 'Guardar cambios' : 'Crear factura recurrente'}</button><button class="btn" type="button" id="r-cancelar">Cancelar</button></div>`, () => {
    $('#r-cancelar').onclick = cerrar;
    $('#r-guardar').onclick = async () => {
      const dia = +$('#r-dia').value, total = +$('#r-total').value.replace(/\D/g, ''), glosa = $('#r-glosa').value.trim(), err = $('#r-error');
      const malo = !(dia >= 1 && dia <= 28) ? 'El día de emisión debe estar entre 1 y 28' : total < 1000 ? 'Ingrese un monto total válido' : !glosa ? 'Ingrese la glosa' : '';
      if (malo) { err.textContent = malo; err.hidden = false; return; }
      const cambio = r ? {id: r.id, dia, total, glosa, activo: $('#r-activo').checked} : {cliente: $('#r-cliente').value, dia, total, glosa};
      if (SERVIDOR) {
        const x = await api('recurrentes.php', r ? 'PATCH' : 'POST', cambio);
        if (!x.ok) { err.textContent = x.j.error || 'No fue posible guardar'; err.hidden = false; return; }
        await recargar();
      } else {
        let l = store.get('recurrentes', null) || structuredClone(RAW.recurrentes);
        l = r ? l.map(x => x.id === r.id ? {...x, ...cambio} : x) : [...l, {...cambio, id: 'r-' + Date.now().toString(36), activo: true}];
        store.set('recurrentes', l); reconstruir();
      }
      cerrar(); menu(); ruta(); aviso(r ? 'Factura recurrente actualizada.' : 'Factura recurrente creada. El primer borrador se generará en la próxima fecha de emisión.');
    };
  });
}

cargar();
}
