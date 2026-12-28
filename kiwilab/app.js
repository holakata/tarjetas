{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const usd=n=>'$'+(Number(n)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const cost=n=>n>0&&n<.01?'menos de $0.01':usd(n);
const n1=n=>(Number(n)||0).toLocaleString('en-US',{maximumFractionDigits:1});
const hoy=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fecha=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?new Date(s+'T12:00').toLocaleDateString('es-PA',{day:'numeric',month:'short',year:'numeric'}):'';
const TABS=[['calc','Calculadora'],['catalogo','Catálogo'],['filamento','Filamento'],['gastos','Gastos'],['mercado','Mercado'],['ajustes','Ajustes']];
const LINEAS=['Gaming','Sensoriales','Hogar','Empresas y souvenirs','Otra'],LCOL={Gaming:'#4FC3F7',Sensoriales:'#8BC34A',Hogar:'#FDD835','Empresas y souvenirs':'#FB8C00',Otra:'#cfdcee'};
const ESTADOS=['Idea','Boceto','En validación','Piloto','A la venta','En pausa'];
const D={piezas:[],filamentos:[],gastos:[],mercado:[],movimientos:[]},listo={};
let aj={},ajListo=false,db=null,tab='calc',ocupado=false;
const nueva=()=>({cliente:'min',fijo:false,cantidad:'1',base:'pieza',cama:'',envio:'',costoEnvio:'',nombre:'',filamentos:[{id:'',gramos:''}],horas:'',minutos:'',minTrabajo:'',horasDiseno:'',extras:'',piezaId:''});
let C=nueva();
try{const s=JSON.parse(localStorage.getItem('kiwi-calc2'));if(s&&Array.isArray(s.filamentos))C={...C,...s}}catch{}
const guardaC=()=>{try{localStorage.setItem('kiwi-calc2',JSON.stringify(C))}catch{}};
const fil=id=>D.filamentos.find(f=>f.id===id),porKg=f=>f&&num(f.peso)?num(f.precio)/num(f.peso)*1000:0;
const kg=id=>porKg(fil(id));
const nomFil=f=>[f.color,f.tipo,f.marca].filter(Boolean).join(' · ');
const toast=t=>{const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,3500)};
const aviso=t=>{$('#aviso').hidden=!t;$('#aviso .in').textContent=t||''};

/* navegación */
$('#nav').innerHTML=TABS.map(([k,t])=>`<a href="#${k}">${t}</a>`).join('');
const ir=()=>{const h=location.hash.slice(1);tab=TABS.some(t=>t[0]===h)?h:'calc';
  for(const [k] of TABS)$('#'+k).hidden=k!==tab;
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))};
const irA=k=>{location.hash=k;ir();scrollTo(0,0)};
addEventListener('hashchange',ir);

/* calculadora */
const CAMPOS=['costoEnvio','nombre','cantidad','cama','horas','minutos','minTrabajo','horasDiseno','extras'];
const cuantas=()=>Math.max(1,Math.round(num(C.cantidad))),tp=()=>C.cliente+(C.fijo?'F':''),A=()=>({...SUGERIDO,...aj});
/* Con una sola pieza no hay nada que preguntar de la cama */
const cuenta=()=>{const q=cuantas(),llena=q>1&&C.base==='cama',cama=Math.round(num(C.cama)),camas=q>1?Math.ceil(q/(cama||1)):1,
  /* tus minutos son por cama: se multiplican por las camas y se reparten entre las piezas */
  min=String(C.minTrabajo??'').trim()===''?'':num(C.minTrabajo)*camas/q,r=calcular({...C,cantidad:q,porTanda:llena?cama||1:1,minTrabajo:min},aj,kg);
  if(llena&&!cama)r.falta.push('cuántas caben en una cama');
  r.camas=camas;r.sinCama=q>1&&!cama;r.minTotal=num(C.minTrabajo)*camas+num(C.horasDiseno)*60;r.horasTotal=llena?r.horas*(cama||1)*camas:r.horas*q;r.veces=llena?r.camas:q;r.envio=C.envio?num(C.costoEnvio):0;return r};
const vista=()=>{const q=cuantas();$('#varias').hidden=q<2;$('#lEnvio').hidden=!C.envio;$('#tMin').textContent=q>1?'Minutos por cama':'Minutos';$('#menos').disabled=q<2;$('#tDesde').textContent=`Pedido de ${A().cantidadMay} o más`;$('#tFijo').textContent=`Es cliente fijo (${A().descFijo}% menos)`};
const llenaCalc=()=>{for(const k of CAMPOS)$('#c-'+k).value=C[k]??'';$('#c-fijo').checked=!!C.fijo;
  for(const k of['cliente','base','envio'])document.querySelectorAll(`[name=${k}]`).forEach(x=>x.checked=x.value===C[k]);
  if(C.extras||C.horasDiseno)$('#mas').open=true;pintaFils();pintaRes()};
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
const pagos=r=>{const t=Math.round((r.precios[tp()].conItbms*r.q+r.envio)*100),x=Math.ceil(t*Math.min(100,A().abono)/100);return{total:t/100,abono:x/100,resto:(t-x)/100}};
/* si no cambió nada no se redibuja: al guardar en segundo plano se perdería el toque sobre un botón */
const ponRes=h=>{if(ponRes.h!==h)$('#res').innerHTML=ponRes.h=h};
function pintaRes(){
  vista();
  const r=cuenta(),a=A(),P=r.precios[tp()],q=r.q,v=Object.fromEntries(r.partes);
  const mat=v['Material'],maq=v['Luz']+v['Desgaste de la impresora']+v['Mantenimiento'],mano=v['Mano de obra'],ex=v['Empaque y extras'],mer=v['Merma'],tasa=n=>'$'+n.toFixed(3);
  const pon=(k,x,t='')=>{$('#v-'+k).textContent=x?cost(x):'—';if($('#q-'+k))$('#q-'+k).textContent=t};
  pon('mat',mat,mat?`${n1(r.gramos)} g × ${tasa(mat/r.gramos)} por gramo`:'');
  pon('maq',maq,maq?`${n1(r.horas)} h × ${tasa(maq/r.horas)} por hora`:'');
  pon('man',mano,mano&&q>1?`${n1(num(C.minTrabajo))} min × ${r.camas} ${r.camas===1?'cama':'camas'}, repartido entre ${q} piezas`:'');pon('ent',r.envio);pon('mer',mer);$('#tMer').textContent=`Merma (${a.merma}%)`;
  const vt=$('#v-tarifa');if(vt!==document.activeElement)vt.value=a.tarifaHora??'';
  if(!r.gramos||!r.horas){ponRes(`<h2>¿Y cuánto cobro?</h2><p class="sub">${r.gramos?'Faltan las horas.':r.horas?'Faltan los gramos.':'Copia los gramos y las horas que dice el modelo.'} Aquí sale el costo y el precio.</p>`);return}
  const pg=pagos(r),li=(t,n)=>n?`<p><span>${t}</span><b>${cost(n)}</b></p>`:'',div=1-(C.cliente==='may'?a.margenMay:a.margenMin)/100-a.comision/100;
  ponRes(`<h2>¿Y cuánto cobro?</h2>
  <div class="fact">${li('Material',mat)}${li('Máquina',maq)}${li('Mano de obra',mano)}${li('Empaque y extras',ex)}${li(`Merma (${a.merma}%)`,mer)}<p class="cr"><span>Costo real${q>1?' por pieza':''}</span><b>${usd(r.costo)}</b></p></div>
  ${P.mal?'<p class="nota ojo">El margen más la comisión pasan de 95%. Bájalos en Ajustes.</p>':`<p class="op">${usd(r.costo)} ÷ ${div.toFixed(2)}${C.fijo?` − ${a.descFijo}%`:''}<small>Para ganar ${C.cliente==='may'?a.margenMay:a.margenMin}%${a.comision?` y cubrir ${a.comision}% de comisión`:''}${C.fijo?', con descuento de cliente fijo':''}. Redondeado hacia arriba.</small></p>`}
  <div><p class="sub">Precio de venta${q>1?' por pieza':''}</p><div class="big">${usd(P.precio)}</div>
  ${q>1?`<p class="ped">Pedido de ${q}: ${usd(P.precio*q)}</p>`:''}
  ${r.envio?`<p class="ped">Con entrega: ${usd(P.precio*q+r.envio)}</p>`:''}
  ${pg.abono&&pg.resto?`<div class="fact pago"><p><span>Para empezar (${a.abono}%)</span><b>${usd(pg.abono)}</b></p><p><span>Al entregar</span><b>${usd(pg.resto)}</b></p></div>`:''}
  <p class="sub">Ganas ${usd(P.ganancia*q)}${q>1?' en todo el pedido':''}.${a.itbms?` Con ITBMS: ${usd(P.conItbms*q)}.`:''}</p></div>
  ${q>1&&!r.falta.length?`<div class="fact pago"><p><span>Camas</span><b>${r.camas}</b></p><p><span>Filamento</span><b>${n1(r.gramos*q)} g</b></p><p><span>Impresora</span><b>${n1(r.horasTotal)} h</b></p>${r.minTotal?`<p><span>Tu tiempo</span><b>${r.minTotal<60?`${n1(r.minTotal)} min`:`${n1(r.minTotal/60)} h`}</b></p>`:''}</div>${r.sinCama?'<p class="nota">Estoy contando una pieza por cama. Pon cuántas caben para que tu tiempo salga bien.</p>':''}`:''}
  ${r.falta.length?`<p class="nota ojo">Falta: ${r.falta.join(', ')}.</p>`:''}
  ${r.sin.length?`<p class="nota">Todavía no incluye ${r.sin.join(' ni ')}. <button type="button" data-a="mas">Agregar</button></p>`:''}
  ${!P.mal&&P.margen<a.margenPiso?`<p class="nota ojo">Ojo: este precio te deja menos del ${a.margenPiso}% que pusiste como mínimo.</p>`:''}
  ${C.cliente==='may'&&q<a.cantidadMay?`<p class="nota">El precio mayorista es desde ${a.cantidadMay} piezas y aquí hay ${q}.</p>`:C.cliente==='min'&&q>=a.cantidadMay?`<p class="nota">Con ${q} piezas ya podría ser mayorista: ${usd(r.precios['may'+(C.fijo?'F':'')].precio)} cada una.</p>`:''}
  ${mercado(r.horas,P.precio)}
  <div class="acc"><button type="button" class="sun" data-a="cat">${C.piezaId&&D.piezas.some(p=>p.id===C.piezaId)?'Actualizar en el catálogo':'Guardar en el catálogo'}</button><button type="button" data-a="imp">Ya la imprimí</button><button type="button" data-a="cop">Copiar cotización</button></div>`);
}
/* el valor de la hora vive en Ajustes; aquí se puede poner sin salir de la calculadora */
$('#v-tarifa').addEventListener('input',e=>{const s=e.target.value.trim();if(s)aj={...aj,tarifaHora:num(s)};else{aj={...aj};delete aj.tarifaHora}const x=$('#a-tarifaHora');if(x)x.value=s});
$('#v-tarifa').addEventListener('change',async()=>{if(!ajListo||!puede())return;try{await db.guardar('config','ajustes',aj,true)}catch(x){toast(MSG(x))}});
$('#fCalc').addEventListener('submit',e=>e.preventDefault());
$('#fCalc').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;
  if(k){C.filamentos[t.dataset.i][k]=t.value;if(k==='id')pintaFils()}else if(t.name==='cliente'){C.cliente=t.value;
    /* mayorista arranca en su mínimo; al volver, regresa a una */
    const m=A().cantidadMay;if(t.value==='may'&&cuantas()<2)C.cantidad=String(m);else if(t.value==='min'&&cuantas()===m)C.cantidad='1';$('#c-cantidad').value=C.cantidad}
  else if(t.name==='base')C.base=t.value;else if(t.name==='envio'){C.envio=t.value;if(C.envio&&!C.costoEnvio)$('#c-costoEnvio').value=C.costoEnvio=A().envio.toFixed(2)}else if(t.id==='c-fijo')C.fijo=t.checked;else if(t.id.startsWith('c-'))C[t.id.slice(2)]=t.value;
  guardaC();pintaRes()});
$('#fCalc').addEventListener('click',e=>{const q=e.target.dataset.quita;if(q!==undefined){C.filamentos.splice(q,1);guardaC();pintaFils();pintaRes()}});
for(const[i,n]of[['#menos',-1],['#mas1',1]])$(i).onclick=()=>{C.cantidad=String(Math.max(1,cuantas()+n));$('#c-cantidad').value=C.cantidad;guardaC();pintaRes()};
$('#addFil').onclick=()=>{C.filamentos.push({id:'',gramos:''});guardaC();pintaFils();$('#f-id-'+(C.filamentos.length-1)).focus()};
$('#limpiar').onclick=()=>{const v=C;C=nueva();guardaC();llenaCalc();scrollTo(0,0);
  $('#limpiar').textContent='Deshacer';const b=$('#limpiar'),o=b.onclick;const fin=()=>{b.textContent='Empezar otra pieza';b.onclick=o;clearTimeout(t)};
  const t=setTimeout(fin,8000);b.onclick=()=>{C=v;guardaC();llenaCalc();fin()}};
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.ir)irA(d.ir);
  if(d.a==='mas'){if(cuenta().sin[0]==='tu trabajo')$('#c-minTrabajo').focus();else{$('#mas').open=true;$('#c-extras').focus()}}
  if(d.new)abre(d.new);
  if(d.edit)abre(d.edit,D[d.edit].find(x=>x.id===d.id));
  if(d.calc){const p=D.piezas.find(x=>x.id===d.calc);C={...nueva(),...(p.calc?JSON.parse(JSON.stringify(p.calc)):{}),nombre:p.nombre,piezaId:p.id};guardaC();llenaCalc();irA('calc')}
  if(d.usar){const f=fil(d.usar);usar([{f,g:''}],'')}
  if(d.des)deshaz(d.des);
  if(d.a==='cat'){const r=cuenta(),v=D.piezas.find(p=>p.id===C.piezaId);
    abre('piezas',{...(v||{linea:'Sensoriales',estado:'Boceto'}),nombre:C.nombre||v?.nombre||'',precioMin:r.precios.min.precio.toFixed(2),precioMay:r.precios.may.precio.toFixed(2)},
      {costo:r.costo,horas:r.horas,ganancia:r.precios.min.ganancia,incompleto:r.falta.length+r.sin.length>0,calc:JSON.parse(JSON.stringify(C))})}
  if(d.a==='imp'){const l=C.filamentos.filter(f=>f.id&&num(f.gramos)&&fil(f.id)).map(f=>({f:fil(f.id),g:num(f.gramos)}));
    if(!l.length)return toast('Elige un rollo de tu inventario para poder descontarlo');usar(l,C.nombre,cuenta().veces)}
  if(d.a==='cop'){const r=cuenta(),p=r.precios[tp()],a=A(),pg=pagos(r);if(r.falta.length)return toast('Falta completar: '+r.falta.join(', '));
    const x=`${C.nombre||'Pieza impresa en 3D'}\nCantidad: ${r.q}\nPrecio por pieza: ${usd(p.precio)}${r.envio?`\nEntrega: ${usd(r.envio)}`:''}${a.itbms?`\nITBMS: ${usd((p.conItbms-p.precio)*r.q)}`:''}\nTotal: ${usd(pg.total)}${pg.abono&&pg.resto?`\n\nPara empezar (${a.abono}%): ${usd(pg.abono)}\nAl entregar: ${usd(pg.resto)}\nSi prefieres, puedes pagar completo.`:''}\n\nKiwi Lab · @kiwilab_pa`;
    navigator.clipboard.writeText(x).then(()=>toast('Copiada. Pégala en el DM de Instagram'),()=>toast('No se pudo copiar'))}
});

/* listas */
const pend=k=>db===undefined?'':!listo[k]&&db!==false?'<p class="hint">Cargando…</p>':'';
const acc=(k,x)=>`<button class="tx" data-edit="${k}" data-id="${esc(x.id)}">Editar</button>`;
function pintaPiezas(){
  const q=$('#q').value.trim().toLowerCase(),l=$('#qLinea').value,s=$('#qEstado').value;
  const xs=D.piezas.filter(p=>(!q||(p.nombre+' '+(p.descripcion||'')).toLowerCase().includes(q))&&(!l||p.linea===l)&&(!s||p.estado===s))
   .map(p=>{const m=num(p.precioMin),h=num(p.horas),g=m&&p.costo?m-p.costo-m*(aj.comision||0)/100:null;return{...p,ph:g!==null&&h&&!p.incompleto?g/h:null,g}}).sort((a,b)=>(b.ph??-1e9)-(a.ph??-1e9)||a.nombre.localeCompare(b.nombre));
  $('#lPiezas').innerHTML=xs.length?`<div class="cards">${xs.map(p=>`<article class="card"><div class="foto${p.foto&&db?' img':''}" style="--c:${LCOL[p.linea]||LCOL.Otra}">${p.foto&&db?`<img src="${esc(db.urlFoto(p.foto))}" alt="${esc(p.nombre)}" loading="lazy">`:''}<span class="est">${esc(p.estado)}</span></div>
  <div class="t"><h3>${esc(p.nombre)}</h3><p class="hint">${esc(p.linea)}${p.descripcion?'. '+esc(p.descripcion):''}</p>
  ${num(p.precioMin)||num(p.precioMay)?`<div class="pr"><div><b>${usd(num(p.precioMin))}</b><span>minorista</span></div><div><b>${num(p.precioMay)?usd(num(p.precioMay)):'—'}</b><span>mayorista</span></div></div>`:'<p><b>Sin precio todavía</b></p>'}
  ${p.incompleto?'<p class="bajo">Precio provisional: faltaban datos</p>':p.ph!==null?`<p class="hint">Cuesta ${usd(p.costo)}. Deja ${usd(p.ph)} por hora de impresora.</p>`:''}</div>
  <div class="acc"><button class="tx" data-calc="${esc(p.id)}">Calcular precio</button>${acc('piezas',p)}</div></article>`).join('')}</div>`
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
function pintaGas(){
  const G=D.gastos.slice().sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')),s=l=>l.reduce((t,g)=>t+num(g.monto),0),mes=hoy().slice(0,7);
  $('#lGas').innerHTML=G.length?`<div class="kpis"><div><b>${usd(s(G))}</b>invertido en total</div><div><b>${usd(s(G.filter(g=>g.pago==='Mi bolsillo')))}</b>salió de tu bolsillo</div><div><b>${usd(s(G.filter(g=>(g.fecha||'').startsWith(mes))))}</b>este mes</div></div>
  ${G.map(g=>`<div class="fila"><div><b>${esc(g.concepto)}</b><span class="hint">${[g.categoria,fecha(g.fecha),g.pago].filter(Boolean).map(esc).join(' · ')}</span></div><b class="m">${usd(num(g.monto))}</b>${acc('gastos',g)}</div>`).join('')}`
  :pend('gastos')||'<div class="vacio"><h3>Sin gastos anotados</h3><p>Empieza por la impresora, los filamentos y la mesa.</p></div>';
}
function pintaMer(){
  const M=D.mercado.slice().sort((a,b)=>(num(b.precio)>0)-(num(a.precio)>0)||(a.quien||'').localeCompare(b.quien||''));
  $('#lMer').innerHTML=M.length?M.map(m=>`<div class="fila"><div><b>${esc(m.quien)}</b>${m.producto?`, ${esc(m.producto)}`:''}<span class="hint">${[m.tipo,num(m.horas)?`${n1(num(m.horas))} h de impresión, ${usd(num(m.precio)/num(m.horas))} por hora`:'',num(m.precio)?(m.confirmado?'Confirmado':'Por confirmar'):'',m.nota].filter(Boolean).map(esc).join(' · ')}${/^https:\/\//.test(m.link||'')?` · <a href="${esc(m.link)}" target="_blank" rel="noopener">Ver página</a>`:''}</span></div><b class="m">${num(m.precio)?usd(num(m.precio)):'Cotiza'}</b>${acc('mercado',m)}</div>`).join('')
  :pend('mercado')||'<div class="vacio"><h3>Sin precios de la competencia</h3><p>Anota lo que veas en Instagram, ferias y tiendas.</p></div>';
}
for(const[id,l,t]of[['#qLinea',LINEAS,'Todas las líneas'],['#qEstado',ESTADOS,'Todos los estados']])$(id).innerHTML=`<option value="">${t}</option>`+l.map(x=>`<option>${x}</option>`).join('');
for(const i of['#q','#qLinea','#qEstado'])$(i).addEventListener('input',pintaPiezas);

/* formularios: [campo, etiqueta, tipo, opciones/ayuda, obligatorio] */
const FORM={
 piezas:['pieza',[['nombre','Nombre','text','',1],['linea','Línea','sel',LINEAS],['estado','Estado','sel',ESTADOS],['precioMin','Precio minorista ($)','num'],['precioMay','Precio mayorista ($)','num'],['descripcion','Descripción','area','Qué es, para quién y qué se personaliza'],['foto','Foto','foto']]],
 filamentos:['rollo',[['color','Color','text','',1],['hex','Tono','color'],['tipo','Material','sel',['PLA','PETG','TPU','ABS','ASA','Otro']],['marca','Marca','text'],['precio','Costo del rollo ($)','num','Con ITBMS y envío',1],['peso','Gramos del rollo nuevo','num','Normalmente 1000',1],['quedan','Gramos que quedan','num','',1],['minimo','Avisar cuando queden (g)','num']]],
 gastos:['gasto',[['concepto','¿Qué compraste?','text','',1],['monto','Monto ($)','num','',1],['fecha','Fecha','date','',1],['categoria','Categoría','sel',['Impresora','Filamento','Repuestos y mantenimiento','Herramientas','Empaque','Mueble','Publicidad','Otro']],['pago','¿De dónde salió?','sel',['Mi bolsillo','Caja de Kiwi Lab']]]],
 mercado:['precio',[['quien','¿Quién vende?','text','',1],['producto','Producto','text'],['precio','Precio ($)','num','Vacío si solo cotizan'],['tipo','Tipo de precio','sel',['Minorista','Mayorista']],['horas','Horas de impresión','num','Si las sabes o las calculas'],['link','Enlace','text','Que empiece con https://'],['nota','Nota','text'],['confirmado','Precio confirmado','chk']]]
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
  const[nom,cs]=FORM[k],v=x||{...DEF[k],...(k==='gastos'?{fecha:hoy()}:{})};dg={k,id:x?.id,mas,foto:v.foto};
  const par=[],f=cs.map(c=>campo(c,v[c[0]]));
  $('#dlg').innerHTML=`<form method="dialog"><h2>${x?.id?'Editar':'Agregar'} ${nom}</h2>${mas?.incompleto?'<p class="nota ojo">A este precio le faltan datos. Se guarda como provisional.</p>':''}${f.join('')}<p class="err" role="alert" hidden></p>
  <div class="acc"><button type="submit">Guardar</button><button type="button" class="b2" data-c="no">Cancelar</button>${x?.id?'<button type="button" class="tx" data-c="borrar">Borrar</button>':''}</div></form>`;
  $('#dlg').showModal();
}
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
    const id=dg.id||crypto.randomUUID();
    if(o.calc)o.calc.piezaId=id;
    await db.guardar(dg.k,id,dg.id?o:{...o,creado:Date.now()});
    if(o.calc){C.piezaId=id;C.nombre=o.nombre;guardaC();llenaCalc()}
    if(file&&dg.foto)db.quitaFoto(dg.foto).catch(()=>{});
    $('#dlg').close();toast('Guardado');
  }catch(x){err(x?.foto?'No pude leer esa foto. Prueba con otra.':MSG(x));b.disabled=false;b.textContent='Guardar'}finally{ocupado=false}
});
$('#dlg').addEventListener('click',async e=>{const c=e.target.dataset.c;if(c==='no'&&!ocupado)$('#dlg').close();
  if(c==='borrar'){if(!e.target.dataset.ya){e.target.dataset.ya=1;e.target.textContent='¿Seguro? Toca otra vez para borrar';return}
    if(ocupado)return;ocupado=true;try{await db.borrar(dg.k,dg.id);if(dg.foto)db.quitaFoto(dg.foto).catch(()=>{});$('#dlg').close();toast('Borrado')}catch(x){err(MSG(x))}finally{ocupado=false}}});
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
const AJ=[['Lo que decides tú',[['tarifaHora','Valor de tu hora ($)','Sugerido: un poco más que el salario mínimo de la industria ($2.32 a $3.13 en la capital)'],['margenMin','Ganancia minorista (%)','Quien compra pocas piezas'],['margenMay','Ganancia mayorista (%)','Quien compra por cantidad'],['cantidadMay','Mayorista desde (piezas)','Con cuántas ya es pedido grande'],['descFijo','Descuento a cliente fijo (%)','Se resta al precio que le toca'],['abono','Abono para empezar (%)','El resto se cobra al entregar'],['envio','Envío ($)','Sugerido: Uno Express, de sucursal a sucursal, hasta 7 libras']]],
 ['Lo que pagaste',[['precioImpresora','Impresora ($)','Lo que pagaste por la A1 Combo, con ITBMS'],['precioKilo','Kilo de filamento ($)','Sugerido: PLA Basic en 3DPTY, $23.99 más ITBMS']]],
 ['Avanzado',[['tarifaLuz','Luz ($ por kWh)','Divide el total de tu recibo entre los kWh'],['watts','Consumo (watts)','95 W es el promedio de la A1 con PLA, según Bambu Lab'],['extraLuz','Extra de luz (%)','Colchón por calentamiento y alzas'],['vidaHoras','Vida útil (horas)','Horas que esperas usar la impresora antes de cambiarla'],['mantenimiento','Mantenimiento (%)','Parte del precio de la impresora que apartas para repuestos'],['merma','Merma o error (%)','Impresiones fallidas y desperdicio'],['margenPiso','Ganancia mínima (%)','Te avisa si un precio baja de aquí'],['comision','Comisión de cobro (%)','Tarjeta, Yappy comercial u otro'],['itbms','ITBMS (%)','Déjalo en 0 si no lo cobras; pregúntale a tu contador'],['redondeo','Redondear hacia arriba a ($)','0.25 sube $3.10 a $3.25; muy alto se come los descuentos']]]];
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
const pintaTodo=()=>{pintaPiezas();pintaFil();pintaGas();pintaMer();refrescaOpts();pintaAj();pintaRes()};
function llega(xs){
  for(const k of Object.keys(D)){D[k]=xs.filter(x=>x.c===k).map(x=>({...x.d,id:x.id}));listo[k]=true}
  aj=xs.find(x=>x.c==='config'&&x.id==='ajustes')?.d||{};ajListo=true;pintaTodo();
}
async function conecta(){
  const lento=setTimeout(()=>aviso('Esto está tardando. Revisa tu conexión.'),10000);
  try{const x=await window.KIWI.abrir();if(!x)return;db=x;
    $('#quien').innerHTML=x.admin?'<a href="../admin/">← Administradora</a>':'<button type="button" class="tx" id="salir">Salir</button>';
    const s=$('#salir');if(s)s.onclick=async()=>{try{localStorage.removeItem('kiwi-calc2')}catch{}await x.salir()};
    await x.oye(llega);aviso(x.aviso||'');
    addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!ocupado)x.leer().catch(()=>{})});
  }catch(e){db=false;pintaTodo();aviso(e?.code==='permiso'?'Tu sesión terminó. Entra otra vez desde Kata.':'No pude abrir tus datos. Revisa tu conexión y vuelve a abrir el panel.')}
  finally{clearTimeout(lento)}
}
llenaCalc();pintaTodo();ir();conecta();
}
