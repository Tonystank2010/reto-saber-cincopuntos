/* ---- v58: nuevas mecánicas ----
   - Mi fantasma en la liga: guarda tu XP de cada semana (u.wxph) y muestra,
     en la tabla de liga, una fila extra que compara con tu mejor semana
     anterior: compites contra ti mismo.
   - Certificado de progreso: botón en Perfil (pestaña Progreso) que genera
     un PNG 900x600 con nombre, fecha, monedas, aciertos, madurez lectora,
     liga y el avatar propio; se descarga como certificado-reto-saber.png.
   - Dictado en inglés: botón en el lector de cuentos. Escucha una oración
     del cuento en inglés (voz en-US) y escríbela: 5 monedas por acierto
     (similitud del 85% o más).
   - Sello de racha: guarda tu racha récord (u.rx); al superarla ganas
     100 monedas de bono y se muestra en Perfil.
   API window.RS58={sello,fantasma,parecido,estado}. */
(function(){
'use strict';
if(typeof window==='undefined')return;
try{
  var css=document.createElement('style');css.id='rs58css';
  css.textContent=[
   '.rs58gh{border-left:3px dotted var(--br)}',
   '.rs58gh b,.rs58gh span{font-style:italic}',
   '.rs58ov{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:60;padding:12px}',
   '.rs58ov .card{max-width:520px;width:100%;margin:0}',
   '#rs58tx{width:100%;margin:8px 0}',
   '.rs58ok{color:#15803d;font-weight:700}',
   '.rs58no{color:#b91c1c;font-weight:700}'
  ].join('');
  document.head.appendChild(css);
}catch(e){}

function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim()}
function lev(a,b){var m=a.length,n=b.length;if(!m)return n;if(!n)return m;var d=[],i,j;for(i=0;i<=m;i++){d[i]=[i]}for(j=0;j<=n;j++){d[0][j]=j}for(i=1;i<=m;i++)for(j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
function parecido(a,b){a=norm(a);b=norm(b);var L=Math.max(a.length,b.length)||1;return 1-lev(a,b)/L}
function hablar(txt){try{var t=new SpeechSynthesisUtterance(txt);t.lang='en-US';t.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(t)}catch(e){}}
function madurez(u){try{var L=(window.RS54&&RS54.DATOS&&RS54.DATOS.length)||0;if(!L)return 0;var cf=u.cuf||{};var tot=0;for(var i=0;i<L;i++)tot+=Math.min((cf[i]|0),4);return Math.round(tot/(L*4)*100)}catch(e){return 0}}

/* sello de racha: récord y bono de 100 monedas al superarlo */
function sello(){
  var u=U();
  if(!u)return 0;
  if(typeof u.rx!=='number'){u.rx=u.streak|0;save();return 0}
  if((u.streak|0)>(u.rx|0)){u.rx=u.streak|0;u.xp=(u.xp|0)+100;say('Nuevo récord de racha: '+u.rx+' días. Bono de 100 monedas.');save();return u.rx}
  return 0;
}

/* fantasma: historial de XP por semana */
function guardaSemana(u){
  try{
    var w=String(wk());u.wxph=u.wxph||{};
    if((u.wxph[w]|0)!==(u.wxp|0)){
      u.wxph[w]=u.wxp|0;
      var ks=Object.keys(u.wxph).map(Number).sort(function(a,b){return a-b});
      while(ks.length>10){delete u.wxph[String(ks.shift())]}
      save();
    }
  }catch(e){}
}
function fantasmaAnterior(u){
  try{
    var w=Number(wk()),ks=Object.keys(u.wxph||{}).map(Number).filter(function(k){return k<w&&u.wxph[String(k)]>0}).sort(function(a,b){return a-b});
    return ks.length?{wk:ks[ks.length-1],xp:u.wxph[String(ks[ks.length-1])]}:null;
  }catch(e){return null}
}

/* inyecciones DOM tras cada render */
var _r58=render;
render=function(){
  var r=_r58.apply(this,arguments);
  try{
    var u=U();
    if(S&&S.view==='app'&&u){
      sello();guardaSemana(u);
      if(S.tab==='liga')fantasma();
      if(S.tab==='perfil'&&S.ptab==='prog')perfilExtras(u);
      if(S.R)lectorExtras();else cierraDictado();
    }
  }catch(e){}
  return r;
};

function fantasma(){
  var u=U();if(!u)return;
  var cards=document.querySelectorAll('#app .card');
  for(var i=0;i<cards.length;i++){
    var b=cards[i].querySelector('b');
    if(b&&b.textContent.trim().indexOf('Liga ')===0){
      if(cards[i].querySelector('.rs58gh'))return;
      var g=fantasmaAnterior(u);
      var div=document.createElement('div');
      div.className='lg rs58gh';
      var w=String(wk());
      var cur=u.wxph&&u.wxph[w]?u.wxph[w]:0;
      div.innerHTML=g
        ?'<b>TS</b><span>Tu fantasma (semana pasada): '+g.xp+' XP · ahora van '+cur+' XP: '+(cur>=g.xp?'vas por delante del fantasma.':'el fantasma viene '+ (g.xp-cur) +' XP delante.')+'</span>'
        :'<b>TS</b><span>Tu fantasma te espera: termina esta semana para competir contra tu propia marca.</span>';
      cards[i].appendChild(div);
      return;
    }
  }
}

function perfilExtras(u){
  if(document.querySelector('.rs58sel'))return;
  var cards=document.querySelectorAll('#app .card');
  for(var i=0;i<cards.length;i++){
    if(cards[i].textContent.indexOf('racha')>=0){
      var d=document.createElement('div');
      d.className='card rs58sel';
      d.innerHTML='<b>Sello de racha y certificado</b>'
        +'<p class="mu">Tu racha récord es de '+(u.rx|0)+' día(s). Cuando la superes, ganas 100 monedas de bono.</p>'
        +'<p class="mu">Descarga tu certificado de progreso en PNG con tus monedas, aciertos, madurez lectora y tu avatar.</p>'
        +'<button class="g" data-a="rs58cert">Descargar certificado</button>';
      cards[i].insertAdjacentElement('afterend',d);
      return;
    }
  }
}

function lectorExtras(){
  if(document.querySelector('.rs58dct'))return;
  var rq=document.querySelector('#app button[data-a="rq"]');
  if(rq&&rq.parentElement){
    var b=document.createElement('button');
    b.className='g rs58dct';b.setAttribute('data-a','rs58dict');
    b.textContent='Dictado en inglés';
    rq.parentElement.appendChild(b);
  }
}

/* dictado en inglés */
function cierraDictado(){var o=document.getElementById('rs58ov');if(o)o.remove()}
A.rs58dict=function(){
  cierraDictado();
  if(!S.R)return;
  var c=(window.RS54&&RS54.DATOS&&RS54.DATOS[S.R.c|0])||null;
  if(!c)return;
  var frzs=c.en&&c.en.length?c.en:c.s;
  if(!S.R.t)S.R.t={};
  if(typeof S.R.t.dc!=='number')S.R.t.dc=0;
  S.R.t.hits=S.R.t.hits||0;
  var ov=document.createElement('div');ov.id='rs58ov';ov.className='rs58ov';
  ov.innerHTML=['<div class="card"><b>Dictado en inglés</b>',
   '<p class="mu">Escucha la oración '+(S.R.t.dc+1)+' de '+frzs.length+' y escríbela en inglés. Ganas 5 monedas por cada acierto (85% de similitud o más).</p>',
   '<div id="rs58fb" class="mu"></div>',
   '<input id="rs58tx" type="text" autocomplete="off" placeholder="Escribe lo que escuchas (en inglés)">',
   '<div class="row"><button class="g" data-a="rs58say">Escuchar</button>',
   '<button class="g" data-a="rs58chk">Comprobar</button>',
   '<button class="g" data-a="rs58cls">Cerrar</button></div></div>'].join('');
  document.body.appendChild(ov);
  hablar(frzs[S.R.t.dc]);
};
A.rs58say=function(){
  if(!S.R)return;var c=(window.RS54&&RS54.DATOS&&RS54.DATOS[S.R.c|0]);if(!c)return;
  var frzs=c.en&&c.en.length?c.en:c.s;
  try{S.R.t=S.R.t||{}}catch(e){}
  var i=(S.R.t&&typeof S.R.t.dc==='number')?S.R.t.dc:0;
  hablar(frzs[i]);
};
A.rs58chk=function(){
  if(!S.R)return;var c=(window.RS54&&RS54.DATOS&&RS54.DATOS[S.R.c|0]);if(!c)return;
  var frzs=c.en&&c.en.length?c.en:c.s;
  var i=S.R.t.dc,inp=document.getElementById('rs58tx'),fb=document.getElementById('rs58fb');
  if(!inp||!fb)return;
  if(parecido(inp.value,frzs[i])>=.85){
    S.R.t.hits=(S.R.t.hits|0)+1;
    fb.innerHTML='<span class="rs58ok">Correcto. Aciertos: '+(S.R.t.hits)+'.</span>';
    if(i<frzs.length-1){
      S.R.t.dc=i+1;
      fb.innerHTML+='<br><span class="mu">Siguiente oración: '+(S.R.t.dc+1)+' de '+frzs.length+'.</span>';
      hablar(frzs[S.R.t.dc]);
    }else fb.innerHTML+='<br><span class="mu">Última oración completada. Cierra el dictado para cobrar tus monedas.</span>';
  }else fb.innerHTML='<span class="rs58no">Todavía no. Escucha de nuevo y prueba otra vez.</span>';
};
A.rs58cls=function(){
  var h=0;try{h=(S.R&&S.R.t&&(S.R.t.hits|0))||0}catch(e){}
  cierraDictado();
  if(h>0){var u=U();u.xp=(u.xp|0)+h*5;u.wxp=(u.wxp|0)+h*5;save();say('Dictado: '+h+' acierto(s), +'+h*5+' monedas.');render()}
};

/* certificado de progreso en PNG */
A.rs58cert=function(){
  try{
    var u=U();if(!u)return;
    var cv=document.createElement('canvas');cv.width=900;cv.height=600;
    var x=cv.getContext('2d');
    if(!x)return;
    x.fillStyle='#f8fafc';x.fillRect(0,0,900,600);
    x.strokeStyle='#4f46e5';x.lineWidth=10;x.strokeRect(24,24,852,552);
    x.fillStyle='#1e293b';x.textAlign='center';
    x.font='bold 40px Georgia, serif';
    x.fillText('Certificado de progreso',450,110);
    x.font='22px Georgia, serif';
    x.fillText('Reto Saber - CInco Puntos',450,150);
    x.font='bold 34px Georgia, serif';
    x.fillText(String(u.name||'Estudiante'),450,240);
    x.font='20px Georgia, serif';
    var f=new Date();
    x.fillText('Fecha: '+f.toLocaleDateString('es-CO'),450,300);
    x.fillText('Monedas: '+Math.max(0,(u.xp|0)-(u.gasto||0)),450,340);
    x.fillText('Aciertos: '+(u.ok|0)+' de '+(u.tot|0),450,375);
    x.fillText('Madurez lectora: '+madurez(u)+' %',450,410);
    x.fillText('Liga: '+((typeof LG!=='undefined'&&LG[u.liga])||''),450,445);
    var desc=function(cv2,u2){
      try{
        var a=document.createElement('a');
        a.download='certificado-reto-saber.png';
        a.href=cv2.toDataURL('image/png');
        document.body.appendChild(a);a.click();a.remove();
        say('Certificado descargado.');
      }catch(e){}
    };
    var av='';
    try{if(window.RS37&&RS37.avatarSVG)av=RS37.avatarSVG(DB.pref,'happy')||''}catch(e){}
    if(av){
      var img=new Image();
      img.onload=function(){try{x.drawImage(img,650,180,160,160)}catch(e){}desc(cv,u)};
      img.onerror=function(){desc(cv,u)};
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(av);
    }else desc(cv,u);
  }catch(e){say('Tu navegador no permite generar el certificado.')}
};

window.RS58={sello:sello,parecido:parecido,fantasma:fantasmaAnterior,
  estado:function(){try{var u=U();return{rx:u.rx|0,wxph:u.wxph||{}}}catch(e){return null}}};
})();
