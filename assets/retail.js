{
const $=i=>document.getElementById(i),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const NS='http://www.w3.org/2000/svg',sv=(t,a,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;return e};
const gbp=p=>(p<0?'−':'')+'£'+Math.round(Math.abs(p)/100).toLocaleString('en-GB'),k=p=>{const a=Math.abs(p),q=p<0?'−':'';return a>=1e8?q+'£'+(a/1e8).toFixed(2)+'M':a>=1e6?q+'£'+(a/1e5).toFixed(1)+'k':gbp(p)},pc=(x,d=1)=>(x*100).toFixed(d)+'%';
const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const tip=el('div');tip.id='tip';tip.hidden=true;document.body.append(tip);
const show=(e,head,lines)=>{tip.replaceChildren(el('b',head),...lines.map(l=>el('div',l)));tip.hidden=false;const r=e.target.getBoundingClientRect(),x=e.clientX||r.left+r.width/2,y=e.clientY||r.top;tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,x+14))+'px';tip.style.top=Math.max(8,y-tip.offsetHeight-12)+'px'};
const hide=()=>tip.hidden=true;
const hover=(n,h,l)=>{n.addEventListener('pointermove',e=>show(e,h,l));n.addEventListener('pointerleave',hide);n.addEventListener('focus',e=>show(e,h,l));n.addEventListener('blur',hide)};
let D,F,N,name,st={a:0,b:0,c:-1,by:'net'};
const label=m=>{const[y,q]=D.months[m].split('-');return MN[q-1]+' '+y};
function unpack(){ // facts: [month, country, [product step, sold pence, cancelled pence, ...]]
 F=D.facts.map(([m,c,a])=>{const n=a.length/3,p=new Int32Array(n),s=new Int32Array(n),r=new Int32Array(n);let q=0;for(let i=0;i<n;i++){q+=a[i*3];p[i]=q;s[i]=a[i*3+1];r[i]=a[i*3+2]}return{m,c,p,s,r}})}
const inC=c=>st.c<0||c===st.c;
function months(){const o=D.months.map(()=>({s:0,r:0,n:0}));for(const f of F)if(inC(f.c))for(let i=0;i<f.p.length;i++){o[f.m].s+=f.s[i];o[f.m].r+=f.r[i]}for(let i=0;i<D.orders.length;i+=3)if(inC(D.orders[i+1]))o[D.orders[i]].n+=D.orders[i+2];return o}
function buyers(a,b){const z=new Set;for(let i=0;i<D.cust.length;i+=5){const m=D.cust[i+2];if(m>=a&&m<=b&&inC(D.cust[i+1])&&D.cust[i+4]>0)z.add(D.cust[i])}return z.size}
const sum=(M,a,b)=>{const t={s:0,r:0,n:0};for(let i=a;i<=b;i++)for(const q in t)t[q]+=M[i][q];return t};
function draw(){
 const M=months(),{a,b}=st,t=sum(M,a,b),len=b-a+1,prev=a-len>=0&&b<N-1?sum(M,a-len,a-1):null,net=t.s-t.r,cu=buyers(a,b),pcu=prev?buyers(a-len,a-1):0;
 const ch=(x,y)=>!prev?(b===N-1&&a>0?'Last month has only 9 days, so no comparison':a===0?'No earlier data to compare':'Not enough earlier months'):y?(x>=y?'+':'−')+pc(Math.abs(x/y-1))+' on the '+(len>1?len+' months':'month')+' before':'';
 const per=x=>x.n?(x.s-x.r)/x.n:0,sh=x=>x.s?x.r/x.s:0;
 $('kpis').replaceChildren(...[['Net sales',gbp(net),prev?ch(net,prev.s-prev.r):ch()],['Orders',t.n.toLocaleString('en-GB'),prev?ch(t.n,prev.n):'Invoices with at least one sale'],['Net sales per order',t.n?gbp(per(t)):'–',prev?ch(per(t),per(prev)):'Net sales divided by orders'],['Cancelled share',pc(sh(t)),prev?`${pc(sh(prev))} before`:gbp(t.r)+' cancelled'],['Known customers',cu.toLocaleString('en-GB'),prev?ch(cu,pcu):'Orders with a customer number']].map(([l,v,s])=>{const d=el('div');d.append(el('span',l),el('b',v),el('small',s));return d}));
 $('m-note').textContent=(st.c<0?'All countries':D.countries[st.c])+'. December 2011 covers 1 to 9 December.';
 chart(M);
 const co=D.countries.map(()=>0),pr=new Map;for(const f of F)if(f.m>=a&&f.m<=b){for(let i=0;i<f.p.length;i++){co[f.c]+=f.s[i]-f.r[i];if(inC(f.c))pr.set(f.p[i],(pr.get(f.p[i])||0)+(st.by==='net'?f.s[i]-f.r[i]:f.r[i]))}}
 const tot=co.reduce((x,y)=>x+y,0),mx=Math.max(1,...co);
 $('c-country').replaceChildren(...co.map((v,i)=>[v,i]).sort((x,y)=>(x[1]===9)-(y[1]===9)||y[0]-x[0]).map(([v,i])=>{const n=el('button','',st.c>=0&&st.c!==i?'dim':'');n.type='button';n.dataset.c=i;n.setAttribute('aria-pressed',st.c===i);const bar=el('i');bar.style.width=Math.max(0,v)/mx*100+'%';n.append(el('span',D.countries[i]),bar,el('b',k(v)));hover(n,D.countries[i],[gbp(v),tot?pc(v/tot)+' of net sales':'']);n.addEventListener('click',()=>{st.c=st.c===i?-1:i;$('f-country').value=st.c;hide();draw();$('c-country').querySelector(`[data-c="${i}"]`).focus({preventScroll:true});hide()});return n}));
 const top=[...pr].filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]||x[0]-y[0]).slice(0,10),pm=top[0]?.[1]||1;
 $('p-title').textContent=st.by==='net'?'Best sellers':'Most cancelled products';$('c-product').className='rank'+(st.by==='net'?'':' can');
 $('c-product').replaceChildren(...(top.length?top.map(([p,v])=>{const n=el('div');n.tabIndex=0;const bar=el('i');bar.style.width=v/pm*100+'%';n.append(el('span',D.products[p]),bar,el('b',k(v)));hover(n,D.products[p],[gbp(v)+(st.by==='net'?' net sales':' cancelled')]);return n}):[el('p','Nothing to show for this selection.')]));
 cohort();
 const tb=$('t-month'),hd=el('tr');for(const x of['Month','Sold','Cancelled','Net sales','Orders'])hd.append(el('th',x,x==='Month'?'':'r'));
 tb.replaceChildren(hd,...M.slice(a,b+1).map((x,i)=>{const r=el('tr');r.append(el('td',label(a+i)),...[gbp(x.s),gbp(x.r),gbp(x.s-x.r),x.n.toLocaleString('en-GB')].map(v=>el('td',v,'r')));return r}));
}
function chart(M){const s=$('c-month'),W=s.clientWidth,H=s.clientHeight;if(!W||!M)return;const v=M.map(x=>x.s-x.r),hi=Math.max(1,...v),raw=hi/3,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(x=>x*mag).find(x=>x>=raw),L=54,B=H-26,T=22,top=Math.max(hi,step),y=x=>B-(B-T)*Math.max(0,x)/top,g=(W-L)/N,w=Math.min(46,g*.68);
 s.replaceChildren();for(let t=0;t<=top;t+=step)s.append(sv('line',{x1:L,x2:W,y1:y(t),y2:y(t),stroke:'var(--line)'}),sv('text',{x:L-8,y:y(t)+5,'text-anchor':'end'},t?'£'+(t>=1e8?t/1e8+'M':t>=1e5?t/1e5+'k':t/100):'0'));
 v.forEach((q,i)=>{const x=L+g*i+(g-w)/2,on=i>=st.a&&i<=st.b,h=B-y(q),r=Math.min(4,h);
  if(h>0)s.append(sv('path',{d:`M${x} ${B}V${B-h+r}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}V${B}z`,fill:'var(--blue)',opacity:on?1:.28}));
  if(q===hi)s.append(sv('text',{x:x+w/2,y:y(q)-7,'text-anchor':'middle',class:'v'},k(q)));
  if(g>38||i%2===0)s.append(sv('text',{x:i===N-1&&g<34?W:x+w/2,y:H-6,'text-anchor':i===N-1&&g<34?'end':'middle'},MN[+D.months[i].slice(5)-1]));
  const z=sv('rect',{x:L+g*i,y:0,width:g,height:B,fill:'transparent',tabindex:0,role:'img','aria-label':`${label(i)}: ${gbp(q)}`});hover(z,gbp(q),[label(i)+(i===N-1?' (9 days)':''),`${M[i].n.toLocaleString('en-GB')} orders, ${gbp(M[i].r)} cancelled`]);s.append(z)})}
function cohort(){const first=new Map,act=new Map;for(let i=0;i<D.cust.length;i+=5){if(!inC(D.cust[i+1])||!(D.cust[i+4]>0))continue;const u=D.cust[i],m=D.cust[i+2];if(!first.has(u)||m<first.get(u))first.set(u,m);(act.get(u)||act.set(u,new Set).get(u)).add(m)}
 const G=Array.from({length:N},()=>Array(N).fill(0));for(const[u,f]of first)for(const m of act.get(u))G[f][m-f]++;
 const h=el('tr');h.append(el('th','First bought'),el('th','Customers'));for(let i=1;i<N;i++)h.append(el('th',i===1?'1 month':i));const th=el('thead');th.append(h);const tb=el('tbody');
 for(let f=0;f<N-1;f++){if(!G[f][0])continue;const r=el('tr');r.append(el('th',label(f)),el('td',G[f][0].toLocaleString('en-GB')));for(let j=1;j<N;j++){const c=el('td');if(f+j<N){const x=G[f][j]/G[f][0];c.textContent=Math.round(x*100)+'%';const a=Math.min(1,x/.5);c.style.background=`color-mix(in srgb,var(--blue) ${Math.round(8+a*52)}%,var(--panel))`;c.title=`${G[f][j]} of ${G[f][0]} customers`+(f+j===N-1?', 9 days only':'')}r.append(c)}tb.append(r)}
 $('c-cohort').replaceChildren(th,tb)}
fetch('/data/retail.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{
 D=j;N=D.months.length;st.b=N-1;unpack();
 for(const id of['f-from','f-to'])$(id).append(...D.months.map((_,i)=>new Option(label(i),i)));$('f-country').append(new Option('All countries',-1),...D.countries.map((c,i)=>new Option(c,i)));$('f-to').value=st.b;
 $('f-from').addEventListener('change',e=>{st.a=+e.target.value;if(st.b<st.a)$('f-to').value=st.b=st.a;draw()});$('f-to').addEventListener('change',e=>{st.b=+e.target.value;if(st.a>st.b)$('f-from').value=st.a=st.b;draw()});$('f-country').addEventListener('change',e=>{st.c=+e.target.value;draw()});
 $('f-reset').addEventListener('click',()=>{st={...st,a:0,b:N-1,c:-1};$('f-from').value=0;$('f-to').value=N-1;$('f-country').value=-1;draw()});
 for(const[id,by]of[['p-net','net'],['p-can','can']])$(id).addEventListener('click',()=>{st.by=by;$('p-net').setAttribute('aria-pressed',by==='net');$('p-can').setAttribute('aria-pressed',by==='can');draw()});
 $('load').hidden=true;$('board').hidden=false;draw();new ResizeObserver(()=>chart(months())).observe($('c-month'));document.addEventListener('scroll',hide,{passive:true});
}).catch(()=>{$('load').textContent='The sales data did not load. Refresh the page to try again.'});
}
