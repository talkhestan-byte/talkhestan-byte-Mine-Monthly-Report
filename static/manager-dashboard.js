/* Manager-only compact mobile dashboard metrics */
(async function(){
 const host=document.getElementById('manager-extra-cards');
 if(!host)return;
 const fmt=n=>Number(n||0).toLocaleString('fa-IR',{maximumFractionDigits:2});
 async function render(){
  const month=document.getElementById('month')?.value||'';
  try{
   const r=await fetch('/api/summary?month='+encodeURIComponent(month),{cache:'no-store'});
   if(!r.ok)return;
   const d=await r.json();
   const items=[
    ['روز تعطیل',fmt(d.holidays)+' روز'],
    ['اختلاف ورودی و تولید',fmt(d.stock_difference)+' تن'],
    ['مصرف برق',fmt(d.electricity)+' واحد'],
    ['روز حفاری',fmt(d.drilling_days)+' روز'],
    ['باطله کاداستر',fmt(d.cadastral_waste)+' تن'],
    ['مصالح کاداستر',fmt(d.cadastral_material)+' تن'],
    ['رویدادهای ثبت‌شده',fmt(d.events)+' مورد'],
    ['روزهای دارای ثبت',fmt(d.days)+' روز']
   ];
   host.innerHTML=items.map(([label,value])=>'<div class="manager-stat"><span>'+label+'</span><strong>'+value+'</strong></div>').join('');
  }catch(e){host.textContent='اطلاعات تکمیلی در دسترس نیست';}
 }
 render();
 document.getElementById('refresh')?.addEventListener('click',()=>setTimeout(render,100));
 document.getElementById('month')?.addEventListener('change',()=>setTimeout(render,100));
})();
