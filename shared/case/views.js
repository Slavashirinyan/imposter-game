// Beta v4 · All game actions still go through the original LAN/online transport.
'use strict';
let netMode = 'online';
function changeMode(next) {
  if (V || netMode === next) return;
  netMode=next;
  saveCase('mode',next);
  const template=document.createElement('template');
  lastHtml=menu();
  template.innerHTML=lastHtml;
  for(const b of document.querySelectorAll('[data-mode]')){
    b.setAttribute('aria-pressed',String(b.dataset.mode===next));
  }
  for(const sel of ['.create','.enter','.extra']){
    const fresh=template.content.querySelector(sel);
    document.querySelector(sel).replaceWith(fresh);
    if(sel==='.enter'&&!motionOff())fresh.animate([
      {opacity:.35,transform:'translateX('+(next==='lan'?8:-8)+'px)'},{opacity:1,transform:'none'}
    ],{duration:160,easing:'ease-out'});
  }
  document.querySelector('[data-mode="'+next+'"]').focus({preventScroll:true});
}
function menu() {
  const lan=netMode==='lan';
  return `<div class="desk">
    <div class="poster">
      <h1 class="title" aria-label="Bunkro"><span>BUNKRO</span></h1>
      <button type="button" id="evidence" aria-label="Осмотреть фотографии" onclick="inspectDetective(this)">
        <img src="case/suspects.png" width="1610" height="977" draggable="false" alt="">
      </button>
    </div>
    <section class="choices">
      <div class="fileTag">Дело № 007 <i></i> Отдел расследований</div>
      <div class="modes" role="group" aria-label="Как играть">
        <button data-mode="online" aria-pressed="${!lan}" onclick="changeMode('online')">Онлайн</button>
        <button data-mode="lan" aria-pressed="${lan}" onclick="changeMode('lan')">Локально</button>
      </div>
      <label class="identity"><span>Имя</span><input id="name" maxlength="16" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Ваше имя" onkeydown="if(event.key==='Enter')this.blur()"></label>
      ${btn('Создать игру',lan?'createLan()':'createOnline()','stamp create')}
      ${btn(lan?'Найти игру':'Войти по коду',lan?'joinLan()':'joinOnline()','alt enter')}
      <div class="extra">${lan?btn('Ввести IP','joinManual()','link'):''}${btn('Как играть?','showGuide()','link')}</div>
    </section>
  </div>`;
}
function showGuide() {
  modal(`<div data-dismissible class="guide"><h2>Как играть</h2>
    ${btn('Особые роли','Game7.guide()','alt')}<ol><li><b>Соберите от 3 до 12 игроков.</b> В онлайне ведущий сообщает код комнаты. В локальной сети найдите игру через общий Wi-Fi и покажите свой код ведущему.</li>
    <li><b>Откройте карточку втайне.</b> Мирные видят одно слово. Импостер пытается понять его по чужим ассоциациям. Нажмите ещё раз, чтобы спрятать роль.</li>
    <li><b>Дайте ассоциацию.</b> Скажите её вслух или напишите в свой ход. Не называйте само слово.</li>
    <li><b>Выберите подозреваемого.</b> Ведущий открывает голосование. Если поймали импостера, у него есть шанс угадать слово и выиграть.</li></ol>
    ${btn('Понятно','closeOv()')}</div>`);
}
function confirmExit() {
  hideSecret();
  modal(`<div data-dismissible><h2>Выйти из комнаты?</h2><p>${isHost&&!online?'Локальная игра завершится для всех.':'Вы покинете эту игру.'}</p>${btn('Остаться','closeOv()')}${btn('Выйти','leaveRoom()','alt')}</div>`);
}
function say(id,t) {
  const e=$('#'+id),text=e.value.trim();
  if(!text)return;
  e.value='';
  send({t,text});
}
function hideSecret() {
  if(shown){shown=false;cardAnim=0;render()}
}
function turnCard(){
  if(!V?.in||['lobby','end'].includes(V.phase))return;
  const previous=roleCard(V);
  shown=!shown;
  window.NativeLAN?.secure?.(shown);
  lastSecure=shown;
  const card=$('#card');
  const next=roleCard(V);
  card.outerHTML=next;
  lastHtml=lastHtml.replace(previous,()=>next);
  if(!motionOff())$('#card').animate([
    {transform:'perspective(600px) rotateX('+(shown?'-38':'32')+'deg)',opacity:.55},
    {transform:'none',opacity:1}
  ],{duration:190,easing:'ease-out'});
  $('#card')?.focus({preventScroll:true});if(Lesson.active)Lesson.card();
}
function roleCard(v) {
  if(!v.in)return '<div id="card">Вы наблюдаете<small>Вступите в игру со следующего раунда</small></div>';
  const label=shown ? (v.imp?'Вы импостер':esc(v.word)) : 'Совершенно секретно';
  const hint=shown ? (v.clue?'Подсказка · '+esc(v.clue):v.cat?'Тема · '+esc(v.cat):'Тема скрыта') : 'Нажмите, чтобы узнать роль';
  return `<button id="card" class="${shown?'openCard':'envelope'} ${shown&&v.imp?'imp':''} ${cardAnim?'flip':''}" aria-expanded="${shown}" onclick="turnCard()">
    <strong ${shown&&!v.imp?'translate="no"':''}>${label}</strong>${typeof Game7!=="undefined"?Game7.secret(v):""}<small>${hint}</small>${shown?'<small>Нажмите, чтобы скрыть</small>':''}</button>`;
}
const initials=p=>esc(([...p.name.trim()][0]||'?').toUpperCase());
const dossier=(p,v)=>`<div data-player="${Number(p.id)}" data-rank="${esc(p.card?.badge||"")}" class="person ${p.on?'':'off'}">${p.card?`<button class="peek5" aria-label="Открыть карточку игрока" onclick="Identity.peek(${Number(p.id)})">${Identity.portrait(p.card)}</button>`:`<i aria-hidden="true">${initials(p)}</i>`}<div><span translate="no">${esc(p.name)}</span>
    <small>${p.id===v.you?'Вы':p.id===0?'Ведущий':'Игрок'}${p.card?' · Ур. '+Number(p.card.level):''}${p.on?'':' · Нет связи'}</small></div></div>`;
function block(title,body,cls=''){
  return `<section class="paper ${cls}"><h2>${title}</h2>${body}</section>`;
}
function lobbyView(v){
  const count=v.players.filter(p=>p.on).length;
  const opt=(val,t,sel)=>`<option value="${esc(val)}" ${val===sel?'selected':''}>${esc(t)}</option>`;
  const code=v.code?`<div class="code">${esc(v.code)}</div>`:'';
  const details=online?'Код комнаты':testRoom?'Пробная игра':'Локальная игра';
  const help=online?(isHost?'Передайте код остальным игрокам.':'Вы в комнате.'):
    'Словарь · '+esc(shortRevision(v.dictionaryRev||'base'));
  const roster=`<div class="roster">${v.players.map(p=>dossier(p,v)).join('')}</div>`;
  const first=block(details,code+`<p class="mut">${help}</p><h3>Участники · ${count} / 12</h3>${roster}${typeof Game7!=='undefined'&&!Lesson.active?Game7.lobby():''}${online?btn('Пригласить друзей','Bureau.friends()','alt'):''}`,'players');
  const missing=count<3?'<p class="mut">Для старта нужно минимум 3 игрока.</p>':'';
  if(!isHost)return first+block('Ожидание',missing+'<p>Ведущий выберет тему и начнёт игру. Пока можно пообщаться в чате.</p>','waiting');
  if(count<5)G.n=1;
  const settings=`${typeof Game7!=="undefined"?Game7.settings(count):""}<label>Тема<select id="category" onchange="G.sel=this.value">
    ${opt('*','Случайная тема',G.sel)+CATEGORIES.map(c=>opt(c,c,G.sel)).join('')}</select></label>
    <label>Роли<select id="impostors" onchange="G.desired=G.n=+this.value">
    ${opt(1,'1 импостер',G.n)}${count>=5?opt(2,'2 импостера',G.n):'<option disabled>2 импостера · от 5 игроков</option>'}</select></label>
    <label class="settingRow">Импостер видит тему<input id="hint" type="checkbox" ${G.hint?'checked':''} onchange="G.hint=this.checked"></label>${missing}
    <button onclick="start()" ${count<3?'disabled':''}>Начать игру</button>`;
  return first+block('Правила раунда',settings,'hostSettings');
}
function feed(v) {
  return block('Протокол',`<div id="feed">${v.log.map(l=>`<div translate="no"><b>${esc(l.n)}</b> · ${esc(l.x)}</div>`).join('')||'<i class="mut">Здесь появятся ассоциации игроков.</i>'}</div>`,'record');
}
function gameplay(v,nm) {
  const mine=v.turn===v.you;
  let action='';
  if(v.phase==='play'){
    if(mine)action=`<div class="row"><input id="msg" maxlength="100" placeholder="Ваша ассоциация" autocomplete="off" enterkeyhint="send" onkeydown="if(event.key==='Enter')say('msg','say')"><button onclick="say('msg','say')" aria-label="Отправить ассоциацию">➜</button></div>${btn('Я сказал вслух',"send({t:'skip'})",'alt')}`;
    else action=`<p>Сейчас ходит <b translate="no">${nm(v.turn)}</b></p>`;
    if(isHost)action+='<hr><small>Управление ведущего</small>'+btn('Начать голосование',"send({t:'toVote'})")+(mine?'':btn('Пропустить ход',"send({t:'skip'})",'alt'));
  }else if(v.phase==='vote'){
    const done=v.voted.includes(v.you);
    action=`<p role="status">${done?'<b>Ваш голос принят.</b> ':''}Голосов · ${v.voted.length} из ${v.players.filter(p=>p.in&&p.on).length}</p>`;
    if(v.in&&!done)action+='<div class="ballots">'+v.players.filter(p=>p.in&&p.id!==v.you&&Number.isSafeInteger(p.id)).map(p=>btn(esc(p.name),`choose6(${p.id})`,'alt ballot')).join('')+'</div>';
    if(isHost&&!online)action+=btn('Подвести итог',"send({t:'force'})");
  }else if(v.phase==='guess'){
    action=v.you===v.guesser?
      `<p>Вас раскрыли. Угадайте слово, чтобы победить.</p><input id="guess" maxlength="100" placeholder="Секретное слово" autocomplete="off" autocapitalize="none" enterkeyhint="send" onkeydown="if(event.key==='Enter')say('guess','guess')">${btn('Назвать слово',"say('guess','guess')")}`:
      `<p><b translate="no">${nm(v.guesser)}</b> угадывает слово…</p>`;
  }
  if(online&&v.deadline)action+='<p role="timer" id="onlineClock"></p>';
  const heading=v.phase==='play'?(mine?'Ваш ход':'Ассоциации'):v.phase==='vote'?'Кто импостер?':'Последний шанс';
  const tips=typeof readCase==='function'?readCase('tips6','auto'):'0';
  const help=v.phase==='vote'?'Сверьте подсказки в протоколе. Выбор можно проверить до отправки.':v.phase==='play'?'Давайте ассоциации по очереди. Не произносите секретное слово.':'У пойманного импостера осталась одна попытка.';
  const tip=(tips==='1'||tips==='auto'&&+readCase('rounds6','0')<3)?`<p class="mut tip6">${help}</p>`:'';
  return block(heading,roleCard(v)+action+tip,mine&&v.phase==='play'?'action mine6':'action')+feed(v);
}
function page(v) {
  const nm=id=>esc(v.players.find(p=>p.id===id)?.name??'?');
  let body;
  if(v.phase==='lobby')body=lobbyView(v);
  else if(v.phase==='end')body=block('Дело закрыто',`<p class="verdict">${Number.isSafeInteger(v.caseNo)?'Совместное дело № '+String(Number(v.caseNo)).padStart(6,'0')+'<br>':''}${Array.isArray(v.revealed)&&v.revealed.length?'Инкогнито · '+esc(v.revealed.map(k=>nm(k.id)+' · '+Bunkro.jobs[k.role]).join(', '))+'<br>':''}${esc(v.result)}</p><div id="award5" role="status"></div><div class="reveal">Слово<b translate="no">${esc(v.word)}</b>${v.imps.length>1?'Импостеры':'Импостер'}<b>${v.imps.map(nm).join(', ')}</b></div>`+(typeof Game7!=='undefined'?Game7.report(v,nm):'')+(isHost?(v.final7?btn('Реванш','start()')+btn('В лобби','lobby()','alt'):btn('Новый раунд','lobby()')):'<p>Ждём ведущего.</p>'),'outcome')+feed(v);
  else body=gameplay(v,nm);
  const add=isHost&&!online&&!testRoom&&!(typeof Lesson!=='undefined'&&Lesson.active)?btn('Добавить по коду','addPlayer()','alt add'):'';
  const phase={lobby:'Лобби',play:'Допрос',vote:'Голосование',guess:'Версия',end:'Итоги'}[v.phase]||'Дело';
  return `<header class="caseHead"><h1>${phase}</h1>${online?'<small id="latency7">'+(online.delay?Number(online.delay)+' ms':'')+'</small>':''}<span>${online?(online.ready?'● Онлайн':'○ Связь…'):'Локально'} · ${v.players.filter(p=>p.on).length} игр.${v.code&&v.phase!=='lobby'?' · '+esc(v.code):''}</span></header><div class="sheets">${body}</div>${add}`;
}
