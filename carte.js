'use strict';
// Carte: catalogo, scaricamento, verifica, apertura, eliminazione.
// Ogni carta sta in una cache sua, «orobie-carta-<id>-v<versione>». È utilizzabile solo se contiene il segno «pronta»,
// scritto dopo aver controllato tutti i file; il segno conserva anche la voce del catalogo, così la carta si apre senza rete.
const chiave=f=>url('_carta/'+f),nomeCache=v=>`orobie-carta-${v.id}-v${v.versione}`,PRONTA=chiave('pronta');
const mb=b=>b<1e6?'meno di 1 MB':`${Math.round(b/1e6)} MB`,cartaDi=k=>{const m=k.match(/^orobie-carta-([a-z0-9-]+)-v(\d+)$/);return m&&{id:m[1],versione:+m[2]}};
// Il file dei percorsi (rete dei sentieri) fa parte della carta, ma ha indirizzo, peso e impronta suoi: può cambiare senza riscaricare i riquadri
const filePercorsi=v=>v.percorsi?`percorsi-${v.percorsi.impronta.slice(0,16)}.json`:null,pesoDi=v=>v.peso+(v.percorsi?v.percorsi.peso:0),quanti=v=>v.riquadri+2+(v.percorsi?1:0);
const senzaP=({percorsi,...v})=>JSON.stringify(v);
// che cosa c'è di nuovo per una carta scaricata: 'carta', 'percorsi' o nulla
const novita=(v,i)=>!i||!v.versione?'':v.versione>i.voce.versione?'carta':v.versione===i.voce.versione&&v.percorsi&&filePercorsi(v)!==filePercorsi(i.voce)?'percorsi':'';
let catalogo=[],inst=new Map(),parz=new Map(),vecchio=false,letto=false; // carte pronte, scaricamenti parziali, catalogo di un formato più recente dell'app
const inCorso=new Map(),errori=new Map(),proposte=new Set();
const contiene=(g,la,lo)=>{const[e,n]=utm(la,lo),r=g.r??g.risoluzione,W=g.W??g.larghezza,H=g.H??g.altezza;return e>=g.x0&&e<=g.x0+W*r&&n<=g.y1&&n>=g.y1-H*r};
const carteDi=(la,lo)=>[...inst.values()].filter(i=>contiene(i.voce.geo,la,lo)).map(i=>i.voce.nome);
const daAggiornare=()=>catalogo.filter(v=>novita(v,inst.get(v.id))).map(v=>v.nome);
// una sola finestra alla volta scarica o elimina la stessa carta
const conBlocco=(id,f)=>navigator.locks?navigator.locks.request('orobie-carta-'+id,{ifAvailable:true},l=>{if(!l)throw Error('altrove');return f()}):f();
function usaCatalogo(j){if(j.formato!==1){vecchio=true;return false}vecchio=false;catalogo=j.carte.map(v=>v.stato==='pubblicata'?v:{...v,versione:0});return true}
// dalla rete; se riesce, lo conserva per la prossima apertura senza rete
async function leggiCatalogo(){try{const r=await fetch('catalogo.json',{cache:'no-cache',signal:AbortSignal.timeout?AbortSignal.timeout(15000):undefined});if(!r.ok)return false;const copia=r.clone();if(!usaCatalogo(await r.json()))return true;
if(await caches.has(NOME))await(await caches.open(NOME)).put(url('catalogo.json'),copia);return true}catch(e){return false}}
async function catalogoSalvato(){try{for(const k of(await caches.keys()).filter(k=>/^orobie-app-v\d+$/.test(k)).sort((a,b)=>num(b)-num(a))){const r=await(await caches.open(k)).match(url('catalogo.json'));if(r&&usaCatalogo(await r.json()))return true}}catch(e){}return false}
// che cosa c'è davvero sul telefono: una carta a cui manca anche un solo file non è pronta
async function censisci(){const I=new Map(),P=new Map();for(const nome of await caches.keys()){const x=cartaDi(nome);if(!x)continue;const c=await caches.open(nome),k=new Set((await c.keys()).map(r=>r.url));let s=null;
if(k.has(PRONTA)){try{s=await(await c.match(PRONTA)).json()}catch(e){}if(!s||!s.file.every(f=>k.has(chiave(f)))){await c.delete(PRONTA);s=null}}
if(s){const a=I.get(x.id);if(!a||a.voce.versione<x.versione)I.set(x.id,{voce:s.voce,file:new Set(s.file),cache:c,nome})}
else P.set(nome,{...x,n:k.size-(k.has(PRONTA)?1:0)})}inst=I;parz=P}
// toglie versioni superate e parziali non più utili; riporta nel telefono le correzioni di testi e parametri fatte nel catalogo a parità di file
async function riordina(){for(const nome of await caches.keys()){const x=cartaDi(nome);if(!x||inCorso.has(x.id))continue;const i=inst.get(x.id),v=catalogo.find(v=>v.id===x.id);
if((i&&x.versione<i.voce.versione)||(parz.has(nome)&&v&&v.versione>x.versione))await conBlocco(x.id,()=>caches.delete(nome)).catch(()=>{})}
for(const i of inst.values()){const v=catalogo.find(v=>v.id===i.voce.id);if(v&&v.versione===i.voce.versione&&v.impronta===i.voce.impronta&&senzaP(v)!==senzaP(i.voce)){const n={...v,percorsi:i.voce.percorsi};await segnaPronta(i.cache,n,[...i.file]);const g=JSON.stringify([v.geo,v.zoom,v.vista])!==JSON.stringify([i.voce.geo,i.voce.zoom,i.voce.vista]);i.voce=n;if(g&&G&&G.id===v.id)await apriCarta(v.id,false)}}}
const segnaPronta=(c,v,file)=>c.put(PRONTA,new Response(JSON.stringify({voce:v,file}),{headers:{'Content-Type':'application/json'}}));
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
// impronta di ciò che è stato davvero scritto sul telefono: una riga «sha256  nome» per file, in ordine di nome
async function impronta(c,file){let t='';for(const f of[...file].sort()){const r=await c.match(chiave(f));if(!r)throw Error('incompleta');t+=`${await sha(await r.arrayBuffer())}  ${f}\n`}return sha(new TextEncoder().encode(t))}
async function scaricaCarta(id){const v=catalogo.find(x=>x.id===id);if(!v||!v.versione||inCorso.has(id))return;
const st={p:0,fase:'',stop:new AbortController()};inCorso.set(id,st);errori.delete(id);disegnaCarte();
try{await conBlocco(id,async()=>{const i0=inst.get(id),solo=novita(v,i0)==='percorsi',fp=filePercorsi(v),nome=nomeCache(v),base=new URL(v.base,url('./')),segnale=st.stop.signal;
const gia=(await caches.has(nome))?(await(await caches.open(nome)).keys()).length:0;
if(navigator.storage&&navigator.storage.estimate){const s=await navigator.storage.estimate(),serve=solo?v.percorsi.peso*1.1:pesoDi(v)*1.1*Math.max(0,1-gia/quanti(v));if(s.quota&&s.quota-s.usage<serve)throw Object.assign(Error('spazio'),{serve,libero:Math.max(0,s.quota-s.usage)})}
const prendiFile=async(f,volte=2)=>{try{const r=await fetch(f===fp?url(v.percorsi.url):new URL(f,base),{cache:'no-cache',signal:segnale});if(!r.ok)throw Error(f);return r}catch(e){if(segnale.aborted||volte<2)throw e;await new Promise(r=>setTimeout(r,800));return prendiFile(f,volte-1)}};
const provaP=async b=>{if(await sha(b)!==v.percorsi.impronta)throw Error('diversa')};
// solo la rete dei percorsi: si aggiunge alla carta pronta, che resta utilizzabile fino all'ultimo
if(solo){const b=await(await prendiFile(fp)).arrayBuffer();await provaP(b);const c=await caches.open(nome),x=filePercorsi(i0.voce);await c.put(chiave(fp),new Response(b,{headers:{'Content-Type':'application/json'}}));await provaP(await(await c.match(chiave(fp))).arrayBuffer());
if(segnale.aborted)throw Error('interrotto');await segnaPronta(c,{...i0.voce,percorsi:v.percorsi},[...[...i0.file].filter(f=>f!==x),fp]);if(x)await c.delete(chiave(x));return}
const l=await(await prendiFile(v.elenco)).json();if(l.length!==v.riquadri)throw Error('diversa');
const file=[...new Set([v.elenco,v.legenda.immagine,...l,...(fp?[fp]:[])])],c=await caches.open(nome),ha=new Set((await c.keys()).map(r=>r.url)),m=file.filter(f=>!ha.has(chiave(f)));
let i=0,f=file.length-m.length,no=null;const dico=()=>{const p=Math.floor(100*f/file.length);if(p!==st.p){st.p=p;avanza(id)}};dico();
await Promise.all([...Array(6)].map(async()=>{while(!no&&i<m.length)try{const x=m[i++],r=await prendiFile(x);await c.put(chiave(x),r);f++;if(!no)dico()}catch(e){no=no||e}}));if(no)throw no;
st.fase='Controllo i file…';avanza(id);
if(fp)try{await provaP(await(await c.match(chiave(fp))).arrayBuffer())}catch(e){await c.delete(chiave(fp));throw e}
if(await impronta(c,file.filter(f=>f!==fp))!==v.impronta){await caches.delete(nome);throw Error('diversa')}
if(segnale.aborted)throw Error('interrotto');
await segnaPronta(c,v,file)});
inCorso.delete(id);await censisci();await riordina();
if(G&&G.id===id)await apriCarta(id,false); // aggiornata mentre era aperta: si resta nello stesso punto
if(!$('ca').classList.contains('on'))avviso(`✓ ${v.nome}: ${pronta?'pronta offline':'scaricata'}`,6000)}
catch(e){inCorso.delete(id);
errori.set(id,st.stop.signal.aborted?'':e.message==='altrove'?'Un’altra finestra dell’app sta già lavorando su questa carta.':e.message==='spazio'?`Spazio insufficiente: servono circa ${Math.ceil(e.serve/1e6)} MB, disponibili ${Math.floor(e.libero/1e6)} MB.`:e.name==='QuotaExceededError'?'Lo spazio sul telefono è esaurito. Liberi spazio e riprovi.':e.message==='diversa'?'La carta sul sito sta cambiando. Riprovi fra qualche minuto.':'La rete non risponde: controlli il collegamento e riprovi.');
await censisci().catch(()=>{});if(!$('ca').classList.contains('on')&&errori.get(id))avviso(`${v.nome}: scaricamento non riuscito. Tocchi per i dettagli`,8000,apriCarte)}
disegnaCarte()}
async function eliminaCarta(id,nome){const i=inst.has(id);if(!confirm(i?`Elimino «${nome}» da questo telefono? Le note restano. Potrà riscaricarla quando ha rete.`:`Elimino la parte già scaricata di «${nome}»?`))return;
try{await conBlocco(id,async()=>{for(const k of await caches.keys()){const x=cartaDi(k);if(!x||x.id!==id)continue;await(await caches.open(k)).delete(PRONTA);await caches.delete(k)}});errori.delete(id);
if(G&&G.id===id){togli();percorsoCarta();$('off').style.display='none';disegna().catch(()=>{})}}
catch(e){errori.set(id,e.message==='altrove'?'Un’altra finestra dell’app sta già lavorando su questa carta.':'Carta non eliminata: riprovi.')}
await elencaCarte()}
// ---- schermata «Carte»
const el_=(t,s,c)=>{const e=document.createElement(t);if(s)e.textContent=s;if(c)e.className=c;return e};
const statoCorso=st=>st.fase||`In scaricamento: ${st.p}%`;
function avanza(id){const r=$('cL').querySelector(`[data-id="${id}"]`),st=inCorso.get(id);if(!r||!st)return;r.querySelector('small').textContent=statoCorso(st);const p=r.querySelector('progress');if(p)p.value=st.p}
function disegnaCarte(){const L_=$('cL'),voci=[...catalogo,...[...inst.values()].map(i=>i.voce).filter(v=>!catalogo.some(c=>c.id===v.id))];L_.textContent='';
$('ca').classList.toggle('sola',!G);$('bK').classList.toggle('nuovo',appNuova||daAggiornare().length>0);if(appNuova)L_.append(el_('p','È disponibile una versione nuova dell’app: tocchi «Cerca aggiornamenti» in fondo.'));
if(vecchio)L_.append(el_('p','L’elenco delle carte richiede una versione più recente dell’app: tocchi «Cerca aggiornamenti» qui sotto.'));
else if(!catalogo.length)L_.append(el_('p',letto?'Non riesco a leggere l’elenco delle carte: controlli la rete e tocchi «Cerca aggiornamenti».':'Carico l’elenco delle carte…'));
for(const v of voci){const i=inst.get(v.id),st=inCorso.get(v.id),agg=novita(v,i),p=!i||agg==='carta'?parz.get(nomeCache(v)):null,d=el_('div','','ct');d.dataset.id=v.id;
const perc=p&&v.riquadri?Math.min(99,Math.floor(100*p.n/quanti(v))):0,ok=i&&!st&&!agg&&pronta;
const s=st?statoCorso(st):i?(agg?`Aggiornamento disponibile${agg==='percorsi'?`: ${filePercorsi(i.voce)?'dati dei percorsi':'calcolo dei percorsi'} (${mb(v.percorsi.peso)})`:` (${mb(pesoDi(v))})`}${p?`, interrotto al ${perc}%`:''}. Intanto può usare la carta che ha.`:pronta?`✓ Pronta offline · ${mb(pesoDi(i.voce))}`:'Scaricata. Preparo l’app per l’uso senza rete…'):!v.versione?'In preparazione':p?`Scaricamento interrotto al ${perc}% di ${mb(pesoDi(v))}`:`Da scaricare · ${mb(pesoDi(v))}`;
d.append(el_('h2',v.nome),el_('p',v.zona),el_('small',s,ok?'ok':''));
if(st){const b=el_('progress');b.max=100;b.value=st.p;b.setAttribute('aria-label','Scaricamento di '+v.nome);d.append(b)}
if(errori.get(v.id)){const e=el_('p',errori.get(v.id));e.setAttribute('role','alert');d.append(e)}
const az=el_('div','','az'),tasto=(t,c,f)=>{const b=el_('button',t,c);b.setAttribute('aria-label',`${t}: ${v.nome}`);b.onclick=f;az.append(b)};
if(i)tasto(G&&G.id===v.id?'Aperta: torna alla carta':'Apri','p',()=>apriCarta(v.id));
if(st)tasto('Interrompi','',()=>st.stop.abort());
else{if(v.versione&&(!i||agg))tasto(p?'Riprendi':agg?'Aggiorna':'Scarica',i?'s':'p',()=>scaricaCarta(v.id));if(i||p)tasto('Elimina','',()=>eliminaCarta(v.id,v.nome))}
if(az.childNodes.length)d.append(az);L_.append(d)}}
async function elencaCarte(){try{await censisci();await riordina();await censisci()}catch(e){}disegnaCarte()}
function apriCarte(){for(const p of['leg','el'])$(p).classList.remove('on');disegnaCarte();$('ca').classList.add('on');$('ca').scrollTop=0;leggiCatalogo().then(ok=>ok&&elencaCarte())}
$('bK').onclick=apriCarte;$('cC').onclick=()=>$('ca').classList.remove('on');
// ---- apertura, legenda, passaggio a un'altra carta
let urlLeg=null;
async function legenda(i){const v=i.voce,b=await(await i.cache.match(chiave(v.legenda.immagine))).blob();if(urlLeg)URL.revokeObjectURL(urlLeg);$('gI').src=urlLeg=URL.createObjectURL(b);$('gI').classList.remove('g');$('gN').textContent=v.nome;
$('gT').replaceChildren(...v.legenda.testo.map(t=>el_('p',t)));
$('gF').replaceChildren(...[...v.fonti,['Programma della mappa','Leaflet 1.9.4.']].map(([a,t])=>{const l=el_('li');l.append(el_('b',a+':'),' '+t);return l}))}
async function apriCarta(id,chiudiElenco=true){const i=inst.get(id);if(!i)return false;ritiraProposta();if(!G||G.id!==id)proposte.clear();mostra(i.voce,i.cache,i.file);misura();
try{localStorage.setItem('orobie-ultima',id)}catch(e){}
if(chiudiElenco)$('ca').classList.remove('on');$('ca').classList.remove('sola');await Promise.all([legenda(i),disegna(),percorsoCarta(chiudiElenco)]).catch(()=>{});return true}
// Fuori dalla carta aperta ma dentro un'altra già scaricata: la propone una volta sola, finché non si tocca il mirino o si cambia carta.
// Dove due carte si sovrappongono resta quella aperta: si propone solo quando se ne esce davvero.
let proposta=null;
const ritiraProposta=()=>{if(proposta){proposta=null;$('off').style.display='none'}};
function proponiCarta(c){if(c.accuracy>500||proposta)return;const a=[...inst.values()].filter(i=>i.voce.id!==G.id&&!proposte.has(i.voce.id)&&contiene(i.voce.geo,c.latitude,c.longitude));if(!a.length)return;
// se più d'una contiene il punto, una sola: quella col centro più vicino
const[e,n]=utm(c.latitude,c.longitude),dist=({voce:{geo:g}})=>Math.hypot(e-g.x0-g.larghezza*g.risoluzione/2,n-g.y1+g.altezza*g.risoluzione/2);a.sort((x,y)=>dist(x)-dist(y));
const v=a[0].voce;a.forEach(i=>proposte.add(i.voce.id));proposta=v.id;avviso(`Lei si trova nella zona di ${v.nome}. Tocchi qui per aprirla`,30000,()=>{proposta=null;$('off').style.display='none';seg=centra=true;$('bG').setAttribute('aria-pressed','true');apriCarta(v.id)});
setTimeout(()=>{if(proposta===v.id)proposta=null},30000)}
async function avvioCarte(){if(!window.caches){$('ca').classList.add('on','sola');$('cP').textContent='Questo browser non può conservare le carte. Usi un browser aggiornato, non in navigazione privata.';return}
await Promise.all([catalogoSalvato(),censisci()]);let u=null;try{u=localStorage.getItem('orobie-ultima')}catch(e){}
if(!await apriCarta(inst.has(u)?u:inst.keys().next().value)){disegnaCarte();$('ca').classList.add('on')}
leggiCatalogo().then(()=>{letto=true;return elencaCarte()})}
