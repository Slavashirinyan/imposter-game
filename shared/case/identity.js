'use strict';
const Identity=(()=>{
 const sheet=$('#caseSheet'),body=sheet.querySelector('section'),button=$('#caseButton');
 const api=ONLINE_BASE+'/api/v5/', native=window.NativeLAN;
 const labels={creator:'Создатель',dev:'Разработчик',founder:'Первый свидетель',beta:'Бета-тестер'};
 const medals=[['Первое дело','Завершите зачётную партию'],['Идеальное преступление','Победите импостером без голосов против вас'],['Дедукция','5 верных голосов подряд'],['Под прикрытием','10 побед за импостера'],['Ветеран','100 партий'],['Свидетель истории','Привяжите Google в бете'],['Безупречное алиби','Три победы подряд за импостера'],['Свой среди чужих','Сыграйте с 25 разными людьми'],['Международный розыск','Сыграйте на трёх языках словаря'],['Завсегдатай','Играйте семь дней подряд'],['Пережил восстание анонимов','Однажды Бюро забыло, кто вы. К счастью, Google помнил.'],['Последнее слово','Угадайте слово после разоблачения']];
 const titles=['Стажёр','Наблюдатель','Детектив','Старший детектив','Инспектор','Комиссар','Легенда сыска','Шерлок'];
 const level=p=>Math.min(100,1+Math.floor(p.xp/1000));
 const rank=n=>titles[[5,10,15,25,40,60,100,101].findIndex(x=>n<x)];
 const pad=n=>String(n).padStart(6,'0'), date=t=>Number.isFinite(Number(t))?new Date(t).toLocaleDateString(Lang7.current()):'—';
 const percent=(n,d)=>d?Math.round(n*100/d)+'%':'—';
 const errors={session:'Сеанс истёк. Повторите вход.',slow:'Слишком много запросов. Подождите минуту.',nickname:'Имя до 16 букв, цифр, точек, дефисов и пробелов.',handle:'Нужны 4–20 латинских букв, цифр или _. Начните с буквы.',taken:'Этот юзернейм уже занят.',locked:'Эта рамка ещё закрыта.',invalid_code:'Код неверный или истёк. Проверьте номер запроса.',google_config:'Вход Google пока не настроен на сервере.',disabled:'Сервер профилей ещё не настроен.'};
 const device=native?.downloadApk?'Android':'Windows';
 let key='',p=null,tab='file',pending=null,busy=false,message='',lastMatch='',lastSync=0,offline=false,selected=0,frame=0;
 const label=['Следователь','Репортёр','Сыщик','Свидетель','Агент','Криминалист','Информатор','Инкогнито'];
 function portrait(person){
  if(person.picture&&typeof Bureau!=='undefined'){
    const pix=Bureau.picture(person.picture);if(pix)return `<span class="mug f${Number(person.frame)||0}">${pix}</span>`
  }
  const i=Number(person.avatar)||0;
  const hat=['M9 38L21 33L30 9L51 14L71 10L80 32L94 38L70 42H19Z','M14 35Q15 5 50 6Q86 7 83 35L96 42H32Z','M21 39Q21 6 51 4Q79 10 80 38L68 28L22 43Z','M15 46Q6 3 47 7Q95 1 82 64L71 51L63 24L27 43L19 70Z','M12 39L22 30L26 6L75 6L78 30L93 38Z','M21 41Q12 5 46 10Q76 0 80 43L60 26L50 38L42 27Z','M11 37Q1 20 40 9Q86 0 87 31L74 41L25 34Z','M2 42L17 36L26 7L74 12L80 36L96 41Z'][i]||'';
  const shade=['#bd9d71','#98a4a1','#c99276','#d8bc8a','#87927c','#c8bbaa','#b18773','#62534a'][i];
  const glasses=i%3===1?'<path d="M26 44H75L69 56H55L50 48L45 56H30Z"/>':i%3===2?'<g stroke="#211914" fill="none" stroke-width="3"><circle cx="38" cy="49" r="9"/><circle cx="62" cy="49" r="9"/><path d="M47 49H53"/></g>':'<path fill="#a62c1b" d="M9 48L87 38L84 44L92 48L11 57Z"/>';
  return `<span class="mug f${Number(person.frame)}" aria-hidden="true"><svg viewBox="0 0 100 116"><rect width="100" height="116" fill="${shade}"/><path fill="#f4e6c8" opacity=".42" d="M0 8L100 0V17L0 55Z"/><g fill="#211d19"><path d="M0 116L3 98L36 76H65L98 96L100 116Z"/><path fill="#eadcc2" d="M30 79L51 88L70 79L55 116H43Z"/><path d="M42 90L50 83L59 90L54 97L59 116H41L47 97Z"/><path fill="#ab947c" d="M23 34L28 65L45 82H56L72 64L77 34Z"/><path fill="#433a32" d="M22 33L50 50L47 62L56 66L47 82L61 79L75 60L81 30Z"/><path d="${hat}"/>${glasses}${i===7?'<path fill="#991c13" d="M20 28L58 18L81 25L74 64L52 82L25 65Z"/><text x="38" y="64" fill="white" font-size="48" font-weight="bold">?</text>':''}</g></svg></span>`;
 }
 const action=(id,t,cls='alt')=>`<button class="${cls}" data-do="${id}">${t}</button>`;
 function compact(){
  button.innerHTML=p?portrait(p)+`<span><span translate="no">${esc(p.nickname)}</span><small>Ур. ${level(p)}</small></span>`:'<span>Досье<small>Войти</small></span>';
 }
 function save(token){
  key=token;
  try{if(native?.writeIdentity?.(key)!==true&&key)toast('Сеанс сохранён только до закрытия игры')}catch{toast('Не удалось сохранить вход на устройстве')}
 }
 function clear(){
  save('');p=pending=null;queueMicrotask(()=>Bureau.scene());tab='file';offline=false;lastSync=0;compact();
  try{localStorage.removeItem('case.profile5')}catch{}
 }
 function update(profile){
  p=profile;
  if(p.justRestored)queueMicrotask(()=>{if(!V)modal(`<div class="restore7"><div class="emboss">IDENTITY RESTORED</div><h2>Личность установлена</h2><p>Пережил восстание анонимов</p><strong>+500 XP</strong><p>Однажды Бюро забыло, кто вы. К счастью, Google помнил.</p><button onclick="closeOv()">В дело</button></div>`);else toast('Личность установлена · +500 XP')});
  offline=false;lastSync=Date.now();
  const {devices,history,sid,justRestored,...summary}=p;
  try{localStorage.setItem('case.profile5',JSON.stringify(summary))}catch{}
  const name=$('#name');
  if(name&&document.activeElement!==name&&(!name.value||name.value===myName)){
    myName=p.nickname;name.value=myName;saveCase('name',myName);
  }
  compact();queueMicrotask(()=>Bureau.scene());
 }
 async function call(route,data={}){
  const session=key,abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
  try{
   const r=await fetch(api+route,{method:'POST',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session}:{})},signal:abort.signal,body:JSON.stringify({...data,device,v7:true,lang:Lang7.current()})});
   const value=await r.json();
   if(session!==key)return {};
   if(r.status===401 && session && value?.error==='session')clear();
   if(!r.ok)throw Error(errors[value.error]||'Сервис профилей недоступен.');
   if(value.out)clear();
   if(value.token)save(value.token);
   if(value.profile)update(value.profile);
   return value;
  }finally{clearTimeout(timer)}
 }
 function peek(id){
  if(!online||V?.phase!=='lobby')return;
  const user=V.players.find(x=>x.id===id),card=user?.card;
  if(!card)return;
  modal(`<div class="passport peekFile5"><small>ДЕЛО № ${pad(Number(card.id))}</small><p>${portrait(card)}</p><h2>${esc(user.name)}</h2>
   ${card.handle?'@'+esc(card.handle):''}${card.team?'<p>'+esc(Bunkro.jobs[card.team])+' · '+esc(card.signature||'')+'</p>':''}${Bureau.extras(card)}<p>${rank(card.level)} · Ур. ${Number(card.level)}</p>
   <div class="emboss">${esc(card.seal||Bunkro.labels[card.style]||labels[card.badge]||'Досье')}</div></div><button onclick="closeOv()">Закрыть</button>`);
 }
 function dossier(){
  const n=level(p),badge=labels[p.badge]||(p.serial?(p.serial<=100?'Первый свидетель':'Бета-тестер'):'Гостевой профиль');
  return `<div class="passport">${portrait(p)}<div><small>№ ${pad(p.id)} · ${date(p.created)}</small><h2 translate="no">${esc(p.nickname)}</h2>${p.handle?'@'+esc(p.handle):p.linked?'Google':'Гость'}<div class="emboss">${esc(p.title||badge)}</div></div></div>
  <div class="grade">${rank(n)} · Ур. ${n}<progress max="1000" value="${n===100?1000:p.xp%1000}"></progress><small>${n===100?'Высший уровень':p.xp%1000+' / 1000 XP'} · Всего ${p.xp} XP</small></div>
  ${p.linked&&p.showcase?.length?Bureau.extras({...p,title:'',created:null,games:null}):''}
  <div class="dir7">${[['edit','Оформление','Имя, фото и рамка'],...(p.linked?[['more','Витрина','Титул и три награды']]:[]),['medals','Достижения','Прогресс и условия'],['history','Статистика','Рекорды и матчи'],['devices','Аккаунт','Сеансы и вход'],...(p.linked?[['privacy','Приватность','Видимость и заявки']]:[])].map(([id,t,x])=>action(id,t+'<small>'+x+'</small>')).join('')}</div>
  ${p.linked?action('archive','Архив · Telegram, коды и особые рамки'):action('start','Привязать Google','')}`;
 }
 function statistics(){
  const data=[['Матчей',p.games],['Побед',p.wins],['Поражений',p.games-p.wins-p.draws],['Точность',percent(p.correct,p.votes)],['Импостер',percent(p.impWins,p.impGames)],['Угадано',p.guessed],['Серия / рекорд',p.streak+' / '+p.best],['Уникальные игроки',p.met||0],['Минут',Math.floor(p.duration/60000)]];
  return '<div class="stats">'+data.map(([k,v])=>`<div><b>${esc(v)}</b><small>${k}</small></div>`).join('')+'</div><h3>Активность с Beta 7</h3>'+(p.periods||[]).map((x,i)=>`<p>${i?'30 дней':'7 дней'} · ${x.wins} / ${x.games} · +${x.xp} XP</p>`).join('')+'<p class="mut">Победы / матчи · только зачётные игры онлайн</p>'
 }
 let draftPhoto='',uploading=false;
 function preview(){
  const el=$('#preview7');if(el)el.innerHTML=portrait({avatar:selected,frame,picture:draftPhoto})+'<div><b translate="no">'+esc($('#nick5').value||p.nickname)+'</b><p>'+esc(p.title||rank(level(p)))+'</p></div>'
 }
 function editor(){
  return `${action('file','← Досье','link')}<div id="preview7" class="passport">${portrait(p)}<div><b translate="no">${esc(p.nickname)}</b><p>${esc(p.title||rank(level(p)))}</p></div></div><label>Имя<input id="nick5"  maxlength="16" value="${esc(p.nickname)}"></label>
  ${p.linked?`<label>Юзернейм<input id="tag5" maxlength="20" placeholder="username" value="${esc(p.handle||'')}"></label>`:''}
  <h3>Портрет</h3>${p.linked?`<label>Загрузить фото<input id="upload7" type="file" accept="image/jpeg,image/png,image/webp"></label><p class="mut">Миниатюра 32 × 32. Выберите портрет ниже, чтобы убрать фото.</p><label class="settingRow">Показывать фото всем в лобби<input id="share7" type="checkbox" ${p.share?'checked':''}></label>`:''}<div class="faces">${label.map((name,i)=>`<button title="${name}" aria-label="${name}" aria-pressed="${!draftPhoto&&selected===i}" data-face="${i}">${portrait({avatar:i,frame})}</button>`).join('')}</div>
  <label>Рамка<select id="border5">${['Бумага','Киноварь','Серебро · ур. 2','Золото · ур. 5','Лавры · 10 побед','Архив · 100 игр'].map((x,i)=>`<option value="${i}" ${frame===i?'selected':''} ${(i===4?p.wins<10:i===5?p.games<100:p.xp<[0,0,1000,4000][i])?'disabled':''}>${x}</option>`).join('')}</select></label>
  <p class="mut">В карточке видны номер, юзернейм, портрет, печать и уровень. История остаётся личной. Видимость побед настраивается отдельно.</p>
  <label class="settingRow">Показывать карточку в лобби<input type="checkbox" id="show5" ${p.visible?'checked':''}></label>
  ${action('save','Сохранить','')}${action('file','Назад')}`;
 }
 function content(){
  if(tab==='code'&&pending?.conflict)return `<h2>Уже есть досье</h2><p>Этот аккаунт Google уже связан с другим досье. Если продолжить, гостевое досье и его прогресс будут удалены. Объединить опыт нельзя.</p>${action('replace','Удалить гостя и войти')}${action('cancel','Оставить гостевое досье')}`;
  if(tab==='code'&&pending)return `<h2>Вход через Google</h2><p>Выберите аккаунт в браузере. Игра откроется автоматически. Если браузер попросит разрешение, нажмите «Открыть».</p>${action('cancel','Отменить вход')}`;
  if(!p&&key)return '<h2>Личное дело</h2><p>Сеанс сохранён. Подключаемся к Бюро…</p>'+action('retry','Повторить')+action('close','Играть без профиля');
  if(!p)return `<h2>Личное дело</h2><p>Войдите через Google для переноса досье между устройствами или заведите гостевое досье на этом устройстве.</p>
  <p class="mut">Гостевой вход действует 180 дней. Привяжите Google до истечения срока или переустановки игры, чтобы сохранить прогресс.</p>
  <p class="mut">На сервере хранятся профиль, статистика и 20 последних результатов. Для обычной игры учётная запись не требуется.</p>
  ${action('start','Войти через Google','')}${action('guest','Создать гостевое досье')}${action('close','Играть без профиля')}`;
  if(tab==='edit')return editor();
  if(tab==='delete')return `<h2>Удалить досье?</h2><p>Профиль, вся статистика и сеансы на всех устройствах будут удалены без возможности восстановления. Введите УДАЛИТЬ.</p><input id="confirm5" autocomplete="off">${action('erase','Удалить навсегда','')}${action('file','Отмена')}`;
  const nav=action('file','← Досье','link');
  if(tab==='history')return nav+statistics()+'<h3>Последние 20 партий</h3>'+((p.history||[]).map(m=>`<p class="record5">${date(m.at)} · ${m.role==='all'?'Все импостеры':(({imp:'Импостер',jester:'Шут',twin:'Двойник'})[m.role]||'Мирный')+(m.won?' · Победа':' · Поражение')} <b>+${m.xp} XP</b></p>`).join('')||'<p>Нет доступных записей.</p>');
  if(tab==='medals')return nav+'<p class="record5">'+([0,1,2,3,4,5].every(i=>readCase('lesson'+i,''))?'★':'○')+' Первое расследование · обучение на этом устройстве</p>'+medals.map(([t,x],i)=>`<p class="record5"><b>${p.achievements.includes(i)?'★':'○'} ${t}</b><br><small>${x}</small>${[p.games,p.clean,p.bestDetective,p.impWins,p.games,p.serial,p.stats?.best,p.met,p.stats?.langs?.toString(2).split('1').length-1,p.stats?.record,p.event7,p.guessed][i]>=0?'<progress max="'+[1,1,5,10,100,1,3,25,3,7,1,1][i]+'" value="'+Number([p.games,p.clean,p.bestDetective,p.impWins,p.games,p.serial,p.stats?.best,p.met,p.stats?.langs?.toString(2).split('1').length-1,p.stats?.record,p.event7,p.guessed][i]||0)+'"></progress>':''}</p>`).join('');
  if(tab==='devices')return nav+(p.linked?action('archive','Telegram и архив'):'')+'<h3>Активные сеансы</h3>'+ (p.devices||[]).map(d=>`<div class="record5">${esc(d.device)} · ${date(d.started)}${d.sid===p.sid?' · Здесь':action('revoke-'+d.sid,'Завершить')}</div>`).join('')+
   (p.linked?action('logout','Выйти на этом устройстве'):`<p>Гостевой доступ до ${date(p.expires)}. Для переноса досье привяжите Google.</p>`+action('start','Привязать Google'))+action('delete','Удалить досье');
  return dossier();
 }
 function draw(){
  compact();
  if(sheet.hidden)return;
  body.innerHTML=`<div class="ch"><b>ЛИЧНОЕ ДЕЛО</b>${action('close','×')}</div><div role="status" class="note5">${esc(message||(offline?'Офлайн · сохранённая копия':''))}</div>${content()}`;
  body.scrollTop=0;
 }
 const saved='case.login.once';
 function cancel(){
  pending=null;tab='file';
  try{localStorage.removeItem(saved)}catch{}
  native?.oauth?.('cancel','');
 }
 function close(){if(pending&&!busy)cancel();hideAnimated(sheet)}
 let receiving=false;
 async function receive(){
  if(!native?.oauth||receiving)return;
  if(busy){setTimeout(receive,250);return}
  receiving=true;
  try{
   const result=await native.oauth('take','');
   if(!result||!pending||pending.conflict||V||busy)return;
   const [state,code]=result.split('/');
   if(state!==pending.state||!/^[a-f0-9]{64}$/.test(code))return;
   busy=true;message='Открываем досье…';draw();
   try{
    const reply=await call('finish',{state,code,verifier:pending.verifier});
    if(reply.conflict){pending={...pending,code,conflict:true};tab='code'}
    else cancel();
    message='';
   }catch(e){cancel();message='Не удалось завершить вход. Начните заново из игры.'}
   finally{busy=false;draw()}
  }finally{receiving=false}
 }

 function open(){
  if(V||online)return;
  message='';tab=pending?'code':'file';
  showAnimated(sheet);draw();
  if(key&&!pending&&Date.now()-lastSync>30000)sync();
 }
 async function sync(match){
  if(!key||busy)return;
  message="";
  const oldLevel=p?level(p):1;const before=p?.achievements||[];
  busy=true;
  try{
   await call('me');
   if(match&&p){
    const award=p.history.find(m=>m.match===match);
    if(award){
     const found=p.achievements.filter(i=>!before.includes(i)).map(i=>medals[i][0]);
     toast((level(p)>oldLevel?'Новый уровень '+level(p)+' · ':'')+'+'+award.xp+' XP'+(found.length?' · '+found.join(', '):''));
    }
   }
  }catch(e){offline=!!key;message=offline?'Нет связи · сохранённая копия':e.message}
  finally{busy=false;if(!sheet.hidden&&!['edit','delete','preferences'].includes(tab))draw();showAward()}
 }
 function showAward(){
  const el=$('#award5');
  if(!el||!online||!p)return;
  if(offline){el.textContent='Нет связи с досье';return}
  const m=p.history?.find(x=>x.match===V.match);
  el.textContent=m?'+'+m.xp+' XP · Уровень '+level(p):V.scoreFailed?'Не удалось записать результат':V.match&&V.match===lastMatch&&!busy?'Раунд вне зачёта':'Сверяем результат…';
 }
 function scene(){
  if(V?.phase!=='lobby'&&$('#ov .peekFile5'))closeOv();
  button.hidden=!!V;
  if(V&&!sheet.hidden)close();
  if(online&&V?.phase==='end'&&V.match&&key){
   if(lastMatch!==V.match&&!busy){lastMatch=V.match;sync(lastMatch)}
   showAward();
  }
 }
 body.oninput=e=>{if(e.target.id==='nick5')preview()};
 body.onchange=async e=>{
  if(e.target.id==='upload7'){
    if(!e.target.files[0]||uploading)return;
    uploading=true;const file=e.target;
    try{const data=await Bureau.crop(file.files[0]);if(!file.isConnected)return;
    draftPhoto=data;body.querySelectorAll('[data-face]').forEach(x=>x.setAttribute('aria-pressed','false'));preview()}
    catch{toast('Выберите JPG, PNG или WebP до 5 МБ')}finally{uploading=false}return
  }
  if(e.target.id==='border5'){frame=Number(e.target.value);preview();body.querySelectorAll('.mug').forEach(x=>x.className='mug f'+frame)}
 };
 body.onclick=async e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  const id=btn.dataset.do;
  if(id==='retry')return sync();
  if(id==='archive'){close();Bunkro.open();return}
  if(id==='privacy'){close();Bureau.profile('privacy');return}
  if(id==='more'){close();Bureau.profile();return}
  if(id==='close')return busy&&pending?undefined:close();
  if(busy||uploading)return;
  if(btn.dataset.face!==undefined){
   if(uploading)return;draftPhoto='';selected=Number(btn.dataset.face);preview();
   body.querySelectorAll('[data-face]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));
   return;
  }
  message='';
  if(['file','edit','history','medals','devices','delete','cancel'].includes(id)){
   if(id==='edit'){draftPhoto=p.picture||'';selected=p.avatar;frame=p.frame}
   if(id==='cancel'){cancel()}else tab=id;
   draw();return;
  }
  busy=true;btn.disabled=true;body.querySelector('.note5').textContent='Подождите…';
  try{
   if(id==='guest')await call('guest',{name:$('#name').value.trim()||'Гость'});
   if(id==='start'){
    const back=await native.oauth('begin','');
    if(!back)throw Error('Не удалось подготовить возврат в игру.');
    const info=await call('start',{back});
    if(info.back!==back)throw Error('Сначала обновите сервер входа.');
    pending={...info,until:Date.now()+780000};tab='code';
    if(device==='Android')localStorage.setItem(saved,JSON.stringify(pending));
    draw();
    if(!await native.oauth('open',pending.state))throw Error('Не удалось открыть браузер.');
   }
   if(id==='replace'){
    const {state,verifier,code}=pending;
    await call('finish',{state,verifier,code,replace:true});
    cancel();
   }
   if(id==='save'){
    await call('edit',{name:$('#nick5').value,handle:$('#tag5')?.value,avatar:selected,picture:p.linked?draftPhoto:undefined,share:!!$('#share7')?.checked,frame,visible:$('#show5').checked});
    tab='file';toast('Досье обновлено');
   }
   if(id==='logout'||id.startsWith('revoke-'))await call('revoke',{sid:id==='logout'?p.sid:id.slice(7)});
   if(id==='erase'){
    if($('#confirm5').value!=='УДАЛИТЬ')throw Error('Введите УДАЛИТЬ');
    await call('delete',{confirm:'УДАЛИТЬ'});
    myName='';saveCase('name','');if($('#name'))$('#name').value='';
   }
   draw();
  }catch(err){
   if(id==='start'||id==='replace'){cancel();draw()}
   message=err instanceof TypeError||err.name==='AbortError'?'Не удалось связаться с сервером':err.message;
   if(!key&&tab!=='code')draw();
   body.querySelector('.note5').textContent=message;
   body.scrollTop=0;
  }finally{busy=false;btn.disabled=false}
 };
 function boot(){
  let attempts=0;
  function restore(){
  if(key||pending||busy)return;
  try{
   const stored=native?.readIdentity?.();
   if(/^[a-f0-9]{64}$/.test(stored)){
    key=stored;
    p=JSON.parse(localStorage.getItem('case.profile5')||'null');
    offline=true;
   }
  }catch{}
  if(!key&&native&&++attempts<4)setTimeout(restore,900*attempts);
  if(key&&attempts){compact();sync()}
  }
  restore();
  const reconnect=()=>{if(!document.hidden&&key&&!pending&&!busy&&(offline||Date.now()-lastSync>120000))sync()};
  window.addEventListener('online',reconnect);
  window.addEventListener('focus',reconnect);
  document.addEventListener('visibilitychange',reconnect);
  native?.onOAuth?.(receive);
  window.addEventListener('oauth-ready',receive);
  window.addEventListener('focus',receive);
  if(device==='Android')try{
   const old=JSON.parse(localStorage.getItem(saved));
   if(old?.until>Date.now()&&/^[a-f0-9]{64}$/.test(old.state)&&/^[a-f0-9]{64}$/.test(old.verifier)){
    pending=old;open()
   }else localStorage.removeItem(saved)
  }catch{}
  compact();receive();if(key&&!pending)sync();
 }
 return {medals,refresh:()=>call('me'),profile:()=>p,boot,open,close,portrait,scene,peek,token:()=>key||undefined};
})();
