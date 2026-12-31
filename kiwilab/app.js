{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const usd=n=>'$'+(Number(n)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const cost=n=>n>0&&n<.01?'menos de $0.01':usd(n);
const n1=n=>(Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:1});
const hoy=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fecha=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?new Date(s+'T12:00').toLocaleDateString('es-PA',{day:'numeric',month:'short',year:'numeric'}):'';
/* a la vista, lo de todos los días; lo demás vive en Más */
const TABS=[['calc','Calculadora'],['catalogo','Catálogo'],['cotizar','Cotizar'],['todo','Más']],OTRAS=[['gastos','Dinero'],['filamento','Filamento'],['mercado','Mercado'],['ajustes','Ajustes']],SECC=[...TABS,...OTRAS];
const LINEAS=['Gaming','Sensoriales','Hogar','Empresas y souvenirs','Combos','Otra'],LCOL={Combos:'#8fb8ef',Gaming:'#4FC3F7',Sensoriales:'#8BC34A',Hogar:'#FDD835','Empresas y souvenirs':'#FB8C00',Otra:'#cfdcee'};
const EDADES=['','Desde 3 años','Desde 6 años','Desde 8 años','Desde 12 años','Adultos'];
const seguro=p=>[p.edad,p.chicas?'tiene piezas pequeñas, no es para menores de 3 años':''].filter(Boolean).join(', ').replace(/^./,x=>x.toLowerCase());
const ESTADOS=['Idea','Boceto','En validación','Piloto','A la venta','En pausa'];
/* Extras que se compran por unidad. El clic se cuenta solo, con los botones del clicker. */
const EXT0=[{id:'argolla',nombre:'Argolla',precio:''},{id:'clic',nombre:'Clic (para clickers)',precio:''},{id:'bolsita',nombre:'Bolsita',precio:''}];
/* Tipos para comparar con lo que cobran otros. El precio sale de Mercado: solo cuentan los minoristas confirmados. */
const TIPOS=['Llavero','Abridor de latas','Clicker','Figura articulada','Soporte de celular','Base de control','Portavasos','Gancho para bolso','Cover para tarjeta','Otro'];
const calle=t=>{if(!t)return null;const x=D.mercado.filter(m=>m.clase===t&&m.confirmado&&num(m.precio)&&m.tipo!=='Mayorista').map(m=>num(m.precio)).sort((a,b)=>a-b),n=x.length;
  return n?{n,min:x[0],max:x[n-1],medio:n%2?x[(n-1)/2]:(x[n/2-1]+x[n/2])/2}:null};
const uni=n=>n<1&&Math.abs(n*100-Math.round(n*100))>1e-6?'$'+n.toFixed(3):usd(n);
const D={ventas:[],extras:EXT0,piezas:[],filamentos:[],gastos:[],mercado:[],movimientos:[]},listo={};
let aj={},ajListo=false,db=null,tab='calc',ocupado=false;
const nueva=()=>({cliente:'min',fijo:false,v:3,tipo:'',mg:{},cantidad:'1',cama:'',minCama:'',clicker:false,botones:'',colores:1,yaColor:false,ex:{},nombre:'',filamentos:[{id:'',gramos:''}],horas:'',minutos:'',minTrabajo:'',horasDiseno:'',extras:'',piezaId:''});
/* Antes los minutos eran por cama y los datos podían ser de la cama llena: se pasan a una sola pieza */
const alDia=c=>{if(c.v===3)return{...nueva(),...c};const q=Math.round(num(c.cantidad)),n=c.base==='cama'&&q>1?Math.round(num(c.cama))||1:1,o={...nueva(),...c,v:3};delete o.base;
  if(n>1){o.filamentos=(c.filamentos||[]).map(f=>({...f,gramos:+(num(f.gramos)/n).toFixed(2)}));const m=Math.round((num(c.horas)*60+num(c.minutos))/n);o.horas=Math.floor(m/60);o.minutos=m%60}
  if(q>1&&String(c.minTrabajo??'').trim()!==''){o.minCama=c.minTrabajo;o.minTrabajo='0'}return o};
let C=nueva();
try{const s=JSON.parse(localStorage.getItem('kiwi-calc2'));if(s&&Array.isArray(s.filamentos))C=alDia(s)}catch{}
const guardaC=()=>{try{localStorage.setItem('kiwi-calc2',JSON.stringify(C))}catch{}};
const fil=id=>D.filamentos.find(f=>f.id===id),porKg=f=>f&&num(f.peso)?num(f.precio)/num(f.peso)*1000:0;
const kg=id=>porKg(fil(id));
const nomFil=f=>[f.color,f.tipo,f.marca].filter(Boolean).join(' · ');
const toast=t=>{const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,3500)};
const aviso=t=>{$('#aviso').hidden=!t;$('#aviso .in').textContent=t||''};

/* navegación */
$('#nav').innerHTML=TABS.map(([k,t])=>`<a href="#${k}">${t}</a>`).join('');
const ir=()=>{const h=location.hash.slice(1);tab=SECC.some(t=>t[0]===h)?h:'calc';const act=TABS.some(t=>t[0]===tab)?tab:'todo';
  for(const [k] of SECC)$('#'+k).hidden=k!==tab;
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+act?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))};
const irA=k=>{location.hash=k;ir();scrollTo(0,0)};
addEventListener('hashchange',ir);

/* calculadora */
const CAMPOS=['botones','nombre','cantidad','cama','minCama','horas','minutos','minTrabajo','horasDiseno','extras'];
const cuantas=(c=C)=>Math.max(1,Math.round(num(c.cantidad))),tp=()=>C.cliente+(C.fijo?'F':''),A=()=>({...SUGERIDO,...aj});
const vacio=v=>String(v??'').trim()==='';
/* Gramos, horas y minutos son de UNA pieza. Lo que se hace una vez por cama se reparte entre las piezas. */
const pct=(c,k)=>{const a=A(),v=t=>vacio(c.mg?.[t])?null:num(c.mg[t]);return k==='min'?v('min')??a.margenMin:v('may')??Math.min(a.margenMay,pct(c,'min'))};
const cuenta=(c=C)=>{const q=cuantas(c),cama=q>1?Math.round(num(c.cama)):0,camas=cama?Math.ceil(q/cama):0,mc=q>1?num(c.minCama):0,porPieza=num(c.minTrabajo),
  min=vacio(c.minTrabajo)&&!mc?'':porPieza+mc*camas/q,nb=c.clicker?Math.round(num(c.botones)):0,
  usa=D.extras.map(x=>({...x,n:x.id==='clic'&&c.clicker?nb:Math.round(num(c.ex?.[x.id]))})).filter(x=>x.n>0),ext=usa.reduce((s,x)=>s+x.n*num(x.precio),0),
  /* al cambiar de color se bota filamento y tiempo una vez por cama: con varias piezas por cama se reparte */
  nc=Math.max(Math.round(num(c.colores))||1,c.filamentos.filter(f=>num(f.gramos)).length),pc=c.yaColor?0:(nc-1)*num(A().colorExtra)/100*(camas?camas/q:1),k=1+pc,
  r=calcular({...c,cantidad:q,porTanda:1,minTrabajo:min,extras:num(c.extras)+ext,filamentos:c.filamentos.map(f=>({...f,gramos:num(f.gramos)*k})),horas:(num(c.horas)+num(c.minutos)/60)*k,minutos:0},{...aj,margenMin:pct(c,'min'),margenMay:pct(c,'may')},kg);
  r.prov=r.sin.length>0;if(vacio(c.extras)&&!usa.length)r.sin.push('extras');
  if(mc&&!cama)r.falta.push('cuántas caben en una cama');
  if(c.clicker&&!nb)r.falta.push('cuántos botones tiene');
  if(c.clicker&&!D.extras.some(x=>x.id==='clic'))r.falta.push('el extra Clic');
  for(const x of usa)if(!num(x.precio))r.falta.push('precio de '+x.nombre.toLowerCase());
  r.usa=usa;r.ext=ext;r.otro=num(c.extras);r.pc=pc;r.nc=nc;r.k=k;r.camas=camas;r.minTotal=porPieza*q+mc*camas+num(c.horasDiseno)*60;r.horasTotal=r.horas*q;
  r.calle=calle(c.tipo);return r};
/* el porcentaje que hace falta para llegar a un precio */
const pctPara=(costo,p)=>{const x=Math.floor((1-costo/p-A().comision/100)*1e4)/100;return x>0&&x+A().comision<95?x:0};
/* Clickers: con los datos de un modelo de N botones se estima el de 1 a 6. Gramos y horas crecen parejo; tu trabajo y el empaque no. */
const tabla=()=>{const n=Math.round(num(C.botones)),r0=C.clicker&&n?cuenta():null;if(!r0||r0.falta.length)return[];
  return[...new Set([1,2,3,4,5,6,n])].sort((x,y)=>x-y).map(m=>{const k=m/n,r=cuenta({...C,botones:m,filamentos:C.filamentos.map(f=>({...f,gramos:num(f.gramos)*k})),horas:(num(C.horas)+num(C.minutos)/60)*k,minutos:0});
    return{n:m,min:+r.precios.min.precio.toFixed(2),may:+r.precios.may.precio.toFixed(2),costo:r.costo,horas:r.horas,ver:r.precios[tp()].precio}})};
const vista=()=>{const q=cuantas();$('#varias').hidden=q<2;$('#lBot').hidden=!C.clicker;$('#menos').disabled=q<2;$('#tDesde').textContent=`Pedido de ${A().cantidadMay} o más`;  const g=$('#c-mg');if(g!==document.activeElement)g.value=pct(C,C.cliente);$('#t-mg').textContent=C.cliente==='may'?'Del precio mayorista, cuánto te queda':'Del precio, cuánto te queda'};
const llenaCalc=()=>{for(const k of CAMPOS)$('#c-'+k).value=C[k]??'';C.fijo=false;$('#c-clicker').checked=!!C.clicker;$('#c-colores').value=C.colores||1;$('#c-tipo').value=C.tipo||'';$('#c-yaColor').checked=!!C.yaColor;
  for(const k of['cliente'])document.querySelectorAll(`#fCalc [name=${k}]`).forEach(x=>x.checked=x.value===C[k]);
  if(C.extras||C.horasDiseno||C.colores>1)$('#mas').open=true;pintaFils();pintaRes()};
const opts=v=>`<option value="">Cualquiera (${usd(A().precioKilo)} el kilo)</option>`+D.filamentos.map(f=>`<option value="${esc(f.id)}"${f.id===v?' selected':''}>${esc(nomFil(f))} (quedan ${n1(f.quedan)} g)</option>`).join('')+(v&&!fil(v)?`<option value="${esc(v)}" selected>Rollo que ya no está</option>`:'');
function pintaFils(){
  const uno=C.filamentos.length<2;
  $('#fils').innerHTML=C.filamentos.map((f,i)=>`<div class="fil${uno?' uno':''}"><label for="f-g-${i}">Gramos<input id="f-g-${i}" data-i="${i}" data-k="gramos" inputmode="decimal" value="${esc(f.gramos)}"></label>
  <label for="f-id-${i}">Filamento<select id="f-id-${i}" data-i="${i}" data-k="id">${opts(f.id)}</select></label>
  ${uno?'':`<button type="button" class="x" data-quita="${i}" aria-label="Quitar este color">✕</button>`}</div>`).join('');
  $('#addFil').hidden=C.filamentos.length>=4;
}
/* al llegar datos nuevos solo cambian las opciones: no se toca el campo que se está escribiendo */
const refrescaOpts=()=>document.querySelectorAll('#fils select').forEach(s=>{if(s!==document.activeElement)s.innerHTML=opts(C.filamentos[s.dataset.i]?.id)});
function mercado(h,p){
  const ok=D.mercado.filter(m=>m.confirmado&&num(m.precio)&&num(m.horas)),r=l=>{const x=l.map(m=>num(m.precio)/num(m.horas));return[Math.min(...x)*h,Math.max(...x)*h]};
  if(!h||!p||!ok.length)return'';
  const[a,b]=r(ok),q=`${ok.length===1?'1 precio confirmado':ok.length+' precios confirmados'}: entre ${usd(a)} y ${usd(b)} para ${n1(h)} h de impresión.`;
  return`<p class="nota"><b>${p<a?`Estás por debajo del mercado. Podrías cobrar ${usd(a)}.`:p>b?'Estás por encima del mercado. Baja tiempo o costo, o muestra qué la hace distinta.':'Estás dentro del mercado.'}</b> ${q}</p>`;
}
/* abono para empezar y resto al entregar: juntos dan el total exacto */
const pagos=total=>{const t=Math.round(total*100),x=Math.ceil(t*Math.min(100,A().abono)/100);return{total:t/100,abono:x/100,resto:(t-x)/100}};
const pinPagos=pg=>pg.abono&&pg.resto?`<div class="fact pago"><p><span>Para empezar (${A().abono}%)</span><b>${usd(pg.abono)}</b></p><p><span>Al entregar</span><b>${usd(pg.resto)}</b></p></div>`:'';
/* extras de una pieza: cuántos lleva cada una */
function pintaExt(){const clic=C.clicker,h=D.extras.map(x=>{const n=Math.round(num(C.ex?.[x.id])),auto=x.id==='clic'&&clic;
  return`<div class="lin"><div><b>${esc(x.nombre)}</b><button type="button" class="tx pre" id="x-e-${esc(x.id)}" data-edit="extras" data-id="${esc(x.id)}">${num(x.precio)?`${uni(num(x.precio))} cada una`:'Poner precio'}</button></div>${auto?`<b>${Math.round(num(C.botones))} por los botones</b>`:`<div class="mini"><button type="button" class="b2" id="x-m-${esc(x.id)}" data-ex="${esc(x.id)}" data-d="-1" aria-label="Quitar ${esc(x.nombre)}"${n<1?' disabled':''}>−</button><b>${n}</b><button type="button" class="b2" id="x-p-${esc(x.id)}" data-ex="${esc(x.id)}" data-d="1" aria-label="Agregar ${esc(x.nombre)}">+</button></div>`}</div>`}).join('');
  if(pintaExt.h===h)return;const act=document.activeElement?.id;$('#exts').innerHTML=pintaExt.h=h;if(act&&act.startsWith('x-'))document.getElementById(act)?.focus()}
/* si no cambió nada no se redibuja: al guardar en segundo plano se perdería el toque sobre un botón */
const ponRes=h=>{if(ponRes.h!==h)$('#res').innerHTML=ponRes.h=h};
function pintaRes(){
  vista();pintaExt();
  const r=cuenta(),a=A(),P=r.precios[tp()],q=r.q,v=Object.fromEntries(r.partes);
  const mat=v['Material'],maq=v['Luz']+v['Desgaste de la impresora']+v['Mantenimiento'],mano=v['Mano de obra'],ex=v['Empaque y extras'],mer=v['Merma'],tasa=n=>'$'+n.toFixed(3);
  const pon=(k,x,t='')=>{$('#v-'+k).textContent=x?cost(x):'—';if($('#q-'+k))$('#q-'+k).textContent=t};
  pon('mat',mat,mat?`${n1(r.gramos)} g × ${tasa(mat/r.gramos)} por gramo`:'');
  pon('maq',maq,maq?`${n1(r.horas)} h × ${tasa(maq/r.horas)} por hora`:'');
  const mp=num(C.minTrabajo),mc=num(C.minCama);
  pon('man',mano,mano&&q>1?[mp?`${n1(mp)} min × ${q} piezas = ${n1(mp*q)} min`:'',mc&&r.camas?`${n1(mc)} min × ${r.camas} ${r.camas===1?'cama':'camas'} = ${n1(mc*r.camas)} min`:''].filter(Boolean).join(', más '):'');pon('ext',ex);$('#v-mg').textContent='—';
  $('#lYa').hidden=r.nc<2;$('#t-color').textContent=r.nc<2?'':C.yaColor?'Sin recargo: ya está contado.':`Sube ${n1(r.pc*100)}% el filamento y el tiempo${r.camas?', repartido entre las piezas de cada cama':''}.`;
  const vt=$('#v-tarifa');if(vt!==document.activeElement)vt.value=a.tarifaHora??'';
  if(!r.gramos||!r.horas){ponRes(`<h2>¿Y cuánto cobro?</h2><p class="sub">${r.gramos?'Faltan las horas.':r.horas?'Faltan los gramos.':'Copia los gramos y las horas que dice el modelo.'} Aquí sale el costo y el precio.</p>`);return}
  const ya=D.piezas.find(p=>p.id===C.piezaId),pg=pagos(P.conItbms*q),tb=tabla(),li=(t,n)=>n?`<p><span>${t}</span><b>${cost(n)}</b></p>`:'',m=pct(C,C.cliente),div=1-m/100-a.comision/100,ref=r.calle?C.cliente==='may'?cierra(r.calle.medio*(1-a.dctoMay/100)):r.calle.medio:0;
  $('#v-mg').textContent=P.mal?'—':usd(P.ganancia);
  ponRes(`<h2>¿Y cuánto cobro?</h2>
  <div class="fact">${li('Material',mat)}${li('Máquina',maq)}${li('Mano de obra',mano)}${li('Extras',ex)}${li(`Merma (${a.merma}%)`,mer)}<p class="cr"><span>Costo de una pieza</span><b>${usd(r.costo)}</b></p></div>
  ${P.mal?'<p class="nota ojo">Ese porcentaje es muy alto. Pon menos de 95%.</p>':`<p class="op">${usd(r.costo)} ÷ ${+div.toFixed(4)} = ${usd(r.costo/div)}<small>Para ganar ${n1(m)}%${a.comision?` y cubrir ${a.comision}% de comisión`:''}. Lo subo al precio cerrado que sigue${C.fijo?` y le quito ${a.descFijo}% por ser cliente fijo`:''}.</small></p>`}
  <div><p class="sub">Precio sugerido de una pieza</p><div class="big">${usd(P.precio)}</div>
  ${q>1?`<p class="ped">Pedido de ${q}: ${usd(P.precio*q)}</p>`:''}
  ${pinPagos(pg)}
  <p class="sub">Ganas ${usd(P.ganancia*q)}${q>1?' en todo el pedido':''}, el ${n1(P.margen)}% del precio.${a.itbms?` Con ITBMS: ${usd(P.conItbms*q)}.`:''}</p></div>
  ${tb.length?`<div class="fact pago"><p><span>Precio según los botones</span></p>${tb.map(x=>`<p><span>${x.n} ${x.n===1?'botón':'botones'}</span><b>${usd(x.ver)}</b></p>`).join('')}</div><p class="nota">Aproximado, salvo el de ${Math.round(num(C.botones))}. Confirma con los gramos y horas de cada tamaño.</p>`:''}
  ${q>1&&!r.falta.length?`<div class="fact pago"><p><span>Todo el pedido</span></p>${r.camas?`<p><span>Camas</span><b>${r.camas}</b></p>`:''}<p><span>Filamento</span><b>${n1(r.gramos*q)} g</b></p>${r.usa.map(x=>`<p><span>${esc(x.nombre)}</span><b>${n1(x.n*q)}</b></p>`).join('')}<p><span>Impresora</span><b>${n1(r.horasTotal)} h</b></p>${r.minTotal?`<p><span>Tu tiempo</span><b>${r.minTotal<60?`${n1(r.minTotal)} min`:`${n1(r.minTotal)} min (${n1(r.minTotal/60)} h)`}</b></p>`:''}</div>`:''}
  ${r.falta.length?`<p class="nota ojo">Falta: ${r.falta.join(', ')}.</p>`:''}
  ${r.sin.length?`<p class="nota">Todavía no incluye ${r.sin.join(' ni ')}. <button type="button" data-a="mas">Agregar</button></p>`:''}
  ${!P.mal&&P.margen<a.margenPiso?`<p class="nota ojo">Ojo: este precio te deja menos del ${a.margenPiso}% que pusiste como mínimo.</p>`:''}
  ${C.cliente==='may'&&q<a.cantidadMay?`<p class="nota">El precio mayorista es desde ${a.cantidadMay} piezas y aquí hay ${q}.</p>`:C.cliente==='min'&&q>=a.cantidadMay?`<p class="nota">Con ${q} piezas ya podría ser mayorista: ${usd(r.precios['may'+(C.fijo?'F':'')].precio)} cada una.</p>`:''}
  ${r.calle&&!P.mal?`<p class="nota"><b>${esc(C.tipo)} en la calle: ${usd(r.calle.medio)}.</b> ${C.cliente==='may'?`Por mayor serían ${usd(ref)}. `:''}${P.precio<ref?'Cobras menos que otros.':P.precio>ref?'Cobras más que otros: muestra qué la hace distinta.':'Cobras igual que otros.'} ${P.precio<ref&&!C.fijo&&pctPara(r.costo,ref)?`<button type="button" data-a="calle">Usar ${usd(ref)}</button>`:''}</p>`:C.tipo&&!r.calle?`<p class="nota">Todavía no hay precios confirmados de ${esc(C.tipo.toLowerCase())}. <button type="button" data-ir="mercado">Agregar uno</button></p>`:''}
  ${r.calle?'':mercado(r.horas,P.precio)}
  <div class="acc">${ya?`<button type="button" class="sun" data-a="cat">Actualizar ${esc(ya.nombre)}</button><button type="button" data-a="nueva">Guardar como nueva</button>`:'<button type="button" class="sun" data-a="cat">Guardar en el catálogo</button>'}<button type="button" data-a="imp">Ya la imprimí</button><button type="button" data-a="cop">Cotizar</button></div>`);
}
/* el valor de la hora vive en Ajustes; aquí se puede poner sin salir de la calculadora */
$('#v-tarifa').addEventListener('input',e=>{const s=e.target.value.trim();if(s)aj={...aj,tarifaHora:num(s)};else{aj={...aj};delete aj.tarifaHora}const x=$('#a-tarifaHora');if(x)x.value=s});
$('#v-tarifa').addEventListener('change',async()=>{if(!ajListo||!puede())return;try{await db.guardar('config','ajustes',aj,true)}catch(x){toast(MSG(x))}});
$('#fCalc').addEventListener('submit',e=>e.preventDefault());
$('#fCalc').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;
  if(k){C.filamentos[t.dataset.i][k]=t.value;if(k==='id')pintaFils()}else if(t.name==='cliente'){C.cliente=t.value;
    /* mayorista arranca en su mínimo; al volver, regresa a una */
    const m=A().cantidadMay;if(t.value==='may'&&cuantas()<2)C.cantidad=String(m);else if(t.value==='min'&&cuantas()===m)C.cantidad='1';$('#c-cantidad').value=C.cantidad}
  else if(t.id==='c-mg')C.mg={...C.mg,[C.cliente]:t.value};else if(t.id==='c-clicker')C.clicker=t.checked;else if(t.id==='c-yaColor')C.yaColor=t.checked;else if(t.id.startsWith('c-'))C[t.id.slice(2)]=t.value;
  guardaC();pintaRes()});
$('#fCalc').addEventListener('click',e=>{const q=e.target.dataset.quita;if(q!==undefined){C.filamentos.splice(q,1);guardaC();pintaFils();pintaRes()}});
for(const[i,n]of[['#menos',-1],['#mas1',1]])$(i).onclick=()=>{C.cantidad=String(Math.max(1,cuantas()+n));$('#c-cantidad').value=C.cantidad;guardaC();pintaRes()};
$('#addFil').onclick=()=>{C.filamentos.push({id:'',gramos:''});guardaC();pintaFils();$('#f-id-'+(C.filamentos.length-1)).focus()};
$('#limpiar').onclick=()=>{const v=C;C=nueva();guardaC();llenaCalc();scrollTo(0,0);
  $('#limpiar').textContent='Deshacer';const b=$('#limpiar'),o=b.onclick;const fin=()=>{b.textContent='Empezar otra pieza';b.onclick=o;clearTimeout(t)};
  const t=setTimeout(fin,8000);b.onclick=()=>{C=v;guardaC();llenaCalc();fin()}};
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.ir)irA(d.ir);
  if(d.a==='mas'){if(cuenta().sin[0]==='tu trabajo')$('#c-minTrabajo').focus();else{const b=$('#exts .mini button:last-child');b?.focus()}}
  if(d.ex){C.ex={...C.ex,[d.ex]:Math.max(0,Math.round(num(C.ex?.[d.ex]))+ +d.d)};guardaC();pintaRes()}
  if(d.new)abre(d.new);
  if(d.edit)abre(d.edit,D[d.edit].find(x=>x.id===d.id));
  if(d.calc){const p=D.piezas.find(x=>x.id===d.calc);C={...(p.calc?alDia(JSON.parse(JSON.stringify(p.calc))):nueva()),nombre:p.nombre,piezaId:p.id};guardaC();llenaCalc();irA('calc')}
  if(d.usar){const f=fil(d.usar);usar([{f,g:''}],'')}
  if(d.des)deshaz(d.des);
  if(d.a==='calle'){const r=cuenta(),x=r.calle.medio,y=cierra(x*(1-A().dctoMay/100));C.mg=C.cliente==='may'?{...C.mg,may:pctPara(r.costo,y)}:{min:pctPara(r.costo,x),may:pctPara(r.costo,y)||''};guardaC();pintaRes()}
  if(['cat','nueva','cop'].includes(d.a)){const r=cuenta();if(r.precios.min.mal||r.precios.may.mal)return toast('Baja el porcentaje de ganancia: debe ser menos de 95%')}
  if(d.a==='cat'||d.a==='nueva'){const r=cuenta(),e=D.piezas.find(p=>p.id===C.piezaId),v=d.a==='cat'?e:null;
    abre('piezas',{...(v||{linea:e?.linea||'Sensoriales',estado:'Boceto'}),nombre:!v&&e&&(C.nombre===e.nombre||!C.nombre)?'':C.nombre||v?.nombre||'',precioMin:r.precios.min.precio.toFixed(2),precioMay:r.precios.may.precio.toFixed(2)},
      {costo:r.costo,horas:r.horas,ganancia:r.precios.min.ganancia,incompleto:r.falta.length>0||r.prov,botones:tabla().map(({ver,...x})=>x),calc:JSON.parse(JSON.stringify(C))})}
  if(d.a==='imp'){const l=C.filamentos.filter(f=>f.id&&num(f.gramos)&&fil(f.id)).map(f=>({f:fil(f.id),g:num(f.gramos)*cuenta().k}));
    if(!l.length)return toast('Elige un rollo de tu inventario para poder descontarlo');usar(l,C.nombre,cuantas())}
  if(d.a==='cop'){const r=cuenta();if(r.falta.length||!r.costo)return toast('Falta completar: '+r.falta.join(', '));
    const l={nombre:(C.nombre||'Pieza impresa en 3D')+(C.clicker?` de ${Math.round(num(C.botones))} ${Math.round(num(C.botones))===1?'botón':'botones'}`:''),min:+r.precios.min.precio.toFixed(2),may:+r.precios.may.precio.toFixed(2),costo:r.costo,horas:r.horas,q:r.q},v=K.lineas.findIndex(x=>!x.id&&x.nombre===l.nombre);
    if(v<0)K.lineas.push(l);else K.lineas[v]=l;K.cliente=C.cliente;guardaK();llenaCot();irA('cotizar')}
});

/* cotizar: varias piezas en un mismo pedido y la entrega aparte */
const nuevaK=()=>({lineas:[],cliente:'min',fijo:false,desc:'',envio:'',costoEnvio:''});
let K=nuevaK();try{const s=JSON.parse(localStorage.getItem('kiwi-cot'));if(s&&Array.isArray(s.lineas))K={...K,...s}}catch{}
const guardaK=()=>{try{localStorage.setItem('kiwi-cot',JSON.stringify(K))}catch{}};
const conPrecio=()=>D.piezas.filter(p=>num(p.precioMin)||num(p.precioMay)).sort((x,y)=>x.nombre.localeCompare(y.nombre));
/* una línea del catálogo usa siempre el precio actual de la pieza */
const linea=l=>{const p=l.id&&D.piezas.find(x=>x.id===l.id);if(l.id&&!p)return listo.piezas?null:{...l,min:0,may:0,espera:true};if(!p)return l;
  const o=(p.botones||[]).find(x=>x.n===l.n)||p.botones?.[0];
  return{...l,nombre:p.nombre+(o?` de ${o.n} ${o.n===1?'botón':'botones'}`:''),min:o?o.min:num(p.precioMin)||num(p.precioMay),may:o?o.may:num(p.precioMay)||num(p.precioMin),costo:o?o.costo:num(p.costo),horas:o?o.horas:num(p.horas),op:p.botones?.length?p.botones:null,n:o?.n,prov:p.incompleto}};
function cuentaK(cli=K.cliente,fijo=K.fijo){const a=A(),L=K.lineas.map((l,i)=>({...linea(l),i,q:Math.max(1,Math.round(num(l.q)))})).filter(l=>l.nombre);
  for(const l of L)l.p=Math.round((cli==='may'?l.may:l.min)*100)/100;
  /* un solo descuento por pedido: el más alto, nunca la suma */
  const dif=new Set(L.map(l=>l.id||l.nombre)).size,ds=[['por elegir 4 piezas diferentes o más',cli!=='may'&&dif>3?a.promo:0],['de combo',Math.min(100,num(K.desc))],['de cliente fijo',fijo?a.descFijo:0]].filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]),pd=ds[0]?.[1]||0,sub=L.reduce((s,l)=>s+l.p*l.q,0),desc=Math.round(sub*pd)/100,neto=sub-desc,itbms=Math.round(neto*a.itbms)/100,envio=K.envio?num(K.costoEnvio):0,costo=L.reduce((s,l)=>s+(l.costo||0)*l.q,0);
  return{L,sub,desc,pd,dos:ds.length>1,dif,porQue:ds[0]?.[0],neto,itbms,envio,costo,total:neto+itbms+envio,piezas:L.reduce((s,l)=>s+l.q,0),sabe:L.every(l=>l.costo>0),gana:neto-costo-neto*a.comision/100}}
const llenaCot=()=>{for(const k of['desc','costoEnvio'])$('#k-'+k).value=K[k];$('#k-fijo').checked=!!K.fijo;for(const k of['cliente','envio'])document.querySelectorAll(`#fCot [name=k-${k}]`).forEach(x=>x.checked=x.value===K[k]);pintaCot()};
function pintaCot(){
  const a=A(),r=cuentaK(),cp=conPrecio(),sp=D.piezas.filter(p=>!cp.includes(p)).sort((x,y)=>x.nombre.localeCompare(y.nombre)),s=$('#k-pieza'),v=s.value;
  $('#k-tFijo').textContent=`Es cliente fijo (${a.descFijo}% menos)`;$('#k-lEnvio').hidden=!K.envio;
  s.innerHTML=D.piezas.length?'<option value="">Escoge una pieza</option>'+cp.map(p=>`<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')+sp.map(p=>`<option value="${esc(p.id)}">${esc(p.nombre)} (falta precio)</option>`).join(''):'<option value="">Tu catálogo está vacío</option>';s.value=cp.some(p=>p.id===v)?v:'';s.disabled=!D.piezas.length;
  const act=document.activeElement?.id;
  $('#k-lineas').innerHTML=r.L.length?r.L.map(l=>`<div class="lin"><div><b>${esc(l.nombre)}</b><span class="hint">${usd(l.p)} cada una${l.prov?'. Precio provisional':''}</span>${l.op?`<label for="k-n-${l.i}" class="hint">Botones<select id="k-n-${l.i}" data-n="${l.i}">${l.op.map(o=>`<option${o.n===l.n?' selected':''}>${o.n}</option>`).join('')}</select></label>`:''}</div>
  <div class="mini"><button type="button" class="b2" id="k-m-${l.i}" data-q="${l.i}" data-d="-1" aria-label="Una menos"${l.q<2?' disabled':''}>−</button><b>${l.q}</b><button type="button" class="b2" id="k-p-${l.i}" data-q="${l.i}" data-d="1" aria-label="Una más">+</button><button type="button" class="x" data-fuera="${l.i}" aria-label="Quitar ${esc(l.nombre)}">✕</button></div></div>`).join(''):'<p class="hint">Escoge piezas de tu catálogo, o toca Cotizar en la calculadora.</p>';
  if(act&&/^k-[mpn]-/.test(act))document.getElementById(act)?.focus();
  const li=(t,n)=>`<p><span>${t}</span><b>${n}</b></p>`,pg=pagos(r.total),m=r.neto?r.gana/r.neto*100:0;
  $('#k-res').innerHTML=!r.L.length?'<h2>Tu cotización</h2><p class="sub">Aquí sale el total del pedido, con la entrega y el abono.</p>':`<h2>Tu cotización</h2>
  <div class="fact">${r.L.map(l=>li(`${l.q} × ${esc(l.nombre)}`,usd(l.p*l.q))).join('')}${r.desc?li(`Descuento ${r.porQue} (${r.pd}%)`,'−'+usd(r.desc)):''}${r.itbms?li(`ITBMS (${a.itbms}%)`,usd(r.itbms)):''}${r.envio?li('Entrega',usd(r.envio)):''}</div>
  <div><p class="sub">Total del pedido</p><div class="big">${usd(r.total)}</div>${pinPagos(pg)}
  <p class="sub">${r.sabe?`Ganas ${usd(r.gana)}.`:'No puedo decirte la ganancia: hay piezas sin costo calculado.'}</p></div>
  ${r.sabe&&m<a.margenPiso?`<p class="nota ojo">Ojo: te queda menos del ${a.margenPiso}% que pusiste como mínimo. Baja el descuento.</p>`:''}
  ${r.dos?`<p class="nota">Apliqué solo el descuento más alto, ${r.pd}%. No se suman.</p>`:''}
  ${K.cliente!=='may'&&r.dif===3&&a.promo?`<p class="nota">Con una pieza diferente más, el cliente gana ${a.promo}% de descuento.</p>`:''}
  ${r.envio&&r.envio>=r.neto?`<p class="nota ojo">El envío cuesta más que la compra. Ofrece un combo: con más piezas pagan un solo envío.</p>`:r.envio&&r.piezas>1?`<p class="nota">El envío sale en ${usd(r.envio/r.piezas)} por pieza.</p>`:''}
  ${K.cliente==='may'&&r.piezas<a.cantidadMay?`<p class="nota">El precio mayorista es desde ${a.cantidadMay} piezas y aquí hay ${r.piezas}.</p>`:''}
  <div class="acc"><button type="button" class="sun" data-k="copiar">Copiar cotización</button>${r.piezas>1?'<button type="button" data-k="combo">Guardar como combo</button>':''}<button type="button" data-k="venta">Ya la pagaron</button><button type="button" data-k="vaciar">Vaciar</button></div>`;
}
$('#fCot').addEventListener('submit',e=>e.preventDefault());
$('#fCot').addEventListener('input',e=>{const t=e.target;
  if(t.id==='k-pieza')return;
  if(t.dataset.n)K.lineas[t.dataset.n].n=+t.value;
  else if(t.name==='k-cliente')K.cliente=t.value;else if(t.name==='k-envio'){K.envio=t.value;if(K.envio&&!K.costoEnvio)$('#k-costoEnvio').value=K.costoEnvio=A().envio.toFixed(2)}
  else if(t.id==='k-fijo')K.fijo=t.checked;else if(t.id==='k-desc')K.desc=t.value;else if(t.id==='k-costoEnvio')K.costoEnvio=t.value;
  guardaK();pintaCot()});
$('#k-pieza').addEventListener('change',e=>{const p=D.piezas.find(x=>x.id===e.target.value);if(!p)return;if(!num(p.precioMin)&&!num(p.precioMay)){e.target.value='';return toast(`${p.nombre} no tiene precio. Ponlo en Catálogo, con Calcular precio`)}const n=p.botones?.[0]?.n,v=K.lineas.find(l=>l.id===p.id&&!n);
  if(v)v.q=num(v.q)+1;else K.lineas.push({id:p.id,nombre:p.nombre,q:1,...(n?{n}:{})});e.target.value='';guardaK();pintaCot()});
$('#cotizar').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.q){const l=K.lineas[d.q];l.q=Math.max(1,Math.round(num(l.q))+ +d.d);guardaK();pintaCot()}
  if(d.fuera){K.lineas.splice(d.fuera,1);guardaK();pintaCot()}
  if(d.k==='vaciar'){K=nuevaK();guardaK();llenaCot()}
  /* entra a la caja sin el envío ni el ITBMS, que no son de Kiwi Lab */
  if(d.k==='venta'){const r=cuentaK();abre('ventas',{concepto:r.L.map(l=>`${l.q} × ${l.nombre}`).join(', ').slice(0,300),monto:(r.neto*(1-A().comision/100)).toFixed(2),fecha:hoy()});if(dg?.k==='ventas')dg.fin=()=>{K=nuevaK();guardaK();llenaCot()}}
  if(d.k==='copiar'){const r=cuentaK(),pg=pagos(r.total),a=A(),seg=[...new Set(r.L.map(l=>{const p=D.piezas.find(x=>x.id===l.id),t=p&&seguro(p);return t?`${p.nombre}: ${t}`:''}).filter(Boolean))];
    const x=`Tu cotización\n\n${r.L.map(l=>`${l.q} × ${l.nombre}: ${usd(l.p*l.q)}`).join('\n')}${r.desc?`\nDescuento: −${usd(r.desc)}`:''}${r.itbms?`\nITBMS: ${usd(r.itbms)}`:''}${r.envio?`\nEntrega: ${usd(r.envio)}`:''}\nTotal: ${usd(pg.total)}${pg.abono&&pg.resto?`\n\nPara empezar (${a.abono}%): ${usd(pg.abono)}\nAl entregar: ${usd(pg.resto)}\nSi prefieres, puedes pagar completo.`:''}${seg.length?`\n\n${seg.join('\n')}`:''}\n\nKiwi Lab · @kiwilab_pa`;
    navigator.clipboard.writeText(x).then(()=>toast('Copiada. Pégala en el DM de Instagram'),()=>toast('No se pudo copiar'))}
  if(d.k==='combo'){const m=cuentaK('min',false),y=cuentaK('may',false);
    abre('piezas',{linea:'Combos',estado:'Boceto',nombre:'',precioMin:m.neto.toFixed(2),precioMay:y.neto.toFixed(2),descripcion:'Lleva '+m.L.map(l=>`${l.q} × ${l.nombre}`).join(', ')},{combo:true,costo:m.sabe?m.costo:0,horas:m.L.reduce((s,l)=>s+(l.horas||0)*l.q,0),incompleto:!m.sabe||m.L.some(l=>l.prov)})}
});

/* listas */
const pend=k=>db===undefined?'':!listo[k]&&db!==false?'<p class="hint">Cargando…</p>':'';
const acc=(k,x)=>`<button class="tx" data-edit="${k}" data-id="${esc(x.id)}">Editar</button>`;
function pintaExtras(){$('#lExt').innerHTML=D.extras.map(x=>{const p=num(x.precio);return`<div class="fila"><b>${esc(x.nombre)}</b><b class="m">${p?uni(p):'Falta precio'}</b>${acc('extras',x)}</div>`}).join('')}
function pintaPiezas(){
  const q=$('#q').value.trim().toLowerCase(),l=$('#qLinea').value,s=$('#qEstado').value;
  const xs=D.piezas.filter(p=>(!q||(p.nombre+' '+(p.descripcion||'')).toLowerCase().includes(q))&&(!l||p.linea===l)&&(!s||p.estado===s))
   .map(p=>{const m=num(p.precioMin),h=num(p.horas),g=m&&p.costo?m-p.costo-m*(aj.comision||0)/100:null;return{...p,ph:g!==null&&h&&!p.incompleto?g/h:null,g}}).sort((a,b)=>(b.ph??-1e9)-(a.ph??-1e9)||a.nombre.localeCompare(b.nombre));
  $('#lPiezas').innerHTML=xs.length?`<div class="cards">${xs.map(p=>`<article class="card"><div class="foto${p.foto&&db?' img':''}" style="--c:${LCOL[p.linea]||LCOL.Otra}">${p.foto&&db?`<img src="${esc(db.urlFoto(p.foto))}" alt="${esc(p.nombre)}" loading="lazy">`:''}<span class="est">${esc(p.estado)}</span></div>
  <div class="t"><h3>${esc(p.nombre)}</h3><p class="hint">${esc(p.linea)}${p.descripcion?'. '+esc(p.descripcion):''}</p>${seguro(p)?`<p class="hint"><b>${esc(seguro(p).replace(/^./,x=>x.toUpperCase()))}</b></p>`:''}
  ${num(p.precioMin)||num(p.precioMay)?`<div class="pr"><div><b>${usd(num(p.precioMin))}</b><span>minorista</span></div><div><b>${num(p.precioMay)?usd(num(p.precioMay)):'—'}</b><span>mayorista</span></div></div>`:'<p><b>Sin precio todavía</b></p>'}
  ${p.botones?.length?`<p class="hint">Minorista por botones: ${p.botones.map(b=>`${b.n} = ${usd(b.min)}`).join(', ')}</p>`:''}
  ${p.incompleto?'<p class="bajo">Precio provisional: faltaban datos</p>':p.ph!==null?`<p class="hint">Cuesta ${usd(p.costo)}. Deja ${usd(p.ph)} por hora de impresora.</p>`:''}</div>
  <div class="acc">${p.combo?'':`<button class="tx" data-calc="${esc(p.id)}">Calcular precio</button>`}${acc('piezas',p)}</div></article>`).join('')}</div>`
  :pend('piezas')||(D.piezas.length?'<div class="vacio"><h3>Ninguna pieza con ese filtro</h3></div>':'<div class="vacio"><h3>Tu catálogo está vacío</h3><p>Agrega la primera pieza, o calcula un precio y guárdala desde ahí.</p></div>');
}
const carrete=(c,p)=>{const r=20+26*Math.min(1,p);return`<svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="50" fill="#0b2447"/><circle cx="52" cy="52" r="46" fill="#24406e"/><circle cx="52" cy="52" r="${r}" fill="${c}"/>${[.35,.6,.85].map(t=>`<circle cx="52" cy="52" r="${20+(r-20)*t}" fill="none" stroke="#0b2447" stroke-opacity=".22"/>`).join('')}<circle cx="52" cy="52" r="18" fill="#0b2447"/><circle cx="52" cy="52" r="10" fill="#fff"/></svg>`};
function pintaFil(){
  const F=D.filamentos,tot=F.reduce((s,f)=>s+num(f.quedan),0),val=F.reduce((s,f)=>s+num(f.quedan)*porKg(f)/1000,0),bajo=F.filter(f=>num(f.quedan)<=num(f.minimo)).length;
  const mv=D.movimientos.slice().sort((a,b)=>b.ts-a.ts).slice(0,12);
  $('#lFil').innerHTML=F.length?`<div class="kpis"><div><b>${n1(tot/1000)} kg</b>en casa</div><div><b>${usd(val)}</b>en filamento</div><div><b>${bajo}</b>por reponer</div></div>
  <div class="rollos">${F.slice().sort((a,b)=>nomFil(a).localeCompare(nomFil(b))).map(f=>`<article class="rollo">${carrete(/^#[0-9a-f]{6}$/i.test(f.hex)?f.hex:'#cccccc',num(f.quedan)/(num(f.peso)||1000))}<div><h3>${esc(f.color)}</h3><p class="hint">${esc([f.tipo,f.marca].filter(Boolean).join(' · '))}</p><p><b>${n1(f.quedan)} g</b> de ${n1(f.peso)} g</p><p class="hint">${usd(porKg(f))} el kilo</p>${num(f.quedan)<=num(f.minimo)?'<p class="bajo">Toca reponer</p>':''}</div><div class="acc"><button class="b2" data-usar="${esc(f.id)}">Descontar gramos</button>${acc('filamentos',f)}</div></article>`).join('')}</div>
  ${mv.length?`<h2 style="margin:36px 0 8px">Últimos usos</h2>${mv.map(m=>`<div class="fila"><div><b>${esc(m.motivo||'Impresión')}</b><span class="hint">${esc(m.nombre)}, ${fecha(m.fecha)}</span></div><b class="m">${n1(m.gramos)} g</b><button class="tx" data-des="${esc(m.id)}">Deshacer</button></div>`).join('')}`:''}`
  :pend('filamentos')||'<div class="vacio"><h3>Todavía no hay rollos</h3><p>Agrega cada rollo que tienes en casa: color, cuánto costó con ITBMS y cuántos gramos quedan.</p></div>';
}
const caja=()=>{const s=(l,p)=>l.filter(g=>!p||g.pago===p).reduce((t,g)=>t+num(g.monto),0),inv=s(D.gastos,'Inversión inicial'),vend=s(D.ventas),bol=s(D.gastos,'Mi bolsillo'),gas=s(D.gastos)-inv,ahorro=vend-gas;
  return{inv,vend,gas,bol,ahorro,falta:Math.max(0,inv-ahorro),pct:inv?Math.max(0,Math.min(100,ahorro/inv*100)):0}};
function pintaGas(){
  const x=caja(),por=(a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.creado||0)-(a.creado||0),fila=(k,g,m)=>`<div class="fila"><div><b>${esc(g.concepto)}</b><span class="hint">${[g.categoria,fecha(g.fecha),g.pago].filter(Boolean).map(esc).join(' · ')}</span></div><b class="m">${m}${usd(num(g.monto))}</b>${acc(k,g)}</div>`,neg=n=>n<0?'−'+usd(-n):usd(n);
  $('#lGas').innerHTML=pend('gastos')||`${x.inv?`<div class="meta"><p>${x.falta?'Para recuperar la inversión faltan':'¡Inversión recuperada!'}</p>${x.falta?`<b class="gr">${usd(x.falta)}</b>`:''}<div class="barra" role="progressbar" aria-label="Inversión recuperada" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(x.pct)}"><i style="width:${x.pct}%"></i></div><p>${neg(x.ahorro)} ahorrados de ${usd(x.inv)}</p></div>`:''}
  <div class="kpis"><div><b>${usd(x.vend)}</b>vendido</div><div><b>${usd(x.gas)}</b>gastado</div><div><b>${neg(x.ahorro)}</b>ahorro de Kiwi Lab</div>${x.bol?`<div><b>${usd(x.bol)}</b>del gasto salió de tu bolsillo</div>`:''}</div>
  <h2 style="margin:28px 0 8px">Ventas</h2>${D.ventas.length?D.ventas.slice().sort(por).map(g=>fila('ventas',g,'+')).join(''):'<p class="hint">Cuando te paguen un pedido, toca "Ya la pagaron" en Cotizar o agrégalo aquí.</p>'}
  <h2 style="margin:36px 0 8px">Gastos e inversión</h2>${D.gastos.length?D.gastos.slice().sort(por).map(g=>fila('gastos',g,'')).join(''):'<p class="hint">Anota lo que compra Kiwi Lab.</p>'}`;
}
function pintaMas(){
  const x=caja(),g=D.filamentos.reduce((s,f)=>s+num(f.quedan),0),t={gastos:x.inv?x.falta?`Faltan ${usd(x.falta)} para recuperar la inversión`:'Inversión recuperada':'Ventas, gastos y ahorro',filamento:`${n1(g/1000)} kg en casa`,mercado:'Lo que cobran otros',ajustes:'Tu hora, tu ganancia y el envío'};
  $('#lMas').innerHTML=OTRAS.map(([k,n])=>`<a class="ir" href="#${k}"><b>${n}</b><span>${t[k]}</span></a>`).join('')}
function pintaMer(){
  const M=D.mercado.slice().sort((a,b)=>(num(b.precio)>0)-(num(a.precio)>0)||(a.quien||'').localeCompare(b.quien||''));
  $('#lMer').innerHTML=M.length?M.map(m=>`<div class="fila"><div><b>${esc(m.quien)}</b>${m.producto?`, ${esc(m.producto)}`:''}<span class="hint">${[m.clase,m.tipo,num(m.horas)?`${n1(num(m.horas))} h de impresión, ${usd(num(m.precio)/num(m.horas))} por hora`:'',num(m.precio)?(m.confirmado?'Confirmado':'Por confirmar'):'',m.nota].filter(Boolean).map(esc).join(' · ')}${/^https:\/\//.test(m.link||'')?` · <a href="${esc(m.link)}" target="_blank" rel="noopener">Ver página</a>`:''}</span></div><b class="m">${num(m.precio)?usd(num(m.precio)):'Cotiza'}</b>${acc('mercado',m)}</div>`).join('')
  :pend('mercado')||'<div class="vacio"><h3>Sin precios de la competencia</h3><p>Anota lo que veas en Instagram, ferias y tiendas.</p></div>';
}
for(const[id,l,t]of[['#qLinea',LINEAS,'Todas las líneas'],['#qEstado',ESTADOS,'Todos los estados']])$(id).innerHTML=`<option value="">${t}</option>`+l.map(x=>`<option>${x}</option>`).join('');
for(const i of['#q','#qLinea','#qEstado'])$(i).addEventListener('input',pintaPiezas);

$('#c-tipo').innerHTML='<option value="">Escoge una</option>'+TIPOS.map(t=>`<option>${t}</option>`).join('');

/* formularios: [campo, etiqueta, tipo, opciones/ayuda, obligatorio] */
const FORM={
 extras:['extra',[['nombre','Nombre','text','',1],['precio','Precio de cada una ($)','num','Divide lo que pagaste entre las que trae el paquete']]],
 piezas:['pieza',[['nombre','Nombre','text','',1],['linea','Línea','sel',LINEAS],['estado','Estado','sel',ESTADOS],['precioMin','Precio minorista ($)','num'],['precioMay','Precio mayorista ($)','num'],['descripcion','Descripción','area','Qué es, para quién y qué se personaliza'],['edad','Edad recomendada','sel',EDADES],['chicas','Tiene piezas pequeñas que se pueden tragar','chk'],['foto','Foto','foto']]],
 filamentos:['rollo',[['color','Color','text','',1],['hex','Tono','color'],['tipo','Material','sel',['PLA','PETG','TPU','ABS','ASA','Otro']],['marca','Marca','text'],['precio','Costo del rollo ($)','num','Con ITBMS y envío',1],['peso','Gramos del rollo nuevo','num','Normalmente 1000',1],['quedan','Gramos que quedan','num','',1],['minimo','Avisar cuando queden (g)','num']]],
 gastos:['gasto',[['concepto','¿Qué compraste?','text','',1],['monto','Monto ($)','num','',1],['fecha','Fecha','date','',1],['categoria','Categoría','sel',['Impresora','Filamento','Extras y empaque','Repuestos y mantenimiento','Herramientas','Mueble','Bazar','Publicidad','Retiro o premio','Otro']],['pago','¿De dónde salió?','sel',['Caja de Kiwi Lab','Mi bolsillo','Inversión inicial']]]],
 ventas:['venta',[['concepto','¿Qué vendiste?','text','',1],['monto','Lo que te pagaron ($)','num','Completo y sin el envío',1],['fecha','Fecha','date','',1]]],
 mercado:['precio',[['quien','¿Quién vende?','text','',1],['producto','Producto','text'],['clase','¿Qué tipo de pieza es?','sel',['',...TIPOS]],['precio','Precio ($)','num','Vacío si solo cotizan'],['tipo','Tipo de precio','sel',['Minorista','Mayorista']],['horas','Horas de impresión','num','Si las sabes o las calculas'],['link','Enlace','text','Que empiece con https://'],['nota','Nota','text'],['confirmado','Precio confirmado','chk']]]
};
const DEF={filamentos:{hex:'#0B61CE',tipo:'PLA',marca:'Bambu Lab',peso:'1000',minimo:'150'},piezas:{estado:'Idea',linea:'Sensoriales'},gastos:{fecha:0}};
let dg=null;
function campo([k,t,ty,o],v){const id='d-'+k,h=typeof o==='string'&&o?`<small>${o}</small>`:'';
  if(ty==='chk')return`<label for="${id}" style="display:flex;gap:10px;align-items:center"><input id="${id}" type="checkbox" style="width:24px;min-height:24px;margin:0"${v?' checked':''}>${t}</label>`;
  if(ty==='foto')return db?`<label for="${id}">${t}<small>${v?'Ya tiene una. Elige otra para cambiarla.':'Opcional. Revisa que no se vean caras ni direcciones.'}</small><input id="${id}" type="file" accept="image/*"></label>`:'';
  if(ty==='sel')return`<label for="${id}">${t}<select id="${id}">${(v&&!o.includes(v)?[v,...o]:o).map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('')}</select></label>`;
  if(ty==='area')return`<label for="${id}">${t}${h}<textarea id="${id}" maxlength="600">${esc(v)}</textarea></label>`;
  return`<label for="${id}">${t}${h}<input id="${id}" type="${{num:'text',text:'text',date:'date',color:'color'}[ty]}"${ty==='num'?' inputmode="decimal"':''} value="${esc(v)}" maxlength="300"></label>`}
function abre(k,x,mas){
  if(!puede(k))return;
  const[nom,cs]=FORM[k],v=x||{...DEF[k],...(k==='gastos'||k==='ventas'?{fecha:hoy()}:{})};dg={k,id:x?.id,mas,foto:v.foto,p0:[num(v.precioMin),num(v.precioMay)],bot:mas?mas.botones:v.botones};
  const par=[],f=cs.map(c=>campo(c,v[c[0]]));
  $('#dlg').innerHTML=`<form method="dialog"><h2>${x?.id?'Editar':'Agregar'} ${nom}</h2>${mas?.incompleto?'<p class="nota ojo">A este precio le faltan datos. Se guarda como provisional.</p>':''}${f.join('')}<p class="err" role="alert" hidden></p>
  <div class="acc"><button type="submit">Guardar</button><button type="button" class="b2" data-c="no">Cancelar</button>${x?.id&&x.id!=='clic'?'<button type="button" class="tx" data-c="borrar">Borrar</button>':''}</div></form>`;
  $('#dlg').showModal();
}
/* los extras viven juntos en un solo registro */
const graba=(k,id,o)=>{if(k==='ventas')return db.guardar('gastos',id,{...o,tipo:'venta'});if(k!=='extras')return db.guardar(k,id,o);const x={id,nombre:o.nombre,precio:o.precio},i=D.extras.findIndex(e=>e.id===id),lista=i<0?[...D.extras,x]:D.extras.map((e,j)=>j===i?x:e);return db.guardar('config','extras',{lista},true)};
const quita=(k,id)=>k!=='extras'?db.borrar(k==='ventas'?'gastos':k,id):db.guardar('config','extras',{lista:D.extras.filter(e=>e.id!==id)},true);
const err=t=>{const e=$('#dlg .err');e.textContent=t;e.hidden=!t};
function puede(k){if(!db){toast(db===null?'Un momento, conectando con tus datos':'No hay conexión con tus datos. Cierra el panel y ábrelo otra vez');return false}
  if(k&&!listo[k]){toast('Un momento, cargando tus datos');return false}return true}
const MSG=e=>({permiso:'Tu sesión terminó. Vuelve a entrar.',lleno:'Se llenó el espacio. Borra algo y vuelve a intentar.',dato:'Hay un dato que no es válido.',rollo:'Ese rollo ya no está en el inventario.',alcanza:'Ese rollo ya no tiene tantos gramos.'}[e?.code]||'No se guardó. Revisa la conexión e intenta otra vez.');
async function achica(file){const b=await createImageBitmap(file),s=Math.min(1,1200/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*s;c.height=b.height*s;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.85))}
$('#dlg').addEventListener('submit',async e=>{e.preventDefault();if(ocupado||!dg)return;
  if(dg.usar)return guardaUso();
  const[,cs]=FORM[dg.k],o={};
  for(const[k,t,ty,,req]of cs){const el=$('#d-'+k);if(!el||ty==='foto')continue;
    let v=ty==='chk'?el.checked:el.value.trim();
    if(ty==='num'&&v!==''){if(!/\d/.test(v)||v.includes('-')){err(`Revisa el número en "${t}"`);return el.focus()}v=num(v)}
    if(req&&(v===''||(ty==='num'&&!v&&k!=='quedan'))){err(`Falta: ${t}`);return el.focus()}o[k]=v}
  if(dg.k==='mercado'&&o.link&&!o.link.startsWith('https://')){err('El enlace debe empezar con https://');return}
  ocupado=true;const b=$('#dlg [type=submit]');b.disabled=true;b.textContent='Guardando…';
  try{
    const file=$('#d-foto')?.files?.[0];
    if(file){let bl;try{bl=await achica(file)}catch{throw{foto:1}}o.foto=await db.subeFoto(bl)}
    if(dg.mas)Object.assign(o,dg.mas);
    /* si se cambia el precio a mano, la tabla de botones se mueve lo mismo */
    if(dg.k==='piezas'&&dg.bot?.length){const[x,y]=[num(o.precioMin)-dg.p0[0],num(o.precioMay)-dg.p0[1]];o.botones=dg.bot.map(b=>({...b,min:Math.max(0,+(b.min+x).toFixed(2)),may:Math.max(0,+(b.may+y).toFixed(2))}))}
    const id=dg.id||crypto.randomUUID();
    if(o.calc)o.calc.piezaId=id;
    await graba(dg.k,id,dg.id?o:{...o,creado:Date.now()});
    if(o.calc){C.piezaId=id;C.nombre=o.nombre;guardaC();llenaCalc()}
    if(file&&dg.foto)db.quitaFoto(dg.foto).catch(()=>{});
    dg.fin?.();$('#dlg').close();const us=dg.k==='extras'&&dg.id?D.piezas.filter(p=>p.calc&&(num(p.calc.ex?.[dg.id])||dg.id==='clic'&&p.calc.clicker)).length:0;toast(us?`Guardado. Recalcula ${us===1?'la pieza que lo usa':`las ${us} piezas que lo usan`}`:'Guardado');
  }catch(x){err(x?.foto?'No pude leer esa foto. Prueba con otra.':MSG(x));b.disabled=false;b.textContent='Guardar'}finally{ocupado=false}
});
$('#dlg').addEventListener('click',async e=>{const c=e.target.dataset.c;if(c==='no'&&!ocupado)$('#dlg').close();
  if(c==='borrar'){if(!e.target.dataset.ya){e.target.dataset.ya=1;e.target.textContent='¿Seguro? Toca otra vez para borrar';return}
    if(ocupado)return;ocupado=true;try{await quita(dg.k,dg.id);if(dg.foto)db.quitaFoto(dg.foto).catch(()=>{});$('#dlg').close();toast('Borrado')}catch(x){err(MSG(x))}finally{ocupado=false}}});
$('#dlg').addEventListener('cancel',e=>{if(ocupado)e.preventDefault()});

/* uso de filamento */
function usar(l,motivo,tandas=1){if(!puede('filamentos'))return;
  /* el mismo rollo en dos filas se suma */
  const m=new Map();for(const{f,g}of l)m.set(f.id,{f,g:(m.get(f.id)?.g||0)+(g||0)});l=[...m.values()];
  dg={usar:l,k:'filamentos'};
  $('#dlg').innerHTML=`<form method="dialog"><h2>Descontar filamento</h2><label for="u-m">¿Qué imprimieron?<input id="u-m" value="${esc(motivo)}" maxlength="80"></label>
  ${l.map(({f,g},i)=>`<label for="u-${i}">${esc(nomFil(f))}: gramos<small>Quedan ${n1(f.quedan)} g${tandas>1?`. ${tandas} impresiones de ${n1(g)} g`:''}</small><input id="u-${i}" inputmode="decimal" value="${g?+(g*tandas).toFixed(1):''}"></label>`).join('')}
  <p class="err" role="alert" hidden></p><div class="acc"><button type="submit">Descontar</button><button type="button" class="b2" data-c="no">Cancelar</button></div></form>`;$('#dlg').showModal()}
async function guardaUso(){
  const l=dg.usar.map(({f},i)=>({f:fil(f.id),g:num($('#u-'+i).value)})).filter(x=>x.g&&x.f),mot=$('#u-m').value.trim();
  if(!l.length)return err('Pon los gramos que se usaron');
  const mal=l.find(x=>x.g>num(x.f.quedan));if(mal)return err(`En ${nomFil(mal.f)} solo quedan ${n1(mal.f.quedan)} g. Corrige los gramos o edita el rollo.`);
  ocupado=true;$('#dlg [type=submit]').disabled=true;
  try{await db.usar(l.map(x=>({id:x.f.id,g:x.g})),mot,hoy());$('#dlg').close();toast('Descontado del inventario')}
  catch(x){err(MSG(x));$('#dlg [type=submit]').disabled=false}finally{ocupado=false}}
async function deshaz(id){const m=D.movimientos.find(x=>x.id===id);if(!m||ocupado||!puede('filamentos'))return;ocupado=true;
  try{const f=fil(m.filamentoId);await db.deshacer(id);toast(f?'Gramos devueltos al rollo':'Uso borrado')}catch(x){toast(MSG(x))}finally{ocupado=false}}

/* ajustes */
const AJ=[['Lo que decides tú',[['tarifaHora','Valor de tu hora ($)','Sugerido: un poco más que el salario mínimo de la industria ($2.32 a $3.13 en la capital)'],['margenMin','Ganancia minorista (%)','Quien compra pocas piezas'],['margenMay','Ganancia mayorista (%)','Quien compra por cantidad'],['cantidadMay','Mayorista desde (piezas)','Con cuántas ya es pedido grande'],['envio','Envío ($)','Sugerido: Uno Express, de sucursal a sucursal, hasta 7 libras']]],
 ['Avanzado',[['precioImpresora','Impresora ($)','Lo que pagaste por la A1 Combo, con ITBMS'],['precioKilo','Kilo de filamento ($)','Sugerido: PLA Basic en 3DPTY, $23.99 más ITBMS'],['abono','Abono para empezar (%)','El resto se cobra al entregar'],['promo','Descuento por 4 piezas diferentes (%)','Solo minorista. Si hay otro descuento, se aplica el más alto'],['descFijo','Descuento a cliente fijo (%)','Se resta al precio que le toca'],['dctoMay','Descuento por mayor sobre el precio de la calle (%)','Para sugerirte el precio mayorista cuando usas el de la calle'],['tarifaLuz','Luz ($ por kWh)','Divide el total de tu recibo entre los kWh'],['watts','Consumo (watts)','95 W es el promedio de la A1 con PLA, según Bambu Lab'],['extraLuz','Extra de luz (%)','Colchón por calentamiento y alzas'],['vidaHoras','Vida útil (horas)','Horas que esperas usar la impresora antes de cambiarla'],['mantenimiento','Mantenimiento (%)','Parte del precio de la impresora que apartas para repuestos'],['colorExtra','Por cada color adicional (%)','Filamento y tiempo que se van al cambiar de color'],['merma','Merma o error (%)','Impresiones fallidas y desperdicio'],['margenPiso','Ganancia mínima (%)','Te avisa si un precio baja de aquí'],['comision','Comisión de cobro (%)','Tarjeta, Yappy comercial u otro'],['itbms','ITBMS (%)','Déjalo en 0 si no lo cobras; pregúntale a tu contador']]]];
const CLAVES=AJ.flatMap(x=>x[1].map(y=>y[0]));let sucio=false;
function pintaAj(){if(sucio)return;
  $('#fAj').innerHTML=AJ.map(([t,cs])=>`${t==='Avanzado'?'<details id="avan"><summary>Avanzado: ya está lleno, no tienes que tocarlo</summary>':`<div><h2>${t}</h2>`}<div class="g3">${cs.map(([k,l,h])=>`<label for="a-${k}">${l}${aj[k]===undefined?(SUGERIDO[k]===undefined?'<span class="tag">falta</span>':'<span class="tag">sugerido</span>'):''}<input id="a-${k}" inputmode="decimal" value="${esc(aj[k]??SUGERIDO[k]??'')}">${h?`<small>${h}</small>`:''}</label>`).join('')}</div>
  ${t==='Avanzado'?`<p class="hint" style="margin-top:14px;max-width:75ch">Tarifa residencial sin otros cargos del recibo, del 1 de septiembre al 31 de diciembre de 2026, por kWh: ENSA $0.177 hasta 300 kWh, $0.247 de 301 a 750 y $0.270 desde ahí. EDEMET $0.176, $0.232 y $0.250. EDECHI $0.192, $0.253 y $0.275. <a href="https://asep.gob.pa/wp-content/uploads/electricidad/tarifas/01_tarifas_clientes_regulados/tarifas_2023-2026/2026/septiembre/II_t_2026.pdf" target="_blank" rel="noopener">Tarifas de la ASEP</a></p></details>`:'</div>'}`).join('')+`<div class="acc"><button type="submit">Guardar ajustes</button><p class="err" role="alert" hidden></p></div>`}
$('#fAj').addEventListener('input',()=>{sucio=true});
$('#fAj').addEventListener('submit',async e=>{e.preventDefault();if(!puede()||ocupado)return;if(!ajListo)return toast('Un momento, cargando tus ajustes');
  const o={...aj},er=$('#fAj .err');er.hidden=true;const ve=k=>{const x=$('#a-'+k),d=x.closest('details');if(d)d.open=true;x.focus()};
  for(const k of CLAVES){const s=$('#a-'+k).value.trim();if(s===''){delete o[k];continue}
    if(!/\d/.test(s)||s.includes('-')){er.textContent='Hay un número que no se entiende';er.hidden=false;return ve(k)}
    const v=num(s);if(aj[k]!==undefined||v!==SUGERIDO[k])o[k]=v}
  const g=k=>o[k]??SUGERIDO[k]??0;
  if(Math.max(g('margenMin'),g('margenMay'))+g('comision')>=95){er.textContent='El margen más la comisión debe quedar por debajo de 95%';er.hidden=false;return}
  if(o.vidaHoras===0){er.textContent='La vida útil no puede ser 0';er.hidden=false;return ve('vidaHoras')}
  ocupado=true;try{await db.guardar('config','ajustes',o,true);aj=o;sucio=false;pintaAj();pintaRes();toast('Ajustes guardados')}catch(x){er.textContent=MSG(x);er.hidden=false}finally{ocupado=false}});

/* datos */
const pintaTodo=()=>{pintaExtras();pintaPiezas();pintaFil();pintaGas();pintaMas();pintaMer();refrescaOpts();pintaAj();pintaRes();pintaCot()};
function llega(xs){
  for(const k of Object.keys(D)){D[k]=xs.filter(x=>x.c===k).map(x=>({...x.d,id:x.id}));listo[k]=true}
  /* las ventas se guardan junto a los gastos: es la misma caja */
  D.ventas=D.gastos.filter(g=>g.tipo==='venta');D.gastos=D.gastos.filter(g=>g.tipo!=='venta');
  D.extras=xs.find(x=>x.c==='config'&&x.id==='extras')?.d.lista||EXT0;
  aj=xs.find(x=>x.c==='config'&&x.id==='ajustes')?.d||{};ajListo=true;pintaTodo();
}
async function conecta(){
  const lento=setTimeout(()=>aviso('Esto está tardando. Revisa tu conexión.'),10000);
  try{const x=await window.KIWI.abrir();if(!x)return;db=x;
    $('#quien').innerHTML=x.admin?'<a href="../admin/">← Administradora</a>':'<button type="button" class="tx" id="salir">Salir</button>';
    const s=$('#salir');if(s)s.onclick=async()=>{try{localStorage.removeItem('kiwi-calc2');localStorage.removeItem('kiwi-cot')}catch{}await x.salir()};
    await x.oye(llega);aviso(x.aviso||'');
    addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!ocupado)x.leer().catch(()=>{})});
  }catch(e){db=false;pintaTodo();aviso(e?.code==='permiso'?'Tu sesión terminó. Entra otra vez desde Kata.':'No pude abrir tus datos. Revisa tu conexión y vuelve a abrir el panel.')}
  finally{clearTimeout(lento)}
}
llenaCalc();llenaCot();pintaTodo();ir();conecta();
}
