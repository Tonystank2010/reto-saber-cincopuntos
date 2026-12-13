// 13-dic (M12 del tablero): aviso de liga el fin de semana.
// Prueba la parte pura de reglas.js: semanaDe (misma formula de semana del
// juego) y avisosLigaDeFilas (agrupacion por liga, exclusion de baneados y de
// quien no tiene push, preferencias). El envio real vive en index.ts (modo
// "liga") y solo corre en Supabase: la aplica y despliega la duena.
'use strict';
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'supabase/functions/enviar-push/reglas.js'), 'utf8');
const R = new Function(src.replace(/^export /gm, '') + '\nreturn { semanaDe, avisosLigaDeFilas, avisosLiga, ALCANCE_LIGA, ZONA_LIGA };')();
let fallos = 0;
const ok = (n, c) => { console.log((c ? '\u2713 ' : '\u2717 ') + n); if (!c) fallos++; };
const DIA = 864e5;
const F = o => Object.assign({ uid: 'u', liga: 1, wk: 4200, wxp: 0, pf: 'normal', baneado: false, conPush: true }, o);
const S = 4200;

// ---- semanaDe: la misma formula del juego (wk = floor((day()+3)/7)) ----
ok('semanaDe: dia 0 es la semana 0', R.semanaDe(0) === 0);
ok('semanaDe: la semana cambia el jueves UTC (dia 4)', R.semanaDe(3 * DIA) === 0 && R.semanaDe(4 * DIA) === 1);
ok('semanaDe: coincide con la formula del juego para varias fechas',
  [Date.UTC(2026, 11, 10), Date.UTC(2026, 11, 12), Date.UTC(2026, 11, 13), Date.UTC(2026, 11, 17), Date.UTC(2027, 0, 3)]
    .every(ms => R.semanaDe(ms) === Math.floor((Math.floor(ms / DIA) + 3) / 7)));

// ---- agrupacion ----
ok('agrupa por liga y solo toma la semana en curso',
  (() => {
    const filas = [
      F({ uid: 'a', liga: 1, wxp: 300 }), F({ uid: 'b', liga: 1, wxp: 200 }), F({ uid: 'c', liga: 1, wxp: 100 }),
      F({ uid: 'd', liga: 1, wxp: 90 }), F({ uid: 'e', liga: 1, wxp: 80 }), F({ uid: 'f', liga: 1, wxp: 70 }), F({ uid: 'g', liga: 1, wxp: 60 }),
      F({ uid: 'h', liga: 1, wxp: 500, wk: S - 1 }),          // semana pasada: fuera
      F({ uid: 'i', liga: 0, wxp: 400 }), F({ uid: 'j', liga: 0, wxp: 10 }) // otra liga: grupo aparte
    ];
    const av = R.avisosLigaDeFilas(filas, S);
    // la liga 0 solo tiene 2 (sin avisos); en la 1, f (puesto 6) esta en descenso
    return av.length > 0 && av.every(a => a.uid !== 'h' && a.uid !== 'i' && a.uid !== 'j') && av.some(a => a.uid === 'f');
  })());

ok('liga chica (menos de 7 en la semana): nadie recibe aviso',
  R.avisosLigaDeFilas([F({ uid: 'a', wxp: 100 }), F({ uid: 'b', wxp: 90 }), F({ uid: 'c', wxp: 80 }), F({ uid: 'd', wxp: 70 }), F({ uid: 'e', wxp: 60 }), F({ uid: 'f', wxp: 50 })], S).length === 0);

// ---- exclusiones ----
ok('baneados y sin suscripcion push quedan fuera',
  (() => {
    const filas = [
      F({ uid: 'a', wxp: 300, baneado: true }), F({ uid: 'b', wxp: 290, conPush: false }),
      F({ uid: 'c', wxp: 280 }), F({ uid: 'd', wxp: 270 }), F({ uid: 'e', wxp: 260 }),
      F({ uid: 'f', wxp: 250 }), F({ uid: 'g', wxp: 240 }), F({ uid: 'h', wxp: 230 }), F({ uid: 'i', wxp: 220 })
    ];
    const av = R.avisosLigaDeFilas(filas, S);
    return av.length > 0 && av.every(a => a.uid !== 'a' && a.uid !== 'b');
  })());

ok('preferencias: solo pf "normal" recibe ("nunca" y "pocas" no)',
  (() => {
    const filas = [
      F({ uid: 'a', wxp: 300, pf: 'nunca' }), F({ uid: 'b', wxp: 200, pf: 'pocas' }),
      F({ uid: 'c', wxp: 100 }), F({ uid: 'd', wxp: 90 }), F({ uid: 'e', wxp: 80 }), F({ uid: 'f', wxp: 70 }), F({ uid: 'g', wxp: 60 })
    ];
    const av = R.avisosLigaDeFilas(filas, S);
    return av.length > 0 && av.every(a => a.uid !== 'a' && a.uid !== 'b');
  })());

// ---- contenido de los avisos ----
ok('un solo aviso por persona, con titulo y cuerpo',
  (() => {
    const filas = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((u, i) => F({ uid: u, wxp: 300 - i * 10 }));
    const av = R.avisosLigaDeFilas(filas, S);
    const uids = av.map(a => a.uid);
    return new Set(uids).size === uids.length && av.every(a => a.titulo.length > 5 && a.cuerpo.length > 10 && a.tipo.length > 3);
  })());

ok('el ultimo de la zona de descenso recibe el aviso correcto',
  (() => {
    const filas = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((u, i) => F({ uid: u, wxp: 300 - i * 10 }));
    const av = R.avisosLigaDeFilas(filas, S);
    const ultimo = av.find(a => a.uid === 'g'); // puesto 7 de 7: zona de descenso
    return !!ultimo && ['riesgo', 'sube'].includes(ultimo.tipo);
  })());

ok('sin filas o sin semana: no revienta y no avisa',
  R.avisosLigaDeFilas([], S).length === 0 && R.avisosLigaDeFilas(null, S).length === 0);

if (fallos) { console.log('FALLOS: ' + fallos); process.exit(1); }
console.log('push-liga OK');
