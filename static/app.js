const $=s=>document.querySelector(s);const fmt=n=>Number(n||0).toLocaleString('fa-IR',{maximumFractionDigits:2});document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.nav,.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$('#'+b.dataset.tab).classList.add('active')}));async function load(){const month=$('#month')?.value||'1405-01';const r=await fetch('/api/summary?month='+encodeURIComponent(month));if(!r.ok)return;const d=await r.json();const icons={
production:'<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M5 67 22 42 36 51 55 18 94 67Z" fill="#777" stroke="#333" stroke-width="3"/><path d="m22 42 9 8-7 6-9-5m40-33 10 15-12 5-7-8" fill="#aaa" stroke="#444" stroke-width="2"/><path d="M7 68h88" stroke="#222" stroke-width="4"/></svg>',
incoming:'<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M32 9h36v8H32zM37 17h26v48H37zM30 65h40v7H30z" fill="#9ca9b4" stroke="#222" stroke-width="3"/><path d="M43 23h14v34H43z" fill="#d9e3eb" stroke="#555" stroke-width="2"/><path d="M50 4v5m-22 8h44M50 65v10M38 75h24" stroke="#222" stroke-width="3"/><path d="M25 28v31m50-31v31" stroke="#555" stroke-width="3"/></svg>',
days:'<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M8 48h60l13 11v9H8z" fill="#e7a900" stroke="#222" stroke-width="4"/><path d="M22 30h37l13 18H14z" fill="#f3bd00" stroke="#222" stroke-width="4"/><path d="M28 34h18v12H20zM49 34h9l8 12H49z" fill="#9dc8df" stroke="#222" stroke-width="2"/><circle cx="27" cy="68" r="9" fill="#222"/><circle cx="67" cy="68" r="9" fill="#222"/><circle cx="27" cy="68" r="4" fill="#aaa"/><circle cx="67" cy="68" r="4" fill="#aaa"/></svg>',
drilling:'<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M14 59h54l9 8H8z" fill="#444" stroke="#111" stroke-width="3"/><path d="M25 54 34 31 52 24 68 33 60 55Z" fill="#e6ad00" stroke="#222" stroke-width="3"/><path d="m44 29 24-19 7 5-13 25" fill="#e6ad00" stroke="#222" stroke-width="4"/><path d="m70 12 13 3-5 18-11-3z" fill="#777" stroke="#222" stroke-width="3"/><path d="M21 62h48" stroke="#111" stroke-width="4"/></svg>',
water:'<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M50 5C42 22 20 43 20 57a30 30 0 0 0 60 0C80 43 58 22 50 5Z" fill="#168fe0" stroke="#003d91" stroke-width="4"/><path d="M37 47c2-9 9-17 14-22" fill="none" stroke="#bceaff" stroke-width="6" stroke-linecap="round"/></svg>',
diesel:'<svg viewBox="0 0 100 80" aria-hidden="true"><rect x="22" y="12" width="43" height="59" rx="3" fill="#d71920" stroke="#222" stroke-width="4"/><rect x="29" y="20" width="28" height="18" fill="#b9d5e5" stroke="#222" stroke-width="3"/><path d="M65 23h9l8 10v27h-8V37l-9-5" fill="none" stroke="#222" stroke-width="5"/><path d="M76 58h9v10h-9" fill="#222"/><path d="M31 49h25" stroke="#f8d7d7" stroke-width="3"/></svg>'
};
const items=[['production','تولید (تن)',fmt(d.production_tons)],['incoming','ورودی سیلو (تن)',fmt(d.incoming_tons)],['days','روزهای کاری',fmt(d.worked_days)],['drilling','حفاری (متر)',fmt(d.drilling_meters)],['water','آب',fmt(d.water_tankers)+' تانکر'],['diesel','گازوئیل',fmt(d.diesel_tons)+' تن']];
$('#cards').innerHTML=items.map(x=>'<div class="metric"><span class="metric-icon">'+icons[x[0]]+'</span><span class="metric-label">'+x[1]+'</span><strong>'+x[2]+'</strong></div>').join('');$('#daily-table tbody').innerHTML=d.daily.map(x=>'<tr><td>'+x.display_day+'</td><td>'+x.kind+'</td><td>'+fmt(x.truck_count)+'</td><td>'+fmt(x.bucket_count)+'</td><td>'+fmt(x.incoming)+'</td><td>'+fmt(x.production)+'</td><td>'+fmt(x.electricity)+'</td><td>'+(x.reason||x.notes||'')+'</td></tr>').join('');$('#delivery-list').innerHTML='<h2>محموله‌های ثبت‌شده</h2>'+table(d.deliveries,['display_day','kind','quantity','unit','note']);$('#drilling-list').innerHTML='<h2>سوابق حفاری</h2>'+table(d.drilling,['display_day','kind','holes','meters','workers','part_time','leave_count','reason']);$('#events-list').innerHTML='<h2>سوابق آزمایش و آتشباری</h2>'+table(d.events_list,['display_day','kind','sample_no','description']);}function table(a,keys){if(!a.length)return '<p>هنوز اطلاعاتی ثبت نشده است.</p>';return '<div class="table-wrap"><table><thead><tr>'+keys.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+a.map(x=>'<tr>'+keys.map(k=>'<td>'+String(x[k]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}$('#refresh')?.addEventListener('click',load);$('#month')?.addEventListener('change',load);async function settings(){const r=await fetch('/api/settings');if(!r.ok)return;const d=await r.json();if($('#set-truck'))$('#set-truck').value=d.truck_weight;if($('#set-bucket'))$('#set-bucket').value=d.bucket_weight;if($('#truck_weight'))$('#truck_weight').value=d.truck_weight;if($('#bucket_weight'))$('#bucket_weight').value=d.bucket_weight;}load();settings();

const metricNames={production:'تولید (تن)',incoming:'ورودی سیلو (تن)',diesel:'گازوئیل (تن)',water:'آب (تانکر)',electricity:'مصرف برق'};
const metricColors={production:'#1769aa',incoming:'#16845b',diesel:'#d47718',water:'#168caa',electricity:'#8a4ab5'};
function polyFit(points,degree){
 const n=degree+1,A=Array.from({length:n},()=>Array(n+1).fill(0));
 for(let r=0;r<n;r++){for(let c=0;c<n;c++)A[r][c]=points.reduce((s,p)=>s+Math.pow(p.x,r+c),0);A[r][n]=points.reduce((s,p)=>s+p.y*Math.pow(p.x,r),0);}
 for(let i=0;i<n;i++){let pivot=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[pivot][i]))pivot=j;[A[i],A[pivot]]=[A[pivot],A[i]];if(Math.abs(A[i][i])<1e-10)return null;let div=A[i][i];for(let k=i;k<=n;k++)A[i][k]/=div;for(let j=0;j<n;j++)if(j!==i){let f=A[j][i];for(let k=i;k<=n;k++)A[j][k]-=f*A[i][k];}}
 return A.map(row=>row[n]);
}
function fitValue(co,x){return co.reduce((s,v,i)=>s+v*Math.pow(x,i),0)}
function drawAnalysis(points,keys,degree){
 const canvas=$('#analysis-chart');if(!canvas)return;
 const rect=canvas.getBoundingClientRect(),w=Math.max(320,rect.width),h=360,dpr=window.devicePixelRatio||1;
 canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.height=h+'px';const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
 const L=48,R=18,T=24,B=48,pw=w-L-R,ph=h-T-B;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d5d5d5';ctx.lineWidth=1;
 for(let i=0;i<=4;i++){let y=T+ph*i/4;ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(w-R,y);ctx.stroke();}
 ctx.fillStyle='#333';ctx.font='12px Tahoma';ctx.textAlign='center';
 points.forEach((p,i)=>{if(points.length<=15||i%Math.ceil(points.length/12)===0){let x=L+(points.length<2?pw/2:pw*i/(points.length-1));ctx.fillText(p.label,x,h-18);}});
 const summaries=[];
 keys.forEach(key=>{
  if(key==='none')return;
  const raw=points.map((p,i)=>({x:i,y:p[key]})).filter(p=>p.y!==null&&p.y!==undefined&&Number.isFinite(Number(p.y))).map(p=>({...p,y:Number(p.y)}));
  if(!raw.length){summaries.push(metricNames[key]+': داده‌ای ثبت نشده');return;}
  const fit=raw.length>degree?polyFit(raw,degree):null;
  const predicted=fit?raw.map(p=>fitValue(fit,p.x)):[];
  const allValues=raw.map(p=>p.y).concat(predicted);
  const min=Math.min(0,...allValues),max=Math.max(...allValues),span=max-min||1;
  const yy=v=>T+ph-(v-min)/span*ph,xx=i=>L+(points.length<2?pw/2:pw*i/(points.length-1));
  ctx.strokeStyle=metricColors[key];ctx.lineWidth=2.5;
  let previous=-2;
  raw.forEach(p=>{if(p.x!==previous+1)ctx.beginPath();if(p.x===previous+1)ctx.lineTo(xx(p.x),yy(p.y));else ctx.moveTo(xx(p.x),yy(p.y));ctx.stroke();previous=p.x;});
  raw.forEach(p=>{ctx.beginPath();ctx.arc(xx(p.x),yy(p.y),3.5,0,Math.PI*2);ctx.fillStyle=metricColors[key];ctx.fill();});
  let detail=metricNames[key]+' | کمینه '+fmt(Math.min(...raw.map(p=>p.y)))+'، بیشینه '+fmt(Math.max(...raw.map(p=>p.y)));
  if(fit){
   ctx.save();ctx.setLineDash([7,5]);ctx.lineWidth=1.8;ctx.strokeStyle=metricColors[key];ctx.beginPath();
   for(let i=0;i<points.length;i++){let x=xx(i),v=fitValue(fit,i);if(i)ctx.lineTo(x,yy(v));else ctx.moveTo(x,yy(v));}ctx.stroke();ctx.restore();
   const mean=raw.reduce((s,p)=>s+p.y,0)/raw.length;
   const ssTot=raw.reduce((s,p)=>s+Math.pow(p.y-mean,2),0);
   const ssRes=raw.reduce((s,p)=>s+Math.pow(p.y-fitValue(fit,p.x),2),0);
   const r2=ssTot<1e-12?(ssRes<1e-12?1:0):Math.max(0,1-ssRes/ssTot);
   const equation=fit.map((v,i)=>(i===0?fmt(v):(v<0?' − ':' + ')+fmt(Math.abs(v))+(i===1?'x':'x²'))).join('');
   detail+=' | معادله: y = '+equation+' | R² = '+r2.toFixed(4)+' | تعداد نقاط: '+raw.length;
  }else detail+=' | برای روند درجه '+degree+' حداقل '+(degree+1)+' نقطه لازم است (موجود: '+raw.length+')';
  summaries.push(detail);
 });
 const first=keys[0],second=keys[1];
 if(second&&second!=='none'){
  const paired=points.map(p=>[p[first],p[second]]).filter(v=>v[0]!==null&&v[0]!==undefined&&v[1]!==null&&v[1]!==undefined&&Number.isFinite(Number(v[0]))&&Number.isFinite(Number(v[1]))).map(v=>[Number(v[0]),Number(v[1])]);
  if(paired.length>=2){const mx=paired.reduce((s,v)=>s+v[0],0)/paired.length,my=paired.reduce((s,v)=>s+v[1],0)/paired.length;const cov=paired.reduce((s,v)=>s+(v[0]-mx)*(v[1]-my),0),vx=paired.reduce((s,v)=>s+Math.pow(v[0]-mx,2),0),vy=paired.reduce((s,v)=>s+Math.pow(v[1]-my,2),0);const corr=vx&&vy?cov/Math.sqrt(vx*vy):null;summaries.push('همبستگی '+metricNames[first]+' و '+metricNames[second]+': '+(corr===null?'قابل محاسبه نیست':corr.toFixed(3))+' | تعداد زوج داده: '+paired.length);}
 }
 const fuelPairs=points.filter(p=>p.production!=null&&p.diesel!=null);
 const waterPairs=points.filter(p=>p.production!=null&&p.water!=null);
 const fuelProd=fuelPairs.reduce((s,p)=>s+Number(p.production),0),fuelTotal=fuelPairs.reduce((s,p)=>s+Number(p.diesel),0);
 const waterProd=waterPairs.reduce((s,p)=>s+Number(p.production),0),waterTotal=waterPairs.reduce((s,p)=>s+Number(p.water),0);
 if(fuelProd>0)summaries.push('گازوئیل به‌ازای هر تن تولید در روزهای دارای هر دو ثبت: '+fmt(fuelTotal/fuelProd)+' تن/تن');
 if(waterProd>0)summaries.push('آب به‌ازای هر تن تولید در روزهای دارای هر دو ثبت: '+fmt(waterTotal/waterProd)+' تانکر/تن');
 $('#analysis-summary').innerHTML=keys.filter(k=>k!=='none').map(k=>'<span><i style="background:'+metricColors[k]+'"></i>'+metricNames[k]+'</span>').join('')+'<div>'+summaries.join('<br>')+'</div>';
}
async function runAnalysis(){
 const mode=$('#analysis-mode')?.value||'daily',month=$('#analysis-month')?.value||'1405-01',year=$('#analysis-year')?.value||'1405',from=$('#analysis-start')?.value||'1405-01-01',to=$('#analysis-end')?.value||'1405-01-31';
 const url='/api/analytics?mode='+mode+(mode==='daily'?'&month='+encodeURIComponent(month):mode==='monthly'?'&year='+encodeURIComponent(year):'&start_date='+encodeURIComponent(from)+'&end_date='+encodeURIComponent(to));
 const btn=$('#analysis-run');if(btn)btn.disabled=true;
 try{const r=await fetch(url);const d=await r.json();if(!r.ok)throw new Error(d.detail||'خطا در دریافت اطلاعات');const a=$('#analysis-metric-a').value,b=$('#analysis-metric-b').value;drawAnalysis(d.points,[a,b],Number($('#analysis-degree').value));$('#analysis-note').textContent='دوره: '+d.period+' | نقاط دارای اطلاعات: '+d.points.length+' | خط پیوسته: داده ثبت‌شده | خط‌چین: روند آماری. شاخص‌ها مقیاس عمودی مستقل دارند.';}
 catch(e){$('#analysis-summary').textContent=e.message;}
 finally{if(btn)btn.disabled=false;}
}
$('#analysis-mode')?.addEventListener('change',()=>{let mode=$('#analysis-mode').value;$('#analysis-month-wrap').hidden=mode!=='daily';$('#analysis-year-wrap').hidden=mode!=='monthly';$('#analysis-start-wrap').hidden=mode!=='range';$('#analysis-end-wrap').hidden=mode!=='range';});
$('#analysis-run')?.addEventListener('click',runAnalysis);
document.querySelectorAll('#analysis-metric-a,#analysis-metric-b,#analysis-degree,#analysis-year,#analysis-month,#analysis-start,#analysis-end').forEach(x=>x.addEventListener('change',runAnalysis));
window.addEventListener('resize',()=>{if($('#analytics')?.classList.contains('active'))runAnalysis();});

document.querySelector('[data-tab="analytics"]')?.addEventListener('click',()=>setTimeout(runAnalysis,0));

async function refreshServerClock(){
 const el=$('#server-clock');if(!el)return;
 try{const r=await fetch('/api/clock',{cache:'no-store'});if(!r.ok)throw new Error();const d=await r.json();el.textContent='تاریخ و ساعت سرور: '+d.datetime;el.title='منطقه زمانی سیستم سرور: '+d.timezone;}
 catch(e){el.textContent='ساعت سرور در دسترس نیست';}
}
refreshServerClock();setInterval(refreshServerClock,1000);
