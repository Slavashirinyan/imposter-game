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
  data=v;mark();
  const next=v.mail.map(m=>m.sender).join(',')+'|'+v.contacts.filter(x=>x.kind==='in').map(x=>x.id).join(',');
  if(next!==last&&next!=='|')toast(v.mail.length?'Приглашение от '+v.mail[0].nickname+' · откройте «Друзья»':'Новая заявка в друзья');
  last=next
 }
 async function pulse(){
  if(document.hidden||Lesson.active||pulseBusy||!Identity.profile()?.linked)return;
  pulseBusy=true;
  try{update(await api('pulse',{playing:!!online&&!!V,platform}));if(active==='friends'&&!$('#find6')?.value&&document.activeElement!==$('#find6'))friends()}catch{}finally{pulseBusy=false}
 }
 function friends(){
  if(!Identity.profile()?.linked)return show('login','КАРТОТЕКА',`<h2>Друзья</h2><p>Для заявок и приглашений привяжите Google в своём досье из главного меню.</p>${V?'':act('Открыть досье','login','','')}`);
  const person=x=>{
   const id=Number(x.id),k=x.kind;
   const choices=k==='in'?act('Принять','accept',id,'')+act('Отклонить','remove',id):k==='block'?act('Разблокировать','remove',id):k==='friend'?((online&&V?.phase==='lobby')?act('Пригласить','invite',id,''):'')+act('Удалить','remove',id):k==='sent'?act('Отозвать','remove',id):act('Добавить','request',id,'');
   return `<article class="contact6"><b>${esc(x.name||x.nickname)}</b> <small>№ ${id} ${x.handle?'@'+esc(x.handle):''} ${esc(x.status||'')}</small><div>${k==='block'?'':act('Досье','card',id)}${choices}${k==='block'?'':act('Блок','block',id)}</div></article>`
  };
  const mail=data?.mail||[];
  const sections=[['in','Входящие'],['friend','Друзья'],['sent','Исходящие'],['block','Заблокированы']].map(([k,t])=>{
   const rows=data?.contacts.filter(x=>x.kind===k)||[];
   return rows.length?`<h3>${t} · ${rows.length}</h3>${rows.map(person).join('')}`:''
  }).join('');
  show('friends','КАРТОТЕКА / 06',`<h2>Друзья</h2><div class="row"><input id="find6" placeholder="ID или @имя" maxlength="21">${act('Найти','search','','')}</div><div id="found6"></div>
  <div class="tools6">${act('Обновить','list')}${act('Профиль и доступ','prefs')}</div>
  ${mail.map(x=>`<article class="contact6">${esc(x.nickname)} приглашает в лобби<div>${V?'Сначала выйдите из текущей комнаты':act('Войти','join',x.sender,'')}${act('Отказаться','decline',x.sender)}</div></article>`).join('')}
  ${sections||'<p>Найдите друга по номеру досье или точному юзернейму. Чтобы пригласить друга, откройте картотеку из онлайн-лобби.</p>'}`);
  $('#find6').onkeydown=e=>{if(e.key==='Enter')body.querySelector('[data-op=search]').click()};
  body.findResult=x=>$('#found6').innerHTML=person({...x,kind:data?.contacts.find(r=>r.id===x.id)?.kind})
 }
 function prefs(){
  const x=data.prefs,p=Identity.profile();photo=x.picture||'';
  const toggle=(key,text)=>`<label class="settingRow">${text}<input type="checkbox" id="s6${key}" ${x[key]?'checked':''}></label>`;
  const options=(values,current)=>values.map(([v,t])=>`<option value="${v}" ${v===current?'selected':''}>${t}</option>`).join('');
  show('prefs','ЛИЧНОЕ ДЕЛО',`<h2>Оформление</h2>
  <label>Титул<select id="title6">${options(['','Сыщик','Свидетель','Архивариус',...(p.wins>=10?['Знаток']:[])].map(x=>[x,x||'Без титула']),x.title)}</select></label>
  <label>Награда на витрине<select id="medal6">${options([[-1,'Без награды'],...p.achievements.map(i=>[i,medals[i]])],x.medal)}</select></label>
  <h3>Фото для друзей</h3><p class="mut">Портрет виден в картотеке друзьям при открытой карточке. На сервер отправится только миниатюра 32 × 32 в цветах игры.</p>
  <div id="photo6">${picture(photo)}</div><input type="file" id="file6" accept="image/jpeg,image/png,image/webp">${act('Убрать фото','clear')}
  <h3>Приватность</h3>${toggle('requests','Принимать заявки')}${toggle('invites','Принимать приглашения')}${toggle('presence','Показывать статус друзьям')}${toggle('publicStats','Показывать число игр и побед')}
  ${act('Сохранить','save','','')}${act('Назад','list')}`);
  $('#file6').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{
    if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5242880)throw Error();
    const img=await createImageBitmap(f),size=Math.min(img.width,img.height),cv=document.createElement('canvas');cv.width=cv.height=32;
    const g=cv.getContext('2d');g.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,32,32);img.close();
    const d=g.getImageData(0,0,32,32).data;photo='';
    for(let i=0;i<d.length;i+=4){
     const distances=palette.map(v=>[1,3,5].reduce((sum,k,j)=>sum+(parseInt(v.slice(k,k+2),16)-d[i+j])**2,0));
     photo+=distances.indexOf(Math.min(...distances)).toString(16)
    }
    $('#photo6').innerHTML=picture(photo)
   }catch{toast('Выберите JPG, PNG или WebP до 5 МБ')}
  }
 }
 function extras(x){
  return `<div class="detail6">${esc(x.title||'')} ${medals[x.medal]?'★ '+medals[x.medal]:''}
   ${x.created?'<br>С '+new Date(x.created).toLocaleDateString('ru-RU'):''}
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
   if(op==='prefs'){update(await api('list'));return prefs()}
   if(op==='save'){
    const on=k=>$('#s6'+k).checked;
    await api('prefs',{requests:on('requests'),invites:on('invites'),stats:on('publicStats'),presence:on('presence'),title:$('#title6').value,medal:+$('#medal6').value,picture:photo});
    update(await api('list'));friends();toast('Досье обновлено');return
   }
   if(op==='search'){const x=await api(op,{query:$('#find6').value});body.findResult(x);return}
   if(op==='card'){
    const x=await api(op,{id});
    return show('card','ДЕЛО № '+id,`<div class="passport peekFile5">${picture(x.picture)||Identity.portrait(x)}<h2>${esc(x.name)}</h2>${x.handle?'@'+esc(x.handle):''}<p>Уровень ${x.level}</p>${extras(x)}<div class="emboss">${esc(({dev:'Разработчик',creator:'Создатель',founder:'Первый свидетель',beta:'Бета-тестер'})[x.badge]||'Игрок')}</div></div>${act('Назад','list')}`)
   }
   if(op==='join'&&(V||online||!ready()))throw Error('Впишите имя в главном меню и выйдите из текущей комнаты.');
   const r=await api(op,{id,code:V?.code});
   if(op==='join'){close();netMode='online';connectOnline(r.code);return}
   update(r);friends();if(op==='invite')toast('Приглашение отправлено на 2 минуты')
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
  if(V&&active&&!(active==='friends'&&V.phase==='lobby'))close();
  const id=Identity.profile()?.id;
  if(owner!==id){owner=id;data=null;last='';pictures.clear();photo='';mark();if(id)pulse()}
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
 return {scene,init,lessons,close,extras,news:()=>paper(),friends:()=>{friends();pulse()},profile:()=>{if(Identity.profile()?.linked){friends();body.querySelector('[data-op=prefs]')?.click()}},who:()=>data?.prefs};
})();

