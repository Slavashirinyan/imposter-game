'use strict';
const Bureau=(()=>{
 const sheet=$('#bureau'),body=sheet.querySelector('section'),platform=window.NativeLAN?.downloadApk?'Android':'Windows';
 const endpoint=ONLINE_BASE+'/api/v6/social';
 const act=(label,op,id='',cls='alt')=>`<button class="${cls}" data-op="${op}" data-id="${id}">${label}</button>`;
 const errors={private:'Доступ ограничен настройками игрока.',missing:'Запись не найдена.',login:'Войдите через Google в досье.',slow:'Слишком часто. Повторите через минуту.',room:'Приглашение истекло или комната недоступна.',exists:'Уже есть заявка или контакт.',friend:'Сначала добавьте игрока в друзья.',locked:'Эта награда пока закрыта.',banned:'Доступ профиля ограничен.'};
 const api=async(op,data={})=>{
  const key=Identity.token();
  if(op&&!key)throw Error(errors.login);
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9000);
  try{
   const r=await fetch(endpoint,{signal:ctrl.signal,...(op?{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({op,...data})}:{})});
   const result=await r.json();
   if(!r.ok||key!==Identity.token())throw Error(errors[result.error]||'Не удалось обновить картотеку.');
   return result
  }finally{clearTimeout(timer)}
 };
 let data=null,owner=null,issueList=[],active='',last='',pulseBusy=false,issueIndex=0,photo='',blocked=false,first=true;
 const medals=['Первое дело','Идеальное преступление','Дедукция','Под прикрытием','Ветеран','Свидетель истории'];
 const palette=['#151413','#29241f','#433934','#655649','#837364','#aa9982','#d6bd96','#fff2d4','#491416','#80241d','#af3324','#e79460','#3e4d44','#758779','#888d92','#e3e2dc'];
 const pictures=new Map();
 function picture(s){
  if(!/^[a-f0-9]{1024}$/.test(s))return '';
  if(!pictures.has(s)){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
   const g=canvas.getContext('2d');
   for(let i=0;i<s.length;i++){g.fillStyle=palette[parseInt(s[i],16)];g.fillRect(i%32,i>>5,1,1)}
   if(pictures.size>18)pictures.clear();
   pictures.set(s,canvas.toDataURL())
  }
  return `<img class="pix6" alt="Портрет" src="${pictures.get(s)}">`
 }
 function show(kind,title,html){
  active=kind;
  body.innerHTML=`<div class="ch"><b>${title}</b>${act('×','close')}</div><div id="notice6" role="status"></div>${html}`;
  body.scrollTop=0;showAnimated(sheet)
 }
 function close(){active='';hideAnimated(sheet)}
 function mark(){
  const n=(data?.mail.length||0)+(data?.contacts.filter(x=>x.kind==='in').length||0);
  $('#friends6').dataset.n=n||'';
  $('#gazette6').dataset.n=issues().filter(x=>!readCase('read'+x.id,'')).length||'';
 }
 function update(v){
  if(!v?.contacts)return;
  if(data){
   v.recent??=data.recent;
   for(const item of v.contacts)if(item.kind==='friend'&&item.visible&&item.picture===undefined)item.picture=data.contacts.find(x=>x.id===item.id)?.picture;
   const became=v.contacts.find(x=>x.kind==='friend'&&data.contacts.some(t=>t.id===x.id&&t.kind==='sent'));
   if(became)toast('Теперь в друзьях · '+became.name)
  }
  data=v;mark();
  const next=v.mail.map(m=>m.sender).join(',')+'|'+v.contacts.filter(x=>x.kind==='in').map(x=>x.id).join(',');
  if(next!==last&&next!=='|')toast(v.mail.length?'Приглашение от '+v.mail[0].nickname+' · откройте «Друзья»':'Новая заявка в друзья');
  last=next
 }
 async function pulse(){
  if(document.hidden||Lesson.active||pulseBusy||!Identity.profile()?.linked)return;
  pulseBusy=true;
  try{update(await api('pulse',{playing:!!online&&!!V,lobby:!!online&&V?.phase==='lobby',platform}));if(active==='friends'&&!expanded&&document.activeElement!==$('#lookup7'))friends()}catch{}finally{pulseBusy=false}
 }
 let group='friend',filter='',newPlayer=null,expanded=0;
 const sent7=new Map();
 const pad=id=>String(id).padStart(6,'0');
 function people(x){
  const id=Number(x.id),k=x.kind,onlineNow=x.status==='В сети',lobbyNow=x.status==='В лобби';
  const inRoom=online&&V?.phase==='lobby',invited=sent7.get(id)>Date.now(),present=inRoom&&V.players.some(p=>p.card?.id===id);
  const actions=k==='in'?act('✓','accept',id,'')+act('×','remove',id):k==='sent'?act('Отозвать','remove',id):k==='block'?act('Разблокировать','remove',id):!k||k==='recent'?act('+ Друг','request',id):present?'<small>Здесь</small>':invited?'<small>✓ Отправлено</small>':inRoom&&x.status!=='Не в сети'?act('Позвать','invite',id):!V&&lobbyNow?act('Войти','knock',id):!V&&onlineNow?act('Позвать','host7',id):'';
  return `<article class="person7">
  <div class="row7"><button data-op="${k==='block'?'copy7':'card'}" data-id="${id}" class="who7">${Identity.portrait(x)}
  <span><b translate="no">${esc(x.name||x.nickname)}</b>${x.title?'<em>'+esc(x.title)+'</em>':''}
  <small class="${x.status?'dot7 '+(onlineNow?'green7':lobbyNow?'yellow7':x.status==='В игре'?'red7':''):''}">${esc(x.status||(k==='sent'?'Ожидает ответа':'№ '+pad(id)))}${x.level?' · '+x.level+' ур.':''}</small></span></button>
  <div class="opts7">${actions}${k==='block'?'':act('•••','more7',id,'dots7')}</div></div>
  ${expanded===id?`<div class="sub7">${act('Скопировать ID','copy7',id)}${k==='friend'?act('Удалить','remove',id):''}${act('Блок','block',id)}</div>`:''}</article>`
 }
 function listing(){
  const contacts=data?.contacts||[],recent=data?.recent||[],mail=data?.mail||[];
  const section=(k,t)=>{
   const list=(k==='recent'?recent:contacts).filter(p=>p.kind===k&&((p.name+' '+(p.handle||'')+' '+pad(p.id)).toLowerCase().includes(filter.trim().toLowerCase().replace(/^@/,''))));
   if(!list.length)return '';
   const order={'В сети':0,'В лобби':1,'В игре':2};
   if(k==='friend')list.sort((a,b)=>(order[a.status]??3)-(order[b.status]??3));
   return `<h3 class="label7">${t} · ${list.length}</h3>${list.map(people).join('')}`
  };
  const content=group==='in'?section('in','Входящие')+section('sent','Отправленные'):section(group,group==='friend'?'Друзья':group==='recent'?'Играли вместе':'Заблокированы');
  return mail.map(x=>`<article class="contact6">${esc(x.nickname)} приглашает в лобби<div>${V?'Выйдите из текущей комнаты':act('Войти','join',x.sender,'')}${act('Отказаться','decline',x.sender)}</div></article>`).join('')+
   (V?.phase==='lobby'&&online?(data?.knocks||[]).map(x=>`<article class="contact6">${esc(x.nickname)} хочет войти${act('Пригласить','invite',x.id)}</article>`).join('')+act('Позвать прошлую компанию','again7'):'')+
   (content||`<p class="mut">${filter?'Никого не нашли':group==='in'?'Заявок пока нет':group==='recent'?'После зачётного матча здесь появятся знакомые игроки.':'Здесь пока пусто'}</p>`)
 }
 function friends(){
  if(!Identity.profile()?.linked)return show('login','КАРТОТЕКА',`<h2>Друзья</h2><p>Для заявок и приглашений привяжите Google в своём досье из главного меню.</p>${act('Личное дело','login')}`);
  const contacts=data?.contacts||[],total=contacts.filter(p=>p.kind==='friend'),n=contacts.filter(p=>p.kind==='in').length;
  const tabs=[['friend','Друзья',total.length],['in','Заявки',n],['recent','Недавние','']];
  const before=active==='friends'?body.scrollTop:0;
  show('friends','КАРТОТЕКА',`<div class="head7"><div><h2>Друзья</h2><small>${total.filter(p=>p.status&&p.status!=='Не в сети').length} / ${total.length} в сети</small></div>${act('+ Добавить друга','add7','','')}</div>
  <div class="tabs7">${tabs.map(([g,t,n])=>act(t+(n?' · '+n:''),'tab7',g,g===group?'selected7':'')).join('')}</div>
  <input id="lookup7" placeholder="Поиск по имени или ID" value="${esc(filter)}">
  <div id="list7">${listing()}</div>
  <div class="foot7">${act('№ '+pad(owner),'copy7',owner,'link')}${act('Блокировки','tab7','block','link')}</div>`);
  body.scrollTop=before;
  $('#lookup7').oninput=e=>{filter=e.target.value;expanded=0;$('#list7').innerHTML=listing()};
 }
 function search7(){
  show('search','КАРТОТЕКА',`<h2>Добавить друга</h2><p>Введите номер досье или точный @юзернейм.</p><input id="find6" maxlength="21" placeholder="000004 / @fexoz">${act('Найти','search','','')}<div id="found6"></div>${act('Мой ID · '+pad(owner),'copy7',owner)}${act('Назад','list')}`);
  $('#find6').onkeydown=e=>{if(e.key==='Enter')body.querySelector('[data-op=search]').click()};
  body.findResult=x=>{newPlayer=x;$('#found6').innerHTML=people(data?.contacts.find(r=>r.id===x.id)||x)}
 }
 async function crop(f){
   if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5242880)throw Error();
   const img=await createImageBitmap(f),size=Math.min(img.width,img.height),cv=document.createElement('canvas');cv.width=cv.height=32;
   const g=cv.getContext('2d');g.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,32,32);img.close();
   const d=g.getImageData(0,0,32,32).data;let result='';
   for(let i=0;i<d.length;i+=4){
     const distance=palette.map(v=>[1,3,5].reduce((sum,k,j)=>sum+(parseInt(v.slice(k,k+2),16)-d[i+j])**2,0));
     result+=distance.indexOf(Math.min(...distance)).toString(16)
   }
   return result
 }
 function prefs(mode){
  const p=Identity.profile();if(!p?.linked)return;
  const toggle=(key,text,enabled=p[key]!==0)=>`<label class="settingRow">${text}<input type="checkbox" id="s6${key}" ${enabled?'checked':''}></label>`;
  if(mode==='privacy')return show('prefs','ЛИЧНОЕ ДЕЛО',`<h2>Приватность</h2><p class="mut">Настройки применятся при следующем входе в комнату.</p>${toggle('visible','Открытая карточка в лобби и поиске')}${toggle('requests','Принимать заявки')}${toggle('invites','Принимать приглашения')}${toggle('presence','Показывать статус друзьям')}${toggle('publicStats','Показывать статистику',!!p.publicStats)}${act('Сохранить','privacy7','','')}${act('Назад','login')}`);
  const titles=[...(p.team7==='original'?['Основатель']:p.team7==='chief'?['Главный разработчик']:[]),'','Сыщик','Свидетель','Архивариус',...(p.wins>=10?['Знаток']:[]),...(p.achievements.includes(10)?['Неопознанная личность']:[]),...(p.achievements.includes(6)?['Мастер обмана']:[]),...(p.achievements.includes(9)?['Завсегдатай']:[])];
  show('prefs','ЛИЧНОЕ ДЕЛО',`<h2>Витрина</h2><div class="passport">${Identity.portrait(p)}<div><b translate="no">${esc(p.nickname)}</b><div id="previewTitle7"></div></div></div>
  <label>Титул<select id="title6">${titles.map(t=>`<option value="${t}" ${t===(p.title||'')?'selected':''}>${t||'Без титула'}</option>`).join('')}</select></label>
  <p class="mut">Выберите до трёх достижений для публичной карточки.</p>
  ${p.achievements.map(i=>toggle('m'+i,Identity.medals[i]?.[0]||'№ '+i,p.showcase?.includes(i))).join('')||'<p>Пока нет наград</p>'}
  ${act('Сохранить','style7','','')}${act('Назад','login')}`);
  const title=$('#title6');title.onchange=()=>$('#previewTitle7').textContent=title.value;title.onchange();
 }
 function extras(x){
  const display=x.showcase||[x.medal];
  return `<div class="detail6">${esc(x.title||'')} ${display.filter(i=>Identity.medals[i]).map(i=>'<div>★ '+Identity.medals[i][0]+'</div>').join('')}
   ${x.created?'<br>С '+new Date(x.created).toLocaleDateString(Lang7.current()):''}
   ${x.games!=null?' · Побед '+Number(x.wins)+' из '+Number(x.games):''}</div>`
 }

 const issues=()=>[...issueList.filter(x=>x.expires>Date.now()),...ISSUES];
 function paper(i=0,filter=''){
  const all=issues(),item=all[i]||all[0];issueIndex=all.indexOf(item);
  if(!item)return;
  saveCase('read'+item.id,'1');mark();
  const parts=Object.entries(item.sections);
  show('paper','ВЫПУСК '+esc(item.number),`<div class="mast6">Вестник расследований</div><div class="dateline6">${esc(item.subtitle)} · ${esc(item.platform||'Android + Windows')}</div>
  <h2>${esc(item.title)}</h2>
  <div class="tools6">${act('Архив','archive')}${parts.length>1?`<select aria-label="Рубрика" id="filter6"><option value="">Все рубрики</option>${parts.map(([k],j)=>`<option value="${j}" ${filter===String(j)?'selected':''}>${esc(k)}</option>`).join('')}</select>`:''}</div>
  <div class="columns6">${parts.map(([k,v],j)=>filter&&String(j)!==filter?'':`<article><h3>${esc(k)}</h3>${v.map(t=>`<p>${esc(t)}</p>`).join('')}</article>`).join('')}</div>
  <div class="tools6">${issueIndex?act('Новее','paper',issueIndex-1):''}${issueIndex<all.length-1?act('Раньше','paper',issueIndex+1):''}${act('Прочитано','close','','')} </div>`);
  if($('#filter6'))$('#filter6').onchange=e=>paper(issueIndex,e.target.value);
  if(!motionOff())body.querySelector('.mast6').animate([{transform:'rotateX(80deg)',opacity:.3},{transform:'none',opacity:1}],{duration:340});
  fx('paper')
 }
 async function news(){
  if(document.hidden||Lesson.active)return;
  try{
   const r=await api();blocked=r.maintenance;
   issueList=r.issues.filter(o=>o.platform==='Все'||o.platform===platform).map(o=>({id:'live'+o.id,number:'№ '+o.id,title:o.heading,platform:o.platform,expires:o.expires,subtitle:o.category,sections:{[o.category]:[o.body]}}));
   saveCase('wire',JSON.stringify(issueList));mark();
   if(issueList.some(x=>x.subtitle==='Срочно'&&!readCase('read'+x.id,'')))toast('Срочный выпуск · откройте газету')
  }catch{}
 }
 body.onclick=async e=>{
  const b=e.target.closest('[data-op]');if(!b)return;
  const op=b.dataset.op,id=Number(b.dataset.id);
  if(op==='close')return close();
  if(op==='tab7'){group=b.dataset.id;expanded=0;filter='';return friends()}
  if(op==='add7')return search7();
  if(op==='copy7')return Game7.copy(pad(id));
  if(op==='more7'){expanded=expanded===id?0:id;if(active==='search')body.findResult(newPlayer);else $('#list7').innerHTML=listing();return}
  if(op==='host7'){
   if(!ready())return toast('Впишите имя в главном меню');
   if(!confirm(Lang7.t('Создать комнату и пригласить друга?')))return;
   close();netMode='online';await createOnline();const session=online;
   let tries=0;const timer=setInterval(async()=>{
    if(!session||online!==session||++tries>60)return clearInterval(timer);
    if(session.ready&&V?.phase==='lobby'){clearInterval(timer);try{update(await api('invite',{id,code:V.code}));toast('Приглашение отправлено на 2 минуты')}catch(e){toast(e.message)}}
   },300);return
  }
  if(op==='login'){close();return Identity.open()}
  if(op==='archive')return show('archive','АРХИВ ГАЗЕТЫ','<h2>Все выпуски</h2>'+issues().map((item,i)=>act((readCase('read'+item.id,'')?'':'● ')+esc(item.number)+' · '+esc(item.title),'paper',i)).join(''));
  if(op==='paper')return paper(id);
  if(op==='clear'){photo='';$('#photo6').innerHTML='';return}
  if(op==='lesson'){close();return Lesson.start(id)}
  if(op==='skip'){saveCase('asked','1');close();return}
  if(op==='choose')return lessons();
  if(['remove','block'].includes(op)&&!confirm(op==='block'?'Заблокировать игрока и удалить связь?':'Удалить связь или заявку?'))return;
  b.disabled=true;
  try{
   if(op==='prefs')return prefs()
   if(op==='style7'||op==='privacy7'){
    const p=Identity.profile(),on=k=>!!$('#s6'+k)?.checked;
    if(op==='style7'){
     const showcase=p.achievements.filter(i=>on('m'+i));
     if(showcase.length>3)throw Error('Не больше трёх наград');
     const title=$('#title6').value;
     await api(op,{showcase,title,manual:p.manual||title!==(p.title||''),picture:p.picture||'',share:p.share})
    }else await api(op,{requests:on('requests'),invites:on('invites'),stats:on('publicStats'),presence:on('presence'),visible:on('visible')});
    await Identity.refresh();close();Identity.open();toast('Досье обновлено');return
   }
   if(op==='again7'){
    if(!confirm(Lang7.t('Пригласить друзей из последней партии?')))return;
    const a=await api('again7',{code:V?.code});return toast('Приглашений · '+a.count)
   }
   if(op==='knock'){await api(op,{id});return toast('Запрос отправлен')}
   if(op==='search'){const x=await api(op,{query:$('#find6').value});if(active==='search')body.findResult(x);return}
   if(op==='card'){
    const x=await api(op,{id});
    return show('card','ДЕЛО № '+id,`<div class="passport peekFile5">${Identity.portrait(x)}<h2>${esc(x.name)}</h2>${x.handle?'@'+esc(x.handle):''}<p>Уровень ${x.level}</p>${extras(x)}<div class="emboss">${esc(({dev:'Разработчик',creator:'Создатель',founder:'Первый свидетель',beta:'Бета-тестер'})[x.badge]||'Игрок')}</div></div>${act('Назад','list')}`)
   }
   if(op==='join'&&(V||online||!ready()))throw Error('Впишите имя в главном меню и выйдите из текущей комнаты.');
   const r=await api(op,{id,code:V?.code});
   if(op==='join'){close();netMode='online';connectOnline(r.code);return}
   if(op==='invite')sent7.set(id,Date.now()+120000);
   expanded=0;if(op==='request'){group='in';filter=''}update(r);friends();if(op==='invite')toast('Приглашение отправлено на 2 минуты')
  }catch(err){const out=$('#notice6');if(out){out.textContent=err instanceof TypeError?'Проверьте подключение':err.message;body.scrollTop=0}}
  finally{b.disabled=false}
 };
 function lessons(){
  if(V||online||G)return toast('Сначала выйдите из комнаты');
  closeSettings();
  const n=Number(readCase('chapter','0'));
  show('lesson','ДЕЛО № 000',`<h2>Первый день в отделе</h2><p>Два раунда с ботами · без сети и опыта</p>${n>0&&n<7?act('Продолжить с главы '+(n+1),'lesson',n,''):''}${Lesson.names.map((t,i)=>act((readCase('lesson'+i,'')?'✓ ':'')+(i+1)+' · '+t,'lesson',i)).join('')}`)
 }
 function auto(){
  if(!first||V||online||G||document.hidden||!sheet.hidden||document.querySelector('.sheet:not([hidden]),#ov:not([hidden])'))return;
  first=false;
  if(!readCase('asked','')){saveCase('asked','1');return show('lesson','ДЕЛО № 000',`<h2>Первый день в отделе</h2><p>За 3–5 минут научитесь давать ассоциации, искать импостера и вести комнату. Тренировка работает без сети.</p>${act('Начать обучение','lesson',0,'')}${act('Пропустить','skip')}`)}
  if(readCase('autoPaper','1')==='1'&&!readCase('read'+ISSUES[0].id,''))paper(issues().findIndex(x=>x===ISSUES[0]))
 }
 function scene(){
  $('#tools6').hidden=!!V;
  if(V&&active&&!(['friends','card','search'].includes(active)&&V.phase==='lobby'))close();
  const id=Identity.profile()?.id;
  if(owner!==id){filter='';group='friend';sent7.clear();owner=id;data=null;last='';pictures.clear();photo='';mark();if(id)pulse()}
  if(!V&&first)setTimeout(auto,1500)
 }
 function init(){
  if(!readCase('archive6','')){
   for(const issue of ISSUES.slice(1))saveCase('read'+issue.id,'1');
   saveCase('archive6','1')
  }
  try{issueList=JSON.parse(readCase('wire','[]'))}catch{}
  for(const k of ['autoPaper','tips6','glow6']){
   const el=$('#'+k),apply=()=>{saveCase(k,el.value);document.documentElement.dataset[k]=el.value};
   el.value=readCase(k,el.value);el.onchange=apply;apply()
  }
  scene();mark();news();pulse();
  setInterval(pulse,42000);setInterval(news,240000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pulse()})
 }
 return {scene,init,lessons,close,extras,news:()=>paper(),friends:async()=>{group='friend';filter='';expanded=0;friends();if(!Identity.profile()?.linked)return;
   try{update(await api('list'));if(active==='friends'&&document.activeElement!==$('#lookup7'))friends()}catch(e){if($('#notice6'))$('#notice6').textContent=e.message}
  },profile:prefs,crop,picture,who:()=>data?.prefs};
})();

