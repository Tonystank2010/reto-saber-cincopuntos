/* v63: invariantes del juego — sintaxis de los bloques de script del HTML
   canónico y comprobaciones básicas de despliegue. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const RAIZ = path.join(__dirname, '..');
let fallos = 0;
const check = (nombre, ok) => { console.log((ok ? '\u2713' : '\u2717') + ' ' + nombre); if (!ok) fallos++; };

const html = fs.readFileSync(path.join(RAIZ, 'public/juego/Reto-Saber.html'), 'utf8');
const bloques = html.match(/<script>[\s\S]*?<\/script>/g) || [];
check('el juego tiene 40 bloques de script (33 + modulo push v68 + registro v100 + aviso de banco caido 4-dic + bocetos v101 + examen unico v102 + herramientas v102 + aviso de señal lenta v136)', bloques.length === 40);
bloques.forEach((b, i) => {
  try { new vm.Script(b.replace(/^<script>/, '').replace(/<\/script>$/, ''), { filename: 'b' + i }); }
  catch (e) { fallos++; console.log('\u2717 bloque ' + i + ': ' + e.message); }
});
console.log('\u2713 ' + bloques.length + ' bloques compilables');

const copia = fs.readFileSync(path.join(RAIZ, 'demo-html/Reto-Saber.html'), 'utf8');
const desktop = fs.readFileSync(path.join(RAIZ, 'desktop/app/Reto-Saber.html'), 'utf8');
const { portable: aPortable } = require('./../tools/juego-portable.cjs');
const juegoPortable = aPortable(html);
check('demo-html sincronizado con el juego (rutas por entorno)', copia === juegoPortable);
check('desktop sincronizado con el juego (rutas por entorno)', desktop === juegoPortable);

// v68: el banco externo debe existir y estar sincronizado en las 3 copias
const banco = fs.readFileSync(path.join(RAIZ, 'public/juego/banco-rs68.js'), 'utf8');
check('banco externo con BANK y GENPRO', banco.includes('const BANK=[') && banco.includes('const GENPRO=['));
check('banco sincronizado en demo-html', banco === fs.readFileSync(path.join(RAIZ, 'demo-html/banco-rs68.js'), 'utf8'));
check('banco sincronizado en desktop', banco === fs.readFileSync(path.join(RAIZ, 'desktop/app/banco-rs68.js'), 'utf8'));
// T5: el catalogo del banco dice la verdad (tres examenes disponibles, 5 areas por examen, sin duplicados)
// y el parche del juego solo agrega areas si faltan.
{ const CATb = new Function(banco + ';return CAT')();
  const porEx = {}; CATb.areas.forEach(a => { porEx[a.examen] = (porEx[a.examen] || 0) + 1 });
  const ids = CATb.areas.map(a => a.examen + '|' + a.id);
  check('T5: CAT del banco con los tres examenes disponibles y 5 areas cada uno, sin duplicados',
    CATb.examenes.length === 3 && CATb.examenes.every(e => e.disponible === true && !/no incluido/.test(e.nota)) &&
    ['Saber 11', 'Saber Pro', 'Saber TyT'].every(e => porEx[e] === 5) && new Set(ids).size === ids.length);
  check('T5: el juego solo agrega areas de Pro/TyT si faltan', html.includes("if(!CAT.areas.some(a=>a.examen===e&&a.id===g[0]))CAT.areas.push")); }
check('el juego carga el banco externo exactamente una vez antes del codigo', 
  html.includes('<script src="banco-rs68.js"></script>') && 
  (html.match(/<script src="banco-rs68.js"><\/script>/g)||[]).length === 1 &&
  (copia.match(/<script src="banco-rs68.js"><\/script>/g)||[]).length === 1 &&
  (desktop.match(/<script src="banco-rs68.js"><\/script>/g)||[]).length === 1);
check('la descarga v25 re-inlinea el banco', (html.match(/<script>[\s\S]*?<\/script>/g) || []).some(b => b.includes('banco-rs68.js') && b.includes('re-inlinea') === false && b.includes("replace(tag")));

const sw = fs.readFileSync(path.join(RAIZ, 'public/sw.js'), 'utf8');
const m = sw.match(/V\s*=\s*'(rscp-v\d+)'/);
check('sw.js tiene CACHE_NAME versionado (' + (m ? m[1] : '?') + ')', !!m);

const vj = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
const g = (vj.headers || []).find(h => h.source === '/(.*)');
const claves = ((g && g.headers) || []).map(h => h.key);
check('vercel.json: cabeceras de seguridad globales',
  ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options', 'Permissions-Policy'].every(k => claves.includes(k)));

check('v73: panel de estadisticas del profesor (tarjeta, metricas y tareas vistas)',
  html.includes('ESTADISTICAS DEL GRADO PARA EL PROFESOR') && html.includes('estadProfeInyectar') &&
  html.includes('tarv') && html.includes('data-rs73eg') &&
  html.includes('u.tarv') && html.includes("RS27.subir"));

const existe = r => fs.existsSync(path.join(RAIZ, r));
const legal = ['public/legal/terminos.html','public/legal/privacidad.html','public/legal/cookies.html'].map(existe);
check('v72: documentos legales publicados (terminos, privacidad, cookies) con Ley 1581',
  legal.every(Boolean) &&
  fs.readFileSync(path.join(RAIZ, 'public/legal/privacidad.html'), 'utf8').includes('1581') &&
  html.includes('/legal/privacidad.html') && html.includes('Acepto los') &&
  sw.includes("'legal/terminos.html'") && sw.includes("'legal/cookies.html'"));
check('4-dic: registro claro v100 (ayudas en vivo, sugerencia de correo, clave 8+letra+numero, confirmacion de correo, reenvio y contrasena olvidada)',
  html.includes('window.RS100=') && html.includes('emailRedirectTo:urlJuego()') && html.includes("resend({type:'signup'") &&
  html.includes('resetPasswordForEmail(v,{redirectTo:urlJuego()})') && html.includes("ev==='PASSWORD_RECOVERY'") &&
  fs.existsSync(path.join(RAIZ, 'tests/e2e/registro.spec.js')));
{
  const ter = fs.readFileSync(path.join(RAIZ, 'public/legal/terminos.html'), 'utf8');
  check('4-dic: terminos v2 (Empresa 5., 18 secciones, sin aval Icfes) y pagina Quienes somos enlazada y en cache',
    ter.includes('Versión 2') && ter.includes('Empresa 5.') && ter.includes('18. Aceptación') &&
    ter.includes('no es una entidad oficial ni cuenta con aval') && ter.includes('1581') &&
    existe('public/legal/quienes-somos.html') && sw.includes("'legal/quienes-somos.html'") &&
    fs.readFileSync(path.join(RAIZ, 'public/landing.html'), 'utf8').includes('legal/quienes-somos.html'));
}

check('v75 retirada en v98: sin tarjeta de caja de herramientas ni enlaces al Icfes',
  !html.includes('Caja de herramientas') && !html.includes('demoplexi.icfes.gov.co') && !html.includes('caja-de-herramientas'));

check('v76: simulacro oficial por bloques (cronometro por prueba, guardado y reanudable)',
  html.includes('data-rs76sm') && html.includes('simbInyectar') &&
  html.includes('retosaber.simb') && html.includes('blk76') &&
  html.includes('qConOrden') && html.includes("A.sx=function()") &&
  html.includes('data-a="simb"') && html.includes('data-a="simbx"'));

check('v77: mapa de retos estilo circuito y camino tipo seccion con banner verde y EMPEZAR',
  html.includes('rs77mapa') && html.includes('rs77hub') && html.includes('rs77red') &&
  html.includes('Mapa de retos') && html.includes('rs77ban') && html.includes('rs77emp') &&
  html.includes('rs77lg') && html.includes('data-rs77lg') &&
  !html.includes('rs55area') && !html.includes('rs67hd') && !html.includes('rs67ht'));

check('v78: plan al final de la leccion y tienda ampliada y corregida',
  html.includes('const camino=u=>camino0(u);') && html.includes('${banner(u)}') && html.includes('rs89lado') &&
  html.includes("L.kind==='les'?plan(u):''") &&
  html.includes('own=ll?!!it[ll]:false') && !html.includes('own=ll?!it[ll]') &&
  html.includes("'a:13'") && html.includes("'a:14'") &&
  html.includes('Gema del saber') && html.includes('Llave maestra') &&
  html.includes('Violeta pastel') && html.includes('Carmesi real'));

const schema = fs.readFileSync(path.join(RAIZ, 'supabase/schema.sql'), 'utf8');
check('schema.sql: cupo, RLS, derecho al olvido, tareas, auditoria, guardian de puntos y push',
  schema.includes('rs_cupo_usuarios') && schema.includes('progreso_delete_propio') &&
  schema.includes('public.tareas') && schema.includes('public.auditoria') && schema.includes('rs_guardia_puntos') &&
  schema.includes('public.push_suscripciones') && schema.includes('public.duelos') &&
  schema.includes('pg_cron') && schema.includes('rs_push_racha'));
check('v78: el registro nunca auto-promueve roles (siempre estudiante)',
  !schema.includes("raw_user_meta_data->>'rol'") && schema.includes("    'estudiante',"));

check('v79: plan en la app (tarjeta Mi plan, herramientas de desarrollo y tienda por plan)',
  html.includes("window.RS79=window.RS79||{rol:'',plan:'basico'}") &&
  html.includes('data-rs79pl') && html.includes('planHtml') && html.includes('planInyectar') &&
  html.includes('data-rs79dev') && html.includes('Herramientas de desarrollo') && html.includes('rs79banco') &&
  html.includes('Incluido en tu plan') && html.includes('esDev79') && html.includes('esDevMail'));

check('v79: planes en la base de datos (columna plan y guardia del plan desarrollador)',
  schema.includes("plan in ('basico','educativo','pro','premium','desarrollador')") &&
  schema.includes('rs_mi_plan') && schema.includes('rs_tope_desarrollador') &&
  schema.includes("new.plan is distinct from old.plan"));

check('v81: control de grupos del desarrollador (expulsar y reincorporar con auditoria) y migracion de admin',
  html.includes('rs81grupo') && html.includes('rs81stats') && html.includes('Expulsar grupo') &&
  html.includes('Reincorporar grupo') && html.includes('rs81grado') &&
  html.includes('__rs81aud') &&
  !schema.includes("('admin','desarrollador')") &&
  schema.includes("update public.perfiles set rol = 'estudiante' where rol = 'admin';"));

check('v79.1: el guardian de perfiles deja administrar a postgres y service_role sin JWT',
  schema.includes("current_user in ('postgres', 'service_role', 'supabase_admin')") &&
  schema.includes("if auth.uid() is null then") &&
  schema.includes("raise exception 'Solo usuarios autenticados pueden modificar perfiles.'"));

check('v80: sistema de diseno (alfas de acento por paleta, radios, tipografia, foco accesible y FIN unico)',
  html.includes('--acA1:rgba(29,78,216,.14)') && html.includes('--acA1:rgba(96,165,250,.14)') &&
  html.includes("st.setProperty('--acA1',hexA(ac,.14))") &&
  html.includes("'--shA','--acA1','--acA2','--acA3'") &&
  html.includes('--rP:999px') && html.includes('--f1:11px') && html.includes('--f6:26px') &&
  html.includes('focus-visible') && html.includes('prefers-reduced-motion:reduce') &&
  !html.includes('rgba(29,78,216,.28)') && !html.includes('rgba(29,78,216,.10)') &&
  schema.split('FIN. Verificacion rapida').length === 2);

check('v80.1: radar hexagonal estilo FIFA en estadisticas del profesor',
  html.includes('function radarHex') && html.includes('function radarCardsHtml') &&
  html.includes('rs80grid') && html.includes('rs80hx') && html.includes('rs80data') &&
  html.includes('Ver tabla detallada') &&
  html.includes('fill="var(--acA2)" stroke="var(--ac)"') &&
  html.includes("aria-label=\"Radar de aciertos por área\""));

check('v82: radar en Dominio de practica, tarjeta de marcadas sin duplicado y desarrollador solo por plan del servidor (sin correo en el juego)',
  html.includes('radar:radarHex') && html.includes('RS63UI.radar') &&
  html.split('marcCard(u)').length === 2 && !html.includes('data-v20') &&
  !html.includes('RS79DEVMAIL') && !/@gmail\.com/i.test(html) && html.includes('esDev79') &&
  html.includes('esDevMail') && html.includes('RS79.email') &&
  html.includes("function esDev79(){try{return !!miSesion()&&plan79()==='desarrollador'}") &&
  html.includes("function esDevMail(){try{return !!miSesion()&&sup59.plan==='desarrollador'}") &&
  html.includes('if(esDev79()){') && html.includes('if(esDevMail())'));

check('v83: planes en lugar de roles (basico/educativo/pro/premium/desarrollador) y supervision solo profesor o correo autorizado',
  !html.includes('Nivel de acceso') && (html.match(/'premium_plus'/g) || []).length === 1 && (html.match(/'gratis'/g) || []).length === 1 &&
  !html.includes("'admin'") &&
  html.includes("{rol:'',plan:'basico'}") &&
  html.includes("plan79()==='desarrollador'") && html.includes("sup59.plan==='desarrollador'") &&
  html.includes("sup59.rol!=='profesor'&&!esDevMail()") && html.includes("ts.rol!=='profesor'&&!esDev79()") &&
  html.includes("p==='premium'||p==='desarrollador'") &&
  schema.includes("plan in ('basico','educativo','pro','premium','desarrollador')") &&
  schema.includes("rol in ('estudiante','profesor')") &&
  schema.includes("public.rs_mi_plan() = 'desarrollador'") === false &&
  !/@gmail\.com/i.test(schema) &&
  schema.includes("rs_correo_autorizado") &&
  !schema.includes('if not public.rs_baneado(auth.uid())') &&
  schema.includes("if public.rs_baneado(auth.uid())") &&
  schema.includes("coalesce((select plan from public.perfiles where id = auth.uid()), '') <> 'desarrollador'") &&
  schema.includes("update public.perfiles set plan = 'basico' where plan = 'gratis' or plan is null or plan = '';") &&
  schema.includes("update public.perfiles set plan = 'premium' where plan = 'premium_plus';"));

check('v83.2: el estado de plan y correo se limpia al salir de la nube, al entrar y al cambiar de cuenta local',
  html.includes('function limpiarSup') && html.includes('__rs79sal') &&
  html.includes('__rs79in') && html.includes('__rs79out') &&
  html.includes('if(!miSesion()){limpiarSup()') &&
  html.includes('DB.cur!==em0') &&
  html.includes("if(DB.cur!==em0){ts.rol='';ts.grado='';return null}"));

const migracion83 = fs.readFileSync(path.join(RAIZ, 'supabase/migraciones/v83-seccion-19.sql'), 'utf8');
check('v83.3: respaldo cliente para planes viejos (gratis/premium_plus) mientras la migracion no se ejecute, con migracion lista para copiar',
  html.includes('function normalizarPlan79') &&
  html.includes("if(p==='gratis'||p==='')return'basico'") &&
  html.includes("if(p==='premium_plus')return'premium'") &&
  html.includes('sup59.plan=normalizarPlan79(r.data.plan)') &&
  html.includes("if(sup59.rol!=='estudiante'&&sup59.rol!=='profesor')sup59.rol='estudiante'") &&
  html.includes('return normalizarPlan79((window.RS79&&window.RS79.plan)') &&
  html.includes("if(!miSesion())return'basico'") &&
  html.includes('function esDevMail(){try{return !!miSesion()&&sup59.plan===\'desarrollador\'') &&
  migracion83.includes("check (plan in ('basico','educativo','pro','premium','desarrollador'))") &&
  migracion83.includes("check (rol in ('estudiante','profesor'))") &&
  migracion83.includes("update public.perfiles set plan = 'basico' where plan = 'gratis' or plan is null or plan = '';") &&
  migracion83.includes("update public.perfiles set plan = 'premium' where plan = 'premium_plus';"));

const migracion84 = fs.readFileSync(path.join(RAIZ, 'supabase/migraciones/v84-puntos-servidor.sql'), 'utf8');
const migracion86 = fs.readFileSync(path.join(RAIZ, 'supabase/migrations/20261130137000_puntos_servidor.sql'), 'utf8').replace(/\r\n/g, '\n');
const migracionLiga = fs.readFileSync(path.join(RAIZ, 'supabase/migrations/20261130136000_liga_publica.sql'), 'utf8').replace(/\r\n/g, '\n');
const ligasSql = fs.readFileSync(path.join(RAIZ, 'supabase/ligas.sql'), 'utf8').replace(/\r\n/g, '\n');
const migracionLigaFuncion = fs.readFileSync(path.join(RAIZ, 'supabase/migrations/20261204100000_liga_funcion.sql'), 'utf8').replace(/\r\n/g, '\n');
check('v86: puntos via rpc rs_registrar_puntos (M6): idempotencia por returning, delta 1..500, sin total propuesto por el cliente',
  migracion86.includes('on conflict (op) do nothing\n  returning op into nueva') &&
  migracion86.includes("p_delta < 1 or p_delta > 500") &&
  migracion86.includes('1000000') &&
  migracion86.includes('enable row level security') &&
  migracion86.includes('for select to authenticated using ((select auth.uid()) = usuario)') &&
  migracion86.includes('revoke all on function public.rs_registrar_puntos') &&
  html.includes("rpc('rs_registrar_puntos'") &&
  html.includes('function xpAdd(u,n){u.xp+=n;u.wxp+=n;RSXP.add(n)}') &&
  html.includes('RSXP.uidFn=function(){return uid}') &&
  html.includes('RSXP.vaciar(sb)') &&
  !html.includes('puntos:(usu&&usu.xp|0)||0'));

check('v86.1: cola de puntos sin carreras (issue #89 punto 2): un solo envio en curso y la operacion confirmada se elimina por su id, no a ciegas',
  html.includes('window.RSXP={q:[],uidFn:null,ocupado:false') &&
  html.includes('vaciar(c){if(this.ocupado)return') &&
  html.includes('this.ocupado=true;') &&
  html.includes("this.q=this.q.filter(x=>x.op!==op.op)") &&
  !/\bq\.shift\(\)/.test(html) &&
  !html.includes('q.shift();this.guardar'));

check('liga_publica: privacidad del nombre (revision de supervision): usa el nombre elegido del jsonb, nunca pf.nombre que viene del correo',
  migracionLiga.includes("coalesce(nullif(left(trim(j.usuario->>'name'), 40), ''), 'Estudiante') as nombre") &&
  ligasSql.includes("coalesce(nullif(left(trim(j.usuario->>'name'), 40), ''), 'Estudiante') as nombre") &&
  !migracionLiga.includes('pf.nombre') &&
  !ligasSql.includes('pf.nombre') &&
  migracionLiga.includes("split_part(au.email, '@', 1) = l.nombre") &&
  migracionLiga.includes('coalesce(pf.baneado, false) = false') &&
  ligasSql.includes('coalesce(pf.baneado, false) = false'));

check('M9: liga por rpc rs_liga sin vista SECURITY DEFINER: lectura protegida en privado, envoltorio invoker solo para authenticated, orden antes del tope y el juego ya no lee liga_publica',
  [migracionLigaFuncion, ligasSql].every(t =>
    t.includes('create or replace function privado.rs_liga_datos()') &&
    t.includes('create or replace function public.rs_liga()') &&
    t.includes('security invoker') &&
    t.includes('order by wk desc, wxp desc\n  limit 500;') &&
    /coalesce\(nullif\(left\(trim\(j\.usuario->>'name'\), 40\), ''\), 'Estudiante'\)\s+as nombre/.test(t) &&
    t.includes('coalesce(pf.baneado, false) = false') &&
    t.includes('grant execute on function public.rs_liga() to authenticated') &&
    !t.includes('pf.nombre')) &&
  !ligasSql.includes('create view public.liga_publica') &&
  migracionLigaFuncion.includes('drop view public.liga_publica') &&
  html.includes("sb.rpc('rs_liga')") &&
  !html.includes("from('liga_publica')"));

const modLigasDemo = fs.readFileSync(path.join(RAIZ, 'demo-html/modulos/v41-ligas.js'), 'utf8');
check('3-dic: la liga muestra el XP semanal real de las cuentas de la nube (sin escalar por el dia) y no repite una cuenta local que ya llega de la nube; el modulo de la demo lee rpc rs_liga; cache rscp-v67 o posterior',
  [html, modLigasDemo].every(t =>
    t.includes('xp:Math.max(0,r.wxp|0),rs:1') &&
    !t.includes('xp:Math.round(r.wxp*Math.max(0,fr)),rs:1') &&
    t.includes('return x.me||!enNube[x.n]')) &&
  modLigasDemo.includes("sb.rpc('rs_liga')") &&
  !modLigasDemo.includes("from('liga_publica')") &&
  Number((sw.match(/rscp-v(\d+)/) || [])[1]) >= 67);

const manifestPwa = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public/manifest.json'), 'utf8'));
const landingPwa = fs.readFileSync(path.join(RAIZ, 'public/index.html'), 'utf8');
check('3-dic: accesos directos del icono (leccion de hoy, repaso y liga) abren el juego (no la portada), numero sobre el icono con los repasos pendientes, insignias bloqueadas legibles y gris de la portada con contraste AA; cache rscp-v72 o posterior',
  JSON.stringify((manifestPwa.shortcuts || []).map(s => s.url)) === JSON.stringify(['./juego/Reto-Saber.html?ir=leccion', './juego/Reto-Saber.html?ir=repaso', './juego/Reto-Saber.html?ir=liga']) &&
  html.includes("else if(IR==='liga')A.tab('liga');else if(IR==='leccion')irLeccion();") &&
  html.includes("function insignia(){try{if(!('setAppBadge' in navigator))return;") && html.includes('navigator.clearAppBadge()') && html.includes(';insignia()}') &&
  !html.includes("'':'opacity:.5'}") && html.includes('.chip.rsbq{') &&
  landingPwa.includes('.sub{color:#465274}') && !landingPwa.includes('#64748b') &&
  fs.existsSync(path.join(RAIZ, 'docs/ACCESIBILIDAD.md')) && fs.existsSync(path.join(RAIZ, 'tests/e2e/accesibilidad.spec.js')) &&
  Number((sw.match(/rscp-v(\d+)/) || [])[1]) >= 72);

check('banco curado por examen: Saber 11 solo usa las suyas; Saber Pro y Saber TyT usan las de su examen mas las de Saber Pro (areas compartidas), asi las curadas de TyT si aparecen',
  html.includes("BANK.filter(q=>q.examen===S.exam||q.examen==='Saber Pro')") &&
  html.includes("BANK.filter(q=>q.examen==='Saber 11')") &&
  !html.includes("BANK.filter(q=>q.area===a&&q.examen==='Saber Pro')"));

check('v86.2: la cola de puntos solo quita la operacion si el servidor la confirmo o la rechazo definitivamente (supabase-js resuelve con {error}, no rechaza)',
  html.includes('Promise.resolve(c.rpc(\'rs_registrar_puntos\'') &&
  html.includes('.then(r=>{const e=r&&r.error;') &&
  html.includes('if(!e){cerrar(true);this.vaciar(c);return}') &&
  html.includes("definitivo(e){return!!e&&e.code==='P0001'") &&
  html.includes('.find(x=>x.u===uid)') &&
  !html.includes('.then(()=>{this.ocupado=false;this.cargar();this.q=this.q.filter'));

check('v91: camino de lecciones como lista vertical de tarjetas (sin zigzag), pestana/area recordadas al refrescar y banner de etapas con el color de los botones',
  html.includes('const pathHtml=`<div class="path rs91p">') &&
  html.includes('class="rs91m"') && html.includes('.path.rs91p .cnx{') &&
  !html.includes('const xDe=') &&
  html.includes("var CL='retosaber.ui'") && html.includes("window.addEventListener('pagehide',guardar)") &&
  html.includes(".rs77ban{background:var(--grad);color:#fff") &&
  html.includes("const S={view:'auth',at:'in',tab:'camino',exam:'Saber 11',area:null,"));

check('v92: cuentos en espanol en Lectura Critica y en ingles en Ingles (titulo, texto, preguntas, narracion y progreso por idioma)',
  html.includes('var RAW_ES=[') && (html.match(/\{t:"[^"]+",Q:\[\{e:/g) || []).length === 15 &&
  html.includes("o.qes=es.Q.map(") && html.includes("l:p[2]==='es'?'es':'en'") &&
  html.includes("const qq=R.l==='es'?(o&&o.qes):(o&&o.q)") &&
  html.includes("const ck=L.l==='es'?'cufes':'cuf'") &&
  html.includes("const lc92=S.area==='Lectura Crítica',in92=S.area==='Inglés'") &&
  html.includes('data-v="${ce}|${ci}|${lg}"') && html.includes("A.cul=v=>"));

const landing93 = fs.readFileSync(path.join(RAIZ, 'public/landing.html'), 'utf8');
const man93 = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public/manifest.json'), 'utf8'));
const e2e93 = fs.readFileSync(path.join(RAIZ, 'tools/servidor-e2e.cjs'), 'utf8');
check('v93: landing solo en computador y sin sesion, app instalada abre el juego, simulacro del Icfes solo en computador, tareas sin columna area y pruebas E2E sin nube de produccion',
  landing93.includes("location.replace('juego/Reto-Saber.html'") && landing93.includes("localStorage.getItem('retosaber.v3')") &&
  man93.start_url === './juego/Reto-Saber.html' &&
  html.includes('function esPC92()') && html.includes('simb:pc92(simb)') && html.includes("sim:()=>{if(!esPC92()){avisoPC92();return}") &&
  html.includes('class="card rs93sim rs93mov"') && html.includes('<div class="rs93nav">') &&
  !html.includes("select('id,titulo,detalle,area,") &&
  e2e93.includes("window.RS_NUBE={url:'',clave:''};"));

check('v94: botones en cuadros redondeados (estilo al final del body) y tarjeta de la nube en Perfil > Ajustes, no encima de la barra superior',
  html.includes('<style id="rs94btn">') && html.lastIndexOf('<style id="rs94btn">') > html.lastIndexOf('</script>') &&
  html.includes('#app button:not(.dot):not(.rs59tg),#app .chip{border-radius:12px!important}') &&
  html.includes("if((sv.ptab||'prog')!=='ajus')return;") && !html.includes("main.insertAdjacentHTML('afterbegin',html());"));

// v95: sin emojis. Los iconos del juego se escriben como marcas \u27E6nombre\u27E7 que el modulo
// de iconos dibuja como SVG; solo se permiten simbolos tipograficos (estrellas, check, cruz, flechas).
const SIN_EMOJI_PERMITIDOS = '\u2605\u2606\u2713\u2715\u2717\u25B8\u25BE';
const emojisEn = (txt) => (txt.match(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF\u25A0-\u25FF\u203C\u2049\u2139]/gu) || []).filter(c => !SIN_EMOJI_PERMITIDOS.includes(c));
const archivosSinEmoji = ['public/juego/Reto-Saber.html', 'public/landing.html', 'README.md', 'marketing/textos-redes.txt', 'docs/planeacion/PLAN-ACCION-AGENTES.md'];
const conEmoji = archivosSinEmoji.filter(f => emojisEn(fs.readFileSync(path.join(RAIZ, f), 'utf8')).length);
check('v95: sin emojis en el juego, la landing y los documentos principales' + (conEmoji.length ? ' (con emojis: ' + conEmoji.join(', ') + ')' : ''),
  conEmoji.length === 0 && html.includes("const nom=m[1]||MAP[llave(m[0])];") && html.includes('\\p{Extended_Pictographic}'));

check('v84: puntuacion server-side atomica e idempotente como migracion revisable (no aplicada), con RLS de operaciones',
  migracion84.includes('create table if not exists public.rs_ops_puntos') &&
  migracion84.includes('enable row level security') &&
  migracion84.includes('rs_registrar_puntos(p_op uuid, p_delta integer)') &&
  migracion84.includes('security definer') &&
  migracion84.includes('p_delta > 500') &&
  migracion84.includes('1000000') &&
  migracion84.includes('on conflict (op) do nothing') &&
  migracion84.includes('revoke all on function public.rs_registrar_puntos') &&
  migracion84.includes('PROPUESTA REVISABLE'));

check('v85: la sesion de nube queda atada a la cuenta local (prueba de identidad por correo antes de cargar el plan)',
  html.includes("out:()=>{try{window.RS27&&RS27.salir&&RS27.salir()}catch(e){}DB.cur=null") &&
  html.includes('ub.nube=uid;save()') &&
  html.includes('if(!ub||!emp||ema!==emp)') &&
  html.includes('c.auth.getUser().then(function(g){') &&
  html.indexOf('c.auth.getUser().then') < html.indexOf("from('perfiles').select('rol,grado,baneado,plan,email')"));


check('v74: autoborrado completo en la nube (push y duelos) y purga automatica programada',
  html.includes("c.from('push_suscripciones').delete().eq('usuario',se.user.id)") &&
  html.includes("c.from('duelos').delete().or('anfitrion.eq.'+se.user.id+',rival.eq.'+se.user.id)") &&
  schema.includes('rs_purgar') && schema.includes("estado = 'fin'") &&
  schema.includes("interval '30 days'") && schema.includes("interval '180 days'") &&
  schema.includes("'rs-purga'"));

const funcion = fs.readFileSync(path.join(RAIZ, 'supabase/functions/enviar-push/index.ts'), 'utf8');
check('edge function de push con VAPID, CORS, filtro de rol y limpieza de caducadas',
  funcion.includes('web-push') && funcion.includes('VAPID_PRIVADA') && funcion.includes('push_suscripciones') &&
  funcion.includes("'racha'") && funcion.includes("'tarea'") && funcion.includes('auth.getUser') &&
  funcion.includes("req.method === 'OPTIONS'") && funcion.includes('Access-Control-Allow-Origin') &&
  funcion.includes(".eq('rol', 'estudiante')"));

// M9: sin EXECUTE publico en rs_mi_plan y rs_tope_desarrollador (linter de seguridad)
const migracionRevoke = fs.readFileSync(path.join(RAIZ, 'supabase/migrations/20261130142000_revoke_execute_funciones.sql'), 'utf8').replace(/\r\n/g, '\n');
check('M9: revoke de EXECUTE publico (linter): anon sin rs_mi_plan ni rs_tope_desarrollador, authenticated conserva rs_mi_plan, con verificacion has_function_privilege',
  migracionRevoke.includes('revoke execute on function public.rs_tope_desarrollador() from public, anon, authenticated;') &&
  migracionRevoke.includes('revoke execute on function public.rs_mi_plan() from public, anon;') &&
  migracionRevoke.includes("has_function_privilege('authenticated', 'public.rs_mi_plan()', 'execute')") &&
  migracionRevoke.includes("raise exception 'VERIFICACION") &&
  schema.includes('revoke execute on function public.rs_mi_plan() from public, anon;'));

// v96: la tarjeta de la nube se actualiza cuando la sesion termina de restaurarse
check('v96: tarjeta de la nube se refresca al llegar la sesion',
  html.includes("var _uid28=null;") && html.includes("c.parentNode.replaceChild(n,c);"));

// v97: sin preguntas copiadas del Icfes; la tarjeta de Repaso practica el banco original
const bancoOriginal = fs.readFileSync(path.join(RAIZ, 'public/juego/banco-original.js'), 'utf8');
check('v97: banco original 5puntos en lugar del material oficial (sin «Clave oficial del Icfes» ni módulo v56)',
  !html.includes('Clave oficial del Icfes') && !html.includes('window.RS56') && !html.includes('v56: material oficial') &&
  html.includes("window.RS97={cargar:cargar") && html.includes("sc.src='banco-original.js'") &&
  bancoOriginal.startsWith('/* Reto 5aber v97') && (bancoOriginal.match(/"id":"(S11|TYT|PRO)-/g) || []).length === 1210 &&
  !/icfes/i.test(bancoOriginal.replace(/^\/\*[\s\S]*?\*\//, '')));

// Plan del 3 de diciembre (Mistral): el plan de desarrollo del cliente se confirma con rpc rs_mi_plan; sin correo en el cliente; cache subida
const swjs = fs.readFileSync(path.join(RAIZ, 'public/sw.js'), 'utf8').replace(/\r\n/g, '\n');
check('3-dic: gate de desarrollo por plan del servidor confirmado con rpc rs_mi_plan, sin correo autorizado en el cliente y cache rscp-v58 o posterior',
  html.includes("c.rpc('rs_mi_plan')") && html.includes("try{if(DB.cur!==em0){limpiarSup();return}}catch(e){}") &&
  !html.includes('RS79DEVMAIL') && !/chechoospinata/i.test(html) && !/@gmail\.com/i.test(html) &&
  Number((swjs.match(/const V = 'rscp-v(\d+)'/) || [])[1]) >= 58);

// M3 (5-dic): avisos cuando el progreso se puede perder (guardado bloqueado y recarga a mitad de lección)
check('M3: save avisa si no puede guardar y el juego advierte al recargar a mitad de una lección',
  html.includes("new CustomEvent('rs-guardado',{detail:{ok:!mem}})") && html.includes("'rs-sin-guardar','alert'") &&
  html.includes("retosaber.leccionViva") && html.includes("'rs-leccion-perdida','status'") && html.includes('window.RSM3='));

if (fallos) { console.log('FALLOS: ' + fallos); process.exit(1); }
console.log('v63-bloques OK');
