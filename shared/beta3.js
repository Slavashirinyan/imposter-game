// The main script provides $, window.NativeLAN, ONLINE_BASE, and the game state.
(() => {
  'use strict';
  const native=window.NativeLAN;
  const update=$('#updateSheet'), login=$('#loginSheet'), note=$('#checkNote');
  const install=$('#installUpdate'), later=$('#skipUpdate'), meter=$('#updateMeter');
  const inRoom=()=>!!(V || G || online || host || !ov.hidden);
  let checking=false, installing=false, offer=null;
  const messages={
    setup:'После проверки файла игра закроется и откроется установщик Windows.',
    portable:'Выбери новое имя файла. Запустится новая Portable-версия, старая копия останется на диске.',
    android:'После проверки файла подтверди установку в Android. Система может запросить разрешение на установку из этого источника.'
  };
  function checkFailure(error) {
    const reason=String(error?.message || '');
    const messages=[
      ['RATE_LIMIT','GitHub временно ограничил запросы. Повтори позже.'],
      ['TIMEOUT','GitHub не ответил вовремя. Повтори проверку.'],
      ['TLS','Не удалось проверить защищённое соединение с GitHub (TLS).'],
      ['DNS','Не удалось найти api.github.com (DNS).'],
      ['NETWORK','Нет соединения с api.github.com. Проверь сеть.'],
      ['BAD_RESPONSE','GitHub вернул некорректный список релизов.'],
      ['Missing verified asset','В релизе нет подходящего файла с проверяемой суммой SHA-256.'],
      ['Invalid release data','Не удалось распознать установленную версию.'],
      ['Unavailable','Проверка недоступна в этом окне (IPC). Перезапусти игру.']
    ];
    const http=reason.match(/HTTP_(\d{3})/);
    const label=http?'GitHub вернул HTTP '+http[1]+'.':
      messages.find(([code])=>reason.includes(code))?.[1] || 'Ошибка проверки в приложении (UPDATE_CHECK).';
    const link=document.createElement('a');
    link.href='https://github.com/Slavashirinyan/imposter-game/releases';
    link.textContent='Открыть релизы';
    note.textContent=label+' ';
    note.appendChild(link);
    if(native?.downloadApk)fetch(ONLINE_BASE+'/api/dev/config',{signal:AbortSignal.timeout(4500)}).then(r=>r.json()).then(b=>{
      if(!/^[a-z0-9_]{5,32}$/i.test(b.username)||!link.isConnected)return;
      let tg=document.createElement('a');tg.href='https://t.me/'+b.username+'?start=download';tg.textContent='Скачать через Telegram';note.append(' · ',tg)
    }).catch(()=>{})
  }
  async function check(manual) {
    if(checking || installing) return;
    if(inRoom()) {note.textContent='Обновление доступно в главном меню.';return}
    if(!native?.downloadApk && !native?.checkUpdates) {
      note.textContent='Для обновления открой установленную игру.';
      return;
    }
    checking=$('#checkUpdate').disabled=true;
    note.textContent='Проверяем GitHub Releases…';
    try {
      const current=native.version();
      if(native.downloadApk && current.endsWith('-debug')) {
        offer=null;
        note.textContent='Тестовая сборка. Установите Bunkro-Android.apk из GitHub Releases отдельно для автообновлений.';
        return;
      }
      offer=native.checkUpdates ? await native.checkUpdates() : await ImposterReleases.check(current,'android',undefined,undefined,fetch);
      if(!offer) {note.textContent='Установлена актуальная версия v'+current;return}
      note.textContent='Доступна версия v'+offer.version;
      if(inRoom() || !login.hidden || !$('#dev').hidden || !$('#errorSheet').hidden ||
          (!manual && (!$('#settingsSheet').hidden || document.hidden))) return;
      $('#updateSummary').textContent='v'+current+' → v'+offer.version+' · '+(offer.size/1048576).toFixed(1)+' МБ';
      $('#updateNote').textContent=messages[offer.platform];
      meter.hidden=true;
      install.textContent='Скачать и обновить';
      install.disabled=later.disabled=false;
      showAnimated(update);
      later.focus();
    } catch(error) {
      offer=null;
      checkFailure(error);
    } finally {checking=$('#checkUpdate').disabled=false}
  }
  $('#checkUpdate').onclick=()=>check(true);
  later.onclick=()=>{if(!installing) hideAnimated(update)};
  function event(state,percent) {
    if(!installing) return;
    const status=$('#updateNote');
    if(state==='progress') {
      meter.value=percent;
      status.textContent=percent===100?'Проверяем файл…':'Загрузка · '+percent+'%';
      return;
    }
    if(state==='permission') {
      status.textContent='Разреши установку для игры и вернись сюда.';
      return;
    }
    installing=install.disabled=later.disabled=false;
    meter.hidden=true;
    if(state==='opened') {hideAnimated(update);return}
    const errors6={exists:'Файл уже существует. Выберите другое имя.',disk:'Недостаточно места на диске.',blocked:'Система запретила сохранение. Выберите доступную папку.',signature:'Подпись APK отличается. Проверьте, не установлена ли тестовая сборка.',build:'Номер сборки не выше установленного.',network:'Не удалось загрузить файл. Проверьте соединение и свободное место.',digest:'Контрольная сумма не совпала. Загрузите APK заново.',package:'Не удалось проверить пакет или его версию.',installer:'Android не открыл установщик.'};
    if(errors6[state]){status.textContent=errors6[state];return}
    status.textContent=state==='denied'?'Android не разрешил установку.':
      state==='cancel'?'Сохранение отменено.': 'Не удалось скачать, проверить или открыть файл. Проверь подключение и свободное место.'+
      (offer.platform==='portable'?' Выбери свободное имя файла.':'');
    install.textContent='Повторить';
  }
  window.updateEvent=event;
  native?.updateProgress?.(p=>event('progress',p));
  install.onclick=async()=>{
    if(!offer || installing || inRoom()) return;
    installing=install.disabled=later.disabled=true;
    meter.hidden=false;
    event('progress',0);
    try {
      if(offer.platform==='android') native.downloadApk(offer.version,offer.hash,offer.size,offer.url.endsWith('/Bunkro-Android.apk'));
      else event(await native.installUpdate(offer.version));
    } catch {event('error')}
  };
  if(native) {
    const startup=()=>{
      if(document.hidden) {
        document.addEventListener('visibilitychange',startup,{once:true});
      } else if(!navigator.onLine) {
        window.addEventListener('online',startup,{once:true});
      } else check(false);
    };
    setTimeout(startup,1200);
  }

  // Neither OTP nor bearer token enters local storage, logs or room messages.
  let token='', nonce='', expires=0, expiryTimer, poll, validating=false;
  const code=$('#loginCode'), hint=$('#loginStatus'), entry=$('#loginDev');
  async function api(path,data,bearer='') {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const headers={};
      if(data) headers['Content-Type']='application/json';
      if(bearer) headers.Authorization='Bearer '+bearer;
      const r=await fetch(ONLINE_BASE+path,{method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,
        redirect:'error',credentials:'omit',cache:'no-store',headers,signal:controller.signal});
      return {status:r.status,body:await r.json()};
    } finally {clearTimeout(timer)}
  }
  function end(message) {
    token='';
    devOn=false;
    devPeer={};
    devOut='';
    clearTimeout(expiryTimer);
    clearInterval(poll);
    devClose();
    $('#devbtn').hidden=true;
    entry.textContent='Войти через Telegram';
    if(message) toast(message);
  }
  async function validate(open=false) {
    if(!token || validating) return;
    if(Date.now()>=expires) return end('Сеанс завершён');
    const saved=token;
    validating=true;
    try {
      const {status,body}=await api('/api/dev/session',{},saved);
      if(saved!==token) return;
      if(status!==200 || !body.ok) return end('Сеанс разработчика завершён');
      if(open) devOpen('menu');
    } catch { if(saved===token) end('Проверить доступ не удалось') }
    finally {validating=false}
  }
  $('#devbtn').onclick=()=>validate(true);
  window.addEventListener('focus',()=>{if(token) validate()});
  const cancel=()=>{
    nonce='';
    code.value='';
    $('#loginLink').removeAttribute('href');
    hideAnimated(login);
  };
  $('#cancelLogin').onclick=cancel;
  entry.onclick=async()=>{
    if(token) {closeSettings();return validate(true)}
    entry.disabled=true;
    const label=$('#loginNote');
    label.textContent='Подключаемся к серверу…';
    try {
      const {body,status}=await api('/api/dev/config');
      if(status!==200 || !/^[a-zA-Z0-9_]{5,32}$/.test(body.username)) {
        label.textContent='Бот разработчика пока не настроен на сервере.';
        return;
      }
      label.textContent='';
      if($('#settingsSheet').hidden || $('#settingsSheet').classList.contains('closing')) return;
      nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
      $('#loginTag').textContent=nonce.slice(-6).toUpperCase();
      $('#loginLink').href='https://t.me/'+body.username+'?start='+nonce;
      hint.textContent='Только для владельца бота. Код действует 2 минуты. Доступно 3 попытки.';
      code.value='';
      $('#cancelLogin').disabled=$('#verifyBtn').disabled=false;
      showAnimated(login);
      $('#loginLink').focus();
    } catch {label.textContent='Нет связи с сервером.'}
    finally {entry.disabled=false}
  };
  $('#verifyLogin').onsubmit=async e=>{
    e.preventDefault();
    if(!nonce || !/^\d{6}$/.test(code.value) || $('#verifyBtn').disabled) return;
    $('#cancelLogin').disabled=$('#verifyBtn').disabled=true;
    const payload={nonce,code:code.value};
    code.value='';
    hint.textContent='Проверяем код…';
    try {
      const {body,status}=await api('/api/dev/verify',payload);
      if(status!==200 || !/^dev_[a-f0-9]{64}$/.test(body.token)) {
        hint.textContent=status===429?'Слишком много попыток. Подожди минуту.':
          body.remaining?'Код не подошёл. Осталось попыток — '+body.remaining:
          'Код истёк или не подходит. Снова открой Telegram по кнопке выше.';
        code.focus();
        return;
      }
      token=body.token;
      devOn=true;
      expires=Date.now()+900000;
      expiryTimer=setTimeout(()=>end('Сеанс разработчика завершён'),900000);
      poll=setInterval(()=>{if(!document.hidden) validate()},30000);
      $('#devbtn').hidden=false;
      entry.textContent='Открыть панель разработчика';
      cancel();
      closeSettings();
      devOpen('menu');
    } catch {hint.textContent='Нет связи с сервером. Попробуй снова.'}
    finally {$('#cancelLogin').disabled=$('#verifyBtn').disabled=false}
  };
  $('#dev').addEventListener('click',async e=>{
    if(!token) return;
    const saved=token;
    if(e.target.id==='logoutDev') {
      end();
      try {
        const {status}=await api('/api/dev/logout',{},saved);
        if(status!==200 && status!==403) throw Error();
        toast('Выход выполнен');
      } catch {toast('Локальный выход выполнен. Для отзыва на сервере отправь боту /revoke.')}
    } else if(e.target.id==='diagBtn') {
      const room=$('#diagRoom').value.trim(), result=$('#diagResult');
      if(!/^[1-9]\d{3}$/.test(room)) {result.textContent='Введи код комнаты из 4 цифр.';return}
      result.textContent='Запрашиваем сводку…';
      try {
        const {status,body}=await api('/api/rooms/'+room+'/diagnostics',null,saved);
        if(token!==saved) return;
        if(status===403) return end('Доступ отозван');
        result.textContent=status===200?'Фаза — '+body.phase+' · онлайн '+body.players+' из '+body.capacity:
          status===404?'Комната не найдена.':'Попробуй позже.';
      } catch {result.textContent='Нет связи с сервером.'}
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape') return;
    if(!login.hidden) {e.stopImmediatePropagation();if(!$('#cancelLogin').disabled) cancel()}
    else if(!update.hidden) {e.stopImmediatePropagation();later.click()}
  },true);
})();

function offerLocalLogs(link) {
  if(online || host!==link || !V || link.askedLogs) return;
  link.askedLogs=true;
  if(confirm('Хост LAN просит отправить до 600 последних записей журнала за 30 минут. В нём могут быть сообщения об ошибках и имена игроков. Разрешить один раз?'))
    link.send({t:'logs',e:devLog.filter(l=>l.t>=Date.now()-DEV_KEEP).slice(-600)});
}
