/* Beta de Reto 5aber (10 de diciembre de 2026): diseño "noche azul" e ideas nuevas.
   Se inserta al final del juego generado por tools/generar-beta.cjs. Todo lo de este modulo
   se guarda solo en este dispositivo (clave retosaberbeta.ideas), sin nube. */
(function(){
'use strict';
if(window.self!==window.parent)return;
var KEY='retosaberbeta.ideas';
var D=(function(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return {}}})();
D.causas=D.causas||{};D.area=D.area||{};D.conf=D.conf||[];D.dudas=D.dudas||[];D.diag=D.diag||[];
D.esc=D.esc||{};D.calc=D.calc||{mejor:0};D.aciertos=D.aciertos|0;D.rel=D.rel||{mejor:0};D.fc=D.fc||{rep:{}};D.mis=D.mis||{};
function guardar(){try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}}
function e(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function azar(a){var b=a.slice();for(var i=b.length-1;i>0;i--){var j=Math.random()*(i+1)|0;var t=b[i];b[i]=b[j];b[j]=t}return b}
function examen(){try{return (S&&S.exam)||'Saber 11'}catch(_){return 'Saber 11'}}
function banco(){try{return (typeof BANK!=='undefined'&&BANK)||[]}catch(_){return []}}
function usable(q){return q&&q.opciones&&q.opciones.length===4&&!q.audio&&!q.graf&&q.enunciado}
function areasDe(ex){var v={};banco().forEach(function(q){if(q.examen===ex)v[q.area]=1});return Object.keys(v)}
function pool(ex,area,niv){return banco().filter(function(q){return usable(q)&&q.examen===ex&&(!area||q.area===area)&&(!niv||q.nivel===niv)})}
function hoy(){return new Date().toISOString().slice(0,10)}
function sumaAcierto(area){D.aciertos=(D.aciertos|0)+1;misProg('ac',area)}
/* Misiones del dia: tres metas que cambian cada dia; al cumplir una se suman 5 aciertos al Album */
function misDia(){var f=hoy();if(D.mis.f!==f){var as=areasDe(examen()),n=0;for(var i=0;i<f.length;i++)n+=f.charCodeAt(i);
  var ar=as.length?as[n%as.length]:'Matemáticas';
  D.mis={f:f,m:[{k:'ac',meta:6,v:0,t:'Acierta 6 preguntas en cualquier herramienta'},{k:'area',a:ar,meta:3,v:0,t:'Acierta 3 preguntas de '+ar},{k:'rel',meta:1,v:0,t:'Termina un Reto relámpago'}]};guardar()}return D.mis.m}
function misProg(k,area){try{misDia().forEach(function(m){if(m.hecha)return;
  if(m.k===k||(m.k==='area'&&k==='ac'&&area===m.a)){m.v++;if(m.v>=m.meta){m.hecha=1;D.aciertos=(D.aciertos|0)+5}}});guardar()}catch(_){}}

document.documentElement.classList.add('bt');

/* ---------- 1. Diseño: marca en la barra y encabezado de cada pantalla ---------- */

function decorar(){
  var app=document.getElementById('app');if(!app)return;
  var nav=app.querySelector('nav');
  if(nav&&!nav.querySelector('.bt-badge')){var br=nav.querySelector('.rs39brand');var m=document.createElement('span');m.className='bt-badge';m.textContent='BETA';if(br)br.appendChild(m)}
  var main=app.querySelector('main');if(!main)return;
  if(S.view!=='app'||S.L||S.R)return;
  var ban=main.querySelector('.rs39ban');
  if(ban&&!ban.querySelector('.bt-badge')){var bd=document.createElement('span');bd.className='bt-badge';bd.textContent='BETA';ban.appendChild(bd)}
  if(S.tab==='camino'){poner(main,'lab',labHTML());poner(main,'plan',planHTML())}
  if(S.tab==='repaso'||S.tab==='perfil')poner(main,'error',errorHTML());
}
/* Las tarjetas de la beta van al final de la pantalla, antes del aviso legal (p.mu final). */
function poner(main,id,html){
  if(!html)return;var old=main.querySelector('[data-bt='+id+']');
  if(old){if(old._h!==html){old.outerHTML=html;var n=main.querySelector('[data-bt='+id+']');if(n)n._h=html}return}
  var d=document.createElement('div');d.innerHTML=html;var n2=d.firstChild;n2._h=html;
  var pie=main.lastElementChild;
  if(pie&&pie.tagName==='P')main.insertBefore(n2,pie);else main.appendChild(n2);
}

/* ---------- 2. Laboratorio: acceso a las ideas nuevas ---------- */
/* 11-dic: «Prueba antes y después», «Cálculo mental», «Álbum de Colombia» y «Por turnos» pasaron al juego (Camino › Herramientas de práctica). */
var HERR=[
 ['ev','bt-c3','❝','Toca la evidencia','Lectura crítica con pruebas'],
 ['reves','bt-c6','⇄','Pregunta al revés','De la respuesta a la pregunta'],
 ['dudas','bt-c1','?','Mis dudas','Lo que acertaste dudando o adivinando'],
 ['escr','bt-c5','✎','Escritura guiada','Texto con lista de chequeo'],
 ['rel','bt-c2','⚡','Reto relámpago','8 preguntas, 20 segundos cada una'],
 ['fc','bt-c3','▤','Tarjetas de estudio','Voltea, recuerda y marca lo que repasar'],
 ['mis','bt-c5','★','Misiones del día','Tres metas nuevas cada día'],
 ['nube','bt-c4','☁','Ideas con servidor','Lo que viene después']];
function labHTML(){
  return '<div class="card" data-bt="lab"><b>Laboratorio de la beta</b><p class="mu">Ideas nuevas para probar. Lo que hagas aquí se guarda solo en este dispositivo.</p><div class="bt-lab">'+
   HERR.map(function(h){return '<button type="button" class="bt-t '+h[1]+'" data-bt-abrir="'+h[0]+'"><i aria-hidden="true">'+h[2]+'</i>'+e(h[3])+'<small>'+e(h[4])+'</small></button>'}).join('')+'</div></div>';
}

/* ---------- 3. Plan semanal hacia la fecha del examen (usa "Mi examen") ---------- */
function planHTML(){
  var u;try{u=U()}catch(_){u=null}if(!u)return '';
  var ex=examen(),areas=areasDe(ex);if(!areas.length)return '';
  if(!u.fex)return '<div class="card" data-bt="plan"><b>Mi plan semanal</b><p class="mu">Guarda la fecha de tu examen en «Mi examen» y aquí verás cuántas semanas faltan y qué practicar cada semana.</p></div>';
  var t=new Date(u.fex+'T00:00:00'),h=new Date();h.setHours(0,0,0,0);
  var dias=Math.round((t-h)/864e5);if(isNaN(dias))return '';
  if(dias<0)return '<div class="card" data-bt="plan"><b>Mi plan semanal</b><p class="mu">La fecha guardada ya pasó. Actualízala en «Mi examen».</p></div>';
  var sem=Math.max(1,Math.ceil(dias/7)),meta=Math.max(5,Math.min(15,Math.ceil(30/sem)+3));
  var pesos=areas.map(function(a){var r=D.area[ex+'|'+a];var p=r&&r.n>=3?r.ok/r.n:0.5;return {a:a,p:p,w:1.5-p}});
  var tw=pesos.reduce(function(s,x){return s+x.w},0),asig=0;
  pesos.forEach(function(x){x.l=Math.max(1,Math.round(meta*x.w/tw));asig+=x.l});
  pesos.sort(function(a,b){return a.p-b.p});
  return '<div class="card" data-bt="plan"><b>Mi plan semanal · '+e(ex)+'</b><p>Faltan <b>'+dias+' días</b> ('+sem+(sem===1?' semana':' semanas')+'). Meta de esta semana: <b>'+asig+' lecciones</b>, más en lo que más te cuesta.</p><ul class="bt-lista">'+
   pesos.map(function(x){var r=D.area[ex+'|'+x.a];return '<li><b>'+e(x.a)+'</b>: '+x.l+(x.l===1?' lección':' lecciones')+' <span class="mu">· '+(r&&r.n>=3?'aciertos '+Math.round(x.p*100)+' %':'sin datos todavía')+'</span></li>'}).join('')+'</ul></div>';
}

/* ---------- 4. "¿Por qué fallé?" y "¿Qué tan seguro estás?" dentro de la lección ---------- */
var CAUSAS=[['rapido','Leí muy rápido','Subraya qué te preguntan antes de mirar las opciones y vuelve a leer la última línea del enunciado.'],
 ['tema','No sabía el tema','Lee la explicación y practica esa competencia en el Camino; anota la idea clave en una frase.'],
 ['calculo','Me confundí en el cálculo','Escribe cada paso y compara el resultado con una estimación rápida antes de elegir.'],
 ['trampa','La otra opción me convenció','Antes de elegir, busca la frase del texto que respalda la opción; si no está, descártala.']];
function errorHTML(){
  var tot=0,max=null;CAUSAS.forEach(function(c){var n=D.causas[c[0]]|0;tot+=n;if(n&&(!max||n>(D.causas[max[0]]|0)))max=c});
  if(!tot)return '<div class="card" data-bt="error"><b>¿Por qué fallo?</b><p class="mu">Cuando falles una pregunta, toca la causa. Aquí verás tu error más común y un consejo para evitarlo.</p></div>';
  return '<div class="card" data-bt="error"><b>Tu error más común: '+e(max[1].toLowerCase())+'</b><p>'+e(max[2])+'</p><p class="mu">'+CAUSAS.map(function(c){return e(c[1])+': '+(D.causas[c[0]]|0)}).join(' · ')+'</p></div>';
}
var CONF={},LECC=null,RES={dudOk:0,segNo:0},TIMER={L:null,i:-1,t0:0,av:0};
function claveQ(L){return L&&L.qs&&L.qs[L.i]?L.qs[L.i].id+'#'+L.i:''}
function enLeccion(){var L=S.L;return L&&!L.intro&&L.kind!=='sim'&&!L.blk&&L.qs&&L.qs[L.i]&&L.qs[L.i].opciones}
function lecciónExtra(){
  var L=S.L;if(!L)return;
  if(L!==LECC){LECC=L;RES={dudOk:0,segNo:0}}
  var main=document.querySelector('#app main');if(!main)return;
  if(L.end){
    if((RES.dudOk||RES.segNo)&&!main.querySelector('[data-bt=resconf]')){
      var c=document.createElement('div');c.className='card';c.setAttribute('data-bt','resconf');
      c.innerHTML='<b>Tu confianza en esta lección</b><p>'+(RES.dudOk?'Acertaste <b>'+RES.dudOk+'</b> dudando o adivinando: fue en parte suerte, así que quedaron en «Mis dudas». ':'')+(RES.segNo?'Fallaste <b>'+RES.segNo+'</b> estando seguro: ahí hay una idea mal aprendida; lee bien su explicación.':'')+'</p>';
      main.appendChild(c)}
    return}
  if(!enLeccion())return;
  var card=main.querySelector('.card'),go=main.querySelector('button[data-a="go"]');if(!card||!go)return;
  var q=L.qs[L.i],k=claveQ(L);
  if(L.chk&&L.sel!==q.respuesta&&!card.querySelector('[data-bt=causa]')){
    var ya=CONF['causa:'+k];
    var c2=document.createElement('div');c2.setAttribute('data-bt','causa');
    c2.innerHTML=ya?'<p class="bt-nota">Anotado: '+e(ya[1])+'. '+e(ya[2])+'</p>':
     '<div class="bt-chipsel"><span class="mu" style="align-self:center;width:100%">¿Por qué fallaste? (opcional)</span>'+CAUSAS.map(function(c){return '<button type="button" data-bt-causa="'+c[0]+'">'+e(c[1])+'</button>'}).join('')+'</div>';
    card.insertBefore(c2,go)}
  if(TIMER.L!==L||TIMER.i!==L.i){TIMER={L:L,i:L.i,t0:Date.now(),av:0}}
}
/* Reloj de examen: aviso suave si una pregunta se lleva demasiado tiempo */
setInterval(function(){
  try{
    var L=S.L;if(!L||L.chk||L.end||TIMER.L!==L||TIMER.i!==L.i||TIMER.av)return;
    if(Date.now()-TIMER.t0<75000)return;
    var main=document.querySelector('#app main'),card=main&&main.querySelector('.card'),go=main&&main.querySelector('button[data-a="go"]');
    if(!card||!go||card.querySelector('[data-bt=reloj]'))return;
    var n=document.createElement('p');n.className='bt-nota';n.setAttribute('data-bt','reloj');
    n.textContent='Llevas más de un minuto en esta pregunta. En el examen conviene elegir la opción más probable, marcarla y seguir: luego vuelves si te sobra tiempo.';
    card.insertBefore(n,go);TIMER.av=1;
  }catch(_){}
},3000);

try{
  var A0=answer;
  answer=function(sel){
    /* La confianza la marca el propio juego (L.cf: s = seguro, d = dudo, a = adivino). */
    var L=S.L,q=L&&L.qs&&L.qs[L.i],cf=L&&L.cf,r=A0.apply(this,arguments);
    try{
      if(q&&L.kind!=='sim'){
        var ok=sel===q.respuesta,ka=q.examen+'|'+q.area,ra=D.area[ka]||{n:0,ok:0};ra.n++;if(ok){ra.ok++;sumaAcierto()}D.area[ka]=ra;
        if(cf){D.conf.push({id:q.id,c:cf,ok:ok?1:0});if(D.conf.length>300)D.conf=D.conf.slice(-300);
          if(cf!=='s'&&ok){RES.dudOk++;if(D.dudas.indexOf(q.id)<0)D.dudas.push(q.id)}
          if(cf==='s'&&!ok){RES.segNo++;if(D.dudas.indexOf(q.id)<0)D.dudas.push(q.id)}
          if(D.dudas.length>80)D.dudas=D.dudas.slice(-80)}
        guardar();
      }
    }catch(_){}
    return r};
}catch(_){}

try{var R0=render;render=function(){var r=R0.apply(this,arguments);try{decorar();if(S.L)lecciónExtra()}catch(_){}return r}}catch(_){}

document.addEventListener('click',function(ev){
  var b=ev.target.closest&&ev.target.closest('[data-bt-abrir],[data-bt-causa]');if(!b)return;
  if(b.dataset.btAbrir){abrir(b.dataset.btAbrir);return}
  var L=S.L,k=claveQ(L);if(!L)return;
  if(b.dataset.btCausa){var c=CAUSAS.filter(function(x){return x[0]===b.dataset.btCausa})[0];if(!c)return;
    D.causas[c[0]]=(D.causas[c[0]]|0)+1;guardar();CONF['causa:'+k]=c;
    var cont=b.closest('[data-bt=causa]');if(cont)cont.innerHTML='<p class="bt-nota">Anotado: '+e(c[1])+'. '+e(c[2])+'</p>'}
});

/* ---------- 5. Ventana de herramientas ---------- */
var MOD=null;
function ventana(html){
  cerrar();MOD=document.createElement('div');MOD.className='bt-modal';
  MOD.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="bt-tit"><button type="button" class="g bt-cerrar" data-bt-x="1">Cerrar</button><div data-bt-cuerpo="1"></div></section>';
  document.body.appendChild(MOD);cuerpo(html);
  MOD.addEventListener('click',function(ev){if(ev.target===MOD||ev.target.closest('[data-bt-x]'))cerrar()});
}
function cuerpo(html){if(!MOD)return;var c=MOD.querySelector('[data-bt-cuerpo]');c.innerHTML=html;var h=c.querySelector('h2');if(h){h.id='bt-tit';h.tabIndex=-1;h.focus()}}
function cerrar(){if(MOD&&MOD.parentNode)MOD.parentNode.removeChild(MOD);MOD=null;try{render()}catch(_){}}
document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&MOD)cerrar()});
function abrir(id){({diag:diag,calc:calc,ev:evidencia,reves:reves,dudas:dudas,escr:escritura,album:album,turnos:turnos,nube:nube,rel:relampago,fc:tarjetas,mis:misiones}[id]||function(){})()}

/* Motor de preguntas para las herramientas */
function cuestionario(tit,sub,qs,fin,opts){
  opts=opts||{};var i=0,ok=0,res=[];
  function pinta(){
    var q=qs[i],quien=opts.quien?opts.quien(i):'';
    cuerpo('<h2>'+e(tit)+'</h2><p class="mu">'+e(sub)+' · '+(i+1)+' de '+qs.length+(quien?' · Turno de <b>'+e(quien)+'</b>':'')+'</p><p class="mu">'+e(q.area)+' · '+e(q.nivel||'')+'</p><p>'+e(q.enunciado)+'</p>'+
     q.opciones.map(function(o){return '<button type="button" class="bt-op" data-o="'+e(o.id)+'"><b>'+e(o.id)+'.</b> '+e(o.texto)+'</button>'}).join(''));
    Array.prototype.forEach.call(MOD.querySelectorAll('.bt-op'),function(b){b.addEventListener('click',function(){responde(b.dataset.o)})});
  }
  function responde(sel){
    var q=qs[i],bien=sel===q.respuesta;if(bien){ok++;sumaAcierto(q.area)}res.push({q:q,ok:bien,i:i});guardar();
    Array.prototype.forEach.call(MOD.querySelectorAll('.bt-op'),function(b){b.disabled=true;if(b.dataset.o===q.respuesta)b.classList.add('ok');else if(b.dataset.o===sel)b.classList.add('no')});
    var o=q.opciones.filter(function(x){return x.id===sel})[0];
    var p=document.createElement('div');
    p.innerHTML='<p><b>'+(bien?'¡Correcto!':'No era esa.')+'</b> '+e(bien?(q.explicacion||''):((o&&o.why)||q.explicacion||''))+'</p>'+(bien?'':'<p class="mu">'+e(q.explicacion||'')+'</p>')+'<div class="row"><button type="button" data-bt-sig="1">'+(i<qs.length-1?'Siguiente':'Ver resultado')+'</button></div>';
    MOD.querySelector('[data-bt-cuerpo]').appendChild(p);
    var s=p.querySelector('[data-bt-sig]');s.focus();
    s.addEventListener('click',function(){i++;if(i<qs.length)pinta();else fin(ok,res)});
    if(opts.alResponder)opts.alResponder(q,bien);
  }
  pinta();
}

/* Prueba antes y despues (diagnostico) */
function diag(){
  var ex=examen(),areas=areasDe(ex),qs=[];
  areas.forEach(function(a){var b=azar(pool(ex,a,'Básico').concat(pool(ex,a,'Intermedio')))[0],c=azar(pool(ex,a,'Avanzado'))[0];if(b)qs.push(b);if(c)qs.push(c)});
  var prev=D.diag.filter(function(x){return x.ex===ex});
  ventana('<h2>Prueba antes y después</h2><p>Diez preguntas de '+e(ex)+', dos por área (una básica o intermedia y una avanzada). Sirve para saber por dónde empezar y, más adelante, para ver cuánto avanzaste con la misma prueba.</p>'+
   (prev.length?'<p class="mu">Ya la hiciste '+prev.length+(prev.length===1?' vez':' veces')+'. Primera: '+prev[0].tot+'/'+prev[0].n+' el '+e(prev[0].f)+'.</p>':'')+'<div class="row"><button type="button" data-bt-ini="1">Empezar</button></div>');
  MOD.querySelector('[data-bt-ini]').addEventListener('click',function(){
    cuestionario('Prueba antes y después',ex,azar(qs),function(ok,res){
      var porArea={};res.forEach(function(r){var a=r.q.area;porArea[a]=porArea[a]||{n:0,ok:0};porArea[a].n++;if(r.ok)porArea[a].ok++});
      var reg={f:new Date().toISOString().slice(0,10),ex:ex,tot:ok,n:res.length,a:porArea};D.diag.push(reg);if(D.diag.length>30)D.diag=D.diag.slice(-30);guardar();
      var primera=prev[0],debil=Object.keys(porArea).sort(function(a,b){return porArea[a].ok-porArea[b].ok}).slice(0,2);
      cuerpo('<h2>Resultado: '+ok+' de '+res.length+'</h2>'+(primera?'<p>La primera vez sacaste <b>'+primera.tot+' de '+primera.n+'</b> ('+e(primera.f)+'). '+(ok>primera.tot?'Mejoraste '+(ok-primera.tot)+'. ¡Bien!':ok===primera.tot?'Vas igual: sigue con tu plan.':'Esta vez bajó: es normal que varíe; repite en una semana.')+'</p>':'<p>Repite esta misma prueba en unas semanas para comparar.</p>')+
       '<ul class="bt-lista">'+Object.keys(porArea).map(function(a){return '<li>'+e(a)+': '+porArea[a].ok+' de '+porArea[a].n+'</li>'}).join('')+'</ul><p>Por dónde empezar: <b>'+debil.map(e).join('</b> y <b>')+'</b>.</p><p class="mu">Es una práctica, no un puntaje oficial ni una predicción del resultado.</p>');
    });
  });
}

/* Calculo mental: 60 segundos */
function fmt(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.')}
function problema(){
  var t=Math.random()*4|0,r=function(a,b){return a+(Math.random()*(b-a+1)|0)};
  if(t===0){var p=[5,10,15,20,25,30,40,50,75][r(0,8)],n=r(2,40)*20;while(p*n%100)n+=20;return {t:'¿Cuánto es el '+p+' % de '+fmt(n)+'?',a:p*n/100}}
  if(t===1){var b=[2,3,4,5,8,10][r(0,5)],a=r(1,b-1),n2=b*r(2,30);return {t:'¿Cuánto es '+a+'/'+b+' de '+fmt(n2)+'?',a:a*n2/b}}
  if(t===2){var c=r(2,6),u=r(2,20)*500,m=r(2,9);while(m===c)m=r(2,9);return {t:'Si '+c+' cuadernos cuestan $'+fmt(c*u)+', ¿cuánto cuestan '+m+'? (en pesos)',a:m*u}}
  var pr=r(2,40)*1000,pc=[10,20,25,50][r(0,3)],sube=Math.random()<0.5;
  return {t:'Un precio de $'+fmt(pr)+(sube?' sube ':' baja ')+pc+' %. ¿Cuál es el nuevo precio? (en pesos)',a:sube?pr*(100+pc)/100:pr*(100-pc)/100};
}
function calc(){
  ventana('<h2>Cálculo mental</h2><p>En Saber 11 no se puede usar calculadora. Responde todas las que puedas en 60 segundos: porcentajes, fracciones y regla de tres.</p><p class="mu">Tu mejor marca: '+(D.calc.mejor|0)+' correctas.</p><div class="row"><button type="button" data-bt-ini="1">Empezar</button></div>');
  MOD.querySelector('[data-bt-ini]').addEventListener('click',function(){
    var fin=Date.now()+60000,ok=0,mal=0,p=problema(),tick;
    function pinta(msg){
      cuerpo('<h2>Cálculo mental</h2><div class="bt-reloj" aria-live="off" data-bt-seg="1">60</div><p><b>'+e(p.t)+'</b></p><form data-bt-f="1" class="row"><input inputmode="numeric" autocomplete="off" aria-label="Tu respuesta" data-bt-in="1"><button type="submit">Responder</button></form><p class="mu" aria-live="polite">'+(msg||'')+' Correctas: '+ok+' · Incorrectas: '+mal+'</p>');
      var f=MOD.querySelector('[data-bt-f]'),inp=MOD.querySelector('[data-bt-in]');inp.focus();
      f.addEventListener('submit',function(ev){ev.preventDefault();var v=+String(inp.value).replace(/[^\d]/g,'');if(!inp.value.trim())return;
        var m;if(v===p.a){ok++;sumaAcierto();m='¡Bien!'}else{mal++;m='Era '+fmt(p.a)+'.'}p=problema();pinta(m)});
    }
    pinta('');
    tick=setInterval(function(){if(!MOD){clearInterval(tick);return}var s=Math.max(0,Math.ceil((fin-Date.now())/1000));var el=MOD.querySelector('[data-bt-seg]');if(el)el.textContent=s;
      if(s<=0){clearInterval(tick);var rec=ok>(D.calc.mejor|0);if(rec)D.calc.mejor=ok;guardar();
        cuerpo('<h2>Tiempo: '+ok+' correctas</h2><p>'+(rec?'¡Nueva mejor marca!':'Tu mejor marca sigue en '+D.calc.mejor+'.')+' Incorrectas: '+mal+'.</p><p class="mu">Truco: el 10 % es correr la coma un lugar; el 5 % es la mitad del 10 %; el 25 % es la cuarta parte.</p><div class="row"><button type="button" data-bt-otra="1">Otra vez</button></div>');
        MOD.querySelector('[data-bt-otra]').addEventListener('click',calc)}},250);
  });
}

/* Toca la evidencia: textos originales de practica */
var TEXTOS=[
 {t:'La huerta escolar',f:['Hace dos años, un colegio convirtió un patio sin uso en una huerta.','Al principio, solo cinco estudiantes se encargaban de regar las plantas.','Con el tiempo, cada curso adoptó un cultivo y llevó un registro semanal de su crecimiento.','Este año, la cosecha de tomate y cilantro alcanzó para tres semanas de ensaladas en el restaurante escolar.','La rectora afirma que lo más valioso no es la cosecha, sino que los estudiantes aprendieron a medir, registrar y comparar datos.'],
  p:'Según la rectora, ¿cuál es el principal aporte de la huerta?',o:['Que la cosecha alcanzó para tres semanas de ensaladas.','Que los estudiantes aprendieron a medir, registrar y comparar datos.','Que el patio dejó de estar sin uso.','Que cada curso adoptó un cultivo.'],r:1,ev:4,
  x:'La última frase dice qué es «lo más valioso» para la rectora. Las demás opciones son hechos ciertos del texto, pero no responden a lo que ella considera más importante.'},
 {t:'Ciclistas y cruces',f:['En muchas ciudades, el número de personas que va en bicicleta al trabajo ha crecido en la última década.','Sin embargo, crecer en número no significa que las vías sean seguras.','Un estudio local encontró que la mayoría de los accidentes ocurren en cruces sin señalización.','Por eso, los autores recomiendan señalizar los cruces antes que construir nuevas ciclorrutas.','La idea es sencilla: arreglar primero donde ocurre el problema.'],
  p:'¿Qué recomiendan los autores del estudio?',o:['Construir nuevas ciclorrutas de inmediato.','Reducir el número de ciclistas en la ciudad.','Señalizar los cruces antes de construir más ciclorrutas.','Prohibir la bicicleta en los cruces.'],r:2,ev:3,
  x:'La cuarta frase empieza con «Por eso, los autores recomiendan…»: es la evidencia directa. Las otras opciones no aparecen en el texto.'},
 {t:'Antes de salir',f:['Una estudiante revisó tres veces el pronóstico antes de salir de su casa.','Guardó en la maleta un impermeable y unas medias de repuesto.','Al llegar a la parada, vio a varias personas mirando el cielo con preocupación.','Ella sonrió: esa mañana no tendría que correr a buscar refugio.'],
  p:'¿Qué se puede inferir del texto?',o:['Ella olvidó revisar el pronóstico.','Ella esperaba lluvia y se preparó para ella.','Las demás personas llevaban impermeable.','Ese día hizo un sol intenso.'],r:1,ev:1,
  x:'Es una inferencia: el texto no dice «iba a llover», pero el impermeable y las medias de repuesto muestran que se preparó para la lluvia.'}];
function evidencia(n){
  n=n|0;var T=TEXTOS[n%TEXTOS.length],sel=null,elegida=null;
  function pinta(fin){
    cuerpo('<h2>Toca la evidencia · '+e(T.t)+'</h2><p class="mu">Texto de práctica original '+(n%TEXTOS.length+1)+' de '+TEXTOS.length+'. Elige la respuesta y luego toca la frase del texto que la sostiene.</p><p>'+
     T.f.map(function(f,i){var c='bt-frase'+(fin&&i===T.ev?' ev':'')+(!fin&&sel===i?' sel':'');return '<span class="'+c+'" role="button" tabindex="0" data-fr="'+i+'">'+e(f)+'</span>'}).join(' ')+'</p><p><b>'+e(T.p)+'</b></p>'+
     T.o.map(function(o,i){var c='bt-op'+(fin?(i===T.r?' ok':(i===elegida?' no':'')):(i===elegida?' ok':''));return '<button type="button" class="'+c+'" data-op="'+i+'" '+(fin?'disabled':'')+'>'+'ABCD'[i]+'. '+e(o)+'</button>'}).join('')+
     (fin?'<p><b>'+(elegida===T.r?'Respuesta correcta':'La respuesta era la '+'ABCD'[T.r])+'</b> · '+(sel===T.ev?'¡Y encontraste la evidencia!':'La evidencia es la frase en verde.')+'</p><p>'+e(T.x)+'</p><div class="row"><button type="button" data-bt-sig="1">Siguiente texto</button></div>':
      '<div class="row"><button type="button" data-bt-ok="1" '+(elegida===null||sel===null?'disabled':'')+'>Comprobar</button></div>'));
    Array.prototype.forEach.call(MOD.querySelectorAll('[data-fr]'),function(s){function t(){if(fin)return;sel=+s.dataset.fr;pinta(false)}s.addEventListener('click',t);s.addEventListener('keydown',function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();t()}})});
    Array.prototype.forEach.call(MOD.querySelectorAll('[data-op]'),function(b){b.addEventListener('click',function(){elegida=+b.dataset.op;pinta(false)})});
    var ok=MOD.querySelector('[data-bt-ok]');if(ok)ok.addEventListener('click',function(){if(elegida===T.r&&sel===T.ev){sumaAcierto();guardar()}pinta(true)});
    var sg=MOD.querySelector('[data-bt-sig]');if(sg)sg.addEventListener('click',function(){evidencia(n+1)});
  }
  if(!MOD)ventana('');pinta(false);
}

/* Pregunta al reves */
function reves(){
  var ex=examen(),base=azar(pool(ex).filter(function(q){var c=q.opciones.filter(function(o){return o.id===q.respuesta})[0];return c&&c.texto.length>=4})).slice(0,5);
  var qs=base.map(function(q){
    var otras=azar(pool(ex,q.area).filter(function(x){return x.id!==q.id&&x.enunciado!==q.enunciado})).slice(0,3),todas=azar([q].concat(otras)),c=q.opciones.filter(function(o){return o.id===q.respuesta})[0];
    var cort=function(s){s=String(s);return s.length>220?s.slice(0,217)+'…':s};
    return {area:q.area,nivel:q.nivel,enunciado:'La respuesta correcta es: «'+c.texto+'». ¿A cuál de estas preguntas corresponde?',
      opciones:todas.map(function(x,i){return {id:'ABCD'[i],texto:cort(x.enunciado),why:''}}),respuesta:'ABCD'[todas.indexOf(q)],explicacion:'Leer con cuidado qué pide cada pregunta es la mitad del trabajo.'};
  }).filter(function(q){return q.opciones.length===4});
  if(!qs.length){ventana('<h2>Pregunta al revés</h2><p>No hay preguntas suficientes para este examen.</p>');return}
  ventana('');cuestionario('Pregunta al revés',ex,qs,function(ok,res){cuerpo('<h2>'+ok+' de '+res.length+'</h2><p>Entrenar al revés ayuda a leer con cuidado qué pide cada enunciado antes de buscar la respuesta.</p><div class="row"><button type="button" data-bt-otra="1">Otra ronda</button></div>');MOD.querySelector('[data-bt-otra]').addEventListener('click',reves)});
}

/* Mis dudas: lo acertado dudando o fallado estando seguro */
function dudas(){
  var m={};banco().forEach(function(q){m[q.id]=q});
  var qs=D.dudas.map(function(id){return m[id]}).filter(usable);
  if(!qs.length){ventana('<h2>Mis dudas</h2><p>Todavía no hay preguntas aquí. En las lecciones, marca «Seguro», «Dudo» o «Adivino» antes de comprobar: lo que aciertes dudando o adivinando, o falles estando seguro, llega a esta lista.</p>');return}
  ventana('');cuestionario('Mis dudas','Repaso de confianza',azar(qs).slice(0,8),function(ok,res){
    cuerpo('<h2>'+ok+' de '+res.length+'</h2><p>Las que acertaste salieron de la lista. Quedan '+D.dudas.length+'.</p>')},
   {alResponder:function(q,bien){if(bien){D.dudas=D.dudas.filter(function(x){return x!==q.id});guardar()}}});
}

/* Escritura guiada con lista de chequeo (Comunicacion Escrita) */
var TEMAS=['¿Debería ser obligatorio el servicio social para graduarse de la universidad? Toma una posición y defiéndela.','¿El celular en el aula ayuda o perjudica el aprendizaje? Argumenta tu respuesta.','¿Las ciudades deberían dar prioridad al transporte público sobre el carro particular? Defiende tu posición.'];
var CHEQ=['Escribí una tesis clara en el primer párrafo.','Di al menos dos argumentos con ejemplos o datos.','Respondí a una posible objeción.','Usé conectores (además, sin embargo, por lo tanto).','Cerré con una conclusión que retoma la tesis.','Revisé ortografía y puntuación.'];
function escritura(n){
  n=(n|0)%TEMAS.length;var g=D.esc[n]||{t:'',c:[]};
  function cuenta(s){return (String(s).trim().match(/\S+/g)||[]).length}
  ventana('<h2>Escritura guiada</h2><p class="mu">Para Comunicación Escrita de Saber Pro y TyT. Escribe entre 150 y 300 palabras y luego revisa tu texto con la lista. No hay corrección automática: la lista te ayuda a autoevaluarte.</p><p><b>Tema '+(n+1)+' de '+TEMAS.length+':</b> '+e(TEMAS[n])+'</p><textarea data-bt-tx="1" aria-label="Tu texto">'+e(g.t)+'</textarea><p class="mu" data-bt-pal="1"></p>'+
   CHEQ.map(function(c,i){return '<label><input type="checkbox" data-ch="'+i+'" '+(g.c.indexOf(i)>=0?'checked':'')+'> '+e(c)+'</label>'}).join('')+'<p data-bt-res="1"></p><div class="row"><button type="button" data-bt-sig="1">Otro tema</button></div><p class="mu">Tu texto se guarda solo en este dispositivo.</p>');
  var tx=MOD.querySelector('[data-bt-tx]'),pal=MOD.querySelector('[data-bt-pal]'),res=MOD.querySelector('[data-bt-res]');
  function upd(){var w=cuenta(tx.value),c=[].map.call(MOD.querySelectorAll('[data-ch]:checked'),function(x){return +x.dataset.ch});
    pal.textContent=w+' palabras'+(w<150?' · te faltan '+(150-w)+' para el mínimo':w>300?' · te pasaste por '+(w-300):' · buena extensión');
    res.textContent='Lista: '+c.length+' de '+CHEQ.length+(c.length===CHEQ.length&&w>=150&&w<=300?' · ¡Texto completo!':'');
    D.esc[n]={t:tx.value,c:c};guardar()}
  tx.addEventListener('input',upd);[].forEach.call(MOD.querySelectorAll('[data-ch]'),function(x){x.addEventListener('change',upd)});upd();
  MOD.querySelector('[data-bt-sig]').addEventListener('click',function(){escritura(n+1)});
}

/* Album de Colombia: una lamina cada 10 aciertos */
var LAM=[['Valle de Cocora','Quindío. Allí crece la palma de cera, el árbol nacional de Colombia.'],['Caño Cristales','Meta. En temporada, una planta acuática tiñe el río de rojo, amarillo y verde.'],['Desierto de la Tatacoa','Huila. Zona seca famosa por sus cielos despejados para mirar estrellas.'],['Sierra Nevada de Santa Marta','Es la montaña junto al mar más alta del mundo.'],['Chigüiro','Vive en los Llanos Orientales. Es el roedor más grande del mundo.'],['Cóndor de los Andes','Aparece en el escudo de Colombia.'],['Oso de anteojos','Es el único oso nativo de Suramérica.'],['Rana dorada','Vive en la selva del Pacífico y es una de las ranas más venenosas del planeta.'],['Río Amazonas','Pasa por Leticia, en el extremo sur del país.'],['San Andrés','Su mar es conocido como el «mar de los siete colores».'],['Ciudad Perdida','Construida por los tayronas en la Sierra Nevada, siglos antes de la llegada de los españoles.'],['Ballenas jorobadas','Cada año llegan al Pacífico colombiano a tener sus crías.']];
function album(){
  var a=D.aciertos|0,abiertas=Math.min(LAM.length,Math.floor(a/10)),falta=abiertas<LAM.length?10-(a%10):0;
  ventana('<h2>Álbum de Colombia</h2><p>Cada 10 aciertos en la beta destapas una lámina. Tienes <b>'+abiertas+' de '+LAM.length+'</b>.'+(falta?' Te faltan <b>'+falta+'</b> aciertos para la próxima.':' ¡Álbum completo!')+'</p><div class="bt-album">'+
   LAM.map(function(l,i){return i<abiertas?'<div class="bt-lam"><b>'+e(l[0])+'</b><span>'+e(l[1])+'</span></div>':'<div class="bt-lam off">Lámina '+(i+1)+'<br>por descubrir</div>'}).join('')+'</div><p class="mu">Recompensa solo de colección: no se compra ni da ventajas.</p>');
}

/* Por turnos: dos personas en un mismo equipo (salas de computo con pocos equipos) */
function turnos(){
  ventana('<h2>Por turnos</h2><p>Para dos personas en un mismo computador o celular: se turnan las preguntas y suman como equipo. No guarda nombres.</p><div class="row"><input aria-label="Persona 1" data-n1="1" value="Persona 1"><input aria-label="Persona 2" data-n2="1" value="Persona 2"></div><div class="row"><button type="button" data-bt-ini="1">Empezar (8 preguntas)</button></div>');
  MOD.querySelector('[data-bt-ini]').addEventListener('click',function(){
    var n=[MOD.querySelector('[data-n1]').value.trim()||'Persona 1',MOD.querySelector('[data-n2]').value.trim()||'Persona 2'],ex=examen(),pt=[0,0];
    var qs=azar(pool(ex,null,'Básico').concat(pool(ex,null,'Intermedio'))).slice(0,8);
    cuestionario('Por turnos',ex,qs,function(ok){cuerpo('<h2>Equipo: '+ok+' de '+qs.length+'</h2><p>'+e(n[0])+': '+pt[0]+' · '+e(n[1])+': '+pt[1]+'</p><p class="mu">Comenten juntos las que fallaron: explicar en voz alta ayuda a fijar lo aprendido.</p>')},
     {quien:function(i){return n[i%2]},alResponder:function(q,bien){if(bien){var i=qs.indexOf(q);pt[i%2]++}}});
  });
}

/* Reto relampago: 8 preguntas con 20 s cada una; mas puntos por rapidez y por racha */
function relampago(){
  var ex=examen();
  ventana('<h2>Reto relámpago</h2><p>8 preguntas de '+e(ex)+', 20 segundos cada una. Más puntos si respondes rápido y si encadenas aciertos. Si se acaba el tiempo, cuenta como fallada.</p><p class="mu">Tu mejor marca: '+(D.rel.mejor|0)+' puntos.</p><div class="row"><button type="button" data-bt-ini="1">Empezar</button></div>');
  MOD.querySelector('[data-bt-ini]').addEventListener('click',function(){
    var qs=azar(pool(ex,null,'Básico').concat(pool(ex,null,'Intermedio'))).slice(0,8),i=0,pts=0,racha=0,ok=0,t0,tick;
    function pinta(){
      var q=qs[i];t0=Date.now();
      cuerpo('<h2>Reto relámpago</h2><p class="mu">Pregunta '+(i+1)+' de '+qs.length+' · Puntos: <b>'+pts+'</b> · Racha: '+racha+'</p><div class="bt-reloj" data-bt-seg="1">20</div><p class="mu">'+e(q.area)+'</p><p>'+e(q.enunciado)+'</p>'+q.opciones.map(function(o){return '<button type="button" class="bt-op" data-o="'+e(o.id)+'"><b>'+e(o.id)+'.</b> '+e(o.texto)+'</button>'}).join(''));
      Array.prototype.forEach.call(MOD.querySelectorAll('.bt-op'),function(b){b.addEventListener('click',function(){resp(b.dataset.o)})});
    }
    function resp(sel){
      clearInterval(tick);var q=qs[i],seg=(Date.now()-t0)/1000,bien=sel===q.respuesta;
      if(bien){ok++;racha++;var g=10+Math.max(0,Math.round(20-seg))+Math.min(racha-1,5)*2;pts+=g;sumaAcierto(q.area)}else racha=0;
      Array.prototype.forEach.call(MOD.querySelectorAll('.bt-op'),function(b){b.disabled=true;if(b.dataset.o===q.respuesta)b.classList.add('ok');else if(b.dataset.o===sel)b.classList.add('no')});
      var p=document.createElement('div');p.innerHTML='<p><b>'+(bien?'¡Bien!':sel==null?'Se acabó el tiempo.':'No era esa.')+'</b> '+e(q.explicacion||'')+'</p><div class="row"><button type="button" data-bt-sig="1">'+(i<qs.length-1?'Siguiente':'Ver resultado')+'</button></div>';
      MOD.querySelector('[data-bt-cuerpo]').appendChild(p);var s2=p.querySelector('[data-bt-sig]');s2.focus();
      s2.addEventListener('click',function(){i++;if(i<qs.length)pinta();else fin()});
    }
    function fin(){var rec=pts>(D.rel.mejor|0);if(rec)D.rel.mejor=pts;misProg('rel');guardar();
      cuerpo('<h2>'+pts+' puntos</h2><p>Acertaste '+ok+' de '+qs.length+'. '+(rec?'¡Nueva mejor marca!':'Tu mejor marca es '+D.rel.mejor+'.')+'</p><div class="row"><button type="button" data-bt-otra="1">Otro reto</button></div>');
      MOD.querySelector('[data-bt-otra]').addEventListener('click',relampago)}
    tick=setInterval(function(){if(!MOD){clearInterval(tick);return}var sg=Math.max(0,Math.ceil(20-(Date.now()-t0)/1000)),el=MOD.querySelector('[data-bt-seg]');if(el)el.textContent=sg;if(sg<=0&&!MOD.querySelector('[data-bt-sig]'))resp(null)},250);
    pinta();
  });
}

/* Tarjetas de estudio: se voltea, se recuerda y se marca lo que hay que repasar (primero salen esas) */
function tarjetas(){
  var ex=examen(),todas=pool(ex,null,null),rep=D.fc.rep,pri=azar(todas.filter(function(q){return rep[q.id]})),res=azar(todas.filter(function(q){return !rep[q.id]})),mazo=pri.concat(res).slice(0,10),i=0,sab=0;
  if(!mazo.length){ventana('<h2>Tarjetas de estudio</h2><p>Aún no hay preguntas disponibles para este examen.</p>');return}
  ventana('<h2>Tarjetas de estudio</h2><p>Diez tarjetas de '+e(ex)+'. Lee la pregunta, piensa tu respuesta, voltea la tarjeta y marca si la sabías. Las que marques para repasar salen primero la próxima vez.</p><p class="mu">Pendientes de repasar: '+Object.keys(rep).length+'.</p><div class="row"><button type="button" data-bt-ini="1">Empezar</button></div>');
  MOD.querySelector('[data-bt-ini]').addEventListener('click',pinta);
  function pinta(){
    var q=mazo[i];
    cuerpo('<h2>Tarjeta '+(i+1)+' de '+mazo.length+'</h2><p class="mu">'+e(q.area)+'</p><p>'+e(q.enunciado)+'</p><div class="row"><button type="button" data-bt-volt="1">Voltear la tarjeta</button></div>');
    MOD.querySelector('[data-bt-volt]').addEventListener('click',function(){
      var c=q.opciones.filter(function(o){return o.id===q.respuesta})[0];
      var d=document.createElement('div');d.innerHTML='<p><b>Respuesta: '+e(q.respuesta)+'. '+e(c?c.texto:'')+'</b></p><p>'+e(q.explicacion||'')+'</p><div class="row"><button type="button" data-bt-sabia="1">La sabía</button><button type="button" class="g" data-bt-rep="1">Repasar</button></div>';
      MOD.querySelector('[data-bt-cuerpo]').appendChild(d);d.querySelector('[data-bt-sabia]').focus();
      d.querySelector('[data-bt-sabia]').addEventListener('click',function(){delete rep[q.id];sab++;sig()});
      d.querySelector('[data-bt-rep]').addEventListener('click',function(){rep[q.id]=1;sig()});
    });
  }
  function sig(){guardar();i++;if(i<mazo.length)pinta();else cuerpo('<h2>Tarjetas terminadas</h2><p>La sabías '+sab+' de '+mazo.length+'. Pendientes de repasar: '+Object.keys(rep).length+'.</p><div class="row"><button type="button" data-bt-otra="1">Otras diez</button></div>');if(i>=mazo.length)MOD.querySelector('[data-bt-otra]').addEventListener('click',tarjetas)}
}

/* Misiones del dia */
function misiones(){
  var m=misDia(),hechas=m.filter(function(x){return x.hecha}).length;
  ventana('<h2>Misiones del día</h2><p>Tres metas que cambian cada día. Cada misión cumplida suma 5 aciertos a tu Álbum de Colombia.</p><ul class="bt-lista">'+m.map(function(x){return '<li>'+(x.hecha?'✓ ':'')+e(x.t)+' <b>('+Math.min(x.v,x.meta)+' de '+x.meta+')</b></li>'}).join('')+'</ul><p>'+(hechas===3?'¡Cumpliste las tres de hoy! Vuelve mañana.':'Cumplidas: '+hechas+' de 3.')+'</p>');
}

/* Ideas que necesitan servidor, dinero o la fase legal */
function nube(){
  var L=[['Marca de agua por cuenta','Necesita una tabla y una función en Supabase (Mistral) que registren qué variación del banco recibió cada cuenta.'],
   ['El banco llega por partes','Necesita una función en Supabase que entregue lotes con límite por cuenta y aprobación de la dueña.'],
   ['Meta del curso','Necesita grupos o código de clase en la nube.'],
   ['Racha de estudio con un amigo','Necesita invitaciones entre cuentas y reglas de privacidad para menores.'],
   ['Modo aula en vivo','Necesita una sala en tiempo real (Supabase Realtime) y una vista para el docente.'],
   ['Lo que el grupo no entendió','Necesita respuestas anónimas del grupo guardadas en la nube.'],
   ['Semáforo de preguntas','Necesita respuestas anónimas de muchas personas: con un solo celular no hay datos suficientes.'],
   ['Pregunta del día por WhatsApp','Necesita la API de WhatsApp Business (tiene costo) y la autorización del acudiente.'],
   ['Guía de clase de 10 minutos','Espera a que se cierre la fase legal (L1 a L3) antes de compartir material con docentes.']];
  ventana('<h2>Ideas que necesitan servidor</h2><p>Estas ideas no se pueden probar solo en el celular. Quedan listas para cuando la dueña las apruebe.</p><ul class="bt-lista">'+L.map(function(x){return '<li><b>'+e(x[0])+'.</b> '+e(x[1])+'</li>'}).join('')+'</ul>');
}

window.RSBETA={datos:function(){return D},abrir:abrir};
try{render()}catch(_){}
})();
