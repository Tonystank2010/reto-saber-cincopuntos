/* ---- v59: practicas de lectura larga (Lectura critica) ----
   Tres textos continuos (150-200 palabras, originales, contexto colombiano)
   con 4 preguntas cada uno. La leccion usa el kind 'tx': el fin() general del
   demo paga 5 monedas por acierto y no toca ni u.done ni u.cuf, asi que no
   interfiere con las lecciones normales ni con los cuentos.
   La tarjeta se inserta en el Camino, despues de la tarjeta de Cuentos.
   API window.RS59={TX,total}. */
(function(){
'use strict';
if(typeof window==='undefined')return;
var TX=[
{t:'La fábrica de velas que no duerme',
 x:'En un barrio obrero de Barrancabermeja, la fábrica de velas La Luz empieza a trabajar cuando la ciudad se apaga. A las diez de la noche entra el primer turno, dirigido por doña Ximena, que aprendió el oficio de su madre. La cera llega en bloques amarillos, se derrite en tachos enormes y se vuelve un charco espeso y perfumado. Los operarios sumergen las mechas una y otra vez, esperando entre pasada y pasada porque el endurecimiento no admite prisa. En ese esperar, doña Ximena cuenta historias: la del año en que un apagón de tres días hizo inolvidable su producción, y la del invierno en que las velas se vendieron antes de enfriarse. Cuando el primer camión sale a las cuatro de la mañana, las velas van a tiendas de pueblo, a iglesias pequeñas y a un asiduo grupo de clientes que las usa en sus velorios y cumpleaños. Doña Ximena dice que el negocio de la luz aprendida de noche tiene una regla simple: nada sustituye a la constancia, porque nadie compra velas lejanas ni promesas incumplidas; se compra la vela que está al alcance y que enciende en la primera cerilla. Por eso su fábrica no busca vender más rápido, sino encenderse cada noche sin fallar, una tacha a la vez.',
 q:[{c:'Idea central',e:'¿Cuál es la idea principal del texto?',
     o:[['La fábrica funciona de noche con constancia y oficio aprendido.','El texto recorre la jornada nocturna y termina en esa regla de la constancia.'],['Las velas de Barrancabermeja son las mejores del país.','El texto no hace comparaciones entre fábricas.'],['La cera se derrite rápido si se calienta mucho.','Es un detalle del proceso, no la idea central.'],['El apagón fue el mejor año de ventas.','Fue un momento memorable, no el eje del texto.']],
     r:'A',ex:'El texto narra la rutina nocturna y termina en la regla de la constancia que la sostiene.',p:'Mira cómo cierra doña Ximena.'},
    {c:'Inferencia',e:'¿Por qué decimos que la fábrica "no duerme"?',
     o:[['Porque trabaja durante la noche, cuando el resto de la ciudad descansa.','El primer turno entra a las diez de la noche y el camión sale a las cuatro.'],['Porque nadie extraña a los empleados.','No aparece nada semejante.'],['Porque la cera se derrite al amanecer.','El detalle del derretido es el inicio del proceso.'],['Porque Ximena no deja entrar a nadie.','No sucede.']],
     r:'A',ex:'El horario nocturno de la producción es lo que hace que la fábrica "no duerma".',p:'Piensa en qué horario trabajan.'},
    {c:'Vocabulario',e:'En el texto, ¿qué significa "asiduo" al hablar de los clientes?',
     o:[['Que van con constancia y frecuencia.','Asiduo indica asistencia frecuente.'],['Que compran velas caras.','No es cuestión de precio.'],['Que llegan en la madrugada.','El detalle del horario es de la fábrica, no de los clientes.'],['Que son nuevos este año.','No hay tiempo en la descripción.']],
     r:'A',ex:'Un cliente asiduo es un cliente frecuente y constante.',p:'Piensa en qué tipo de persona asiste siempre.'},
    {c:'Propósito del texto',e:'¿Qué busca transmitir el párrafo final de la fábrica?',
     o:[['Que la constancia vale más que la velocidad del negocio.','El cierre contrasta vender rápido con encenderse cada noche sin fallar.'],['Que hay que producir solo de día.','La fábrica funciona de noche.'],['Que el apagón fue una desgracia definitiva.','Al contrario, fue un recuerdo memorable.'],['Que las velas se compran baratas.','El precio no aparece en el texto.']],
     r:'A',ex:'El cierre señala la constancia como la regla del negocio de la luz.',p:'Fíjate en las dos frases finales.'}]},
{t:'El mercado de los sábados en el páramo',
 x:'Cada sábado, la troje del páramo se convierte en mercado: unas mesas de madera cargadas de papas criollas, habas de palo y una sola clase de tomate de árbol que crece en los costados del camino. Los vendedores llegan antes del alba, porque las nieblas del páramo tapan el térmico de la montaña y conviene caminar despacio. Doña Fidelia vende desde hacía veinte años y decía que el frío se negocia: se negocia en mantas, en gasolineras pequeñas y en el pan de yuca que su nieto asa en la esquina. Al medio día, los compradores de los pueblos cercanos llenan sus morrales con prodigiosa precisión: cada libra va al mismo precio, sin regateo, desde que los vendedores del páramo acordaron un solo precio por unidad. Ese acuerdo llegó después de décadas de desacuerdos, cuando el que garantizaba el precio terminaba vendiendo a media fuerza. Hoy el mercado termina temprano, comenta doña Fidelia, porque cada quien representa una sola tabla con su misma producción, y el precio acordado le alcanza a todos para la camioneta y aún para el invierno. El páramo sigue frío, pero la mesa de las mesas de madera se volvió un ejemplo de unidad para las veredas vecinas que todavía discuten.',
 q:[{c:'Idea central',e:'¿Cuál es la idea principal del texto?',
     o:[['El acuerdo de un precio común transformó la vida del mercado del páramo.','El texto construye todo alrededor de ese acuerdo y de sus efectos.',],['El páramo es demasiado frío para sembrar.','Claramente sí se siembra y se vende ahí.'],['El tomate de árbol es lo más rentable.','Aparece como un cultivo de los costados, no como eje.'],['Los compradores llegan al atardecer.','Llegan al medio día y compran a precio fijo.']],
     r:'A',ex:'El acuerdo de precio único y sus efectos en el mercado es lo que celebra el texto.',p:'Mira qué cambió el acuerdo.'},
    {c:'Inferencia',e:'¿Por qué el mercado "termina temprano" ahora?',
     o:[['Porque el precio acordado agiliza el intercambio y beneficia a los vendedores.','Sin regateo, cada libra se cobra igual y la venta avanza.'],['Porque los compradores ya no llegan.','Llegan al medio día.'],['Porque el frío obliga a cerrar.','El frío se negocia con mantas.'],['Porque los caminos se cerraron.','No se habla de cierres.']],
     r:'A',ex:'El precio único eliminó el regateo y la venta de media fuerza, así todo avanza más rápido.',p:'Compara el pasado con el presente del mercado.'},
    {c:'Vocabulario',e:'En el texto, ¿qué significa que el comprador llena el morral "con prodigiosa precisión"?',
     o:[['Que pesa y maneja sus compras con mucha exactitud.','La precisión es la exactitud con la que se compra.'],['Que se demora vendiendo.','No se habla de demoras del comprador.'],['Que lleva muchos morrales.','Solo se menciona uno.'],['Que compra sin mirar.','Es lo contrario de la precisión.']],
     r:'A',ex:'La precisión se refiere a la exactitud con la que se compra cada libra.',p:'Mira quién define el precio.'},
    {c:'Propósito del texto',e:'¿Qué quiere enseñar la historia del mercado?',
     o:[['Los acuerdos justos entre vendedores benefician a toda la comunidad.','El texto termina comparando su ejemplo con las veredas que aún discuten.'],['Hay que caminar despacio en la niebla.','Es un consejo del texto, no su enseñanza central.'],['El pan de yuca debe asarse siempre.','Es un detalle del nieto.'],['El precio libre es mejor que el precio acordado.','El texto muestra lo contrario.']],
     r:'A',ex:'La enseñanza es que el acuerdo justo organiza el mercado y sirve de ejemplo.',p:'Fíjate en el último párrafo.'}]},
{t:'La renovación del colegio Campamento',
 x:'El colegio Campamento, en la cabecera municipal de Tuluá, fue renovado por completo dos años después de que una tormenta se llevara el techo del aula principal. Empezaron con la biblioteca, porque cada tarde los estudiantes se sentaban tras el portón a leer a la luz de la farola y eso indignó a una vecina generosa que donó el primer lote de maderas. Luego llegaron los padres de familia con ladrillos de su propia fabricación; el maestro de tecnología trazó con los jóvenes la nueva aula sobre un plano que dibujaron en el piso del patio. Las decisiones se tomaban en asamblea: se votaba con la mano levantada y palos de contabilidad graficados en una hoja de papel. Cuando el techo nuevo terminó, fue un techo colectivo: cada tramo llevaba el nombre de quien lo financió, y el meridiano del patio quedó marcado con una placa que dice la fecha. Hoy, cuando llueve, las clases no se suspenden; los estudiantes pasan a la biblioteca comunitaria y los padres traen refrigerios. La lección del colegio Campamento es sencilla: cuando la comunidad construye, la tormenta dejó de ser un desastre y se volvió una maestra.',
 q:[{c:'Idea central',e:'¿Cuál es la idea principal del texto?',
     o:[['La comunidad entera reconstruyó el colegio y eso lo hizo más fuerte.','El texto recorre la reconstrucción colectiva y termina en esa lección.'],['Las tormentas destruyen los colegios rurales.','Es el inicio del relato, no su mensaje.'],['La biblioteca debe hacerse primero','Fue la primera obra, no la idea central.'],['El techo tomará el nombre de quien financió.','Eso es un detalle decorativo del techo.']],
     r:'A',ex:'La reconstrucción colectiva es el hilo del texto completo.',p:'Mira quién hizo cada parte.'},
    {c:'Inferencia',e:'¿Por qué la vecina donó el primer lote de maderas?',
     o:[['Porque la indignó ver a los estudiantes leyendo a la luz de una farola tras el portón.','Su gesto nació de esa situación.'],['Porque le sobraba madera.','El texto no lo dice.'],['Porque el colegio le pagó después.','No se habla de pago.'],['Porque era maestra del colegio.','Solo aparece como vecina generosa.']],
     r:'A',ex:'La escena de los estudiantes leyendo a la farola la motivó a donar.',p:'Relee la primera parte.'},
    {c:'Vocabulario',e:'En el texto, ¿qué significa "indignó" a la vecina?',
     o:[['Le causó rabia o inconformidad ante una situación injusta.','Indignarse es enojarse por algo que se siente injusto.'],['Le causó dolor de cabeza.','Un malestar físico no cabe aquí.'],['Le causó vergüenza ajena.','La vergüenza es un sentimiento distinto.'],['Le causó nostalgia.','La nostalgia es una emoción diferente.']],
     r:'A',ex:'La indignación es la rabia que produce una injusticia o descuido.',p:'Piensa qué sintió la vecina ante esa escena.'},
    {c:'Propósito del texto',e:'¿Qué quiere enseñar la frase final del colegio?',
     o:[['Que la construcción colectiva transforma la adversidad en aprendizaje.','La tormenta "se volvió una maestra" gracias a la comunidad.'],['Que los colegios deben estar lejos de la tormenta.','No es cuestión de ubicación.'],['Que las clases no deben suspenderse jamás.','El texto explica cómo se resumió la clase, no prohibiciones.'],['Que hay que votar siempre a mano alzada.','Es un detalle de la asamblea, no el mensaje.']],
     r:'A',ex:'La lección final une comunidad, adversidad y aprendizaje.',p:'Relee la última oración.'}]}
];
window.RS59={TX:TX,total:TX.length};
try{
  if(typeof cq==='function')TX.forEach(function(t,i){t.qs=t.q.map(function(x,j){return cq('tx59'+i+j,x.c,x.e,x.o,x.r,x.ex,x.p)})});
}catch(e){}
/* tarjeta en el Camino: se inserta tras la tarjeta de Cuentos */
var _r59=render;
render=function(){
  var r=_r59.apply(this,arguments);
  try{tarjeta()}catch(e){}
  return r;
};
function tarjeta(){
  if(!S||S.view!=='app'||S.tab!=='camino'||S.L||S.R)return;
  var cards=document.querySelectorAll('#app .card');
  for(var i=0;i<cards.length;i++){
    var b=cards[i].querySelector('b');
    if(b&&b.textContent.trim().indexOf('Cuentos')===0){
      if(cards[i].nextElementSibling&&cards[i].nextElementSibling.id==='rs59tar')return;
      var d=document.createElement('div');
      d.id='rs59tar';d.className='card';
      var h='<b>Prácticas de lectura larga</b><p class="mu">'+TX.length+' textos continuos de Lectura crítica (150 a 200 palabras) con 4 preguntas cada uno. Lee con calma: ganas 5 monedas por acierto.</p>';
      h+=TX.map(function(t,i){
        return '<div class="rs54st"><b>'+esc(t.t)+'</b><details><summary class="mu">Leer el texto</summary><p>'+esc(t.x)+'</p></details>'
          +'<button class="opt" data-a="tx" data-v="'+i+'">Responder las 4 preguntas</button></div>';
      }).join('');
      d.innerHTML=h;
      cards[i].insertAdjacentElement('afterend',d);
      return;
    }
  }
}
A.tx=function(v){
  var t=TX[v|0];if(!t||!t.qs)return;
  S.L=mk('tx',t.qs,{});
  render();
};
})();
