'use strict';
// Note con foto: tutto in IndexedDB, nulla esce dal telefono se non con "Esporta"
let db_=null,rev=0,pronto=null;
const DB=()=>db_||(db_=new Promise((s,n)=>{const r=indexedDB.open('orobie-note',1);r.onupgradeneeded=()=>{r.result.createObjectStore('note',{keyPath:'id'})};r.onsuccess=()=>{const d=r.result;d.onclose=()=>{db_=null};s(d)};r.onerror=()=>{db_=null;n(r.error)}}));
// se il telefono ha chiuso l'archivio, lo riapre e riprova una volta; ogni scrittura rende vecchio lo ZIP già preparato
async function tx(m,f,ancora=true){try{const d=await DB(),x=await new Promise((s,n)=>{const t=d.transaction('note',m),q=f(t.objectStore('note'));t.oncomplete=()=>s(q.result);t.onerror=t.onabort=()=>n(t.error||Error('archivio'))});if(m==='readwrite'){rev++;pronto=null}return x}
catch(e){if(!ancora||e.name==='QuotaExceededError')throw e;db_=null;return tx(m,f,false)}}
const guasto=e=>alert(e&&e.name==='QuotaExceededError'?'Nota non salvata: lo spazio sul telefono è esaurito.':'Nota non salvata: l’archivio non risponde. Riprovi; se non basta, chiuda e riapra l’app: il testo viene conservato.');
const tutte=()=>tx('readonly',o=>o.getAll()),strato=L.layerGroup().addTo(map);
const f2=n=>String(n).padStart(2,'0'),data=t=>{const d=new Date(t);return`${f2(d.getDate())}/${f2(d.getMonth()+1)}/${d.getFullYear()}, ${f2(d.getHours())}:${f2(d.getMinutes())}`};
const dove=n=>`${n.manuale?'Posizione dal centro della carta':n.quota==null?'Quota non disponibile':'Quota '+Math.round(n.quota)+' m'} · ${n.lat.toFixed(5)}, ${n.lon.toFixed(5)}${n.manuale?'':` (± ${Math.round(n.acc)} m)`}`;
// UTM -> WGS84 per la posizione manuale (Newton su utm())
function geo(e,n){let la=n/110950+.2,lo=9+(e-5e5)/77500;for(let i=0;i<8;i++){const[a,b]=utm(la,lo),h=1e-5,[a1,b1]=utm(la+h,lo),[a2,b2]=utm(la,lo+h),A=(a1-a)/h,B_=(a2-a)/h,C=(b1-b)/h,D=(b2-b)/h,q=A*D-B_*C,x=e-a,y=n-b;la+=(D*x-B_*y)/q;lo+=(A*y-C*x)/q}return[la,lo]}
// segnaposto: pieno da vicino, si riduce allontanandosi fino al 40%; l'area di tocco e la punta non cambiano
const misura=()=>map.getContainer().style.setProperty('--k',Math.max(.4,Math.min(1,.4+.24*(map.getZoom()-2))).toFixed(2));map.on('zoom zoomend',misura);misura();
let cur=null,urls=[],prima=null,lavori=0;
function foto(){urls.forEach(URL.revokeObjectURL);urls=[];const F=$('eF');F.textContent='';cur.foto.forEach((b,i)=>{const d=document.createElement('div'),m=document.createElement('img'),x=document.createElement('button');m.src=URL.createObjectURL(b);urls.push(m.src);m.alt='Foto '+(i+1);x.textContent='×';x.setAttribute('aria-label','Togli foto '+(i+1));x.onclick=()=>{cur.foto.splice(i,1);foto()};d.append(m,x);F.append(d)})}
function apri(n,nuova){cur={...n,foto:[...n.foto]};$('eT').textContent=nuova?'Nuova nota':'Nota del '+data(n.t);$('eP').textContent=dove(n);$('eX').value=n.testo;$('eD').hidden=!!nuova;blocca();foto();$('el').classList.remove('on');$('ed').classList.add('on')}
const chiudi=()=>{scarta();$('ed').classList.remove('on');cur=null};
const blocca=()=>{for(const i of['eK','eA','eD'])$(i).disabled=lavori>0;$('eK').textContent=lavori?'Elaboro la foto…':'Salva nota'};
const modificata=()=>{const b=$('eD').hidden?{testo:'',foto:[]}:prima;return $('eX').value.trim()!==b.testo||cur.foto.length!==b.foto.length||cur.foto.some((f,i)=>f!==b.foto[i])};
// bozza: il testo sopravvive se il telefono chiude l'app prima di «Salva»
let att=0;const scarta=()=>{clearTimeout(att);try{localStorage.removeItem('orobie-bozza')}catch(e){}};
function bozza(){clearTimeout(att);if(!cur||!modificata())return;const{foto,...n}=cur;try{localStorage.setItem('orobie-bozza',JSON.stringify({...n,testo:$('eX').value,nuova:$('eD').hidden}))}catch(e){}}
$('eX').oninput=()=>{clearTimeout(att);att=setTimeout(bozza,400)};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')bozza()});addEventListener('pagehide',bozza);
async function riprendi(){let b;try{b=JSON.parse(localStorage.getItem('orobie-bozza'))}catch(e){}if(!b)return;const{nuova,...n}=b,v=(await tutte()).find(x=>x.id===n.id);
if(!nuova&&v)prima=v;apri({...n,foto:v?v.foto:[]},nuova||!v);$('eT').textContent='Nota da salvare'}
function nuova(){let p;if(ultima&&Date.now()-ultima.t<120000)p={...ultima};else{
if(!confirm('Il GPS non dà una posizione recente. Uso il centro della carta?')){if(w==null)$('bG').click();return}
const[la,lo]=geo(...centro());p={lat:la,lon:lo,acc:0,quota:null,qacc:null,manuale:true}}
const t=Date.now();apri({id:t+'-'+Math.random().toString(36).slice(2,6),...p,t,testo:'',foto:[]},true)}
$('bN').onclick=nuova;
async function riduci(f){const u=URL.createObjectURL(f);try{const i=new Image();i.src=u;await i.decode();const k=Math.min(1,2000/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));c.width=c.height=0;if(!b)throw 0;return b}finally{URL.revokeObjectURL(u)}}
async function salva(n){if(cur===n)n.testo=$('eX').value.trim();await tx('readwrite',o=>o.put(n))}
async function prendi(e){const l=[...e.target.files],n=cur;e.target.value='';if(!n||!l.length)return;bozza();lavori++;blocca();
try{for(const f of l){let b;try{b=await riduci(f)}catch(x){alert('Non riesco a leggere questa foto.');continue}n.foto.push(b);if(cur===n)foto();try{await salva(n);bozza()}catch(x){guasto(x)}}}finally{lavori--;blocca()}disegna()}
$('eS').onchange=prendi;$('eL').onchange=prendi;
$('eK').onclick=async()=>{if(lavori||!cur)return;if(!$('eX').value.trim()&&!cur.foto.length)return alert('Scriva qualcosa o aggiunga una foto.');$('eK').disabled=true;try{await salva(cur);chiudi();disegna()}catch(e){bozza();$('eK').disabled=false;guasto(e)}};
const apriEs=n=>{prima=n;apri(n)};
$('eA').onclick=async()=>{const c=cur;if(lavori||!c)return;if(modificata()&&!confirm('Abbandono le modifiche?'))return;const es=!$('eD').hidden;try{await tx('readwrite',o=>es?o.put(prima):o.delete(c.id));chiudi();disegna()}catch(e){guasto(e)}};
$('eD').onclick=async()=>{if(lavori||!cur||!confirm('Elimino questa nota e le sue foto? Non si può annullare.'))return;try{await tx('readwrite',o=>o.delete(cur.id));chiudi();disegna()}catch(e){alert('Nota non eliminata: riprovi.')}};
async function disegna(){const N=await tutte();strato.clearLayers();if(G)for(const n of N){if(!contiene(G,n.lat,n.lon))continue;const[e,k]=utm(n.lat,n.lon);L.marker(en(e,k),{icon:L.divIcon({className:'nt',html:'<i></i>',iconSize:[26,26],iconAnchor:[13,31]}),title:n.testo||'Nota'}).on('click',()=>apriEs(n)).addTo(strato)}return N}
async function elenco(){$('lC').textContent=G?'Torna alla carta':'Torna alle carte';if(!$('lE').disabled){pronto=null;$('lE').textContent='Esporta note e foto'}const N=(await disegna()).sort((a,b)=>b.t-a.t),l=$('lL');l.textContent='';$('lP').textContent=N.length?`${N.length} ${N.length===1?'nota':'note'}, solo su questo telefono.`:'Ancora nessuna nota. Sul sentiero tocchi «Nota qui».';$('lE').hidden=!N.length;
for(const n of N){const b=document.createElement('button');b.className='vn';if(n.foto[0]){const i=document.createElement('img');i.src=URL.createObjectURL(n.foto[0]);i.alt='';i.onload=()=>URL.revokeObjectURL(i.src);b.append(i)}const s=document.createElement('span'),m=document.createElement('small');s.textContent=n.testo||'Senza testo';m.textContent=data(n.t)+(n.quota==null?'':` · ${Math.round(n.quota)} m`)+' · '+(carteDi(n.lat,n.lon).join(', ')||'fuori dalle carte scaricate');s.append(m);b.append(s);b.onclick=()=>apriEs(n);l.append(b)}$('el').classList.add('on')}
$('bE').onclick=$('cN').onclick=elenco;$('lC').onclick=()=>$('el').classList.remove('on');
// ZIP senza compressione: note.csv, note.gpx e foto
const CT=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?i>>>1^0xEDB88320:i>>>1;return i>>>0}),crc=u=>{let c=~0;for(const b of u)c=CT[(c^b)&255]^c>>>8;return~c>>>0};
function zip(F){const P=[],D=[];let o=0;for(const[n,u]of F){const N=new TextEncoder().encode(n),h=new DataView(new ArrayBuffer(30)),d=new DataView(new ArrayBuffer(46)),c=crc(u);
h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,u.length,true);h.setUint32(22,u.length,true);h.setUint16(26,N.length,true);
d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,c,true);d.setUint32(20,u.length,true);d.setUint32(24,u.length,true);d.setUint16(28,N.length,true);d.setUint32(42,o,true);
P.push(h.buffer,N,u);D.push(d.buffer,N);o+=30+N.length+u.length}const z=D.reduce((a,x)=>a+x.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,F.length,true);e.setUint16(10,F.length,true);e.setUint32(12,z,true);e.setUint32(16,o,true);return new Blob([...P,...D,e.buffer],{type:'application/zip'})}
async function pacchetto(){const N=(await tutte()).sort((a,b)=>a.t-b.t),F=[],T_=new TextEncoder(),q=s=>`"${String(s).replace(/"/g,'""')}"`,x=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));let c='\ufeffdata;latitudine;longitudine;precisione_m;quota_gps_m;posizione;testo;foto\r\n',g='<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Carte Orobie" xmlns="http://www.topografix.com/GPX/1/1">\n',i=0;
for(const n of N){i++;const nomi=[];for(let j=0;j<n.foto.length;j++){const f=`foto/nota${String(i).padStart(3,'0')}_${j+1}.jpg`;nomi.push(f);F.push([f,new Uint8Array(await n.foto[j].arrayBuffer())])}
c+=[data(n.t),n.lat.toFixed(6).replace('.',','),n.lon.toFixed(6).replace('.',','),n.manuale?'':Math.round(n.acc),n.quota==null?'':Math.round(n.quota),n.manuale?'manuale':'GPS',q(n.testo),q(nomi.join(', '))].join(';')+'\r\n';
g+=`<wpt lat="${n.lat}" lon="${n.lon}">${n.quota==null?'':`<ele>${n.quota.toFixed(1)}</ele>`}<time>${new Date(n.t).toISOString()}</time><name>${x((n.testo||'Nota '+i).slice(0,40))}</name><desc>${x(n.testo)}</desc></wpt>\n`}
F.unshift(['note.csv',T_.encode(c)],['note.gpx',T_.encode(g+'</gpx>')]);return zip(F)}
$('lE').onclick=async()=>{const b=$('lE');try{if(!pronto){b.disabled=true;b.textContent='Preparo…';const d=new Date();let z,v;do{v=rev;z=await pacchetto()}while(v!==rev);pronto=new File([z],`note_orobie_${d.getFullYear()}${f2(d.getMonth()+1)}${f2(d.getDate())}.zip`,{type:'application/zip'});b.disabled=false}
if(navigator.canShare&&navigator.canShare({files:[pronto]})){try{await navigator.share({files:[pronto]})}catch(e){if(e.name==='NotAllowedError'){b.textContent='Pronto: tocchi per condividere';return}if(e.name!=='AbortError')throw e}}
else{const a=document.createElement('a');a.href=URL.createObjectURL(pronto);a.download=pronto.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);if(ANDROID)alert('File salvato nella cartella Download del telefono.')}}catch(e){alert('Esportazione non riuscita.')}pronto=null;b.disabled=false;b.textContent='Esporta note e foto'};
