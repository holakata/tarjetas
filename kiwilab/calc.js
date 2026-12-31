/* Fórmulas de Kiwi Lab. Sin pantalla: solo números. */
const SUGERIDO={vidaHoras:5000,watts:95,tarifaLuz:0.25,extraLuz:10,mantenimiento:30,merma:10,
  margenMin:40,margenMay:25,descFijo:5,cantidadMay:12,comision:0,itbms:0,margenPiso:15,
  precioImpresora:588.49,precioKilo:25.67,tarifaHora:4,envio:6.5,abono:50,colorExtra:20,dctoMay:30,promo:10};
function num(v){
  if(typeof v==='number')return isFinite(v)?v:0;
  let s=String(v??'').replace(/[^\d.,-]/g,'');
  if(s.includes('.'))s=s.replace(/,/g,'');
  else if(/^\d{1,3}(,\d{3})+$/.test(s))s=s.replace(/,/g,'');
  else s=s.replace(',','.');
  const n=parseFloat(s);return isFinite(n)?Math.max(0,n):0;
}
/* precio cerrado: sube al siguiente .25, .50, .75 o .99, nunca baja */
function cierra(p){p=Math.round(p*1e6)/1e6;if(p<=0)return 0;const b=Math.floor(p),r=Math.round((p-b)*1e6)/1e6;
  if(!r&&b)return b+.25;for(const e of[.25,.5,.75,.99])if(r<=e)return Math.round((b+e)*100)/100;return b+1.25}
/* c: datos de la pieza. aj: ajustes. fil: función id -> precio por kg */
function calcular(c,aj,precioKg){
  const a={...SUGERIDO,...aj},n=Math.max(1,num(c.porTanda)),q=Math.max(1,num(c.cantidad));
  const falta=[];
  let gramos=0,material=0;
  for(const f of c.filamentos||[]){
    const g=num(f.gramos),p=f.id?precioKg(f.id):num(f.precio)||num(a.precioKilo);
    if(!g)continue;
    gramos+=g/n;material+=g*p/1000/n;
    if(!p&&!falta.includes('precio del filamento'))falta.push('precio del filamento');
  }
  if(!gramos)falta.unshift('gramos');
  const h=(num(c.horas)+num(c.minutos)/60)/n;
  if(!h)falta.push('horas de impresión');
  const luz=h*a.watts/1000*a.tarifaLuz*(1+a.extraLuz/100);
  const vida=a.vidaHoras||SUGERIDO.vidaHoras,imp=num(a.precioImpresora);
  if(!imp)falta.push('precio de la impresora');
  const maquina=h*imp/vida,mant=maquina*a.mantenimiento/100;
  const horasMano=num(c.minTrabajo)/60+num(c.horasDiseno)/q;
  if(horasMano&&!num(a.tarifaHora))falta.push('valor de tu hora');
  const mano=horasMano*num(a.tarifaHora),extras=num(c.extras);
  /* no frenan el precio, pero se avisa que no están: un 0 escrito cuenta como respuesta */
  const vacio=v=>String(v??'').trim()==='',sin=[];
  if(vacio(c.minTrabajo)&&vacio(c.horasDiseno))sin.push('tu trabajo');
  const sub=material+luz+maquina+mant+mano+extras,merma=sub*a.merma/100,costo=sub+merma;
  const precio=(tipo,fijo)=>{
    const m=(tipo==='may'?a.margenMay:a.margenMin)/100,com=a.comision/100;
    if(m+com>=.95)return{precio:0,ganancia:0,margen:0,mal:true};
    let p=cierra(costo/(1-m-com));if(fijo)p=(Math.round(p*100)-Math.round(p*a.descFijo))/100;
    const g=p-costo-p*com;
    return{precio:p,ganancia:g,margen:p?g/p*100:0,porHora:h?g/h:0,conItbms:p*(1+a.itbms/100)};
  };
  return{gramos,horas:h,n,q,costo,falta,sin,
    partes:[['Material',material],['Luz',luz],['Desgaste de la impresora',maquina],['Mantenimiento',mant],['Mano de obra',mano],['Empaque y extras',extras],['Merma',merma]],
    precios:{min:precio('min',0),minF:precio('min',1),may:precio('may',0),mayF:precio('may',1)}};
}
if(typeof module!=='undefined')module.exports={calcular,cierra,num,SUGERIDO};
