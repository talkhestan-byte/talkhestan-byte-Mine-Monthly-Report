const $=s=>document.querySelector(s);const fmt=n=>Number(n||0).toLocaleString('fa-IR',{maximumFractionDigits:2});document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.nav,.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$('#'+b.dataset.tab).classList.add('active')}));async function applyOperatorVisibility(){try{const r=await fetch('/api/settings',{cache:'no-store'});if(!r.ok)return;const s=await r.json();const states=[['[data-operator-report-button]',s.show_reports!=='0'],['[data-operator-analytics-button]',s.show_analytics!=='0']];states.forEach(([selector,enabled])=>document.querySelectorAll(selector).forEach(x=>{x.classList.toggle('operator-disabled',!enabled);x.setAttribute('aria-disabled',String(!enabled));if(enabled){x.removeAttribute('tabindex');}else{x.setAttribute('tabindex','-1');}}));}catch(e){}}document.addEventListener('click',e=>{const b=e.target.closest('.operator-disabled');if(b){e.preventDefault();e.stopImmediatePropagation();}},true);applyOperatorVisibility();async function load(){const month=$('#month')?.value||'1405-01';const r=await fetch('/api/summary?month='+encodeURIComponent(month));if(!r.ok)return;const d=await r.json();const icons={
production:'<img src="/static/icons/rock.svg" alt="سنگ تولید" />',
incoming:'<img src="/static/icons/silo.svg" alt="سیلو" />',
days:'<img src="/static/icons/dump-truck.svg" alt="کامیون" />',
drilling:'<img src="/static/icons/excavator.svg" alt="بیل مکانیکی" />',
water:'<img src="/static/icons/water.svg" alt="آب" />',
diesel:'<img src="/static/icons/diesel.svg" alt="گازوئیل" />',
electricity:'⚡',sales:'<img src="/static/icons/rock.svg" alt="فروش" />',stock:'<img src="/static/icons/stockpile.svg" alt="دپو" />'
};
const items=[['days','روزهای کاری',fmt(d.worked_days)],['incoming','ورودی سیلو',fmt(d.incoming_tons)+' تن'],['production','تولید',fmt(d.production_tons)+' تن'],['sales','فروش ماهانه',fmt(d.sales_tons)+' تن'],['stock','دپوی موجود',fmt(d.stock_difference)+' تن'],['diesel','گازوئیل',fmt(d.diesel_tons)+' تن'],['water','آب مصرفی',fmt(d.water_tons)+' تن'],['drilling','حفاری',fmt(d.drilling_meters)+' متر'],['electricity','مصرف برق ماهانه',fmt(d.electricity)+' کیلووات‌ساعت']];
window.__dailyRows=d.daily;window.__currentJalaliMonth=d.current_month;$('#cards').innerHTML=items.map(x=>'<div class="metric metric-'+x[0]+'"><span class="metric-icon">'+icons[x[0]]+'</span><span class="metric-label">'+x[1]+'</span><strong>'+x[2]+'</strong></div>').join('');$('#daily-table tbody').innerHTML=d.daily.map(x=>'<tr><td>'+x.display_day+'</td><td>'+({work:'کاری',holiday:'تعطیل',work_no_load:'بدون بار'}[x.kind]||x.kind)+'</td><td>'+fmt(x.truck_count)+'</td><td>'+fmt(x.bucket_count)+'</td><td>'+fmt(x.incoming)+'</td><td>'+fmt(x.production)+'</td><td>'+fmt(x.sales_tons)+'</td><td><button type="button" class="raised daily-edit-btn" data-edit-day="'+x.day+'">ویرایش</button></td></tr>').join('');$('#delivery-list').innerHTML='<h2>محموله‌های ثبت‌شده</h2>'+table(d.deliveries,['display_day','kind','quantity','unit','note']);$('#drilling-list').innerHTML='<h2>سوابق حفاری</h2>'+table(d.drilling,['display_day','kind','holes','meters','workers','part_time','leave_count','reason']);$('#events-list').innerHTML='<h2>سوابق آزمایش و آتشباری</h2>'+table(d.events_list,['display_day','kind','sample_no','description']);window.__cadastralRows=d.cadastral||[];const cl=$('#cadastral-list');if(cl)cl.innerHTML=renderCadastral(window.__cadastralRows);const cmonth=cadastralForm?.elements.month;if(cmonth){cmonth.value=month;updateCadastralMonthlyProduction(month);}const ef=$('#monthly-electricity-form');if(ef){ef.elements.month.value=month;ef.elements.kwh.value=d.electricity_record?.kwh??'';ef.elements.note.value=d.electricity_record?.note??'';}}function esc(v){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");}
function renderCadastral(rows){
 if(!rows.length)return '<p>برای این ماه رکورد کاداستری ثبت نشده است.</p>';
 const canEdit=window.MINE_PERMISSIONS?.['cadastral.edit']!==false;
 const grouped={};rows.forEach(x=>{const g=grouped[x.month]||(grouped[x.month]={material:0,waste:0});if(x.kind==='material'||x.kind==='waste')g[x.kind]+=Number(x.tonnage||0);});
 return '<div class="table-wrap"><table><thead><tr><th>ماه</th><th>دپوی مصالح (تن)</th><th>دپوی باطله (تن)</th><th>تناژ کل دپوی ماده معدنی (تن)</th>'+(canEdit?'<th>عملیات</th>':'')+'</tr></thead><tbody>'+Object.entries(grouped).map(([month,x])=>'<tr><td>'+esc(month)+'</td><td>'+fmt(x.material)+'</td><td>'+fmt(x.waste)+'</td><td><b>'+fmt(x.material+x.waste)+'</b></td>'+(canEdit?'<td><button type="button" class="raised" data-edit-cad-month="'+esc(month)+'">ویرایش</button></td>':'')+'</tr>').join('')+'</tbody></table></div>';
}
const cadastralForm=$('#cadastral-form'),cadastralCancel=$('#cadastral-cancel');
async function updateCadastralMonthlyProduction(month){const out=$('#cadastral-monthly-production');if(!out||!month)return;out.textContent='...';try{const r=await fetch('/api/summary?month='+encodeURIComponent(month),{cache:'no-store'});if(!r.ok)throw new Error();const d=await r.json();out.textContent=fmt(d.production_tons)+' تن';}catch(e){out.textContent='خطا در دریافت';}}
cadastralForm?.elements.month?.addEventListener('change',e=>updateCadastralMonthlyProduction(e.target.value));
$('#cadastral-list')?.addEventListener('click',e=>{const b=e.target.closest('[data-edit-cad-month]');if(!b)return;const rows=(window.__cadastralRows||[]).filter(x=>x.month===b.dataset.editCadMonth);cadastralForm.elements.month.value=b.dataset.editCadMonth;updateCadastralMonthlyProduction(b.dataset.editCadMonth);cadastralForm.elements.waste_tonnage.value=rows.filter(x=>x.kind==='waste').reduce((a,x)=>a+Number(x.tonnage||0),0);$('#cadastral-save').textContent='ذخیره ویرایش';cadastralCancel.hidden=false;cadastralForm.scrollIntoView({behavior:'smooth',block:'start'});});
cadastralCancel?.addEventListener('click',()=>{cadastralForm.reset();cadastralForm.elements.waste_tonnage.value='';$('#cadastral-save').textContent='ثبت آمار';cadastralCancel.hidden=true;});
function table(a,keys){if(!a.length)return '<p>هنوز اطلاعاتی ثبت نشده است.</p>';return '<div class="table-wrap"><table><thead><tr>'+keys.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+a.map(x=>'<tr>'+keys.map(k=>'<td>'+String(x[k]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}const drillingForm=document.querySelector('#drilling form');
drillingForm?.addEventListener('input',e=>{
 if(!e.target.matches('[name^="hole_count_"],[name^="hole_depth_"]'))return;
 const groups=[1,2,3,4].map(i=>({count:Number(drillingForm.elements['hole_count_'+i].value||0),depth:Number(drillingForm.elements['hole_depth_'+i].value||0)}));
 drillingForm.elements.holes.value=groups.filter(g=>g.count>0&&g.depth>0).map(g=>g.count+' گمانه × '+g.depth+' متر').join('؛ ');
 drillingForm.elements.meters.value=groups.reduce((s,g)=>s+g.count*g.depth,0).toFixed(2);
});
drillingForm?.addEventListener('submit',e=>{
 const groups=[1,2,3,4].map(i=>({count:Number(drillingForm.elements['hole_count_'+i].value||0),depth:Number(drillingForm.elements['hole_depth_'+i].value||0)}));
 if(groups.some(g=>g.count>0&&g.depth<=0)){e.preventDefault();alert('برای هر گروهی که تعداد گمانه وارد می‌کنید، عمق گمانه را هم وارد کنید.');return;}
 if(!groups.some(g=>g.count>0)){e.preventDefault();alert('تعداد و عمق حداقل یک گروه گمانه را وارد کنید.');return;}
 drillingForm.elements.holes.value=groups.filter(g=>g.count>0).map(g=>g.count+' گمانه × '+g.depth+' متر').join('؛ ');
 drillingForm.elements.meters.value=groups.reduce((s,g)=>s+g.count*g.depth,0).toFixed(2);
});
const dailyForm=$('#daily-form');const dailyCancel=$('#daily-cancel-edit');
const dailyCreateModal=$('#daily-create-modal');
function closeDailyCreateModal(){if(dailyCreateModal)dailyCreateModal.hidden=true;}
$('#open-daily-modal')?.addEventListener('click',()=>{if(dailyCreateModal){dailyCreateModal.hidden=false;dailyCreateModal.querySelector('input[name="day"]')?.focus();}});
dailyCreateModal?.querySelectorAll('[data-close-daily-modal]').forEach(b=>b.addEventListener('click',closeDailyCreateModal));
dailyCreateModal?.addEventListener('click',e=>{if(e.target===dailyCreateModal)closeDailyCreateModal();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dailyCreateModal&&!dailyCreateModal.hidden)closeDailyCreateModal();});
function clearDailyEdit(){if(!dailyForm)return;dailyForm.reset();dailyForm.elements.original_day.value='';dailyForm.elements.day.value=document.querySelector('#month')?.value+'-01'||'';$('#daily-save').textContent='ذخیره گزارش روز';dailyCancel.hidden=true;}$('#daily-table tbody')?.addEventListener('click',e=>{const b=e.target.closest('[data-edit-day]');if(!b)return;const iso=b.dataset.editDay;const month=$('#month')?.value||'';const display=iso.split('-');const row=(window.__dailyRows||[]).find(x=>x.day===iso);const dateText=row?.display_day||'';if(!row)return;const currentMonth=window.__currentJalaliMonth||month;if(dateText.slice(0,7).replaceAll('/','-')!==currentMonth){alert('ویرایش فقط برای گزارش‌های ماه جاری مجاز است.');return;}dailyForm.elements.original_day.value=dateText.replaceAll('/','-');dailyForm.elements.day.value=dateText.replaceAll('/','-');['kind','reason','truck_count','truck_weight','bucket_count','bucket_weight','production','sales_tons','insured_workers','meal_count_per_person','meal_type','notes'].forEach(k=>{if(dailyForm.elements[k])dailyForm.elements[k].value=row[k]??'';});$('#daily-save').textContent='ذخیره تغییرات گزارش';dailyCancel.hidden=false;document.querySelector('[data-tab="daily"]')?.click();dailyForm.scrollIntoView({behavior:'smooth',block:'start'});});dailyCancel?.addEventListener('click',clearDailyEdit);$('#refresh')?.addEventListener('click',load);$('#month')?.addEventListener('change',load);async function settings(){const r=await fetch('/api/settings');if(!r.ok)return;const d=await r.json();if($('#set-truck'))$('#set-truck').value=d.truck_weight;if($('#set-bucket'))$('#set-bucket').value=d.bucket_weight;if($('#truck_weight'))$('#truck_weight').value=d.truck_weight;if($('#bucket_weight'))$('#bucket_weight').value=d.bucket_weight;}load();settings();

const metricNames={production:'تولید (تن)',sales:'فروش (تن)',incoming:'ورودی سیلو (تن)',diesel:'گازوئیل (تن)',water:'آب (تانکر)',electricity:'مصرف برق (کیلووات‌ساعت)'};
const metricColors={production:'#1769aa',sales:'#c34c36',incoming:'#16845b',diesel:'#d47718',water:'#168caa',electricity:'#8a4ab5'};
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

/* Manager permission editor */
const permissionLabels={
'dashboard.view':'مشاهده داشبورد','analytics.view':'مشاهده گزارش و تحلیل',
'daily.view':'مشاهده اطلاعات روزانه','daily.create':'ثبت اطلاعات روزانه','daily.edit':'ویرایش اطلاعات روزانه',
'delivery.view':'مشاهده سوخت و آب','delivery.create':'ثبت سوخت و آب',
'drilling.view':'مشاهده حفاری','drilling.create':'ثبت حفاری',
'events.view':'مشاهده آزمایش و آتشباری','events.create':'ثبت آزمایش و آتشباری',
'cadastral.view':'مشاهده کاداستر و دپو','cadastral.create':'ثبت کاداستر و دپو','cadastral.edit':'ویرایش کاداستر تا یک ماه گذشته'};
async function loadUserPermissions(){
 const host=$('#users-list');if(!host)return;
 const r=await fetch('/api/users');if(!r.ok)return;
 const users=await r.json();
 host.innerHTML='<h2>مدیریت دسترسی کاربران</h2>'+users.filter(u=>u.role!=='manager').map(u=>'<div class="permission-user"><h3>'+u.username+'</h3><div class="permission-grid">'+Object.entries(permissionLabels).map(([k,label])=>'<label><input type="checkbox" data-perm="'+k+'" '+(u.permissions?.[k]?'checked':'')+'> '+label+'</label>').join('')+'</div><button class="raised primary" data-save-permissions="'+u.id+'">ذخیره دسترسی‌ها</button><span class="permission-status" id="permission-status-'+u.id+'"></span></div>').join('');
 host.querySelectorAll('[data-save-permissions]').forEach(btn=>btn.addEventListener('click',async()=>{
  const uid=btn.dataset.savePermissions,wrap=btn.closest('.permission-user'),data={};
  wrap.querySelectorAll('[data-perm]').forEach(x=>data[x.dataset.perm]=x.checked);
  btn.disabled=true;
  try{const response=await fetch('/users/'+uid+'/permissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw new Error(result.detail||'خطا');$('#permission-status-'+uid).textContent='ذخیره شد';}
  catch(e){$('#permission-status-'+uid).textContent=e.message;}
  finally{btn.disabled=false;}
 }));
}
loadUserPermissions();

function applyOperatorPermissions(){
 const p=window.MINE_PERMISSIONS||{};
 const map={dashboard:'dashboard.view',analytics:'analytics.view',daily:'daily.view',delivery:'delivery.view',drilling:'drilling.view',events:'events.view',cadastral:'cadastral.view'};
 Object.entries(map).forEach(([tab,key])=>{
  if(p[key]===false){
   document.querySelectorAll('[data-tab="'+tab+'"]').forEach(x=>x.hidden=true);
   const panel=$('#'+tab);if(panel)panel.hidden=true;
  }
  const panel=$('#'+tab);
  if(panel&&tab!=='dashboard'&&p[key]===true&&panel.querySelector('form')){
   const createKey=tab+'.create';
   if(p[createKey]===false)panel.querySelectorAll('form').forEach(x=>x.hidden=true);
  }
  if(tab==='daily'&&panel&&p['daily.edit']===false){/* daily create remains available; edit of existing dates is enforced by server */}
 });
 const first=document.querySelector('.sidebar .nav:not([hidden])');
 if(first&&!document.querySelector('.sidebar .nav.active:not([hidden])'))first.click();
}
applyOperatorPermissions();


/* Unified day editor: daily + all same-day fuel/water, drilling and event rows. */
(function(){
 const tableFields={
  deliveries:[['kind','نوع','select','diesel|گازوئیل,water|آب'],['quantity','مقدار','number'],['unit','واحد','text'],['note','توضیحات','text']],
  drilling:[['holes','تعداد و عمق گمانه‌ها','text'],['meters','متراژ کل','number'],['workers','پرسنل','number'],['part_time','نفر-روز نیمه‌وقت','number'],['leave_count','مرخصی','number'],['kind','وضعیت','select','work|کاری,holiday|تعطیل,stopped|توقف'],['reason','علت / توضیح','text']],
  events:[['kind','نوع رویداد','select','standard|آزمایش استاندارد,outsourced|آزمایش برون‌سپاری,blast|آتشباری'],['sample_no','شماره نمونه / نوبت','text'],['description','شرح','text']]
 };
 const dailyFields=[['kind','وضعیت روز','select','work|روز کاری,holiday|تعطیل,work_no_load|روز کاری بدون بار'],['truck_count','تعداد کامیون','number'],['truck_weight','وزن هر کامیون (تن)','number'],['bucket_count','تعداد پاکت لودر','number'],['bucket_weight','وزن هر پاکت (تن)','number'],['production','تناژ تولید (تن)','number'],['sales_tons','میزان فروش (تن)','number'],['insured_workers','کارگران بیمه‌شده','number'],['meal_count_per_person','غذا به‌ازای هر نفر','number'],['meal_type','نوع غذا','text'],['reason','علت کاهش بار یا تعطیلی','text'],['notes','توضیحات','text']];
 function field(name,label,type,value,options){
  const v=esc(value??'');
  if(type==='select')return '<label>'+label+'<select data-field="'+name+'">'+options.split(',').map(x=>{const p=x.split('|');return '<option value="'+p[0]+'" '+(String(value)===p[0]?'selected':'')+'>'+p[1]+'</option>';}).join('')+'</select></label>';
  return '<label>'+label+'<input data-field="'+name+'" type="'+type+'" '+(type==='number'?'min="0" step="0.01"':'')+' value="'+v+'"></label>';
 }
 function renderRows(key,items){
  return '<h3>'+({deliveries:'سوخت و آب',drilling:'حفاری',events:'آزمایش و آتشباری'}[key])+'</h3>'+(items.length?items.map((item,i)=>'<div class="day-edit-record" data-row="'+key+'" data-id="'+item.id+'"><b>رکورد '+(i+1)+'</b><div class="form-grid">'+tableFields[key].map(f=>field(f[0],f[1],f[2],item[f[0]],f[3])).join('')+'</div></div>').join(''):'<p class="hint">برای این تاریخ رکوردی ثبت نشده است.</p>');
 }
 async function openEditor(day){
  const r=await fetch('/api/day/'+encodeURIComponent(day)+'/edit');const d=await r.json();if(!r.ok)throw new Error(d.detail||'دریافت اطلاعات ناموفق بود');
  let modal=document.getElementById('unified-day-editor');
  if(!modal){modal=document.createElement('div');modal.id='unified-day-editor';modal.className='day-edit-overlay';document.body.appendChild(modal);}
  const jalali=(d.daily.display_day||day);modal.innerHTML='<div class="day-edit-dialog"><div class="section-head"><h2>ویرایش یکپارچه روز '+esc(jalali)+'</h2><button type="button" class="raised" data-close-day-edit>بستن</button></div><form id="unified-day-form"><h3>ثبت روزانه</h3><div class="form-grid">'+dailyFields.map(f=>field(f[0],f[1],f[2],d.daily[f[0]],f[3])).join('')+'</div>'+renderRows('deliveries',d.deliveries)+renderRows('drilling',d.drilling)+renderRows('events',d.events)+'<div class="daily-form-actions"><button class="raised primary" type="submit">ذخیره همه تغییرات روز</button><button class="raised" type="button" data-close-day-edit>انصراف</button></div><p class="hint">اطلاعات کاداستر و برق ماهانه در این ویرایش روزانه تغییر نمی‌کند.</p></form></div>';
  modal.hidden=false;modal.classList.add('is-open');const dialog=modal.querySelector('.day-edit-dialog');
  modal.querySelectorAll('[data-close-day-edit]').forEach(b=>b.addEventListener('click',()=>modal.remove()));
  modal.querySelector('#unified-day-form').addEventListener('submit',async e=>{
   e.preventDefault();const btn=e.submitter;btn.disabled=true;
   const form=modal.querySelector('#unified-day-form'),read=(root,fields)=>Object.fromEntries(fields.map(f=>[f[0],root.querySelector('[data-field="'+f[0]+'"]').value]));
   const payload={daily:read(form,dailyFields)};
   for(const key of Object.keys(tableFields))payload[key]=Array.from(form.querySelectorAll('[data-row="'+key+'"]')).map(row=>({id:Number(row.dataset.id),...read(row,tableFields[key])}));
   try{const response=await fetch('/api/day/'+encodeURIComponent(day)+'/edit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.detail||'ذخیره ناموفق بود');modal.remove();await load();alert('تمام اطلاعات این روز ذخیره شد.');}
   catch(err){alert(err.message);btn.disabled=false;}
  });
 }
 document.querySelector('#daily-table tbody')?.addEventListener('click',async e=>{
  const b=e.target.closest('[data-edit-day]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
  if(window.MINE_PERMISSIONS?.['daily.edit']===false){alert('مجوز ویرایش اطلاعات روزانه ندارید.');return;}
  try{await openEditor(b.dataset.editDay);}catch(err){alert(err.message);}
 },true);
})();


const logoutForm=document.getElementById('logout-form');
logoutForm?.addEventListener('submit',()=>{try{window.close();}catch(_e){}});

