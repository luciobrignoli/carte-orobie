'use strict';
// Rete di sentieri e strade: aggancio dei punti, ricerca del percorso, misure. Solo calcolo, niente schermo né rete.
// Formato del file: vedi strumenti/percorsi.py
// REGOLA DELLE VELOCITÀ (tutta qui): 5 km/h in piano, cala con la pendenza fino a 3 km/h dal 10% in su, in salita e in discesa;
// in salita non si superano comunque i 400 m di dislivello l'ora.
const PASSO={piano:5,ripido:3,pendenza:.10,salitaOra:400};
const AGGANCIO=150; // metri: distanza massima fra il punto scelto e il sentiero o la strada
const FUORI_SENTIERO=3; // «Sui sentieri»: quanto pesa una strada rispetto a un sentiero o a una carrareccia
function creaRete(j){if(j.formato!==1)throw Error('formato');const[ox,oy]=j.origine,vic=Array.from({length:j.nodi},()=>[]),comp=Int32Array.from({length:j.nodi},(_,i)=>i),cima=i=>{while(comp[i]!==i)i=comp[i]=comp[comp[i]];return i};
const archi=j.archi.map(([a,b,v,l,c1,c2,q,z],i)=>{const n=q.length/2,X=new Float64Array(n),Y=new Float64Array(n),D=new Float64Array(n);let x=0,y=0;for(let k=0;k<n;k++){x+=q[2*k];y+=q[2*k+1];X[k]=ox+x/10;Y[k]=oy+y/10;if(k)D[k]=D[k-1]+Math.hypot(X[k]-X[k-1],Y[k]-Y[k-1])}
let h=0;const Z=Float64Array.from(z,d=>(h+=d)/10);vic[a].push(i);if(b!==a)vic[b].push(i);comp[cima(a)]=cima(b);return{a,b,v:j.vie[v],l:l/10,c1,c2,X,Y,D,Z}});
return{archi,vic,percorsi:j.percorsi,comp:i=>cima(archi[i].a)}}
// il punto più vicino della rete, per ogni parte collegata: {arco, t (0-1 lungo l'arco), e, n, d}
function aggancia(R,e,n){const M=new Map();R.archi.forEach((r,i)=>{let m=Infinity,o;for(let k=1;k<r.X.length;k++){const x=r.X[k-1],y=r.Y[k-1],dx=r.X[k]-x,dy=r.Y[k]-y,q=dx*dx+dy*dy,u=q?Math.max(0,Math.min(1,((e-x)*dx+(n-y)*dy)/q)):0,d=Math.hypot(e-x-u*dx,n-y-u*dy);if(d<m){m=d;o={arco:i,t:(r.D[k-1]+u*Math.sqrt(q))/(r.D[r.D.length-1]||1),e:x+u*dx,n:y+u*dy,d}}}
if(m<=AGGANCIO){const c=R.comp(i),p=M.get(c);if(!p||m<p.d)M.set(c,o)}});return M}
const vicino=M=>[...M.values()].reduce((a,b)=>!a||b.d<a.d?b:a,null);
// i due agganci devono stare su parti collegate fra loro; se i più vicini non lo sono, si cerca la coppia collegata più vicina
function coppia(R,p,q){const A=aggancia(R,...p),B=aggancia(R,...q);if(!A.size)return{errore:'A'};if(!B.size)return{errore:'B'};let m=null;for(const[c,a]of A){const b=B.get(c);if(b&&(!m||a.d+b.d<m.a.d+m.b.d))m={a,b}}return m||{errore:'scollegati'}}
// passi: [{arco, da, a}] con frazioni 0-1 lungo l'arco
function cerca(R,A,B,tipo){const peso=(i,avanti)=>{const r=R.archi[i];return tipo==='breve'?r.l:(avanti?r.c1:r.c2)*(r.v[0]===1||r.v[0]===2?1:FUORI_SENTIERO)};
// parte (0-1) del costo di un arco che cade fra l'inizio e t: lungo un arco la pendenza cambia, quindi non basta la lunghezza
const quota=(p,avanti)=>{if(tipo==='breve')return p.t;const{Z,l}=R.archi[p.arco],n=Z.length-1,s=l/n;let c=0,tot=0;for(let k=0;k<n;k++){const h=(Z[k+1]-Z[k])*(avanti?1:-1),a=s/4000,b=h>0?h/400:-h/600,q=Math.max(a,b)+Math.min(a,b)/2;tot+=q;c+=q*Math.max(0,Math.min(1,p.t*n-k))}return tot?c/tot:p.t};
const A1=quota(A,true),A0=quota(A,false),B1=quota(B,true),B0=quota(B,false),N=R.vic.length,d=new Float64Array(N).fill(Infinity),da=new Int32Array(N).fill(-1),per=new Int32Array(N),H=[];
const su=(c,n)=>{let i=H.length;H.push([c,n]);while(i){const p=(i-1)>>1;if(H[p][0]<=c)break;H[i]=H[p];i=p}H[i]=[c,n]},giu=()=>{const r=H[0],u=H.pop();if(H.length){let i=0;for(;;){let k=2*i+1;if(k>=H.length)break;if(k+1<H.length&&H[k+1][0]<H[k][0])k++;if(H[k][0]>=u[0])break;H[i]=H[k];i=k}H[i]=u}return r};
const ra=R.archi[A.arco],rb=R.archi[B.arco],prova=(n,c)=>{if(c<d[n]){d[n]=c;da[n]=-1;su(c,n)}};prova(ra.a,peso(A.arco,false)*A0);prova(ra.b,peso(A.arco,true)*(1-A1));
let meglio=Infinity,fine=null;if(A.arco===B.arco){meglio=B.t>=A.t?peso(A.arco,true)*(B1-A1):peso(A.arco,false)*(A0-B0);fine='diretto'}
while(H.length){const[c,n]=giu();if(c>=meglio)break;if(c>d[n])continue;
if(n===rb.a&&c+peso(B.arco,true)*B1<meglio){meglio=c+peso(B.arco,true)*B1;fine=[n,0]}
if(n===rb.b&&c+peso(B.arco,false)*(1-B0)<meglio){meglio=c+peso(B.arco,false)*(1-B0);fine=[n,1]}
for(const i of R.vic[n]){const r=R.archi[i];if(r.a===r.b)continue;const m=r.a===n?r.b:r.a,k=c+peso(i,r.a===n);if(k<d[m]){d[m]=k;da[m]=n;per[m]=i;su(k,m)}}}
if(!fine)return null;if(fine==='diretto')return[{arco:A.arco,da:A.t,a:B.t}];
const P=[{arco:B.arco,da:fine[1],a:B.t}];let n=fine[0];while(da[n]>=0){const r=R.archi[per[n]],m=da[n];P.push(r.a===m?{arco:per[n],da:0,a:1}:{arco:per[n],da:1,a:0});n=m}
// dal punto di partenza al primo nodo: con un anello i due capi coincidono e conta il lato più corto
const v0=peso(A.arco,false)*A0,v1=peso(A.arco,true)*(1-A1);P.push({arco:A.arco,da:A.t,a:ra.a===ra.b?(v0<=v1?0:1):n===ra.a?0:1});return P.reverse().filter(p=>Math.abs(p.da-p.a)*R.archi[p.arco].l>.05)}
const interp=(x,X,Y)=>{let a=0,b=X.length-1;if(x<=X[0])return Y[0];if(x>=X[b])return Y[b];while(b-a>1){const m=(a+b)>>1;X[m]<=x?a=m:b=m}return Y[a]+(Y[b]-Y[a])*(x-X[a])/((X[b]-X[a])||1)};
// media pesata gaussiana, sigma 2 campioni (circa 20 m), estremi ripetuti
const liscia=z=>{const K=[];let s=0;for(let i=-8;i<=8;i++){const g=Math.exp(-i*i/8);K.push(g);s+=g}return z.map((_,i)=>{let t=0;for(let k=-8;k<=8;k++)t+=K[k+8]*z[Math.max(0,Math.min(z.length-1,i+k))];return t/s})};
// dislivelli: contano solo le variazioni di almeno 2 m
function dislivelli(z){let su=0,giu=0,r=z[0];for(const v of z){if(v-r>=2){su+=v-r;r=v}else if(r-v>=2){giu+=r-v;r=v}}return[su,giu]}
function minuti(s,z){let t=0;for(let i=1;i<z.length;i++){const d=s[i]-s[i-1],h=z[i]-z[i-1],p=Math.abs(h)/Math.max(d,1e-6);let v=PASSO.piano-(PASSO.piano-PASSO.ripido)*Math.min(p/PASSO.pendenza,1);if(h>0)v=Math.min(v,PASSO.salitaOra/1000/p);t+=d/1000/v}return t*60}
const TIPI=['Strada','Carrareccia','Sentiero senza numero','Via ferrata'];
function nomeTratto(R,v){const p=v[2].map(i=>R.percorsi[i]),l=Math.min(...p.map(x=>x[2])),s=p.filter(x=>x[2]===l).sort((a,b)=>b[0].startsWith('CAI')-a[0].startsWith('CAI')||a[0].localeCompare(b[0],'it',{numeric:true}));
if(!s.length)return{nome:v[3]||TIPI[v[0]],colori:[v[0]===0?'#f0a24a':v[0]===1?'#a86f2d':'#b01f9b']};const n=s.map((x,i)=>i?x[0].replace(/^CAI /,''):x[0]).slice(0,4);return{nome:n.length>1?n.slice(0,-1).join(', ')+' e '+n[n.length-1]:n[0],colori:s.slice(0,4).map(x=>x[1])}}
function misuraPercorso(R,P){const S=[],Q=[],linea=[],tratti=[],diff=[0,0,0,0,0];let tot=0;
for(const p of P){const r=R.archi[p.arco],l=Math.abs(p.a-p.da)*r.l,n=r.Z.length-1,v=p.a>=p.da,[t0,t1]=v?[p.da,p.a]:[p.a,p.da];
let c=[[t0,0]];for(let k=0;k<=n;k++)if(k/n>t0&&k/n<t1)c.push([k/n,0]);c.push([t1,0]);const pz=Float64Array.from(r.Z,(_,k)=>k/n);c=c.map(([t])=>[t,interp(t,pz,r.Z)]);if(!v)c.reverse();for(const[t,z]of c){const s=tot+Math.abs(t-p.da)*r.l;if(!S.length||s>S[S.length-1]+1e-6){S.push(s);Q.push(z)}}
const D=r.D,m=D[D.length-1];let g=[[interp(t0*m,D,r.X),interp(t0*m,D,r.Y)]];for(let k=0;k<D.length;k++)if(D[k]>t0*m&&D[k]<t1*m)g.push([r.X[k],r.Y[k]]);g.push([interp(t1*m,D,r.X),interp(t1*m,D,r.Y)]);if(!v)g.reverse();linea.push(...g);
tot+=l;if(r.v[0]||r.v[1])diff[r.v[1]]+=l;const t=nomeTratto(R,r.v),u=tratti[tratti.length-1];if(u&&u.nome===t.nome)u.m+=l;else tratti.push({...t,m:l})}
// i pezzetti sotto i 60 m si uniscono al vicino più lungo
for(;;){let i=-1;if(tratti.length>1)tratti.forEach((t,k)=>{if(t.m<60&&(i<0||t.m<tratti[i].m))i=k});if(i<0)break;const a=tratti[i-1],b=tratti[i+1],q=!a||(b&&b.m>a.m)?b:a;q.m+=tratti[i].m;tratti.splice(i,1);const x=tratti[i-1],y=tratti[i];if(x&&y&&x.nome===y.nome){x.m+=y.m;tratti.splice(i,1)}}
const n=Math.max(2,Math.floor(tot/10)+1),s=Array.from({length:n},(_,i)=>tot*i/(n-1)),z=liscia(s.map(x=>interp(x,S,Q))),[su,giu]=dislivelli(z);
return{linea,m:tot,su,giu,min:minuti(s,z),s,z,tratti,diff}}
if(typeof module!=='undefined')module.exports={creaRete,aggancia,vicino,coppia,cerca,misuraPercorso};
