'use strict';
const $=i=>document.getElementById(i);
// Carta aperta: parametri geografici presi dal catalogo (vedi mostra). Con nessuna carta aperta G è null.
let G=null,Z=5,B=null,strT=null;
// Android dà la quota sull'ellissoide WGS84, iPhone sul livello del mare: il dislivello del geoide (EGM2008) è nel catalogo, carta per carta.
// In «Sito desktop» Android si dichiara Linux: lo si riconosce dal tocco.
const UA=navigator.userAgent,ANDROID=/Android/.test(UA)||(/Linux/.test(UA)&&navigator.maxTouchPoints>1),geoide=()=>ANDROID?(G?G.geoide:48):0;
// WGS84 -> UTM 32N
function utm(la,lo){const a=6378137,f=1/298.257223563,e2=f*(2-f),k=.9996,R=Math.PI/180,p=la*R,l=(lo-9)*R,s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),ep=e2/(1-e2),N=a/Math.sqrt(1-e2*s*s),T=t*t,C=ep*c*c,A=c*l,
M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-35*e2**3/3072*Math.sin(6*p));
return[5e5+k*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120),k*(M+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))]}
const map=L.map('map',{crs:L.CRS.Simple,minZoom:1,maxZoom:7,zoomSnap:.25,zoomControl:false,attributionControl:false,maxBoundsViscosity:.8});
map.setView([0,0],3);
const px=(x,y)=>map.unproject([x/G.k,y/G.k],Z),en=(e,n)=>px((e-G.x0)/G.r,(G.y1-n)/G.r);
const centro=()=>{const q=map.project(map.getCenter(),Z);return[G.x0+q.x*G.k*G.r,G.y1-q.y*G.k*G.r]};
const VUOTO='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
// riquadri letti direttamente dalla cache della carta: funzionano senza rete
const Riquadri=L.GridLayer.extend({createTile(c,fatto){const i=document.createElement('img'),o=this.options,n=L.Util.template(o.modello,{x:c.x,y:c.y,z:c.z});i.alt='';
if(!o.file.has(n)){i.src=VUOTO;setTimeout(fatto,0,null,i);return i}
o.cache.match(chiave(n)).then(r=>r.blob()).then(b=>{const u=URL.createObjectURL(b);i.onload=()=>{URL.revokeObjectURL(u);fatto(null,i)};i.onerror=()=>{URL.revokeObjectURL(u);fatto(Error(n),i)};i.src=u}).catch(e=>fatto(e,i));return i}});
// v: voce del catalogo; c: cache della carta; file: insieme dei file. Riaprendo la stessa carta si resta dove si era.
function mostra(v,c,file){const g=v.geo,z=v.zoom,qui=G&&G.id===v.id?[...centro(),map.getZoom()]:[v.vista.e,v.vista.n,v.vista.zoom];togli();
G={id:v.id,x0:g.x0,y1:g.y1,r:g.risoluzione,W:g.larghezza,H:g.altezza,geoide:g.geoide??48,k:v.pixel/256};Z=z.nativoMax;B=L.latLngBounds(px(0,G.H),px(G.W,0));
map.options.minZoom=z.min;map.options.maxZoom=z.max;map.setView(en(qui[0],qui[1]),qui[2],{animate:false});map.setMaxBounds(B.pad(.25));
strT=new Riquadri({tileSize:256,minZoom:z.min,maxZoom:z.max,minNativeZoom:z.nativoMin,maxNativeZoom:z.nativoMax,bounds:B,noWrap:true,keepBuffer:3,cache:c,file,modello:v.modello}).addTo(map);mira()}
function togli(){map.stop();if(strT)strT.remove();if(dot){dot.remove();cir.remove()}strT=dot=cir=G=B=null;map.setMaxBounds(null)}
let ultima=null,w=null,seg=false,centra=false,dot=null,cir=null,ult=0,fix=null;
const say=(a,b)=>{$('alt').textContent=a;$('acc').textContent=b};
function pos(p){const c=fix=p.coords;ult=Date.now();ultima={lat:c.latitude,lon:c.longitude,acc:c.accuracy,quota:c.altitude==null?null:c.altitude-geoide(),qacc:c.altitudeAccuracy,t:ult};mira();usaPosizione()}
// disegna l'ultima posizione sulla carta aperta
function mira(){if(!fix||!G)return;const c=fix,q=c.altitude==null?null:c.altitude-geoide(),[e,n]=utm(c.latitude,c.longitude),ll=en(e,n),rad=c.accuracy/G.r/G.k/2**Z;$('co').textContent=c.latitude.toFixed(5)+', '+c.longitude.toFixed(5);
if(!dot){cir=L.circle(ll,{radius:rad,color:'#0a63d8',weight:1.5,fillOpacity:.13,interactive:false}).addTo(map);dot=L.marker(ll,{icon:L.divIcon({className:'pos',iconSize:[20,20]}),interactive:false}).addTo(map)}
cir.setLatLng(ll).setRadius(rad);dot.setLatLng(ll);
const dentro=B.contains(ll);if(seg&&dentro){if(centra)map.setView(ll,Math.max(map.getZoom(),Z));else map.panTo(ll);centra=false}
say(q==null?'– m':Math.round(q)+' m',!dentro?'È fuori dalla carta':(q!=null&&c.altitudeAccuracy>=0&&c.altitudeAccuracy!=null?`quota ± ${Math.round(c.altitudeAccuracy)} m · `:'')+`posizione ± ${Math.round(c.accuracy)} m`);
if(!dentro){seg=false;$('bG').setAttribute('aria-pressed','false');proponiCarta(c)}else ritiraProposta()}
function err(e){if(e.code===1){say('– m','Posizione negata: la consenta nelle Impostazioni');ferma();posizioneNegata()}else if(!ult)say('– m','Cerco il segnale GPS…')}
function avvia(){if(!navigator.geolocation){say('– m','GPS non disponibile');return posizioneNegata()}say($('alt').textContent,'Cerco il segnale GPS…');w=navigator.geolocation.watchPosition(pos,err,{enableHighAccuracy:true,maximumAge:2000,timeout:60000})}
function ferma(){if(w!=null)navigator.geolocation.clearWatch(w);w=null;seg=false;$('bG').setAttribute('aria-pressed','false')}
$('bG').onclick=()=>{proposte.clear();seg=true;centra=true;$('bG').setAttribute('aria-pressed','true');if(w==null)avvia();else mira()};
map.on('dragstart',()=>{seg=false;$('bG').setAttribute('aria-pressed','false')});
setInterval(()=>{if(w!=null&&ult&&Date.now()-ult>45000)$('acc').textContent=`Posizione di ${Math.round((Date.now()-ult)/60000)||1} min fa`},10000);
let lock=null,vuole=false;
async function acceso(){try{lock=await navigator.wakeLock.request('screen');$('bS').setAttribute('aria-pressed','true')}catch(e){vuole=false;$('bS').setAttribute('aria-pressed','false')}}
$('bS').onclick=()=>{vuole=!vuole;if(vuole)acceso();else{lock&&lock.release();lock=null;$('bS').setAttribute('aria-pressed','false')}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(vuole)acceso();if(w!=null){navigator.geolocation.clearWatch(w);avvia()}}});
$('bL').onclick=()=>$('leg').classList.add('on');$('bC').onclick=()=>$('leg').classList.remove('on');
// uso senza rete dell'APP (le carte sono in carte.js): scarica tutto e poi VERIFICA
const NOME='orobie-app-v1',BASE=['./','index.html','app.js','rete.js','carte.js','note.js','percorso.js','leaflet.js','leaflet.css','manifest.json','icona.png','icona-192.png','catalogo.json'];
const url=x=>new URL(x,location.href.split(/[?#]/)[0]).href,num=k=>+k.split('-v')[1]||0;
async function scarica(nome,l,dico){const c=await caches.open(nome),ha=new Set((await c.keys()).map(r=>r.url)),m=l.filter(x=>!ha.has(url(x)));let i=0,f=l.length-m.length,no=null;
await Promise.all([...Array(6)].map(async()=>{while(!no&&i<m.length)try{const x=m[i++],r=await fetch(x,{cache:'no-cache'});if(!r.ok)throw Error(x);await c.put(url(x),r);f++;if(!no)dico(Math.round(100*f/l.length))}catch(e){no=e}}));if(no)throw no;
const k=new Set((await c.keys()).map(r=>r.url));if(!l.every(x=>k.has(url(x))))throw Error('incompleta');return c}
function avviso(s,ms,tocco){const o=$('off');clearTimeout(avviso.t);o.style.display='';o.textContent=s;o.onclick=tocco||null;if(ms)avviso.t=setTimeout(()=>o.style.display='none',ms)}
// Android: proposta di installazione, quando l'app è già pronta
let pronta=false,invito=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invito=e;proponi()});
const installa=()=>{const e=invito;invito=null;$('off').style.display='none';$('cI').hidden=true;if(e)e.prompt()};$('cI').onclick=installa;
function proponi(){if(!pronta||!invito)return;$('cI').hidden=false;if(G)avviso('✓ Pronta offline. Tocchi qui per installare l’app',20000,installa)}
// iPhone: ciò che è scaricato in Safari può non valere per l'app aggiunta alla Home
$('cH').hidden=navigator.standalone!==false;
const pronto_=()=>{const v=G&&inst.get(G.id);if(v)avviso(`✓ ${v.voce.nome}: pronta offline`,6000);else $('off').style.display='none'};
// riparte solo quando non si sta scrivendo una nota o scaricando una carta
function riavvia(){const occ=()=>$('ed').classList.contains('on')||inCorso.size;if(!occ())return location.reload();
avviso('Versione nuova pronta: l’app riparte appena finisce ciò che sta facendo');const i=setInterval(()=>{if(!occ()){clearInterval(i);location.reload()}},1000)}
async function offline(){if(!('serviceWorker'in navigator)||!window.caches)return avviso('Questo browser non può conservare le carte per l’uso senza rete');
try{await navigator.serviceWorker.register('sw.js');navigator.storage&&navigator.storage.persist&&navigator.storage.persist();
const l=BASE,k=new Set((await(await caches.open(NOME)).keys()).map(r=>r.url));
if(!k.has(url('pronta'))||!l.every(x=>k.has(url(x)))){
// mai mescolare due versioni: il sito deve avere ancora questa, prima e dopo lo scaricamento
const stessa=async()=>{const v=await online();if(v===NOME)return;await caches.delete(NOME);if(num(v)>num(NOME)&&sessionStorage.getItem('orobie-ripartita')!==v){sessionStorage.setItem('orobie-ripartita',v);riavvia()}throw Error('versione cambiata')};
await stessa();const c=await scarica(NOME,l,p=>avviso(`Preparo l’app: ${p}%`));await stessa();await c.put(url('pronta'),new Response('1'))}
for(const k of await caches.keys())if(/^orobie-app-v\d+$/.test(k)&&num(k)<num(NOME))await caches.delete(k);
pronta=true;pronto_();proponi();elencaCarte()}
catch(e){avviso('App non ancora pronta per l’uso senza rete: tocchi per riprovare',0,()=>{$('off').onclick=null;avviso('Riprovo…');offline()})}}
// aggiornamento: prima scarica tutta la versione nuova, poi la attiva. Le note non vengono toccate.
const rete=async x=>{const r=await fetch(x,{cache:'no-cache'});if(!r.ok)throw Error(x);return r};
const online=async()=>{const m=(await(await rete('sw.js')).text()).match(/orobie-app-v\d+/);if(!m)throw Error('versione');return m[0]};
// Con lo stesso tasto si controllano l'app e il catalogo: le carte si aggiornano poi una per una dalla schermata «Carte».
let occupato=false,appNuova=false;
async function aggiorna(){if(occupato||!('serviceWorker'in navigator)||!window.caches)return;occupato=true;$('cA').disabled=true;
try{avviso('Cerco aggiornamenti…');let v;try{v=await online()}catch(e){return avviso('Senza rete non posso cercare aggiornamenti',6000)}
if(num(v)<=num(NOME)){appNuova=false;if(!await leggiCatalogo())return avviso('Senza rete non posso cercare aggiornamenti',6000);await elencaCarte();const d=daAggiornare();if(d.length){apriCarte();return avviso('App aggiornata. C’è un aggiornamento per: '+d.join(', '),8000)}return avviso(`✓ App e carte aggiornate (app versione ${num(NOME)})`,6000)}
if(!confirm(`È disponibile la versione ${num(v)} dell’app. Le carte scaricate e le note restano. Aggiorno ora?`))return avviso('Aggiornamento rimandato',4000);
await caches.delete(v);const a=await(await rete('app.js')).text(),b=a.match(/BASE=(\[[^\]]*\])/);if(!a.includes(v)||!b)throw Error('pubblicazione in corso');
const c=await scarica(v,JSON.parse(b[1].replace(/'/g,'"')),p=>avviso(`Scarico la versione ${num(v)}: ${p}%`));
if(!(await(await c.match(url('app.js'))).text()).includes(v))throw Error('versioni miste');
await c.put(url('pronta'),new Response('1'));
const g=await navigator.serviceWorker.register('sw.js');await g.update();for(let i=0;i<40&&(g.installing||g.waiting);i++)await new Promise(r=>setTimeout(r,250));
riavvia()}
catch(e){avviso('Aggiornamento non riuscito: resta la versione attuale. Riprovi più tardi.',8000)}
finally{occupato=false;$('cA').disabled=false}}
$('cA').onclick=aggiorna;
const partenza=()=>offline().then(()=>online()).then(v=>{appNuova=num(v)>num(NOME);disegnaCarte()}).catch(()=>{});
$('leg').querySelector('img').onclick=e=>e.target.classList.toggle('g');
// Android: il tasto Indietro chiude il pannello aperto invece dell'app
if(ANDROID){const P=['sc','sl','leg','ca','ed','el'].map($),aperto=()=>P.some(p=>p.classList.contains('on')&&!p.classList.contains('sola')),segna=()=>history.pushState({pannello:1},'');let torno=false;
history.replaceState(null,'');
const rivedi=()=>{if(torno)return;const s=!!(history.state&&history.state.pannello);if(aperto()&&!s)segna();else if(!aperto()&&s){torno=true;history.back()}};
const oss=new MutationObserver(rivedi);P.forEach(p=>oss.observe(p,{attributes:true,attributeFilter:['class']}));
addEventListener('popstate',async()=>{if(torno){torno=false;return rivedi()}if(!aperto())return;if($('ed').classList.contains('on')){await $('eA').onclick();if($('ed').classList.contains('on'))segna()}else{const p=P.filter(p=>p.classList.contains('on')&&!p.classList.contains('sola')).pop();if(p&&p.id==='sl')annullaScelta();else if(p&&p.id==='sc')alza(false);else if(p)p.classList.remove('on');rivedi()}})}
