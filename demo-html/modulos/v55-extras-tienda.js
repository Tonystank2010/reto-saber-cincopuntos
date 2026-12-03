/* ---- v55: consumibles de la tienda se activan al jugar ----
   Comprados en v42 (k 'dx','ch','tt'):
   - Boleto doble monedas (u.x2): mientras este activo, la ganancia que paga
     fin() (el mismo numero de monedas otra vez) se paga doble: el XP recien
     ganado se vuelve a sumar a la cartera. OJO: x2 es una fecha en ms, nunca
     se compara con |0 (la truncacion a 32 bits la rompe).
   - Chaleco anti-error (u.ch): el proximo error de leccion no quita vida; el
     cobro se intercepta en la accion answer del demo (parche ahi, en el
     injector instalador).
   - Pase contrarreloj (u.pase): la proxima contrarreloj dura 30% mas; se
     consume sola al iniciarla.
   API window.RS55={dobles,chalecos,pases}. */
(function(){
'use strict';
if(typeof window==='undefined')return;

/* 1) Boleto doble monedas: envuelve fin() y duplica el XP recien ganado.
   OJO: x2 guarda una fecha en ms (muy grande para 32 bits): nunca usar |0
   con ella, porque la truncacion la vuelve negativa y el boleto "no esta
   activo" nunca. Eso era el fallo del doble. */
try{
  if(typeof fin==='function'){
    var _fin55=fin;
    fin=function(){
      var u0=null;try{u0=U()}catch(e){}
      var x0=u0?(u0.xp|0):0;
      var r=_fin55.apply(this,arguments);
      try{
        var u=U();
        if(u&&u.x2>Date.now()){
          var g=(u.xp|0)-x0;
          if(g>0){u.xp=(u.xp|0)+g;u.wxp=(u.wxp|0)+g;say('Boleto doble: ganas '+g+' monedas extra.');save()}
        }
      }catch(e){}
      return r;
    };
  }
}catch(e){}

/* 2) Pase contrarreloj: envuelve la accion con original y estira la duracion
   una vez. No se redefinimos desde cero: sinAudio vive dentro de una IIFE del
   nucleo y no es visible desde los modulos; al envolver el original, la
   creacion de preguntas queda en manos del nucleo. */
try{
  var _con55=A.con;
  Object.assign(A,{
    con:function(){
      var r=_con55.apply(this,arguments);
      try{
        var u=U();
        if(S&&S.L&&S.L.kind==='con'&&u&&(u.pase|0)>0){
          S.L.dur=Math.round((S.L.dur|0)*1.3);
          u.pase=(u.pase|0)-1;save();render();
          say('Pase usado: esta contrarreloj dura 30% mas.');
        }
      }catch(e){}
      return r;
    }
  });
}catch(e){}

window.RS55={
  dobles:function(){try{var u=U();return (u&&u.x2>Date.now())?Math.ceil(Math.max(0,u.x2-Date.now())/3600000):0}catch(e){return 0}},
  chalecos:function(){try{return U().ch|0}catch(e){return 0}},
  pases:function(){try{return U().pase|0}catch(e){return 0}}
};
})();
