// v98: reglas de los recordatorios push (supabase/functions/enviar-push/reglas.js).
// Verifica que los avisos no hostiguen: maximo uno por franja, nada si ya estudio hoy,
// "Solo racha" respetado y avisos cada vez mas espaciados para quien no entra.
'use strict';
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'supabase/functions/enviar-push/reglas.js'), 'utf8');
const R = new Function(src.replace(/^export /gm, '') + '\nreturn { FRANJAS, reglasFranja, mensaje, endpointPermitido, avisosLiga };')();
let fallos = 0;
const ok = (n, c) => { console.log((c ? '✓ ' : '✗ ') + n); if (!c) fallos++; };
const P = o => Object.assign({ uid: 'u-1', streak: 0, last: 0, pr: 0, pf: 'normal' }, o);
const H = 20425; // un dia cualquiera (dias UTC desde 1970)

ok('A10: acepta solo los servicios de push conocidos',
  ['https://fcm.googleapis.com/fcm/send/a', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/Q', 'https://wns2-par02p.notify.windows.com/w/?token=a'].every(R.endpointPermitido) &&
  !['http://fcm.googleapis.com/x', 'https://atacante.example.com/x', 'https://fcm.googleapis.com.atacante.example/x', 'https://notify.windows.com.atacante.example/x', 'https://169.254.169.254/x', null, 'https://fcm.googleapis.com/' + 'a'.repeat(3000)].some(R.endpointPermitido));
ok('cinco franjas al dia', R.FRANJAS.join() === 'manana,media,almuerzo,tarde,racha');
ok('los avisos extra solo llegan a quien estudio hace 1 o 2 dias', ['media', 'almuerzo'].every(f => R.reglasFranja(f, P({ last: H - 2 }), H) && !R.reglasFranja(f, P({ last: H - 3 }), H) && !R.reglasFranja(f, P({ last: 0 }), H)));
ok('"Solo racha" deja unicamente racha', R.FRANJAS.filter(f => R.reglasFranja(f, P({ last: H - 1, streak: 3, pf: 'pocas' }), H)).join() === 'racha');
ok('cada franja tiene textos y el de racha lleva los dias', R.FRANJAS.every(f => R.mensaje(f, P({ streak: 4 }), H).every(t => t.length > 5)) && /4/.test(R.mensaje('racha', P({ streak: 4 }), H).join(' ')));
ok('nadie recibe avisos si ya estudio hoy', R.FRANJAS.every(f => !R.reglasFranja(f, P({ last: H, streak: 5 }), H)));
ok('activo ayer: recibe manana y tarde', R.reglasFranja('manana', P({ last: H - 1 }), H) && R.reglasFranja('tarde', P({ last: H - 1 }), H));
ok('racha en peligro solo con racha, ayer activo y sin protector',
  R.reglasFranja('racha', P({ last: H - 1, streak: 2 }), H) &&
  !R.reglasFranja('racha', P({ last: H - 1, streak: 2, pr: 1 }), H) &&
  !R.reglasFranja('racha', P({ last: H - 1, streak: 0 }), H) &&
  !R.reglasFranja('racha', P({ last: H - 3, streak: 2 }), H));
ok('preferencia "Solo racha" bloquea manana y tarde',
  !R.reglasFranja('manana', P({ last: H - 1, pf: 'pocas' }), H) && !R.reglasFranja('tarde', P({ last: H - 1, pf: 'pocas' }), H) &&
  R.reglasFranja('racha', P({ last: H - 1, streak: 1, pf: 'pocas' }), H));
ok('la tarde es solo para quien estudio hace 1 o 2 dias', !R.reglasFranja('tarde', P({ last: H - 3 }), H));
const enDias = (d, n) => { let c = 0; for (let h = H; h < H + n; h++) if (R.reglasFranja('manana', P({ last: h - d }), h)) c++; return c; };
ok('inactivo 3 a 6 dias: manana cada 2 dias', enDias(4, 28) === 14);
ok('inactivo 7 a 13 dias: manana una vez por semana', enDias(10, 28) === 4);
ok('inactivo 14 a 30 dias: cada dos semanas', enDias(20, 28) === 2);
ok('inactivo mas de 30 dias o sin actividad: ninguno', enDias(31, 60) === 0 && !R.reglasFranja('manana', P({ last: 0 }), H));
let max = 0;
for (let h = H; h < H + 60; h++) { const n = R.FRANJAS.filter(f => R.reglasFranja(f, P({ last: h - 1, streak: 9 }), h)).length; max = Math.max(max, n); }
ok('nunca mas de 5 avisos al dia', max <= 5);
const m = R.mensaje('racha', P({ streak: 7 }), H);
ok('el mensaje de racha incluye los dias y no tiene marcas sin reemplazar', /7/.test(m[0] + m[1]) && !/\{n\}/.test(m.join(' ')));
ok('los mensajes rotan entre dias', new Set([0, 1, 2, 3, 4].map(i => R.mensaje('manana', P({}), H + i)[0])).size >= 3);
ok('los textos no usan emojis', !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src));


// Avisos especiales de liga (fin de semana)
const mk = ws => ws.map((w, i) => ({ uid: 'u' + (i + 1), wxp: w, pf: 'normal' }));
const L11 = mk([900, 700, 500, 420, 400, 380, 300, 260, 200, 150, 100]);
const av = R.avisosLiga(L11, R.ALCANCE_LIGA);
const tipo = u => (av.find(a => a.uid === u) || {}).tipo;
ok('liga: abajo con alcance recibe sube/riesgo', tipo('u9') === 'sube' && tipo('u10') === 'sube' && tipo('u11') === 'riesgo');
ok('liga: ultimo puesto seguro defiende', tipo('u8') === 'defiende');
ok('liga: puesto 3 defiende el ascenso y 4-6 pueden alcanzarlo', tipo('u3') === 'defiendeAscenso' && ['u4', 'u5', 'u6'].every(u => tipo(u) === 'asciende'));
ok('liga: un solo aviso por persona', new Set(av.map(a => a.uid)).size === av.length);
ok('liga: liga chica no genera avisos', R.avisosLiga(mk([5, 4, 3, 2, 1]), 150).length === 0);
ok('liga: respeta "Solo racha" y "nunca"', R.avisosLiga(L11.map(m => Object.assign({}, m, { pf: 'pocas' })), 150).length === 0 && R.avisosLiga(L11.map(m => Object.assign({}, m, { pf: 'nunca' })), 150).length === 0);

// G2 (13-dic): mas casos — ligas de 7, 10 y 30 personas, y empates.
// Se comprueba el tipo de aviso de cada puesto, no solo que haya avisos.
const de = set => { const m = new Map(set.map(a => [a.uid, a.tipo])); return u => m.get(u); };
const todos = set => set.map(a => a.uid + ':' + a.tipo).sort().join(' ');

// Liga de 7: puestos 1-3 ascenden o defienden, el 4 defiende, y 5-7 van al descenso.
const av7 = R.avisosLiga(mk([800, 600, 450, 300, 200, 100, 50]));
const t7 = de(av7);
ok('liga 7: solo avisa a quien tiene algo en juego',
  todos(av7) === 'u3:defiendeAscenso u4:defiende u5:sube u6:riesgo u7:riesgo');
ok('liga 7: 1.o y 2.o con ventaja no reciben aviso; el 3.o si lo alcanzan',
  t7('u1') === undefined && t7('u2') === undefined && t7('u3') === 'defiendeAscenso');
ok('liga 7: los avisos de puesto dicen el puesto y el total del grupo',
  ['u4', 'u5', 'u6', 'u7'].every(u => /puesto \d+ de 7/.test(av7.find(a => a.uid === u).cuerpo)));

// Liga de 10: hay puestos intermedios que pueden alcanzar el ascenso.
const av10 = R.avisosLiga(mk([1000, 800, 600, 500, 400, 350, 300, 200, 150, 100]));
const t10 = de(av10);
ok('liga 10: seis avisos con el tipo esperado en cada puesto',
  todos(av10) === 'u10:riesgo u3:defiendeAscenso u4:asciende u7:defiende u8:sube u9:riesgo');
ok('liga 10: quien puede entrar al top 3 recibe "asciende" y quien esta lejos no',
  t10('u4') === 'asciende' && t10('u5') === undefined && t10('u6') === undefined);

// Liga de 30: misma regla con un grupo grande (zona segura hasta el puesto 27).
const av30 = R.avisosLiga(mk(Array.from({ length: 30 }, (_, i) => 1000 - i * 20)));
const t30 = de(av30);
ok('liga 30: avisa a los 3 primeros, a los intermedios cercanos y a los 4 ultimos',
  av30.length === 14 && ['u1', 'u2', 'u3'].every(u => t30(u) === 'defiendeAscenso') &&
  t30('u4') === 'asciende' && t30('u10') === 'asciende' && t30('u11') === undefined &&
  t30('u27') === 'defiende' && t30('u28') === 'sube' && t30('u30') === 'sube');
ok('liga 30: un solo aviso por persona', new Set(av30.map(a => a.uid)).size === av30.length);

// Empates: a igual XP manda el uid menor, sin importar el orden de entrada.
const avEmp = R.avisosLiga([
  { uid: 'z4', wxp: 300, pf: 'normal' },
  { uid: 'a5', wxp: 300, pf: 'normal' },
  { uid: 'u1', wxp: 800, pf: 'normal' },
  { uid: 'u2', wxp: 600, pf: 'normal' },
  { uid: 'u3', wxp: 450, pf: 'normal' },
  { uid: 'u6', wxp: 100, pf: 'normal' },
  { uid: 'u7', wxp: 50, pf: 'normal' }
]);
const tEmp = de(avEmp);
ok('empate: el uid menor queda arriba y defiende el puesto',
  tEmp('a5') === 'defiende' && tEmp('z4') === 'sube');
ok('empate: el aviso del que va debajo dice que falta 1 XP, no 0',
  /a 1 XP/.test((avEmp.find(a => a.uid === 'z4') || {}).titulo || ''));
ok('empate: un solo aviso por persona', new Set(avEmp.map(a => a.uid)).size === avEmp.length);

// Un grupo de 6 no tiene zona clara: nadie recibe aviso (minimo 2 * 3 + 1 = 7).
ok('liga de 6: sin ascenso ni descenso claros, nadie recibe aviso',
  R.avisosLiga(mk([600, 500, 400, 300, 200, 100])).length === 0);

if (fallos) { console.log('FALLOS: ' + fallos); process.exit(1); }
console.log('push-reglas OK');
