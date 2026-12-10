// v98: reglas de los recordatorios push (supabase/functions/enviar-push/reglas.js).
// Verifica que los avisos no hostiguen: maximo uno por franja, nada si ya estudio hoy,
// "Solo racha" respetado y avisos cada vez mas espaciados para quien no entra.
'use strict';
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'supabase/functions/enviar-push/reglas.js'), 'utf8');
const R = new Function(src.replace(/^export /gm, '') + '\nreturn { FRANJAS, reglasFranja, mensaje, endpointPermitido };')();
let fallos = 0;
const ok = (n, c) => { console.log((c ? '✓ ' : '✗ ') + n); if (!c) fallos++; };
const P = o => Object.assign({ uid: 'u-1', streak: 0, last: 0, pr: 0, pf: 'normal' }, o);
const H = 20425; // un dia cualquiera (dias UTC desde 1970)

ok('A10: acepta solo los servicios de push conocidos',
  ['https://fcm.googleapis.com/fcm/send/a', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/Q', 'https://wns2-par02p.notify.windows.com/w/?token=a'].every(R.endpointPermitido) &&
  !['http://fcm.googleapis.com/x', 'https://atacante.example.com/x', 'https://fcm.googleapis.com.atacante.example/x', 'https://notify.windows.com.atacante.example/x', 'https://169.254.169.254/x', null, 'https://fcm.googleapis.com/' + 'a'.repeat(3000)].some(R.endpointPermitido));
ok('tres franjas: manana, tarde y racha', R.FRANJAS.join() === 'manana,tarde,racha');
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
ok('nunca mas de 3 avisos al dia', max <= 3);
const m = R.mensaje('racha', P({ streak: 7 }), H);
ok('el mensaje de racha incluye los dias y no tiene marcas sin reemplazar', /7/.test(m[0] + m[1]) && !/\{n\}/.test(m.join(' ')));
ok('los mensajes rotan entre dias', new Set([0, 1, 2, 3, 4].map(i => R.mensaje('manana', P({}), H + i)[0])).size >= 3);
ok('los textos no usan emojis', !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src));

if (fallos) { console.log('FALLOS: ' + fallos); process.exit(1); }
console.log('push-reglas OK');
