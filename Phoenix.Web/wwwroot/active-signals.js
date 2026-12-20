(() => {
 'use strict';
 function mount({list,controls,all,cancel,status,refresh}) {
 list.replaceChildren();
 let signals=[],allSignals=[],admin=false,busy=false,timeframe='all',rules=[],rulesRequest=null,rulesLoaded=false,rulesError=false,lastRiskPaint='',lastSignals=null,sessionRequest=null,sessionLoaded=false;const selected=new Set(),rows=new Map();
 const make=(tag,value,cls)=>Object.assign(document.createElement(tag),{textContent:value,className:cls||''});
 const eligible=s=>['Pending','Submitted'].includes(s.status)&&!s.filledAtUtc&&!s.completedAtUtc;
 const names={Pending:'در انتظار ورود',Submitted:'سفارش منتظر اجرا',Submitting:'در حال ارسال',Filled:'معاملهٔ فعال',Closing:'در حال بستن',RecoveryRequired:'نیازمند تطبیق',Error:'خطا'};
 const listNotice=make('p','در حال دریافت سیگنال‌ها…','active-empty');
 list.before(listNotice);
 function showLoadError(){
  listNotice.textContent='دریافت سیگنال‌ها ناموفق بود.';
  const retry=make('button','تلاش دوباره');retry.type='button';retry.onclick=refresh;
  listNotice.append(' ',retry);
  listNotice.hidden=false;
 }
 function selection(){const available=signals.filter(eligible);for(const id of selected)if(!available.some(s=>s.id===id))selected.delete(id);
  all.disabled=busy||!available.length;all.setAttribute('aria-pressed',String(available.length>0&&available.every(s=>selected.has(s.id))));cancel.disabled=busy||!selected.size;cancel.textContent='لغو انتخاب‌شده‌ها'+(selected.size?' ('+selected.size.toLocaleString('fa-IR')+')':'');
  for(const [id,row] of rows){const s=signals.find(s=>s.id===id);if(!s)continue;row.check.checked=selected.has(id);row.check.disabled=!admin||busy||!eligible(s);row.cancel.disabled=!admin||busy||!eligible(s);}
 }
 function create(s){
  const article=make('article','','active-signal-row'),main=make('div','','active-signal-main'),check=make('input','');check.type='checkbox';check.className='active-signal-check';check.setAttribute('aria-label','انتخاب '+s.symbol);check.addEventListener('change',()=>{check.checked?selected.add(s.id):selected.delete(s.id);selection();});
  const base=s.symbol.replace(/USDT$/,'');const icon=make('span',({BTC:'₿',ETH:'◆',SOL:'≋',BNB:'◇',XRP:'✕',DOGE:'Ð',TON:'◈'})[base]||base.slice(0,2),'active-coin');icon.dataset.coin=base;
  const symbol=make('button',s.symbol,'active-symbol');symbol.title=s.symbol;symbol.type='button';const direction=make('span','','active-direction'),phase=make('span','','active-phase'),remove=make('button','لغو سیگنال','active-cancel'),toggle=make('button','⌄','active-expand');remove.type=toggle.type='button';
  const body=make('div','','active-signal-detail');body.hidden=true;const metrics=make('div','','active-signal-metrics'),chartHost=make('div','','signal-live-host');let chart;
  const renderMetrics=signal=>{metrics.replaceChildren();for(const [label,value] of [['ورود',signal.entryPrice],['تارگت',signal.takeProfit],['استاپ',signal.stopLoss],['انقضا',signal.expirePrice],['لوریج',signal.leverage],['ورودی USDT',signal.positionSizeUsdt]]){const cell=make('div','');cell.append(make('small',label),make('b',value==null?'—':Number(value).toLocaleString('en-US',{maximumFractionDigits:8})));metrics.append(cell);}};
  function expand(){body.hidden=!body.hidden;toggle.setAttribute('aria-expanded',String(!body.hidden));symbol.setAttribute('aria-expanded',String(!body.hidden));toggle.textContent=body.hidden?'⌄':'⌃';if(body.hidden){chart?.stop();chart=null;}else{renderMetrics(signals.find(x=>x.id===s.id)||s);chart=window.PhoenixLiveChart?.mount(chartHost,s.id);}}
  symbol.addEventListener('click',expand);toggle.addEventListener('click',expand);toggle.setAttribute('aria-label','نمودار و جزئیات '+s.symbol);toggle.setAttribute('aria-expanded','false');
  remove.addEventListener('click',()=>cancelIds([s.id]));body.append(chartHost,metrics);main.append(check,icon,symbol,direction,phase,remove,toggle);article.append(main,body);return {article,check,direction,phase,cancel:remove,stop:()=>chart?.stop()};
 }
 const riskPanel=make('div','','timeframe-risk-panel'),tabs=make('div','','timeframe-risk-tabs'),settings=make('div','','timeframe-risk-settings');riskPanel.append(tabs,settings);listNotice.before(riskPanel);
 if(!document.getElementById('timeframe-risk-style')){const css=document.createElement('link');css.id='timeframe-risk-style';css.rel='stylesheet';css.href='/timeframe-risk.css?v=20261110-stop-limit';document.head.append(css);}
 const label=key=>({'all':'همه','1':'۱ دقیقه','3':'۳ دقیقه','5':'۵ دقیقه','15':'۱۵ دقیقه','30':'۳۰ دقیقه','60':'۱ ساعت','240':'۴ ساعت','D':'روزانه','W':'هفتگی','M':'ماهانه','3M':'سه‌ماهه','unknown':'نامشخص'})[key]||key;
 function paintRisk(){const fingerprint=JSON.stringify([allSignals.map(s=>[s.timeframe,s.id]),rules,timeframe,admin,rulesError]);if(fingerprint===lastRiskPaint)return;lastRiskPaint=fingerprint;tabs.replaceChildren();const keys=['all','1','3','5','15','30','60','240','D','W','M','3M',...allSignals.map(s=>s.timeframe||'unknown'),...rules.map(x=>x.rule.timeframe)];for(const key of [...new Set(keys)]){const count=allSignals.filter(s=>key==='all'||(s.timeframe||'unknown')===key).length;const b=make('button',label(key)+' · '+count);b.type='button';b.setAttribute('aria-pressed',String(timeframe===key));b.dataset.timeframe=key;b.onclick=()=>{timeframe=key;paintRisk();if(lastSignals!==null)filter();if(key!=='all')loadRules();};tabs.append(b);}if(settings.contains(document.activeElement)&&document.activeElement.tagName==='INPUT'){lastRiskPaint='';return;}settings.replaceChildren();
  if(timeframe==='all')return;
  const current=rules.find(x=>x.rule.timeframe===timeframe);
  if(rulesError){
   settings.append(make('span','به‌روزرسانی قواعد تایم‌فریم ناموفق بود.'));
   const retry=make('button','تلاش دوباره');retry.type='button';retry.onclick=loadRules;settings.append(retry);
  }
  if(!current){
   if(!rulesError)settings.append(make('span',rulesLoaded?'قاعده‌ای برای این تایم‌فریم وجود ندارد.':'در حال دریافت قواعد تایم‌فریم…'));
   return;
  }
  const rule=current.rule,stopLimit=rule.stopLimit??2;
  const stopCount=stopLimit===2?'دو':stopLimit;
  const probation=rule.consecutiveStops===1?'پس از یک استاپ':'پس از استاپ';
  const state=rule.blocked?`قفل پس از ${stopCount} استاپ پیاپی`:rule.consecutiveStops>0
   ?(current.awaitingResult?`انتظار نتیجهٔ معاملهٔ باز ${probation}`:`فقط یک معامله ${probation}`):'فعال';
  const capacity=current.effectiveMaximumOpen??(rule.blocked?0:rule.consecutiveStops>0?1:rule.maximumOpen);
  settings.append(make('span',`معاملات باز: ${current.open} · ${state} · ظرفیت فعلی: ${capacity} · استاپ پیاپی: ${rule.consecutiveStops}`));
  function numberField(caption,value,max){
   const field=make('label',caption),input=make('input','');
   input.type='number';input.min='1';input.max=String(max);input.step='1';input.value=value;
   input.setAttribute('aria-label',caption+' '+label(timeframe));input.disabled=!admin;
   field.append(input);settings.append(field);
   return input;
  }
  const maximumOpen=numberField('سقف معاملات هم‌زمان',rule.maximumOpen,100);
  const stops=numberField('استاپ پیاپی تا قفل',stopLimit,10);
  const save=make('button','ذخیره سقف');save.type='button';save.disabled=!admin;
  save.onclick=()=>{
   if(!maximumOpen.reportValidity()||!stops.reportValidity()||!maximumOpen.value||!stops.value)return;
   changeRule('/api/signals/timeframe-rules/'+timeframe,{maximumOpen:Number(maximumOpen.value),stopLimit:Number(stops.value)});
  };
  settings.append(save);
  settings.append(make('small','با رسیدن استاپ‌های پیاپی به سقف، ورودهای جدید این تایم‌فریم قفل می‌شوند.'));
  if(rule.blocked){
   const resume=make('button','آزاد کردن');resume.type='button';resume.disabled=!admin;
   const selectedTimeframe=timeframe;
   resume.onclick=async()=>{if(await phoenixConfirm('ورودهای جدید این تایم‌فریم دوباره آزاد شوند؟ سیگنال‌هایی که هنگام توقف به ورود رسیده‌اند برنمی‌گردند.'))changeRule('/api/signals/timeframe-rules/'+encodeURIComponent(selectedTimeframe)+'/resume',{});};
   settings.append(resume);
  }
 }
 async function changeRule(url,body){
  settings.querySelectorAll('button,input').forEach(e=>e.disabled=true);
  try{
   const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'ذخیره انجام نشد.');
   await rulesRequest;
   await loadRules();
   await refresh();
  }catch(e){status.textContent=e.message;}finally{lastRiskPaint='';paintRisk();}
 }
 function loadRules(){
  loadSession();
  if(rulesRequest)return rulesRequest;
  rulesRequest=fetchRules().finally(()=>{rulesRequest=null;});
  return rulesRequest;
 }
 async function fetchRules(){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const r=await fetch('/api/signals/timeframe-rules',{cache:'no-store',signal:controller.signal});
   if(!r.ok)throw Error('Timeframe rules request failed');
   const next=await r.json();
   if(!Array.isArray(next)||next.some(x=>typeof x?.rule?.timeframe!=='string'))throw Error('Invalid timeframe rules');
   rules=next;
   rulesLoaded=true;
   rulesError=false;
  }catch{rulesError=true;}finally{clearTimeout(timer);paintRisk();}
 }
 function filter(){renderRows(allSignals.filter(s=>timeframe==='all'||(s.timeframe||'unknown')===timeframe));}
 function render(next){
  const fingerprint=JSON.stringify(next);allSignals=next;
  listNotice.hidden=true;
  if(fingerprint!==lastSignals){lastSignals=fingerprint;paintRisk();filter();}
 }
 function renderRows(next){signals=next;const ids=new Set(next.map(s=>s.id));for(const [id,row] of rows)if(!ids.has(id)){row.stop();row.article.remove();rows.delete(id);}
  if(!next.length){list.replaceChildren(make('p','سیگنال فعالی وجود ندارد.','active-empty'));selection();return;}list.querySelector('.active-empty')?.remove();
  let index=0;for(const s of next){let row=rows.get(s.id);if(!row){row=create(s);rows.set(s.id,row);}row.direction.textContent=s.direction==='Long'?'Long ↗':'Short ↘';row.direction.dataset.side=s.direction;row.phase.textContent=names[s.status]||s.status;row.phase.dataset.filled=String(Boolean(s.filledAtUtc)||s.status==='Filled');row.cancel.textContent=s.filledAtUtc||['Filled','Closing'].includes(s.status)?'پوزیشن باز':'لغو سیگنال';row.article.dataset.id=s.id;if(list.children[index]!==row.article)list.insertBefore(row.article,list.children[index]||null);index++;}
  selection();
 }
 async function cancelIds(ids){if(busy||!admin||!ids.length)return;busy=true;selection();
  try{if(!await phoenixConfirm(ids.length.toLocaleString('fa-IR')+' سیگنال انتخاب‌شدهٔ منتظر ورود لغو شود؟'))return;
   status.textContent='در حال لغو انتخاب‌شده‌ها…';const response=await fetch('/api/signals/cancel-selected',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})});const data=await response.json();if(!response.ok)throw Error(data.error||(response.status===401?'نشست منقضی شده است.':'لغو انجام نشد.'));
   for(const item of data.items)if(item.cancelled)selected.delete(item.id);status.textContent=Number(data.cancelled).toLocaleString('fa-IR')+' سیگنال لغو شد.'+(data.items.some(x=>!x.cancelled)?' '+data.items.filter(x=>!x.cancelled).map(x=>x.message).join(' · '):'');
   await refresh();
  }catch(error){status.textContent=error.message;}finally{busy=false;selection();}
 }
 all.addEventListener('click',()=>{const available=signals.filter(eligible);const clear=available.every(s=>selected.has(s.id));for(const s of available)clear?selected.delete(s.id):selected.add(s.id);selection();});cancel.addEventListener('click',()=>cancelIds([...selected]));
 function loadSession(){
  if(sessionLoaded||sessionRequest)return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  sessionRequest=(window.PhoenixSessionRequest?window.PhoenixSessionRequest():fetch('/api/auth/me',{cache:'no-store',signal:controller.signal}))
   .then(r=>{if(r.ok===false)throw Error('Session request failed');return r.json();})
   .then(session=>{sessionLoaded=true;admin=!!session.isAdmin;controls.hidden=!admin;selection();paintRisk();})
   .catch(()=>{admin=false;selection();}).finally(()=>{clearTimeout(timer);sessionRequest=null;});
 }
 paintRisk();
 loadSession();
 return {render,loadRules,showLoadError,stop(){for(const row of rows.values())row.stop();}};

 }
 window.PhoenixActiveSignalsUI={mount};
 const list=document.getElementById('orders');if(!list)return;
 const component=mount({list,controls:document.getElementById('activeSelectionControls'),all:document.getElementById('selectAllSignals'),cancel:document.getElementById('cancelSelectedSignals'),status:document.getElementById('activeActionStatus'),refresh:async()=>{await refreshSignals();await refreshHistory();}});
 window.PhoenixActiveSignals=component;window.addEventListener('phoenix-signals-updated',event=>component.render(document.body.classList.contains('organized-shell')?event.detail.filter(s=>!s.filledAtUtc):event.detail));if(window.phoenixActiveSignals)component.render(window.phoenixActiveSignals);
})();

