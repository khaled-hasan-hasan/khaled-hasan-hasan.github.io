{
const $=i=>document.getElementById(i),ar=document.documentElement.lang==='ar';
const T=ar?{
 mon:['ديسمبر','يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],
 ok:'كل شهر أصبح مطابقًا. هذا هو الرقم الذي يُعرض على الإدارة.',
 sum:(d,m,w,h)=>`هذا ما يعطيه الجمع المباشر. يبدو قريبًا من الصحيح لأن الأخطاء تلغي بعضها، لكن شهر ${m} ${h?'أعلى':'أقل'} من الصحيح بمقدار ${w}.`,
 off:(d,h,m,w,mh)=>`الإجمالي ${h?'أعلى':'أقل'} من الصحيح بمقدار ${d}. أبعد شهر هو ${m}: ${mh?'أعلى':'أقل'} بمقدار ${w}.`,
 gmail:e=>`اضغط إرسال في صفحة Gmail. إذا لم تُفتح، اكتب إلى ${e}.`,app:e=>`اضغط إرسال في برنامج البريد. إذا لم يُفتح شيء، اكتب إلى ${e}.`,copied:'تم نسخ العنوان',nocopy:'حدد العنوان لنسخه'
}:{
 mon:['December 2010','January','February','March','April','May','June','July','August','September','October','November','December 2011'],
 ok:'Every month now matches. This is the number to put in front of your manager.',
 sum:(d,m,w,h)=>`This is what a plain sum gives. It looks close only because the errors cancel out: ${m} is ${w} too ${h?'high':'low'}.`,
 off:(d,h,m,w,mh)=>`${d} too ${h?'high':'low'} for the year. The worst month is ${m}, ${w} too ${mh?'high':'low'}.`,
 gmail:e=>`Press Send in the Gmail tab. If no tab opened, write to ${e}.`,app:e=>`Press Send in your email app. If nothing opened, write to ${e}.`,copied:'Address copied',nocopy:'Select the address to copy it'
};
/* Sales check. Monthly totals in GBP from the public Online Retail data, built from 541,909 rows. */
const demo=$('demo');
if(demo){
 const D={sold:[775714.95,670439.46,507866.54,689841.84,515469.66,740036.33,737683.99,688252.67,724308.16,1028345.38,1103330.92,1452115.98,614499.25],
 cancel:[-17547.86,-91525.05,-8335.52,-10504.3,-33316.06,-8948.23,-13713.84,-11407.26,-22926.57,-16980.64,-41613.03,-24991.44,-174091.36],
 post:[29657.19,19050.41,13317.51,17715.72,11191.76,15576.48,17308.44,18520.26,18935.52,21638.71,26191.91,47560.73,22797.48],
 fees:[-41100.67,-39516.26,-15822.12,-15039.28,-977.52,-24570.48,-51301.36,-15208.68,-38930.65,-15406.77,-18541.57,-18539.47,-30504.31],
 dup:[2233.41,1551.7,1036.24,1253.1,839.28,1239.41,1145.89,1143.12,1294.05,2090.94,1336.44,5610.45,966.95]};
 const num=x=>'£'+Math.round(Math.abs(x)).toLocaleString('en-GB'),gbp=x=>ar?`\u2066${num(x)}\u2069`:num(x),add=a=>a.reduce((x,y)=>x+y,0),bars=[...$('off').children];
 const run=()=>{
  const on=k=>$('d-'+k).checked,err=D.sold.map((_,i)=>(on('cancel')?0:-D.cancel[i])+['post','fees','dup'].reduce((s,k)=>s+(on(k)?0:D[k][i]),0));
  const right=add(D.sold)+add(D.cancel),e=add(err);let w=0;err.forEach((x,i)=>{if(Math.abs(x)>Math.abs(err[w]))w=i});
  const max=Math.max(1,...err.map(Math.abs)),clean=Math.abs(err[w])<.5;
  $('total').textContent=num(right+e);
  $('say').textContent=clean?T.ok:on('cancel')&&!on('post')&&!on('fees')&&!on('dup')?T.sum(gbp(e),T.mon[w],gbp(err[w]),err[w]>0):T.off(gbp(e),e>0,T.mon[w],gbp(err[w]),err[w]>0);
  bars.forEach((b,i)=>{const h=clean?0:Math.abs(err[i])/max*50;b.style.setProperty('--h',h+'%');b.style.setProperty('--t',(err[i]>0?50-h:50)+'%');b.style.setProperty('--c',err[i]>0?'var(--red)':'var(--blue)');b.title=`${T.mon[i]}: ${err[i]<0?'−':'+'}${gbp(err[i])}`});
 };
 demo.addEventListener('change',run);run();
}
/* Contact form: writes the email, the visitor sends it. */
const ask=$('ask');
if(ask){
 const mail='khaled.habdo@gmail.com',say=t=>$('sent').textContent=t,want=new URLSearchParams(location.search).get('need');
 const pick=v=>{const o=[...ask.need.options].find(o=>o.dataset.k===v);if(o)o.selected=true};if(want)pick(want);
 for(const a of document.querySelectorAll('[data-need]'))a.addEventListener('click',()=>pick(a.dataset.need));
 ask.addEventListener('submit',e=>{e.preventDefault();const f=k=>ask.elements[k].value.trim();
  for(const k of['name','msg'])if(!f(k)){ask.elements[k].value='';ask.reportValidity();return}
  const q=encodeURIComponent,su=q(f('need')+' - '+f('name')),body=q((f('msg')+'\n\n'+f('name')).replace(/\r?\n/g,'\r\n'));
  if(e.submitter?.dataset.via==='app'){location.href=`mailto:${mail}?subject=${su}&body=${body}`;say(T.app(mail))}
  else{window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${mail}&su=${su}&body=${body}`,'_blank','noopener');say(T.gmail(mail))}});
 $('copy').addEventListener('click',async()=>{let ok=true;try{await navigator.clipboard.writeText(mail)}catch{ok=false}$('copy').textContent=ok?T.copied:T.nocopy});
}
}
