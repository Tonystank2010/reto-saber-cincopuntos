/* ---- v37: renace del ecosistema de mascota Cinco Puntos ----
   Rediseño integral: 8 formas con volumen (luz, sombra y contorno),
   13 colores, 4 ojos, 4 bocas y 6 accesorios. Animaciones suaves
   (respiración, saludo, parpadeo) que se desactivan con
   prefers-reduced-motion. Editor grande en el Perfil, y presencia en la
   barra superior, la Liga y la retroalimentación (celebra   /
   ánimo). Config en DB.pref.av — viaja con la nube porque DB.pref
   se sincroniza completo (v27). Datos de v36 siguen siendo válidos.
   Dibujado a mano, sin imágenes externas. */
(function(){
'use strict';

const FORMAS=['punto','chiguiro','zorro','robot','tucan','perezoso','gato','buho'];
const OJOS=4,BOCAS=4,ACCS=19;/* 7=bigote, 8=diadema de estrella, 9=sombrero vueltiao, 10=bufanda sabia, 11=mochila escolar, 12=corbata de honor, 13=birrete, 14=ruana, 15=reloj de bolsillo, 16=cachucha plana, 17=titere de mano, 18=credencial (articulos de la tienda) */
const COLORES=['','#f59e0b','#ef4444','#8b5cf6','#3b82f6','#10b981','#ec4899','#14b8a6','#f97316','#64748b','#0ea5e9','#84cc16','#a855f7'];

/* anclas por forma: altura de ojos (ey), tope de la cabeza (ty),
   ancho de la cabeza en la línea de ojos (cw) y centro (x siempre 50) */
const FINFO={
 punto   :{ey:47,ty:22,cw:58},
 chiguiro:{ey:55,ty:46,cw:52},
 zorro   :{ey:49,ty:30,cw:46},
 robot   :{ey:46,ty:26,cw:52},
 tucan   :{ey:42,ty:24,cw:44},
 perezoso:{ey:45,ty:28,cw:48},
 gato    :{ey:49,ty:30,cw:46},
 buho    :{ey:45,ty:28,cw:50}
};
const NOMF={punto:'Punto',chiguiro:'Chigüiro',zorro:'Zorro',robot:'Robot',tucan:'Tucán',perezoso:'Perezoso',gato:'Gato',buho:'Búho'};
const NOMC=['Automático','Miel','Coral rojo','Violeta','Azul cielo','Esmeralda','Rosa fucsia','Turquesa','Naranja','Gris pizarra','Celeste','Lima','Orquídea'];
const NOMO=['Normales','Brillo de estrellas','Guiño','Felices (∧)'];
const NOMB=['Sonrisa','Asombro (o)','Lengua fuera','Seria'];
const NOMA=['Ninguno','Gorra','Gafas','Moño lateral','Corona','Lentes de sol','Auriculares' ,'Bigote','Diadema de estrella','Sombrero vueltiao','Bufanda sabia','Mochila escolar','Corbata de honor','Birrete de graduacion','Ruana tejida','Reloj de bolsillo','Cachucha plana','Títere de mano','Credencial de examen'];const PREMC=['#f5c542','#22d3ee','#e879f9'];const PREMN=['Oro real','Cian hielo','Lila neon'];


function cfg(){
  let a;
  try{a=DB.pref&&DB.pref.av}catch(e){}
  const c={f:'punto',c:'',o:0,b:0,a:0};
  if(a&&typeof a==='object'){
    if(FORMAS.includes(a.f))c.f=a.f;
    else{const x=+a.f;if(x>=1&&x<FORMAS.length)c.f=FORMAS[x]}
    if(typeof a.c==='string'&&(a.c===''||/^#[0-9a-fA-F]{6}$/.test(a.c)))c.c=a.c;
    const nv=x=>Number.isInteger(x)&&x>=0;
    if(nv(a.o)&&a.o<OJOS)c.o=a.o;
    if(nv(a.b)&&a.b<BOCAS)c.b=a.b;
    if(nv(a.a)&&a.a<ACCS)c.a=a.a;
  }
  return c;
}
function delta(k,v){
  try{
    const c=cfg();
    if(k==='f'){
      if(FORMAS.includes(v))c.f=v;
      else{const x=+v;if(x>=0&&x<FORMAS.length)c.f=FORMAS[x]}
    }
    else if(k==='c'&&(v===''||/^#[0-9a-fA-F]{6}$/.test(v))){if(esPremium('c',v)&&!tengo('c'+v))return;c.c=v}
    else if(k==='g'){
      if(v!==''&&!FONDOS.some(x=>x.id===v))return;
      DB.pref=DB.pref||{};DB.pref.avbg=v;save();render();return;
    }
    else{
      const n=+v;
      if(k==='o'&&n>=0&&n<OJOS)c.o=n;
      else if(k==='b'&&n>=0&&n<BOCAS)c.b=n;
      else if(k==='a'&&n>=0&&n<ACCS){if(esPremium('a',n)&&!tengo(esPremium('a',n)))return;c.a=n}
    }
    DB.pref=DB.pref||{};DB.pref.av=c;save();render();
  }catch(e){}
}
function random(){
  try{
    DB.pref=DB.pref||{};
    DB.pref.av={f:FORMAS[Math.random()*FORMAS.length|0],c:COLORES[Math.random()*COLORES.length|0],
      o:(Math.random()*OJOS|0),b:(Math.random()*BOCAS|0),a:(Math.random()*7|0)};
    save();render();
  }catch(e){}
}


function ojo(x,y,tipo,col){
  if(tipo===2)return`<path d="M${x-4} ${y}q2 -3 4 0" style="fill:none;stroke:${col};stroke-width:2;stroke-linecap:round"/>`;
  const gui=`<circle cx="${x+3}" cy="${y}" r="2" style="fill:${col}"/>`;
  const bri=(tipo===1)?`<circle cx="${x+1.5}" cy="${y-1.5}" r="1.1" style="fill:#fff"/>`:('' );
  return`<circle cx="${x}" cy="${y}" r="2.8" style="fill:#fff"/>${gui}${bri}`;
}
function ojos(f,tipo,col){
  const g=FINFO[f]||FINFO.punto,d=Math.min(14,g.cw*0.24);
  if(f==='robot'&&tipo!==2){
    if(tipo===3)return`<path d="M${50-d-5} ${g.ey+2}q5 -7 10 0" style="fill:none;stroke:${col};stroke-width:2.2;stroke-linecap:round"/><path d="M${50+d-5} ${g.ey+2}q5 -7 10 0" style="fill:none;stroke:${col};stroke-width:2.2;stroke-linecap:round"/>`;
    return`<rect x="${50-d-5}" y="${g.ey-4.5}" width="10" height="9" rx="2.5" style="fill:${col}"/><rect x="${50+d-5}" y="${g.ey-4.5}" width="10" height="9" rx="2.5" style="fill:${col}"/>`;
  }
  if(tipo===3)return`<path d="M${50-d-5} ${g.ey+1.5}q5 -6 10 0" style="fill:none;stroke:${col};stroke-width:2.2;stroke-linecap:round"/><path d="M${50+d-5} ${g.ey+1.5}q5 -6 10 0" style="fill:none;stroke:${col};stroke-width:2.2;stroke-linecap:round"/>`;
  return ojo(50-d,g.ey,tipo,col)+ojo(50+d,g.ey,tipo,col);
}
function boca(f,tipo){
  const g=FINFO[f]||FINFO.punto,y=g.ey+9.5,s='fill:none;stroke:rgba(0,0,0,.6);stroke-width:2;stroke-linecap:round';
  if(tipo===1)return`<circle cx="50" cy="${y+1}" r="2.8" style="fill:rgba(0,0,0,.6)"/>`;
  if(tipo===2)return`<path d="M46 ${y}q4 5.5 8 0" style="${s}"/><path d="M49.2 ${y+3.4}q2.4 3.4 4.8 .2l-1.1 3.8z" style="fill:#e75480"/>`;
  if(tipo===3)return`<path d="M46 ${y+1.5}h8" style="${s}"/>`;
  return`<path d="M45.5 ${y-1}q4.5 5.5 9 0" style="${s}"/>`;
}

/* accesorios anclados a la cabeza de cada forma */
function accesorio(tipo,f,colBase){
  if(!tipo)return'';
  const g=FINFO[f]||FINFO.punto,ty=g.ty,cw=g.cw,x0=50-cw/2;
  if(tipo===1){ /* gorra: cúpula + visera + botón */
    const dom=`<path d="M${x0+3} ${ty+5}q3 -14 ${cw-6} 0z" style="fill:#dc2626"/>`;
    const vis=`<rect x="${x0+2}" y="${ty+1}" width="${cw-4}" height="6" rx="3" style="fill:#b91c1c"/>`;
    const bot=`<circle cx="50" cy="${ty-6}" r="3" style="fill:#fca5a5"/>`;
    return dom+vis+bot;
  }
  if(tipo===2||tipo===5){ /* gafas (2) o lentes de sol (5) */
    const h=11,gw=cw*0.29,gap=cw*0.18;
    const xL=50-gap/2-gw,boton=xL+gw-8,t='fill:'+(tipo===5?'rgba(30,41,59,.88)':'rgba(15,23,42,.18)')+';stroke:#1f2430;stroke-width:2';
    return`<rect x="${xL}" y="${g.ey-5}" width="${gw}" height="${h}" rx="4" style="${t}"/>`
     +`<rect x="${50+gap/2}" y="${g.ey-5}" width="${gw}" height="${h}" rx="4" style="${t}"/>`
     +`<path d="M${50-gap/2-2} ${g.ey+1}h${gap+4}M${xL} ${g.ey+1}l-8 2M${50+gap/2+2} ${g.ey+1}l8 1" style="fill:none;stroke:#1f2430;stroke-width:2;stroke-linecap:round"/>`
     +(tipo===5?`<path d="M${xL+5} ${g.ey-3}l6 4" style="stroke:rgba(255,255,255,.35);stroke-width:2;stroke-linecap:round"/>`:'' );
  }
  if(tipo===3){ /* moño lateral */
    return`<path d="M${x0-2} ${ty+6}c-7-7-16-2-12 4 2 5 10 5 14 2l-3.5 7.5 9-5.5z" style="fill:#e75480"/><circle cx="${x0+2}" cy="${ty+11}" r="2" style="fill:#f9a8d4"/>`;
  }
  if(tipo===4){ /* corona */
    const w=cw*0.62,l=50-w/2;
    return`<path d="M${l} ${ty+2}l3.5-10 6.5 7 6-10 7 10 6.5-7 3.5 10z" style="fill:#fbbf24"/><path d="M${l} ${ty+2}h${w}v3.5h-${w}z" style="fill:#f59e0b"/><circle cx="${50}" cy="${ty-1}" r="1.8" style="fill:#fde68a"/>`;
  }
  if(tipo===6){ /* auriculares: diadema acolchada con brillo + copas ovaladas con interior */
    const p=cw/2+5,yb=g.ey+3,tp=g.ty-13;
    const cpcb='#334155',cpin='#475569';
    const copa=sx=>`<ellipse cx="${50+sx*p}" cy="${yb+5}" rx="6.8" ry="10" style="fill:${cpcb};stroke:rgba(0,0,0,.25);stroke-width:1.5"/>`
      +`<ellipse cx="${50+sx*p}" cy="${yb+5}" rx="4.1" ry="6.8" style="fill:${cpin}"/>`
      +`<circle cx="${50+sx*p}" cy="${yb+1.5}" r="1.5" style="fill:rgba(255,255,255,.38)"/>`
      +`<rect x="${50+sx*p-2}" y="${yb-9}" width="4" height="8" rx="2" style="fill:${cpcb}"/>`;
    return`<path d="M${50-p-3} ${yb} C ${50-p-3} ${tp} ${50+p+3} ${tp} ${50+p+3} ${yb}" style="fill:none;stroke:${cpcb};stroke-width:5.5;stroke-linecap:round"/>`
      +`<path d="M${50-p-3} ${yb-1.5} C ${50-p-3} ${tp+4} ${50+p+3} ${tp+4} ${50+p+3} ${yb-1.5}" style="fill:none;stroke:rgba(255,255,255,.30);stroke-width:1.6;stroke-linecap:round"/>`
      +copa(-1)+copa(1);
  }
  if(tipo===7){ /* bigote: dos alas curvas sobre la boca */
    const y=g.ey+13.5;
    return`<path d="M50 ${y}q-7 -6 -13.5 -1.5q2.5 6.5 13.5 3" style="fill:rgba(0,0,0,.72)"/>`
      +`<path d="M50 ${y}q7 -6 13.5 -1.5q-2.5 6.5 -13.5 3" style="fill:rgba(0,0,0,.72)"/>`
      +`<path d="M41.5 ${y-2.5}q5 -1.5 8.5 1" style="fill:none;stroke:rgba(255,255,255,.22);stroke-width:1.4;stroke-linecap:round"/>`;
  }
  if(tipo===8){ /* diadema de estrella: banda + destello de 4 puntas */
    const tp=g.ty-9;
    return`<path d="M${50-g.cw/2-2} ${tp+9}q${g.cw/2+2} -13 ${g.cw+4} 0" style="fill:none;stroke:#0ea5e9;stroke-width:4;stroke-linecap:round"/>`
      +`<path d="M50 ${tp}l3 6.2 6.5 1-4.7 4.7 1.1 6.6-5.9-3.1-5.9 3.1 1.1-6.6-4.7-4.7 6.5-1z" style="fill:#f5c542;stroke:rgba(0,0,0,.18);stroke-width:1"/>`;
  }
  if(tipo===9){ /* sombrero vueltiao: copa crema con bandas negras y ala ancha */
    const ala=`<ellipse cx="50" cy="${ty+3}" rx="${cw*0.44}" ry="4.2" style="fill:#f1e5c3;stroke:rgba(0,0,0,.24);stroke-width:1"/>`;
    const copa=`<path d="M${50-cw*0.18} ${ty+2}q0-17 ${cw*0.36} 0z" style="fill:#f1e5c3;stroke:rgba(0,0,0,.18);stroke-width:1"/>`;
    const b1=`<path d="M${50-cw*0.18} ${ty-4}q${cw*0.18} -6 ${cw*0.36} 0" style="fill:none;stroke:#1c1917;stroke-width:2.6;stroke-linecap:round"/>`;
    const b2=`<path d="M${50-cw*0.15} ${ty-1}q${cw*0.15} -4.5 ${cw*0.3} 0" style="fill:none;stroke:#1c1917;stroke-width:2.6;stroke-linecap:round"/>`;
    const b3=`<path d="M${50-cw*0.19} ${ty+1.5}q${cw*0.19} -3 ${cw*0.38} 0" style="fill:none;stroke:#1c1917;stroke-width:2.6;stroke-linecap:round"/>`;
    return copa+b1+b2+b3+ala;
  }
  if(tipo===10){ /* bufanda sabia: vueltas al cuello con cola colgando y flecos */
    const y=Math.max(62,g.ey+15);
    return`<rect x="26" y="${y}" width="48" height="10" rx="5" style="fill:#0d9488;stroke:rgba(0,0,0,.18);stroke-width:1"/>`
      +`<rect x="57" y="${y+3}" width="9" height="17" rx="3.5" style="fill:#0f766e"/>`
      +`<path d="M59 ${y+17}v5M62 ${y+17}v5M65 ${y+17}v5" style="stroke:#f1e5c3;stroke-width:1.6;stroke-linecap:round"/>`
      +`<path d="M30 ${y+8}q20 4 40 0" style="fill:none;stroke:rgba(255,255,255,.30);stroke-width:2;stroke-linecap:round"/>`;
  }
  if(tipo===11){ /* mochila escolar: correas sobre el bloque + saquito al hombro */
    const p=cw/2+4,xb=50+p,ty2=ty;
    return`<rect x="${50-cw*0.30-2}" y="${ty2-2}" width="4" height="17" rx="2" style="fill:#d97706"/>`
      +`<rect x="${50+cw*0.30-2}" y="${ty2-2}" width="4" height="17" rx="2" style="fill:#d97706"/>`
      +`<path d="M${50-cw*0.30-2} ${ty2+14}h4M${50+cw*0.30-2} ${ty2+14}h4" style="stroke:#b45309;stroke-width:1.6"/>`
      +`<rect x="${xb-5}" y="${ty2+7}" width="12" height="17" rx="4.5" style="fill:#ea580c;stroke:rgba(0,0,0,.18);stroke-width:1"/>`
      +`<path d="M${xb-5} ${ty2+13}h12" style="stroke:#c2410c;stroke-width:2"/>`
      +`<rect x="${xb-2}" y="${ty2+16}" width="6" height="5" rx="1.5" style="fill:#fdba74"/>`
      +`<path d="M${xb-3} ${ty2+8.5}q0-2.5 3-2.5t3 2.5" style="fill:none;stroke:#b45309;stroke-width:1.8"/>`;
  }
  if(tipo===12){ /* corbata de honor: nudo azul + pica con brillo */
    const y=Math.max(62,g.ey+15);
    return`<rect x="47" y="${y-2}" width="6" height="5" rx="1.5" style="fill:#1d4ed8"/>`
      +`<path d="M50 ${y+2.5}L45.8 ${y+16.5}L50 ${y+21}L54.2 ${y+16.5}z" style="fill:#1d4ed8;stroke:rgba(0,0,0,.18);stroke-width:1"/>`
      +`<path d="M47.6 ${y+13}L50 ${y+19.5}" style="fill:none;stroke:rgba(255,255,255,.30);stroke-width:1.6;stroke-linecap:round"/>`;
  }
  if(tipo===13){ /* birrete de graduacion: placa oscura + borla dorada colgando */
    const w=cw*0.56,l=50-w/2,yb=ty-2,bx=50+w/2;
    return`<path d="M${l} ${yb}L50 ${yb-8}L50+w/2 ${yb}L50 ${yb+8}z" style="fill:#1e293b;stroke:rgba(0,0,0,.22);stroke-width:1"/>`
      +`<rect x="${l}" y="${yb-1.5}" width="${w}" height="3" rx="1.5" style="fill:#0f172a"/>`
      +`<path d="M${bx} ${yb}q3 6 -1 11" style="fill:none;stroke:#f5c542;stroke-width:1.8;stroke-linecap:round"/>`
      +`<circle cx="${bx-1}" cy="${yb+13}" r="2.2" style="fill:#f5c542"/>`;
  }
  if(tipo===14){ /* ruana tejida: manto redondeado con franjas */
    const y=Math.max(60,g.ey+14);
    return`<path d="M${28} ${y+22}q-2-22 22-22t22 22q-22 6-44 0z" style="fill:#b91c1c;stroke:rgba(0,0,0,.20);stroke-width:1.2"/>`
      +`<path d="M30 ${y+13}h40M31 ${y+18}h38" style="stroke:#fde68a;stroke-width:2.2;stroke-linecap:round"/>`
      +`<circle cx="50" cy="${y-1}" r="8.5" style="fill:none;stroke:#7f1d1d;stroke-width:3.4"/>`;
  }
  if(tipo===15){ /* reloj de bolsillo: cadena y reloj con corona */
    const yb=Math.min(80,g.ey+22),x=50+cw/2-2;
    return`<path d="M${x-2} ${ty+6}q8 4 6 ${yb-14}" style="fill:none;stroke:#d4a017;stroke-width:1.6;stroke-linecap:round"/>`
      +`<circle cx="${x+2}" cy="${yb}" r="7" style="fill:#f8fafc;stroke:#d4a017;stroke-width:2.4"/>`
      +`<path d="M${x+2} ${yb}v-4M${x+2} ${yb}l2.6 1.4" style="fill:none;stroke:#1f2430;stroke-width:1.4;stroke-linecap:round"/>`
      +`<rect x="${x+0.8}" y="${yb-10.5}" width="2.4" height="3" rx="1" style="fill:#d4a017"/>`;
  }
  if(tipo===16){ /* cachucha plana: copa baja + visera larga a un lado */
    return`<path d="M${x0+2} ${ty+4}q2-9 ${cw-4} 0z" style="fill:#0f766e"/>`
      +`<path d="M${x0+1} ${ty+4}h${cw-2}q10 1 8 5q-14 3-24 1z" style="fill:#115e59"/>`
      +`<circle cx="50" cy="${ty-3}" r="2" style="fill:#5eead4"/>`;
  }
  if(tipo===17){ /* titere de mano: sale por un costado saludando */
    const x=50+cw/2+7,y=g.ey+6;
    return`<circle cx="${x}" cy="${y-8}" r="4.6" style="fill:#c2410c;stroke:rgba(0,0,0,.18);stroke-width:1"/>`
      +`<path d="M${x} ${y-4}v8q0 3-2.5 3" style="fill:none;stroke:#c2410c;stroke-width:3.2;stroke-linecap:round"/>`
      +`<circle cx="${x-1.6}" cy="${y-9}" r=".9" style="fill:#fff"/><circle cx="${x+1.6}" cy="${y-9}" r=".9" style="fill:#fff"/>`
      +`<path d="M${x-1.6} ${y-6.4}q1.6 1.4 3.2 0" style="fill:none;stroke:rgba(255,255,255,.8);stroke-width:1;stroke-linecap:round"/>`;
  }
  if(tipo===18){ /* credencial: cinto y carneta con linea */
    const y=Math.max(63,g.ey+16);
    return`<path d="M46 ${ty+10}q6 5 8 0q4 3 3 9" style="fill:none;stroke:#1e293b;stroke-width:2.2;stroke-linecap:round"/>`
      +`<rect x="55" y="${y-1}" width="11" height="15" rx="2.4" style="fill:#eef2ff;stroke:#4f46e5;stroke-width:1.8"/>`
      +`<path d="M57.5 ${y+3.5}h6M57.5 ${y+7}h6M57.5 ${y+10.5}h4" style="stroke:#4f46e5;stroke-width:1.4;stroke-linecap:round"/>`;
  }
  return'';
}

/* bases con volumen: color -> sombra inferior -> brillo superior -> contorno */
function baseForma(f,c){
  const col=(c.c&&/^#[0-9a-fA-F]{6}$/.test(c.c))?c.c:'var(--ac)';
  const sombra='rgba(0,0,0,.16)',luz='rgba(255,255,255,.30)',edge='rgba(0,0,0,.18)';
  let p='',s='',l='';
  if(f==='punto'){
    p=`<circle cx="50" cy="52" r="31" style="fill:${col};stroke:${edge};stroke-width:2"/>`
     +`<circle cx="50" cy="17" r="5" style="fill:${col}"/><path d="M50 23v-3" style="stroke:${col};stroke-width:4;stroke-linecap:round"/>`;
    s=`<path d="M24 62a31 31 0 0 0 52 0 31 23 0 0 1-52 0z" style="fill:${sombra}"/>`;
    l=`<circle cx="40" cy="40" r="9" style="fill:${luz}"/>`;
  }else if(f==='chiguiro'){
    p=`<path d="M20 84q-3-32 30-34t33 34q-14 4-32 4t-31-4z" style="fill:${col}"/>`
     +`<path d="M33 52q-2-9 5-9t7 9M60 52q0-9 7-9t6 9" style="fill:${col}"/>`
     +`<ellipse cx="50" cy="70" rx="13" ry="8" style="fill:rgba(255,255,255,.34)"/>`;
    s=`<path d="M24 80q26 6 55 0-1 5-27 5t-28-5z" style="fill:${sombra}"/>`;
    l=`<circle cx="38" cy="58" r="5" style="fill:${luz}"/>`;
  }else if(f==='zorro'){
    p=`<path d="M27 44 15 18l19 8q16-8 32 0l19-8-12 26q7 26-23 36-30-10-23-36z" style="fill:${col}"/>`
     +`<path d="M39 68q11 9 22 0q-11 13-22 0z" style="fill:rgba(255,255,255,.4)"/>`
     +`<path d="M36 62q14 7 28 0-2 4-4 5-10 5-20 0-2-1-4-5z" style="fill:rgba(255,255,255,.55)"/>`;
    s=`<path d="M36 74q14 10 28 0-2 7-14 7t-14-7z" style="fill:${sombra}"/>`;
    l=`<circle cx="36" cy="46" r="6" style="fill:${luz}"/>`;
  }else if(f==='robot'){
    p=`<rect x="23" y="26" width="54" height="50" rx="13" style="fill:${col}"/>`
     +`<path d="M50 28V14" style="stroke:${col};stroke-width:4;stroke-linecap:round"/><circle cx="50" cy="10" r="4.5" style="fill:${col}"/>`
     +`<rect x="32" y="42" width="36" height="17" rx="7" style="fill:rgba(255,255,255,.28)"/>`
     +`<circle cx="42" cy="62" r="2.2" style="fill:rgba(0,0,0,.35)"/><circle cx="58" cy="62" r="2.2" style="fill:rgba(0,0,0,.35)"/>`;
    s=`<path d="M26 68h48a13 13 0 0 1-13 8H39a13 13 0 0 1-13-8z" style="fill:${sombra}"/>`;
    l=`<rect x="30" y="33" width="12" height="6" rx="3" style="fill:${luz}"/>`;
  }else if(f==='tucan'){
    p=`<path d="M50 16q22 0 22 26 0 22-12 32-10 8-20 1-12-10-12-33 0-26 22-26z" style="fill:#1f2430"/>`
     +`<path d="M36 48q-14-2-24 4t-2 14q10 6 22 2t4-20z" style="fill:#f59e0b"/>`
     +`<path d="M36 48q-11 0-18 5" style="fill:none;stroke:#d97706;stroke-width:3;stroke-linecap:round"/>`
     +`<path d="M12 66q4 6 12 3" style="fill:none;stroke:#1f2430;stroke-width:2.6;stroke-linecap:round"/>`
     +`<path d="M44 62q8 2 12-2l4 14q-9 6-16-2z" style="fill:${col};opacity:.92"/>`
     +`<path d="M48 60q4 3 8 0" style="fill:none;stroke:rgba(0,0,0,.4);stroke-width:2;stroke-linecap:round"/>`;
    s=`<path d="M30 66q20 8 40 0-2 8-20 9t-20-9z" style="fill:rgba(255,255,255,.08)"/>`;
    l=`<circle cx="42" cy="26" r="5" style="fill:rgba(255,255,255,.22)"/>`;
  }else if(f==='perezoso'){
    p=`<ellipse cx="50" cy="54" rx="27" ry="30" style="fill:${col}"/>`
     +`<circle cx="38" cy="${FINFO.perezoso.ey}" r="8.5" style="fill:rgba(109,72,42,.45)"/><circle cx="62" cy="${FINFO.perezoso.ey}" r="8.5" style="fill:rgba(109,72,42,.45)"/>`
     +`<path d="M36 79q14 7 28 0" style="fill:none;stroke:rgba(120,78,40,.5);stroke-width:3.5;stroke-linecap:round"/>`;
    s=`<path d="M27 68q23 14 46 0-4 15-23 15t-23-15z" style="fill:${sombra}"/>`;
    l=`<circle cx="35" cy="40" r="6.5" style="fill:${luz}"/>`;
  }else if(f==='gato'){
    p=`<path d="M28 40 24 20l16 10q10-4 20 0l16-10-4 20q6 8 6 18 0 26-28 26t-28-26q0-10 6-18z" style="fill:${col}"/>`
     +`<path d="M30 38 27 25l12 8zM70 38l3-13-12 8z" style="fill:rgba(0,0,0,.18)"/>`;
    s=`<path d="M30 72q20 12 40 0-3 9-20 9t-20-9z" style="fill:${sombra}"/>`;
    l=`<circle cx="38" cy="46" r="6" style="fill:${luz}"/>`;
    return p+s+l+`<circle cx="50" cy="62" r="2.4" style="fill:rgba(0,0,0,.35)"/>`;
  }else if(f==='buho'){
    p=`<path d="M24 46q0-22 26-22t26 22q0 26-14 36-12 8-24 0-14-10-14-36z" style="fill:${col}"/>`
     +`<path d="M22 40q-2-14 8-18l4 14zM78 40q2-14-8-18l-4 14z" style="fill:${col};stroke:rgba(0,0,0,.15);stroke-width:1.5"/>`
     +`<path d="M36 58q14 8 28 0-2 14-14 16-12-2-14-16z" style="fill:rgba(255,255,255,.34)"/>`
     +`<path d="M36 58q14 8 28 0" style="fill:none;stroke:rgba(255,255,255,.55);stroke-width:2"/>`
     +`<path d="M24 70q8 4 12 12M76 70q-8 4-12 12" style="fill:none;stroke:rgba(0,0,0,.18);stroke-width:2.6;stroke-linecap:round"/>`;
    s=`<path d="M28 70q22 10 44 0-4 12-22 12t-22-12z" style="fill:${sombra}"/>`;
    l=`<circle cx="38" cy="38" r="6" style="fill:${luz}"/>`;
  }else{p=`<circle cx="50" cy="52" r="31" style="fill:${col}"/>`}
  return p+s+l;
}

/* fondillos de escena (v56): fondos de articulo de la tienda detras de la mascota */
const FONDOS=[
  {id:'caribe',n:'Atardecer caribe',p:900,d:'Sol bajo, mar plano y aire tibio.'},
  {id:'paramo',n:'Paramo con frailejones',p:1200,d:'Cerros frios y velos de neblina.'},
  {id:'plaza',n:'Plaza con palmas',p:1400,d:'Cielo claro y palmas del pueblo.'},
  {id:'estadio',n:'Estadio nocturno',p:1800,d:'Luces encendidas para noches grandes.'}
];
function fondoActivo(){try{const id=DB.pref&&DB.pref.avbg;if(!id||!FONDOS.some(x=>x.id===id))return'';if(!tengo('g'+id))return'';return id}catch(e){return''}}
function fondo(id){
  if(!id)return'';
  const R=(x,y,w,h,c,o)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill:${c};opacity:${o==null?1:o}"/>`;
  if(id==='caribe')return R(0,0,100,96,'#fde1b7')
   +`<circle cx="50" cy="52" r="15" style="fill:#f59e0b;opacity:.85"/>`
   +`<circle cx="50" cy="52" r="21" style="fill:#fbbf24;opacity:.35"/>`
   +R(0,62,100,34,'#7dd3fc',.55)+R(0,62,100,3,'#fb923c',.6)
   +`<path d="M6 74q9 3 18 0M36 80q9 3 18 0M66 74q9 3 18 0" style="fill:none;stroke:rgba(255,255,255,.55);stroke-width:2;stroke-linecap:round"/>`;
  if(id==='paramo')return R(0,0,100,96,'#e0f2fe')
   +R(0,38,100,10,'#fffbf2',.7)
   +`<path d="M0 66q26-16 52-8t48-4v42H0z" style="fill:#bbf7d0;opacity:.9"/>`
   +`<path d="M0 74q30-10 56-2t44-3v27H0z" style="fill:#4ade80;opacity:.55"/>`
   +`<g style="stroke:#65a30d;stroke-width:2;stroke-linecap:round"><path d="M24 70V58M31 72V62M70 68V57"/></g>`
   +`<g style="fill:#84cc16"><circle cx="24" cy="56" r="3.4"/><circle cx="31" cy="60" r="3"/><circle cx="70" cy="55" r="3.4"/></g>`;
  if(id==='plaza')return R(0,0,100,96,'#dbeafe')
   +`<circle cx="78" cy="18" r="7" style="fill:#fbbf24;opacity:.8"/>`
   +`<path d="M20 96V58q0-6-6-8M20 84V64q0-6 6-8" style="fill:none;stroke:#a16207;stroke-width:3.4;stroke-linecap:round"/>`
   +`<g style="fill:#16a34a"><path d="M14 48q6-6 12 0-6 3-12 0z"/><path d="M26 54q6-6 12 0-6 3-12 0z"/></g>`
   +`<g style="stroke:#22c55e;stroke-width:2;stroke-linecap:round;fill:none"><path d="M14 48q-7-4-9 -9M14 48q-2-8 2-12M26 54q-8-3-10-9M26 54q0-8 3-11"/></g>`;
  if(id==='estadio')return R(0,0,100,96,'#0f172a')
   +`<g style="stroke:rgba(255,255,255,.14);stroke-width:16;stroke-linecap:round"><path d="M8 8 34 66M92 8 66 66"/></g>`
   +R(0,66,100,30,'#1e293b')
   +`<g style="fill:rgba(148,163,184,.5)"><circle cx="12" cy="74" r="1.6"/><circle cx="24" cy="78" r="1.6"/><circle cx="38" cy="73" r="1.6"/><circle cx="52" cy="77" r="1.6"/><circle cx="66" cy="73" r="1.6"/><circle cx="80" cy="78" r="1.6"/><circle cx="92" cy="74" r="1.6"/></g>`
   +`<path d="M0 88h100" style="stroke:rgba(255,255,255,.25);stroke-width:2"/>`
   +`<g style="fill:#fbbf24"><circle cx="8" cy="6" r="2.6"/><circle cx="92" cy="6" r="2.6"/></g>`;
  return'';
}

/* escena: linea de piso y destellos para celebrar */
function escena(happy){
  const sombra=`<ellipse cx="50" cy="89" rx="26" ry="4.5" style="fill:rgba(15,23,42,.10)"/>`;
  if(!happy)return sombra;
  const st='#fbbf24',pk='#ec4899',az='#38bdf8';
  return sombra
   +`<g class="rs37sp"><circle cx="14" cy="30" r="3.2" style="fill:${st}"/><circle cx="86" cy="26" r="2.6" style="fill:${pk}"/><circle cx="10" cy="58" r="2.2" style="fill:${az}"/><circle cx="90" cy="55" r="3" style="fill:${st}"/></g>`;
}

/* mood: neutro | happy | animo
   al final, la capa de evolucion (v45): destellos, cometa, insignia y
   constelacion segun el XP total; si v45 no esta, el avatar queda igual */
function avatarSVG(c,mood){
  const f=FORMAS.includes(c.f)?c.f:'punto';
  const ojoT=(mood==='happy')?3:c.o;
  const bocT=(mood==='animo')?1:(mood==='happy'?0:c.b);
  const col2='rgba(0,0,0,.72)';
  let evo='';try{if(window.RS45&&RS45.capa)evo=window.RS45.capa(c,mood)}catch(e){}
  return`<svg viewBox="0 0 100 96" role="img" aria-label="Tu avatar Cinco Puntos"><g>${fondo(fondoActivo())}${escena(mood==='happy')}${baseForma(f,c)}<g class="rs37blink">${ojos(f,ojoT,col2)}${boca(f,bocT)}</g>${accesorio(c.a,f,c.c)}${evo}</g></svg>`;
}
function miniAvatar(){return avatarSVG(cfg(),'neutro')}


/* ---------- CSS ---------- */
function css(){
  let est=document.getElementById('rs37css');
  if(est)return;
  est=document.createElement('style');est.id='rs37css';
  est.textContent=[
   '.rs37reac{display:flex;justify-content:flex-end;margin-top:2px}',
   '.rs37reac svg{width:88px;height:84px}',
   '.chip[data-a=rs37v] svg,.chip[data-a=rs37v] span{pointer-events:none}',
   '.rs37hero{display:flex;flex-direction:column;align-items:center;gap:6px}',
   '.rs37escena{width:170px;height:150px;border-radius:20px;display:flex;align-items:flex-end;justify-content:center;',
   ' background:radial-gradient(85% 70% at 50% 30%,rgba(99,102,241,.16),rgba(99,102,241,0) 72%),var(--cd,rgba(255,255,255,.6));overflow:hidden}',
   '.rs37escena svg{width:150px;height:142px}',
   '@media(prefers-reduced-motion:no-preference){',
   ' @keyframes rs37flot{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}',
   ' @keyframes rs37pop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.14)}100%{transform:scale(1);opacity:1}}',
   ' @keyframes rs37blink{0%,91%,100%{transform:scaleY(1)}94%{transform:scaleY(.12)}}',
   ' @keyframes rs37tw{0%,100%{opacity:1;transform:translateY(0)}50%{opacity:.25;transform:translateY(-3px)}}',
   ' .rs37reac svg{animation:rs37pop .45s ease,rs37flot 2.6s ease-in-out .5s infinite}',
   ' .rs37reac .rs37sp{animation:rs37tw 1.5s ease-in-out infinite;transform-box:fill-box;transform-origin:center}',
   ' .rs37blink{animation:rs37blink 5.2s steps(1) infinite;transform-box:fill-box;transform-origin:center}',
   ' .top [data-v37m]{transition:transform .2s ease}',
   ' .top [data-v37m]:hover{transform:scale(1.12) rotate(-5deg)}',
   ' .rs37escena svg{animation:rs37flot 3.4s ease-in-out infinite}',
   '}',
  ].join('');
  document.head.appendChild(est);
}

/* ---------- editor v40: consola de creacion (preview grande a la izquierda, categorias en columna y rejilla de opciones a la derecha) ---------- */
var RSCAT='f';
var CATS=[['f','forma','forma'],['c','paleta','color'],['o','ojo','ojos'],['b','boca','boca'],['a','gorra','accesorio'],['g','paleta','fondillo']];
function ic40(n){try{return(window.RS35&&RS35.ico)?RS35.ico(n):''}catch(e){return''}}
function nombreCat(k){for(var i=0;i<CATS.length;i++)if(CATS[i][0]===k)return CATS[i][2];return'forma'}
function tilesDe(k,actual){
  var vals,nombres;
  if(k==='f'){vals=FORMAS;nombres=FORMAS.map(function(x){return NOMF[x]})}
  else if(k==='c'){return tilesColor(actual)}
  else if(k==='o'){vals=[0,1,2,3];nombres=NOMO}
  else if(k==='b'){vals=[0,1,2,3];nombres=NOMB}
  else if(k==='g'){
    return[{v:'',n:'Ninguno'}].concat(FONDOS.map(x=>({v:x.id,n:x.n,pg:x.p,d:x.d}))).map(function(o){
      var on=String((DB.pref&&DB.pref.avbg)||'')===o.v?' on':'';
      var c2={};try{c2=Object.assign({},cfg())}catch(e){}
      var deuda=o.pg&&!tengo('g'+o.v);
      var interno=deuda?`<button class="rs40t lb" data-a="rs40buy" data-v="g:${o.v}" title="${o.n} · articulo de la tienda" aria-label="${o.n} (compralo en la tienda)"><span class="rs40mv" aria-hidden="true"><svg viewBox="0 0 100 96" style="width:100%;height:100%">${fondo(o.v)}</svg></span><span class="rs40lb" aria-hidden="true">${ic40('candado')}</span></button>`
        :`<button class="rs40t${on}" data-a="rs37v" data-v="g:${o.v}" title="${o.n}" aria-label="Fondo: ${o.n}" aria-pressed="${on?'true':'false'}"><span class="rs40mv" aria-hidden="true"><svg viewBox="0 0 100 96" style="width:100%;height:100%">${fondo(o.v)}</svg></span></button>`;
      return interno;
    }).join('');
  }
  else{vals=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18];nombres=NOMA}
  return vals.map(function(v,i){
    var valor=String(v);
    var on=valor===String(actual)?' on':'';
    var nm=nombres[i]||valor;
    if(k==='c'){
      var col=v||'var(--ac)';
      return`<button class="rs40sw${on}" data-a="rs37v" data-v="c:${valor}" title="${nm}" aria-label="Color ${nm}" aria-pressed="${on?'true':'false'}" style="--sw:${col}"></button>`;
    }
    var c2=Object.assign({},cfg());c2[k]=(k==='f')?v:v;
    if(k==='a'){var pl=esPremium('a',v);
      if(pl&&!tengo(pl))return`<button class="rs40t lb" data-a="rs40buy" data-v="a:${valor}" title="${nm} · articulo de la tienda" aria-label="${nm} (compralo en la tienda)"><span class="rs40mv" aria-hidden="true">${avatarSVG(c2,'neutro')}</span><span class="rs40lb" aria-hidden="true">${ic40('candado')}</span></button>`;
    }
    return`<button class="rs40t${on}" data-a="rs37v" data-v="${k}:${valor}" title="${nm}" aria-label="${nombreCat(k)}: ${nm}" aria-pressed="${on?'true':'false'}"><span class="rs40mv" aria-hidden="true">${avatarSVG(c2,'neutro')}</span></button>`;
  }).join('');
}
function esPremium(k,v){
  if(k==='a'&&+v===7)return'm';
  if(k==='a'&&+v===8)return'd';
  if(k==='a'&&+v===9)return's';
  if(k==='a'&&+v===10)return'f';
  if(k==='a'&&+v===11)return'b';
  if(k==='a'&&+v===12)return't';
  if(k==='a'&&+v===13)return'e';
  if(k==='a'&&+v===14)return'r';
  if(k==='a'&&+v===15)return'h';
  if(k==='a'&&+v===16)return'p';
  if(k==='a'&&+v===17)return'j';
  if(k==='a'&&+v===18)return'n';
  if(k==='c'&&(v==='#f5c542'||v==='#22d3ee'||v==='#e879f9'))return'c'+v;
  return null;
}
function tengo(llave){
  try{var it=DB.pref&&DB.pref.avit;return !!(it&&it[llave])}catch(e){return false}
}
function tilesColor(actual){
  var out=COLORES.map(function(v,i){
    var valor=String(v),on=valor===String(actual)?' on':'';
    var col=v||'var(--ac)';
    return`<button class="rs40sw${on}" data-a="rs37v" data-v="c:${valor}" title="${NOMC[i]}" aria-label="Color ${NOMC[i]}" aria-pressed="${on?'true':'false'}" style="--sw:${col}"></button>`;
  });
  PREMC.forEach(function(v,i){
    var on=v===String(actual)?' on':'',ll=esPremium('c',v);
    if(tengo(ll)){
      out.push(`<button class="rs40sw${on}" data-a="rs37v" data-v="c:${v}" title="${PREMN[i]}" aria-label="Color ${PREMN[i]}" aria-pressed="${on?'true':'false'}" style="--sw:${v}"></button>`);
    }else{
      out.push(`<button class="rs40sw lb" data-a="rs40buy" title="${PREMN[i]} · de la tienda" aria-label="Color ${PREMN[i]}, compralo en la tienda" style="--sw:${v}"><span class="rs40lk" aria-hidden="true">${ic40('candado')}</span></button>`);
    }
  });
  return out.join('');
}
function css40(){
  if(document.getElementById('rs40css'))return;
  var est=document.createElement('style');est.id='rs40css';
  est.textContent=[
   '.rs40{display:grid;grid-template-columns:minmax(190px,240px) 1fr;gap:16px;align-items:start}',
   '.rs40prev{display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px 14px;border-radius:16px;',
    'background:radial-gradient(130% 100% at 50% 0%,rgba(127,127,127,.16),rgba(127,127,127,.05));;border:1px solid var(--br)}',
   '.rs40prev .rs37escena svg{width:150px;height:auto}',
   '.rs40nom{margin:0;font-size:14px;font-weight:700;color:var(--tx)}',
   '.rs40sel{display:flex;gap:14px;align-items:flex-start;min-width:0}',
   '.rs40rail{display:flex;gap:8px;flex-wrap:wrap;flex:0 0 auto}',
   '.rs40c{min-height:44px;width:44px;display:grid;place-items:center;border-radius:12px;',
    'background:rgba(127,127,127,.10);color:var(--mu);border:2px solid transparent;cursor:pointer}',
   '.rs40c svg{width:21px;height:21px}',
   '.rs40c.on{border-color:var(--ac);color:var(--ac)}',
   '.rs40c:hover{background:rgba(127,127,127,.07)}',
   '.rs40g{display:flex;flex-wrap:wrap;gap:10px}',
   '.rs40t{min-height:60px;width:60px;padding:6px;border-radius:14px;display:grid;place-items:center;',
    'background:rgba(127,127,127,.08);border:2px solid transparent;cursor:pointer}',
   '.rs40t svg{width:100%;height:100%}',
   '.rs40t:hover{transform:scale(1.04)}',
   '.rs40t.on{border-color:var(--ac)}',
   '.rs40sw{min-height:34px;width:34px;border-radius:50%;background:var(--sw,#ccc);border:3px solid var(--cd,#fff);',
    'box-shadow:0 0 0 2px transparent;padding:0;cursor:pointer}',
   '.rs40sw:hover{box-shadow:0 0 0 2px rgba(127,127,127,.4)}',
   '.rs40sw.on{box-shadow:0 0 0 2px var(--ac)}',
   '.rs40ttl{margin:0 0 8px;font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--tx)}',
   '.rs40ay{margin:10px 0 0}',
   '@media(max-width:640px){.rs40{grid-template-columns:1fr}.rs40sel{flex-direction:column}}',
   '.rs40t.lb{position:relative}',
   '.rs40lb{position:absolute;inset:auto 4px 4px auto;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--cd);color:var(--mu);box-shadow:0 0 0 2px var(--br)}',
   '.rs40lb svg{width:11px;height:11px}',
   '.rs40sw.lb{position:relative;display:grid;place-items:center}',
   '.rs40lk{display:grid;place-items:center;width:16px;height:16px;border-radius:50%;background:var(--cd);color:var(--mu);box-shadow:0 0 0 2px var(--br)}',
   '.rs40lk svg{width:9px;height:9px}',
   '@media(prefers-reduced-motion:no-preference){.rs40t{transition:transform .16s ease}}'
  ].join('');
  document.head.appendChild(est);
}
function cardAvatar(){
  const c=cfg();
  const cat=(RSCAT&&CATS.some(x=>x[0]===RSCAT))?RSCAT:'f';
  const rail=CATS.map(x=>`<button class="rs40c${x[0]===cat?' on':''}" data-a="rs37cat" data-v="${x[0]}" title="${x[2]}" aria-label="Editar ${x[2]}" aria-pressed="${x[0]===cat?'true':'false'}">${ic40(x[1])}</button>`).join('');
  return`<div class="card" data-v37="1" data-v40="1">`
   +`<div class="rs40">`
   +`<div class="rs40prev"><div class="rs37escena" data-v37v="1">${miniAvatar()}</div>`
   +`<button class="g" data-a="rs37r">${ic40('dado')} Sorpr\u00e9ndeme</button>`
   +`<p class="rs40nom">${NOMF[c.f]||'Punto'}${c.a?', '+NOMA[c.a]:''}</p></div>`
   +`<div class="rs40sel"><div class="rs40rail" role="tablist" aria-label="Categorias de tu mascota">${rail}</div>`
   +`<div style="flex:1;min-width:0"><p class="rs40ttl">${nombreCat(cat)}</p>`
   +`<div class="rs40g">${tilesDe(cat,c[cat])}</div>`
   +`<p class="mu rs40ay">Toca una opcion para aplicarla a tu mascota. Se guarda contigo y viaja con la nube.</p></div></div>`
   +`</div></div>`;
}

/* ---------- inyecciones ---------- */
function inyectarPerfil(){
  try{
    if(!(S&&S.view==='app'&&S.tab==='perfil'))return;
    if(document.querySelector('[data-v37]'))return;
    const main=document.querySelector('main');if(!main)return;
    main.insertAdjacentHTML('afterbegin',cardAvatar());
  }catch(e){}
}
function inyectarTop(){
  try{
    if(!(S&&S.view==='app'))return;
    const tb=document.querySelector('.top b');if(!tb)return;
    if(tb.querySelector('[data-v37m]'))return;
    tb.insertAdjacentHTML('afterbegin',`<span data-v37m="1" aria-hidden="true" style="display:inline-block;width:30px;height:29px;vertical-align:-9px;margin-right:3px">${miniAvatar()}</span>`);
  }catch(e){}
}
function inyectarFB(){
  try{
    if(!(S&&S.view==='app'))return;
    const fbs=document.querySelectorAll('.fb.ok:not([data-v37]), .fb.no:not([data-v37])');
    fbs.forEach(fb=>{
      if(fb.querySelector('[data-v37m2]'))return;
      const happy=fb.classList.contains('ok');
      fb.insertAdjacentHTML('beforeend',`<div data-v37m2="1" class="rs37reac" title="${happy?'¡Bien hecho!':'Ánimo, tú puedes'}">${avatarSVG(cfg(),happy?'happy':'animo')}</div>`);
    });
  }catch(e){}
}
function inyectarLiga(){
  try{
    if(!(S&&S.view==='app'&&S.tab==='liga'))return;
    const me=document.querySelector('.lg.me');if(!me||me.querySelector('[data-v37m3]'))return;
    me.insertAdjacentHTML('beforeend',`<span data-v37m3="1" style="display:inline-block;width:24px;height:23px;flex:none">${miniAvatar()}</span>`);
  }catch(e){}
}
function inyectarTodo(){
  try{css();css40();inyectarPerfil();inyectarTop();inyectarLiga()}catch(e){}
  /* el DOM inyectado tras el pase de v35 puede traer emojis (ej. el dado de Sorprendeme): repaso */
  try{window.RS35&&RS35.pase&&RS35.pase()}catch(e){}
}
function inyectarFBp(){
  try{css();inyectarFB()}catch(e){}
}


try{
  const _r37=render;
  render=function(){const r=_r37.apply(this,arguments);
    try{inyectarTodo()}catch(e){}
    try{(S&&S.view==='app')&&setTimeout(inyectarFBp,0)}catch(e){}
    return r};
}catch(e){}

try{setTimeout(function(){try{inyectarTodo();inyectarFBp()}catch(e){}},0)}catch(e){}
window.addEventListener('message',function(e){
  try{
    const m=e&&e.data;
    if(m&&m.origen==='rs-iframe')return;
    if(m&&m.origen==='rs-app'){ setTimeout(function(){try{inyectarFBp()}catch(x){}},0) }
  }catch(x){}
});


try{Object.assign(A,{rs37v:function(v){const p=String(v).split(':');delta(p[0],p.slice(1).join(':'))},rs37r:function(){random()},rs37cat:function(v){RSCAT=(v&&CATS.some(x=>x[0]===v))?v:'f';render()}})}catch(e){}

/* API para pruebas (RS36 se mantiene como alias) */
window.RS37={cfg:cfg,random:random,svg:avatarSVG,mini:miniAvatar,inyectar:inyectarTodo,inyectarFB:inyectarFBp,FORMAS:FORMAS,COLORES:COLORES};
window.RS36=window.RS37;
})();
