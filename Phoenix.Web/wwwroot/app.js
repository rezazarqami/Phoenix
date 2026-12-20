const fa = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 4 });

function similaritySupport(e) {
  if (!e) return '<small>نمونه‌های مشابه: اطلاعات فنی کافی نیست.</small>';
  if (e.comparisonVersion >= 7) return `<small>نزدیکِ کل: ${fa.format((e.sameTimeframeNearbyTargets ?? 0) + (e.otherTimeframeNearbyTargets ?? 0))} تارگت / ${fa.format((e.sameTimeframeNearbyStops ?? 0) + (e.otherTimeframeNearbyStops ?? 0))} استاپ</small>`;
  if (e.comparisonVersion >= 2 && !(e.comparableTargets + e.comparableStops)) return '<small>نمونه‌های مشابه: سابقهٔ فنی قابل‌مقایسه در این مرحله وجود ندارد.</small>';
  const n = v => fa.format(v ?? 0);
  const stageNote = e.queryStage !== e.referenceStage ? ' (پیشنهاد با سابقهٔ ورود؛ سابقهٔ پیشنهاد موجود نیست)' : '';
  return `<small>نزدیکِ هم‌تایم‌فریم${stageNote}${e.comparisonVersion>=4?` (از ${n(e.sameTimeframeComparable)} نمونه)`:""}: ${n(e.sameTimeframeNearbyTargets)} تارگت / ${n(e.sameTimeframeNearbyStops)} استاپ<br>نزدیکِ سایر تایم‌فریم‌ها${e.comparisonVersion>=4?` (از ${n(e.otherTimeframeComparable)} نمونه)`:""}: ${n(e.otherTimeframeNearbyTargets)} تارگت / ${n(e.otherTimeframeNearbyStops)} استاپ</small>`;
}
function outcomeSummary(s) {
  return '';
}
const connection = document.querySelector('#connection');
const price = document.querySelector('#price');
const updated = document.querySelector('#updated');
const form = document.querySelector('#signalForm');
const message = document.querySelector('#message');
const panelKeyInput = form.querySelector('[name="panelKey"]');
const symbolPicker = document.querySelector('#symbolPicker');
const symbolSearch = document.querySelector('#symbolSearch');
const symbolValue = form.querySelector('[name="symbol"]');
const symbolMenu = document.querySelector('#symbolMenu');
const symbolOptions = document.querySelector('#symbolOptions');
const symbolEmpty = document.querySelector('#symbolEmpty');
const symbolCount = document.querySelector('#symbolCount');
const maximumLeverage = document.querySelector('#maximumLeverage');
const securityDialog = document.querySelector('#securityDialog');
const securityForm = document.querySelector('#securityForm');
const securityMessage = document.querySelector('#securityMessage');
const usersDialog = document.querySelector('#usersDialog');
const userForm = document.querySelector('#userForm');
const userMessage = document.querySelector('#userMessage');
const telegramAccessDialog = document.querySelector('#telegramAccessDialog');
const telegramAccessForm = document.querySelector('#telegramAccessForm');
const telegramAccessMessage = document.querySelector('#telegramAccessMessage');
let instruments = [];

document.querySelector('#aiParseButton').addEventListener('click', async () => {
  const button = document.querySelector('#aiParseButton');
  const note = document.querySelector('#aiSignalMessage');
  const text = document.querySelector('#aiSignalText').value.trim();
  button.disabled = true;
  try {
    const response = await fetch('/api/ai/parse-signal', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text })
    });
    const data = await response.json();
    if (!response.ok) throw new Error((data.errors || [data.error || 'استخراج اطلاعات ناموفق بود.']).join(' '));
    if (!instruments.includes(data.signal.symbol)) throw new Error('نماد استخراج‌شده در بازار فعال Bybit وجود ندارد.');
    selectSymbol(data.signal.symbol);
    document.querySelector(`#${data.signal.direction.toLowerCase()}`).checked = true;
    form.elements.ceiling.value = data.signal.ceiling;
    form.elements.floor.value = data.signal.floor;
    form.elements.positionSizeUsdt.value = data.signal.positionSizeUsdt;
    note.textContent = 'اطلاعات استخراج شد. آن‌ها را بررسی کنید و سپس دکمه ثبت را بزنید.';
  } catch (error) { note.textContent = error.message; }
  finally { button.disabled = false; }
});

async function loadSession() {
  const response = await (window.PhoenixSessionRequest?window.PhoenixSessionRequest():fetch('/api/auth/me',{cache:'no-store'}));
  const session = await response.json();
  if(response.ok)window.PhoenixSessionIdentity=session;
  document.querySelectorAll('[data-admin-only]').forEach(el=>el.hidden=!session.isAdmin);
  if (!session.isAdmin) {
    document.querySelector('#securityButton').hidden = true;
    document.querySelector('#usersButton').hidden = true;
    document.querySelector('#telegramAccessButton').hidden = true;
  }
  if (!session.viewerOnly) {window.dispatchEvent(new CustomEvent('phoenix-session-ready',{detail:session}));return;}
  document.body.classList.add('viewer-only');
  const banner = document.createElement('div');
  banner.className = 'viewer-banner';
  banner.textContent = 'حساب فقط مشاهده‌گر — امکان ثبت، حذف یا تغییر اطلاعات غیرفعال است.';
  document.querySelector('main').prepend(banner);
  window.dispatchEvent(new CustomEvent('phoenix-session-ready',{detail:session}));
}

panelKeyInput.value = localStorage.getItem('phoenixPanelKey') || '';

let statusPending=false, lastStatusReceived=0, lastStatusData=null, statusTransport='checking';
const connectionDialog=document.getElementById('connectionDetails');
function connectionBadge(kind,label,reason){
  connection.className='badge '+(kind==='connected'?'ok':kind==='error'?'bad':'warn');
  connection.dataset.state=kind;connection.innerHTML='<i></i>';
  connection.append(document.createTextNode(label));
  connection.title=reason+'؛ برای جزئیات بزنید';connection.setAttribute('aria-label',label+'؛ '+reason+'؛ جزئیات اتصال');
}
function renderConnectionDetails(){
  const container=document.getElementById('connectionDetailsBody');if(!container)return;container.replaceChildren();
  const row=(label,value)=>{const line=document.createElement('p');const strong=document.createElement('strong');strong.textContent=label+': ';line.append(strong,document.createTextNode(value));container.append(line);};
  row('سامانهٔ فونیکس',statusTransport==='connected'?'پاسخ وضعیت دریافت شد':statusTransport==='stale'?'پاسخ قبلی قدیمی است':statusTransport==='auth'?'ورود دوباره لازم است':statusTransport==='checking'?'در حال بررسی':'پاسخ وضعیت دریافت نشد');
  const names={connected:'تأیید شده',error:'ناموفق',checking:'هنوز بررسی نشده',stale:'قدیمی؛ نیازمند بررسی دوباره',not_configured:'کلید حساب تنظیم نشده'};
  for(const [key,label] of [['publicApi','دسترسی عمومی Bybit'],['account','خواندن حساب Bybit'],['monitoring','پایش نمادها']]){
    const item=lastStatusData?.connection?.[key];const age=(item?.ageSeconds??Infinity)+(lastStatusReceived?(Date.now()-lastStatusReceived)/1000:0);const state=item?.status==='connected'&&age>({publicApi:45,account:90,monitoring:120}[key])?'stale':item?.status;row(label,item?(names[state]||'نامشخص'):'نامشخص');
    if(item?.checkedAtUtc)row('زمان آخرین بررسی '+label,new Date(item.checkedAtUtc).toLocaleString('fa-IR'));
    if(item?.error)row('خطای '+label,item.error);
  }
  const c=lastStatusData?.connection;
  if(c?.affectedSymbolCount)row('نمادهای دارای اختلال',c.affectedSymbolCount+' مورد · '+(c.affectedSymbols||[]).join('، '));
  row('موتور ارسال سفارش',lastStatusData?lastStatusData.tradingEnabled?'فعال در تنظیمات':'خاموش در تنظیمات':'نامشخص');
  row('روش تأیید حساب','خواندن اطلاعات حساب؛ سبزشدن، تضمین مجوز ثبت سفارش یا اجرای موفق همهٔ معاملات نیست.');
}
connection.addEventListener('click',()=>{renderConnectionDetails();connectionDialog?.showModal();});
document.getElementById('closeConnectionDetails')?.addEventListener('click',()=>connectionDialog.close());
function exchangeChecksFresh(c,elapsed=0){
  return [['publicApi',45],['account',90],['monitoring',120]].every(([key,ttl])=>{
    const item=c?.[key];return item?.status==='connected'&&typeof item.ageSeconds==='number'&&item.ageSeconds>=0&&item.ageSeconds+elapsed<=ttl&&typeof item.checkedAtUtc==='string';
  });
}
function expireConnection(){
  const elapsed=lastStatusReceived?(Date.now()-lastStatusReceived)/1000:0;
  if(lastStatusData?.connection?.status==='connected'&&!exchangeChecksFresh(lastStatusData.connection,elapsed))
    connectionBadge('unknown','وضعیت قدیمی','مهلت اعتبار بررسی صرافی یا حساب پایان یافته است؛ نتیجهٔ تازه لازم است');
  if(lastStatusReceived && Date.now()-lastStatusReceived>15000){statusTransport='stale';connectionBadge('unknown','وضعیت قدیمی','بیش از ۱۵ ثانیه است پاسخ تازه‌ای از سامانه نرسیده');if(connectionDialog?.open)renderConnectionDetails();}
}
async function refreshStatus() {
  expireConnection();if(statusPending)return;statusPending=true;
  const controller=new AbortController();const deadline=setTimeout(()=>controller.abort(),12000);
  try {
    const response = await fetch('/api/status', {cache:'no-store',signal:controller.signal});
    if(response.status===401){statusTransport='auth';throw Error('نشست ورود پایان یافته است؛ دوباره وارد شوید.');}
    if(!response.ok)throw Error('دریافت وضعیت سامانه ناموفق بود (HTTP '+response.status+').');
    const data = await response.json();
    lastStatusData=data;lastStatusReceived=Date.now();statusTransport='connected';
    if (data.lastPrice) { price.textContent = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(data.lastPrice) + ' USDT'; window.dispatchEvent(new CustomEvent('phoenix-market-price', { detail: data.lastPrice })); }
    document.querySelector('#keyField').style.display = data.panelLocked ? 'block' : 'none';
    const environment = data.tradingEnvironment === 'Real' ? 'Real' : 'Demo';
    document.body.dataset.tradingEnvironment = environment.toLowerCase();
    document.querySelector('#modeNote').innerHTML = data.tradingEnabled
      ? `<i>✓</i><span>موتور Bybit ${environment} در تنظیمات فعال است؛ دسترسی حساب را در جزئیات اتصال بررسی کنید.</span>`
      : '<i>!</i><span>موتور ارسال سفارش خاموش است؛ سیگنال فقط در صف دائمی ذخیره می‌شود.</span>';
    const c=data.connection;
    if(!c || !['connected','degraded','unknown','error'].includes(c.status))
      connectionBadge('unknown','Bybit '+environment,'وضعیت قابل تأیید نیست؛ دادهٔ بررسی کامل نرسیده است');
    else if(c.status==='connected'&&!exchangeChecksFresh(c))connectionBadge('unknown','Bybit '+environment,'شواهد تازهٔ همهٔ بررسی‌ها موجود نیست');
    else connectionBadge(c.status,'Bybit '+environment,c.reason);
    updated.textContent=c?.reason||'وضعیت اتصال هنوز تأیید نشده است';
  } catch(error) {
    if(statusTransport!=='auth')statusTransport='error';
    connectionBadge('error',statusTransport==='auth'?'ورود لازم است':'وضعیت دریافت نشد',statusTransport==='auth'?error.message:'ارتباط گوشی با سامانه یا پاسخ سامانه ناموفق است؛ وضعیت خود Bybit نامشخص است');
    updated.textContent=error.name==='AbortError'?'دریافت وضعیت بیش از ۱۲ ثانیه طول کشید.':error.message;
  } finally {clearTimeout(deadline);statusPending=false;if(connectionDialog?.open)renderConnectionDetails();}
}

let instrumentsLoading=false,instrumentsLoaded=false;
async function loadInstruments() {
  if(instrumentsLoading||instrumentsLoaded)return;instrumentsLoading=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const response = await fetch('/api/instruments', { cache: 'no-store',signal:controller.signal });
    if (!response.ok) throw new Error();
    const data = await response.json();
    instruments = data.symbols || [];instrumentsLoaded=true;
    symbolCount.textContent = fa.format(instruments.length) + ' نماد';
    const initial = instruments.includes('BTCUSDT') ? 'BTCUSDT' : instruments[0];
    if (initial) selectSymbol(initial, false);
    renderSymbols('');
  } catch {
    symbolCount.textContent = 'خطا در دریافت';
    document.querySelector('#symbolHint').textContent = 'دریافت نمادها از Bybit ناموفق بود؛ برای تلاش دوباره فرم را باز کنید.';
  } finally {clearTimeout(timeout);instrumentsLoading=false;}
}

function renderSymbols(query) {
  const normalized = query.trim().toUpperCase();
  const filtered = instruments.filter(symbol => symbol.startsWith(normalized)).slice(0, 250);
  symbolOptions.innerHTML = filtered.map(symbol => {
    const quote = symbol.endsWith('USDT') ? 'USDT Perpetual' : symbol.endsWith('USDC') ? 'USDC Perpetual' : 'Linear Futures';
    return `<button type="button" class="symbol-option${symbol === symbolValue.value ? ' active' : ''}" role="option" data-symbol="${symbol}"><span><em></em>${quote}</span><b>${symbol}</b></button>`;
  }).join('');
  symbolEmpty.hidden = filtered.length > 0;
  symbolCount.textContent = fa.format(filtered.length) + (normalized ? ' نتیجه' : ' نماد');
}

function openSymbolMenu() {
  symbolMenu.hidden = false;
  symbolSearch.setAttribute('aria-expanded', 'true');
  renderSymbols(symbolSearch.value === symbolValue.value ? '' : symbolSearch.value);
}

function closeSymbolMenu() {
  symbolMenu.hidden = true;
  symbolSearch.setAttribute('aria-expanded', 'false');
  if (!instruments.includes(symbolSearch.value.toUpperCase())) symbolSearch.value = symbolValue.value;
}

function selectSymbol(symbol, close = true) {
  symbolValue.value = symbol;
  symbolSearch.value = symbol;
  symbolPicker.classList.remove('invalid');
  loadMaximumLeverage(symbol);
  if (close) closeSymbolMenu();
}

async function loadMaximumLeverage(symbol) {
  maximumLeverage.textContent = 'حداکثر Leverage مجاز Bybit: در حال دریافت…';
  try {
    const response = await fetch(`/api/instruments/${encodeURIComponent(symbol)}/limits`, { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || !data.maximumLeverage) throw new Error();
    if (symbolValue.value !== symbol) return;
    maximumLeverage.textContent = `حداکثر Leverage مجاز Bybit: ${fa.format(data.maximumLeverage)}×`;
  } catch {
    if (symbolValue.value === symbol)
      maximumLeverage.textContent = 'حداکثر Leverage مجاز Bybit: نامشخص';
  }
}

symbolSearch.addEventListener('focus', openSymbolMenu);
symbolSearch.addEventListener('click', openSymbolMenu);
symbolSearch.addEventListener('input', () => {
  symbolSearch.value = symbolSearch.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  symbolValue.value = '';
  symbolPicker.classList.remove('invalid');
  openSymbolMenu();
  renderSymbols(symbolSearch.value);
});
symbolSearch.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSymbolMenu();
  if (event.key === 'Enter') {
    event.preventDefault();
    const first = symbolOptions.querySelector('.symbol-option');
    if (first) selectSymbol(first.dataset.symbol);
  }
});
symbolOptions.addEventListener('click', event => {
  const option = event.target.closest('.symbol-option');
  if (option) selectSymbol(option.dataset.symbol);
});
document.addEventListener('click', event => { if (!symbolPicker.contains(event.target)) closeSymbolMenu(); });

document.querySelector('#securityButton').addEventListener('click', () => {
  securityMessage.textContent = '';
  securityMessage.className = '';
  securityForm.reset();
  securityDialog.showModal();
});
document.querySelector('#logoutButton').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  try{for(const key of Object.keys(localStorage))if(key.startsWith('phoenix-journal-v1:'))localStorage.removeItem(key);}catch{}
  location.replace('/login');
});
document.querySelector('#closeSecurity').addEventListener('click', () => securityDialog.close());
securityDialog.addEventListener('click', event => { if (event.target === securityDialog) securityDialog.close(); });
securityForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = securityForm.querySelector('.primary');
  const values = Object.fromEntries(new FormData(securityForm));
  securityMessage.className = '';
  if (values.password !== values.confirmPassword) {
    securityMessage.textContent = 'تکرار رمز عبور یکسان نیست.';
    securityMessage.className = 'security-error';
    return;
  }
  button.disabled = true;
  try {
    const response = await fetch('/api/auth/change', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'تغییر اطلاعات ورود ناموفق بود.');
    securityMessage.textContent = 'اطلاعات ورود تغییر کرد؛ صفحه برای ورود مجدد بارگذاری می‌شود.';
    setTimeout(() => location.reload(), 1400);
  } catch (error) {
    securityMessage.textContent = error.message;
    securityMessage.className = 'security-error';
    button.disabled = false;
  }
});

document.querySelector('#usersButton').addEventListener('click', () => {
  userMessage.textContent = '';
  userForm.reset();
  userForm.elements.viewerOnly.checked = true;
  usersDialog.showModal();
  loadUsers();
});
document.querySelector('#closeUsers').addEventListener('click', () => usersDialog.close());
document.querySelector('#refreshUsers').addEventListener('click', loadUsers);
usersDialog.addEventListener('click', event => { if (event.target === usersDialog) usersDialog.close(); });
userForm.addEventListener('submit', async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(userForm));
  values.viewerOnly = userForm.elements.viewerOnly.checked;
  if (values.password !== values.confirmPassword) return userMessage.textContent = 'تکرار رمز عبور یکسان نیست.';
  const button = userForm.querySelector('.primary');
  button.disabled = true;
  try {
    const response = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'ایجاد کاربر ناموفق بود.');
    userMessage.textContent = 'کاربر با موفقیت ایجاد شد.';
    userForm.reset(); userForm.elements.viewerOnly.checked = true; await loadUsers();
  } catch (error) { userMessage.textContent = error.message; }
  finally { button.disabled = false; }
});
async function loadUsers() {
  const response = await fetch('/api/users', { cache: 'no-store' });
  if (!response.ok) return;
  const users = await response.json();
  document.querySelector('#userList').innerHTML = users.length ? users.map(user => `<div class="user-item"><span><b>${escapeHtml(user.username)}</b><small>${user.viewerOnly ? 'فقط مشاهده‌گر' : 'کاربر عادی'}</small></span><button type="button" data-user="${escapeHtml(user.username)}">حذف</button></div>`).join('') : '<div class="empty compact">کاربر دیگری ثبت نشده است.</div>';
}
document.querySelector('#userList').addEventListener('click', async event => {
  const button = event.target.closest('[data-user]');
  if (!button || !confirm(`کاربر ${button.dataset.user} حذف شود؟`)) return;
  await fetch('/api/users/' + encodeURIComponent(button.dataset.user), { method: 'DELETE' });
  loadUsers();
});

document.querySelector('#telegramAccessButton').addEventListener('click', () => {
  telegramAccessMessage.textContent = '';
  telegramAccessMessage.className = '';
  telegramAccessForm.reset();
  telegramAccessDialog.showModal();
  loadTelegramAccess();
});
document.querySelector('#closeTelegramAccess').addEventListener('click', () => telegramAccessDialog.close());
document.querySelector('#refreshTelegramAccess').addEventListener('click', loadTelegramAccess);
telegramAccessDialog.addEventListener('click', event => { if (event.target === telegramAccessDialog) telegramAccessDialog.close(); });
telegramAccessForm.addEventListener('submit', async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(telegramAccessForm));
  values.userId = Number(values.userId);
  const button = telegramAccessForm.querySelector('.primary');
  button.disabled = true;
  telegramAccessMessage.className = '';
  try {
    const response = await fetch('/api/telegram/access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'ثبت دسترسی تلگرام ناموفق بود.');
    telegramAccessMessage.textContent = 'کاربر به فهرست مجاز اضافه شد.';
    telegramAccessForm.reset();
    await loadTelegramAccess();
  } catch (error) {
    telegramAccessMessage.textContent = error.message;
    telegramAccessMessage.className = 'security-error';
  } finally { button.disabled = false; }
});
async function loadTelegramAccess() {
  const response = await fetch('/api/telegram/access', { cache: 'no-store' });
  if (!response.ok) return;
  const users = await response.json();
  document.querySelector('#telegramAccessList').innerHTML = users.length ? users.map(user => `<div class="user-item telegram-user${user.enabled ? '' : ' disabled'}"><span><b>${escapeHtml(user.displayName)}</b><small>${user.username ? '@' + escapeHtml(user.username) + ' · ' : ''}<span dir="ltr">ID ${user.userId}</span> · ${user.enabled ? 'فعال' : 'غیرفعال'}</small></span><div class="user-actions"><button type="button" class="toggle-access" data-toggle-telegram="${user.userId}" data-enabled="${!user.enabled}">${user.enabled ? 'غیرفعال' : 'فعال'}</button><button type="button" data-delete-telegram="${user.userId}">حذف</button></div></div>`).join('') : '<div class="empty compact">هنوز کاربر مجازی ثبت نشده است.</div>';
}
document.querySelector('#telegramAccessList').addEventListener('click', async event => {
  const toggle = event.target.closest('[data-toggle-telegram]');
  if (toggle) {
    await fetch('/api/telegram/access/' + toggle.dataset.toggleTelegram, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: toggle.dataset.enabled === 'true' }) });
    return loadTelegramAccess();
  }
  const remove = event.target.closest('[data-delete-telegram]');
  if (!remove || !confirm('این دسترسی تلگرام حذف شود؟')) return;
  await fetch('/api/telegram/access/' + remove.dataset.deleteTelegram, { method: 'DELETE' });
  loadTelegramAccess();
});

const signalRequests = new Map();
function wantsSignalDetails() {
  return !document.body.classList.contains('organized-shell') || !document.getElementById('signal-pane-active').hidden;
}

function refreshSignals() {
  const detailed = wantsSignalDetails();
  if (detailed) window.PhoenixActiveSignals?.loadRules();
  if (signalRequests.has(detailed)) return signalRequests.get(detailed);
  const request = fetchSignals(detailed).finally(() => signalRequests.delete(detailed));
  signalRequests.set(detailed, request);
  return request;
}

async function fetchSignals(detailed) {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(detailed ? '/api/signals?snapshot=true' : '/api/signals/active-count',
      {cache:'no-store', signal:controller.signal});
    if (!response.ok) throw new Error('Signal request failed');
    const data = await response.json();
    if (!detailed) {
      if (!wantsSignalDetails() && Number.isInteger(data.count)) document.querySelector('#count').textContent = fa.format(data.count);
      return;
    }
    const active = data.filter(s => !isFinished(s));
    document.querySelector('#count').textContent = fa.format(active.length);
    window.phoenixActiveSignals = active;
    window.dispatchEvent(new CustomEvent('phoenix-signals-updated', {detail:active}));
  } catch {
    if (detailed) window.PhoenixActiveSignals?.showLoadError();
  } finally {
    clearTimeout(timeout);
  }
}

function isFinished(signal) {
  return Boolean(signal.completedAtUtc || signal.targetReachedAtUtc || signal.riskFreeClosedAtUtc || signal.stopLossReachedAtUtc || signal.removedAtUtc) ||
    ['Expired', 'Cancelled', 'Rejected', 'Deactivated', 'Error'].includes(signal.status);
}

function resultLabel(signal) {
  if (signal.outcome === 'EntryError') return 'خطای ورود';
  if (signal.expireReason === 'TimeframeBlocked') return 'انقضا هنگام توقف تایم‌فریم';
  if (signal.outcome === 'ManualClosed') return 'بسته‌شده پس از درخواست دستی';
  if (signal.outcome === 'Target') return 'تارگت خورده';
  if (signal.outcome === 'RiskFree') return 'ریسک‌فری';
  if (signal.outcome === 'StopLoss') return 'استاپ خورده';
  if (signal.outcome === 'Expired') return signal.expireReason === 'InitialBoundary' ? 'اکسپایر ـ حالت اول' : 'اکسپایر ـ حالت دوم';
  if (signal.targetReachedAtUtc) return 'تارگت خورده';
  if (signal.riskFreeClosedAtUtc) return 'ریسک‌فری';
  if (signal.stopLossReachedAtUtc) return 'استاپ خورده';
  if (signal.status === 'Expired') return 'اکسپایر شده';
  if (signal.status === 'Cancelled') return 'لغو شده';
  if (signal.status === 'Rejected' || signal.status === 'Deactivated') return 'رد شده';
  if (signal.status === 'Error') return 'ناموفق';
  return statusLabel(signal.status);
}

let historySource='normal',historyItems=[],historyCache={normal:[],manual:[]};
function renderHistory(){
    const items=historyItems;
    const finished = items.filter(item => (historySource==='manual')===(item.signal.origin==='ManualChart') && isFinished({ ...item.signal, removedAtUtc: item.removedAtUtc }));
    document.querySelector('#historyCount').textContent = fa.format(finished.length);
    document.querySelector('#history').innerHTML = finished.length ? finished.map(item => {
      const s = item.signal;
      const ended = s.completedAtUtc || s.targetReachedAtUtc || s.riskFreeClosedAtUtc || s.stopLossReachedAtUtc || s.expiredAtUtc || item.removedAtUtc || item.updatedAtUtc;
      const reason = s.outcome === 'Expired' ? `<em class="expire-reason">${s.expireReason === 'InitialBoundary' ? 'عبور از مرز اولیه سقف/کف' : 'بازگشت به تارگت بعد از فعال‌شدن اکسپایر'}</em>` : '';
      return `<article class="history-item"><div><strong>${escapeHtml(s.symbol)} · ${escapeHtml(s.direction)}</strong><span class="result ${s.outcome === 'Target' || s.outcome === 'RiskFree' ? 'win' : s.outcome === 'StopLoss' ? 'loss' : ''}">${resultLabel(s)}</span></div><small>ENTRY ${fa.format(s.entryPrice)} · TP ${fa.format(s.takeProfit)} · SL ${fa.format(s.stopLoss)} · ${s.leverageSource === 'Manual' ? 'MANUAL LEVERAGE' : s.leverageSource === 'PhoenixFormula' ? 'LEVERAGE' : 'LEGACY BYBIT'} ${s.leverage ? fa.format(s.leverage) + '×' : '—'} · ${fa.format(s.positionSizeUsdt)} USDT</small>${reason}${s.outcome==='EntryError'?'<em>'+escapeHtml(s.error||'ورود انجام نشد')+'</em>':''}<time>${new Date(ended).toLocaleString('fa-IR')}</time></article>`;
    }).join('') : '<div class="empty compact"><span>◇</span><strong>هنوز سیگنال پایان‌یافته‌ای وجود ندارد</strong></div>';
}
document.querySelectorAll('[data-history-source]').forEach(button=>button.addEventListener('click',()=>{historySource=button.dataset.historySource;document.querySelectorAll('[data-history-source]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));historyItems=historyCache[historySource];renderHistory();refreshHistory();}));
const historyPending=new Set();
async function refreshHistory(){if(document.body.classList.contains("organized-shell"))return;const source=historySource;if(historyPending.has(source))return;historyPending.add(source);try{const response=await fetch('/api/history?days=30&limit=1000&source='+source,{cache:'no-store'});if(!response.ok)return;const items=await response.json();if(JSON.stringify(items)===JSON.stringify(historyCache[source]))return;historyCache[source]=items;if(source===historySource){historyItems=historyCache[source];renderHistory();}}catch{/* Keep the last history while reconnecting. */}finally{historyPending.delete(source);}}

function statusLabel(status) {
  if (status === 'Closing') return 'درخواست بستن؛ منتظر تأیید صرافی';
  return ({ RecoveryRequired:'بازیابی‌شده؛ نیازمند تطبیق با صرافی', Pending:'در انتظار ورود', Submitting:'در حال ارسال', Submitted:'سفارش باز', Filled:'پوزیشن فعال', Expired:'اکسپایر شده', Cancelled:'لغوشده', Rejected:'ردشده', Error:'خطا' })[status] || status;
}

function escapeHtml(value) {
  const node = document.createElement('div'); node.textContent = value; return node.innerHTML;
}

async function removeSignal(id) {
  if (!await phoenixConfirm('این سیگنال یا سفارش لغو شود؟')) return;
  message.textContent = 'در حال لغو…';
  try {
    const response = await fetch('/api/signals/' + id, { method:'DELETE' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || (response.status === 401
      ? 'نشست شما منقضی شده است؛ دوباره وارد شوید.' : 'لغو انجام نشد؛ دوباره تلاش کنید.'));
    message.textContent = data.message || 'سیگنال لغو شد.';
    await refreshSignals(); await refreshHistory();
  } catch (error) { message.textContent = error.message; }
}

form.addEventListener('submit', async event => {
  event.preventDefault(); message.textContent = '';
  if (!symbolValue.value || !instruments.includes(symbolValue.value)) {
    symbolPicker.classList.add('invalid'); openSymbolMenu();
    message.textContent = 'لطفاً نماد را از فهرست فعال Bybit Futures انتخاب کنید.'; return;
  }
  const button = form.querySelector('.primary'); button.disabled = true;
  const values = Object.fromEntries(new FormData(form));
  localStorage.setItem('phoenixPanelKey', values.panelKey || '');
  try {
    const response = await fetch('/api/signals', { method:'POST', headers:{'Content-Type':'application/json','X-Phoenix-Key':values.panelKey || ''}, body:JSON.stringify({
      symbol: values.symbol, direction: values.direction, ceiling:Number(values.ceiling), floor:Number(values.floor), positionSizeUsdt:Number(values.positionSizeUsdt)
    })});
    const data = await response.json();
    message.textContent = response.ok ? 'سیگنال با موفقیت در صف سرور ثبت شد.' : (data.error || 'ثبت سیگنال ناموفق بود.');
    if (response.ok) await refreshSignals();
  } catch { message.textContent = 'ارتباط با سرور برقرار نشد.'; }
  finally { button.disabled = false; }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
function loadVisibleForm(){if(!document.body.classList.contains('organized-shell')||!form.closest('[hidden]'))loadInstruments();}
loadSession().catch(()=>{});loadVisibleForm();refreshStatus();refreshSignals();refreshHistory();
setInterval(()=>{expireConnection();if(!document.hidden)refreshStatus();},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){expireConnection();refreshStatus();if(wantsSignalDetails())refreshSignals();}});
setInterval(()=>{if(!document.hidden&&(!document.getElementById('panel-home')?.hidden||!document.getElementById('panel-tracking')?.hidden))refreshSignals();},5000);
setInterval(()=>{if(!document.hidden&&!document.getElementById('panel-home')?.hidden)refreshHistory();},30000);
window.addEventListener('phoenix-tab-changed',e=>{loadVisibleForm();if(e.detail==='home'||e.detail==='tracking'){refreshStatus();refreshSignals();refreshHistory();}});

// Resume the live data feeds without replacing the document or user input.
window.addEventListener('phoenix-native-resume',()=>{refreshStatus();refreshSignals();refreshHistory();});

window.addEventListener('phoenix-signals-invalidated',()=>{refreshSignals();refreshHistory();});
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.type==='phoenix-signals-invalidated'&&[...document.querySelectorAll('iframe')].some(f=>f.contentWindow===e.source)){refreshSignals();refreshHistory();}});
