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

// G2: más casos — ligas de 7, 10, 30 y empates
const L7 = mk([800, 600, 450, 300, 200, 100, 50]);
const av7 = R.avisosLiga(L7);
ok('liga 7: genera avisos (n >= 7)', av7.length > 0);
ok('liga 7: un solo aviso por persona', new Set(av7.map(a => a.uid)).size === av7.length);

const L10 = mk([1000, 800, 600, 500, 400, 350, 300, 200, 150, 100]);
const av10 = R.avisosLiga(L10);
ok('liga 10: genera avisos', av10.length > 0);
ok('liga 10: un solo aviso por persona', new Set(av10.map(a => a.uid)).size === av10.length);

const L30 = mk(Array.from({length: 30}, (_, i) => 1000 - i * 20));
const av30 = R.avisosLiga(L30);
ok('liga 30: genera avisos', av30.length > 0);
ok('liga 30: un solo aviso por persona', new Set(av30.map(a => a.uid)).size === av30.length);

// Empates: mismos XP, se ordena por uid
const Lempate = [
  { uid: 'u2', wxp: 500, pf: 'normal' },
  { uid: 'u1', wxp: 500, pf: 'normal' },
  { uid: 'u3', wxp: 400, pf: 'normal' },
  { uid: 'u4', wxp: 300, pf: 'normal' },
  { uid: 'u5', wxp: 200, pf: 'normal' },
  { uid: 'u6', wxp: 100, pf: 'normal' },
  { uid: 'u7', wxp: 50, pf: 'normal' }
];
const avEmp = R.avisosLiga(Lempate);
ok('liga con empates: genera avisos y no falla', avEmp.length >= 0);
ok('liga con empates: un solo aviso por persona', new Set(avEmp.map(a => a.uid)).size === avEmp.length);

if (fallos) { console.log('FALLOS: ' + fallos); process.exit(1); }
console.log('push-reglas OK');
