'use strict';
// Percorso fra due punti della carta aperta. Il calcolo è in rete.js; qui scelta dei punti, disegno e scheda.
const PZ=map.createPane('percorso');PZ.style.zIndex=350;PZ.style.pointerEvents='none';
// il giallo moltiplica la carta, come un evidenziatore; dove non si può, è trasparente
const MOLT=!!(window.CSS&&CSS.supports('mix-blend-mode','multiply'));if(MOLT)PZ.style.mixBlendMode='multiply';
const tela=L.canvas({pane:'percorso',padding:.3}),stratoP=L.layerGroup().addTo(map);
// il giallo si apre al centro, così il colore del sentiero resta quello della carta
const Solco=L.Polyline.extend({_updatePath(){const c=this._renderer._ctx;c.globalCompositeOperation='destination-out';this._renderer._updatePoly(this);c.globalCompositeOperation='source-over'}});
let perc=null,scelta=null,ris=null,attesaPos=false,reteCarta=null; // perc: {id,a:[e,n],b:[e,n],tipo}; ris: {sentieri,breve}
const CHIAVE_P='orobie-percorso',mostraClasse=(c,s)=>document.body.classList.toggle(c,s);
const salvaP=()=>{try{perc?localStorage.setItem(CHIAVE_P,JSON.stringify(perc)):localStorage.removeItem(CHIAVE_P)}catch(e){}};
async function caricaRete(i){const f=i&&filePercorsi(i.voce);if(!f)return null;const k=i.nome+f;if(reteCarta&&reteCarta.k===k)return reteCarta.r;const r=creaRete(await(await i.cache.match(chiave(f))).json());reteCarta={k,r};return r}
const num1=x=>x.toFixed(1).replace('.',','),lung=m=>m<950?`${Math.max(10,Math.round(m/10)*10)} m`:`${num1(m/1000)} km`,ore=m=>{m=Math.round(m);return m<60?`${m} min`:`${Math.floor(m/60)} h ${f2(m%60)}`},dieci=x=>Math.round(x/10)*10;
const segno_=(p,t)=>L.marker(en(p[0],p[1]),{icon:L.divIcon({className:'ab',html:t,iconSize:[32,32]}),interactive:false,keyboard:false,zIndexOffset:900}).addTo(stratoP);
// ---- scelta dei punti
function messaggio(s){$('sT').textContent=s}
function chiediPunto(){const b=!!scelta.a;$('sQ').textContent=b?'Arrivo qui':'Parto da qui';$('sG').textContent=b?'Alla mia posizione':'Dalla mia posizione';messaggio(b?'Ora porti il punto di arrivo al centro della carta':'Porti il punto di partenza al centro della carta')}
function iniziaScelta(){attesaPos=false;scelta={a:null,prima:perc};perc=ris=null;stratoP.clearLayers();$('sc').classList.remove('on','su');seg=false;$('bG').setAttribute('aria-pressed','false');chiediPunto();$('sl').classList.add('on');stati()}
// chiude la scelta; se si stavano cambiando i punti, torna il percorso di prima
function annullaScelta(){attesaPos=false;const p=scelta&&scelta.prima;scelta=null;$('sl').classList.remove('on');stratoP.clearLayers();stati();if(p){perc=p;calcola(false)}}
async function scegli(p){const s=scelta,R=await caricaRete(inst.get(G.id));if(!s||s!==scelta)return;
if(!contiene(G,...geo(...p)))return messaggio('Questo punto è fuori dalla carta aperta.');
if(!s.a){const v=vicino(aggancia(R,...p));if(!v)return messaggio(`Non ci sono sentieri o strade entro ${AGGANCIO} m da questo punto. Ne scelga un altro.`);s.a=[v.e,v.n];segno_(s.a,'A');return chiediPunto()}
const c=coppia(R,s.a,p);if(c.errore==='scollegati')return messaggio('Questo punto non è collegato alla partenza. Scelga un altro arrivo.');if(c.errore)return messaggio(`Non ci sono sentieri o strade entro ${AGGANCIO} m da questo punto. Ne scelga un altro.`);
if(Math.hypot(c.a.e-c.b.e,c.a.n-c.b.n)<20)return messaggio('Partenza e arrivo coincidono: scelga un arrivo più lontano.');
perc={id:G.id,a:[c.a.e,c.a.n],b:[c.b.e,c.b.n],tipo:'sentieri'};scelta=null;$('sl').classList.remove('on');salvaP();calcola(true)}
$('sQ').onclick=()=>{attesaPos=false;scegli(centro())};
$('sG').onclick=()=>{attesaPos=true;if(fix&&Date.now()-ult<30000)return usaPosizione();messaggio('Cerco la sua posizione…');if(w==null)avvia()};
// chiamata anche da app.js a ogni nuova posizione
function usaPosizione(){if(!attesaPos||!scelta)return;if(fix.accuracy>100)return messaggio(`Posizione ancora imprecisa (± ${Math.round(fix.accuracy)} m): attendo che migliori…`);attesaPos=false;scegli(utm(fix.latitude,fix.longitude))}
function posizioneNegata(){if(attesaPos){attesaPos=false;messaggio('Posizione non disponibile: scelga il punto sulla carta.')}}
$('sX').onclick=annullaScelta;
// ---- calcolo e disegno
async function calcola(inquadra){const p=perc,R=await caricaRete(inst.get(p.id));if(p!==perc||!G||G.id!==p.id)return;const c=R?coppia(R,p.a,p.b):{errore:'rete'};if(c.errore){chiudiPercorso();return avviso('Il percorso salvato non si può più calcolare: scelga di nuovo i punti.',8000)}
ris={};for(const t of['sentieri','breve'])ris[t]=misuraPercorso(R,cerca(R,c.a,c.b,t));ris.uguali=Math.abs(ris.sentieri.m-ris.breve.m)<1&&ris.sentieri.linea.length===ris.breve.linea.length;if(ris.uguali)p.tipo='sentieri';
disegnaPercorso();if(inquadra)inquadraPercorso()}
const larghezza=()=>Math.max(2.5,Math.min(22,5*2**(map.getZoom()-Z)));
function disegnaPercorso(){const r=ris[perc.tipo],l=r.linea.map(([e,n])=>en(e,n)),g=larghezza();stratoP.clearLayers();
stratoP.alone=L.polyline(l,{renderer:tela,color:'#ffe128',opacity:MOLT?1:.6,weight:g+12,interactive:false}).addTo(stratoP);stratoP.solco=new Solco(l,{renderer:tela,color:'#000',opacity:MOLT?1:.8,weight:g,interactive:false}).addTo(stratoP);
segno_(perc.a,'A');segno_(perc.b,'B');scheda(r);stati()}
map.on('zoomend',()=>{if(!ris||!stratoP.alone||!G)return;const g=larghezza();stratoP.alone.setStyle({weight:g+12});stratoP.solco.setStyle({weight:g})});
function inquadraPercorso(){const s=map.getSize(),basso=s.y<430,b=L.latLngBounds(ris[perc.tipo].linea.map(([e,n])=>en(e,n)));seg=false;$('bG').setAttribute('aria-pressed','false');
map.fitBounds(b,{paddingTopLeft:[34,$('q').offsetHeight+(basso?18:34)],paddingBottomRight:[34,s.y-$('sc').getBoundingClientRect().top+(basso?12:84)],maxZoom:Z,animate:false})}
// ---- scheda
const LIV=['','T','E','EE','ferrata'];
// il valore peggiore fra quelli presenti nei dati; se non ce n'è nessuno non si scrive nulla
function difficolta(d){const m=[4,3,2,1].find(i=>d[i]>1);return m?`Difficoltà ${LIV[m]} · senza soste`:'Senza soste'}
function scheda(r){const u=ris.uguali,s=perc.tipo==='sentieri';$('cT').textContent=u?'Da A a B':`Da A a B, ${s?'sui sentieri':'più breve'}`;
$('cN_').replaceChildren(...[[lung(r.m).split(' ')],r.min<60?[String(Math.max(1,Math.round(r.min))),'min']:[ore(r.min)],['↑ '+dieci(r.su),'m'],['↓ '+dieci(r.giu),'m']].map(x=>{const[a,b]=x.flat(),e=el_('span');e.append(el_('b',a));if(b)e.append(' '+b);return e}));
const n=$('cN_').children;n[0].setAttribute('aria-label','Lunghezza '+lung(r.m));n[1].setAttribute('aria-label','Tempo '+ore(r.min));n[2].setAttribute('aria-label',`Salita ${dieci(r.su)} metri`);n[3].setAttribute('aria-label',`Discesa ${dieci(r.giu)} metri`);
$('cD').textContent=difficolta(r.diff);const a=[];if(r.diff[4]>1)a.push(`${lung(r.diff[4])} di via ferrata: serve l’attrezzatura`);if(r.diff[3]>1)a.push(`${lung(r.diff[3])} per escursionisti esperti (EE)`);$('cW').hidden=!a.length;$('cW').textContent=a.length?'Attenzione: '+a.join('; ')+'.':'';
$('cU').hidden=!u;$('cS').hidden=u;for(const t of['sentieri','breve']){const b=$(t==='sentieri'?'c1':'c2');b.setAttribute('aria-pressed',perc.tipo===t);b.querySelector('em').textContent=`${lung(ris[t].m)} · ${ore(ris[t].min)}`}
$('cE').replaceChildren(...r.tratti.map(t=>{const l=el_('li'),i=el_('i'),k=t.colori.length;i.style.background=k>1?`linear-gradient(90deg,${t.colori.map((c,j)=>`${c} ${100*j/k}% ${100*(j+1)/k}%`).join(',')})`:t.colori[0];l.append(i,el_('span',t.nome),el_('em',lung(t.m)));return l}));
$('sc').classList.add('su');profilo(r)}
function profilo(r){const W=$('cG').clientWidth;if(!W)return;const H=128,y0=22,y1=104,z=r.z,mi=Math.min(...z),ma=Math.max(...z),k=Math.max(ma-mi,60),base=(mi+ma)/2-k/2,X=s=>s/r.m*W,Y=q=>y1-20-(q-base)/k*(y1-20-y0),im=z.indexOf(ma),ib=z.indexOf(mi);
let d='';z.forEach((q,i)=>d+=`${i?'L':'M'}${X(r.s[i]).toFixed(1)} ${Y(q).toFixed(1)}`);const passo=[.1,.25,.5,1,2,5,10].find(p=>r.m/1000/p<=5)||20;let t='';for(let q=0;q*1000<=r.m;q+=passo){const x=X(q*1000);if(x>W-24&&q)break;t+=`<text x="${x.toFixed(0)}" y="${H-6}" text-anchor="${q?'middle':'start'}">${q?String(+q.toFixed(2)).replace('.',',')+' km':'0'}</text>`}
// quote di partenza, arrivo, massima e minima: le ultime due solo se non si sovrappongono alle altre
const E=[];const eti=(i,sotto)=>{const x=X(r.s[i]),v=`${Math.round(z[i])} m`,L_=44,a=x<L_/2?'start':x>W-L_/2?'end':'middle',s=a==='start'?x:a==='end'?x-L_:x-L_/2,y=sotto?Math.min(Y(z[i])+15,y1-2):Y(z[i])-7;if(E.some(e=>Math.abs(e[0]-s)<L_+4&&Math.abs(e[1]-y)<14))return;E.push([s,y]);t+=`<text class="q" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}">${v}</text>`};
eti(0);eti(z.length-1);eti(im);eti(ib,true);
$('cG').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Profilo: da ${Math.round(z[0])} a ${Math.round(z[z.length-1])} metri, massima ${Math.round(ma)}, minima ${Math.round(mi)}"><path d="${d}L${W} ${y1}L0 ${y1}Z" fill="#fdeb9c" stroke="none"/><path d="M0 ${y1}H${W}" stroke="#d5dbd8" stroke-width="1"/><path d="${d}" stroke="#16211c" stroke-width="2.5"/>${t}</svg>`}
function alza(s){$('sc').classList.toggle('on',s);$('sc').scrollTop=0;stati();if(s&&ris)profilo(ris[perc.tipo])}
// tasti e spazio sopra la scheda
function stati(){mostraClasse('scelta',!!scelta);mostraClasse('percorso',!!ris);$('bP').setAttribute('aria-pressed',!!(scelta||ris));const su=$('sc').classList.contains('on');$('cM').setAttribute('aria-expanded',su);$('cM').setAttribute('aria-label',su?'Abbassa la scheda':'Alza la scheda');
if(!su)document.documentElement.style.setProperty('--su',(scelta?$('sB').offsetHeight+14:ris?$('sc').offsetHeight:0)+'px')}
addEventListener('resize',()=>{stati();if(ris&&$('sc').classList.contains('on'))profilo(ris[perc.tipo])});
function chiudiPercorso(){perc=ris=null;salvaP();stratoP.clearLayers();$('sc').classList.remove('on','su');stati()}
$('cX').onclick=chiudiPercorso;$('cM').onclick=()=>alza(!$('sc').classList.contains('on'));
for(const[i,t]of[['c1','sentieri'],['c2','breve']])$(i).onclick=()=>{if(perc.tipo===t)return;perc.tipo=t;salvaP();disegnaPercorso()};
$('cI_').onclick=()=>{perc={...perc,a:perc.b,b:perc.a};salvaP();calcola(false)};$('cP_').onclick=iniziaScelta;
{let y=null;const h=$('cH_');h.addEventListener('touchstart',e=>y=e.touches[0].clientY,{passive:true});h.addEventListener('touchend',e=>{if(y==null)return;const d=e.changedTouches[0].clientY-y;y=null;if(Math.abs(d)>30)alza(d<0)},{passive:true})}
$('bP').onclick=()=>{if(!G)return;if(scelta)return annullaScelta();if(ris)return alza(!$('sc').classList.contains('on'));const i=inst.get(G.id);
if(!filePercorsi(i.voce))return daAggiornare().includes(i.voce.nome)?avviso('Per calcolare i percorsi aggiorni questa carta. Tocchi qui.',10000,()=>{$('off').style.display='none';apriCarte()}):avviso('Per questa carta il calcolo dei percorsi non è ancora disponibile.',6000);
iniziaScelta()};
// chiamata quando si apre, si cambia, si aggiorna o si toglie la carta
async function percorsoCarta(inquadra){scelta=perc=ris=null;attesaPos=false;stratoP.clearLayers();$('sl').classList.remove('on');$('sc').classList.remove('on','su');stati();if(!G)return;let p=null;try{p=JSON.parse(localStorage.getItem(CHIAVE_P))}catch(e){}
if(p&&p.id===G.id&&filePercorsi(inst.get(G.id).voce)){perc=p;await calcola(inquadra)}}
// avvio dell'app: qui, perché serve tutto il resto
avvioCarte().catch(()=>{}).then(()=>{partenza()}).then(disegna).then(riprendi).catch(()=>{});
