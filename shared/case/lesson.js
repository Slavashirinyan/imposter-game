'use strict';
// The classroom uses the real views, but never opens a room or calls the network engine.
const Lesson=(()=>{
 const names=['Знакомство','Секретный конверт','Ассоциации','Поиск импостера','Под прикрытием','Пульт ведущего','Итоги'];
 const people=['Вы','Александр','Виктория','Максим','Артём'];
 const clues=[['Самолёт','Багаж','Дорога','Паспорт'],['Экран','Попкорн','Билет','Сеанс']];
 let step=-1,part=0,bot=0,clock,wrong='',mine='',won=false;
 function start(n=0){
  if(step<0&&(G||online||V))return;
  clearTimeout(clock);saveCase('asked','1');step=n;part=bot=0;wrong='';mine='';
  saveCase('chapter',step);shown=false;isHost=step===5;
  G=isHost?{sel:'*',hint:true,n:1}:null;
  display()
 }
 function next(){
  saveCase('lesson'+step,'1');
  if(step===6){saveCase('chapter',7);return exit()}
  start(step+1)
 }
 function exit(){
  clearTimeout(clock);step=-1;shown=false;isHost=false;G=V=null;closeOv();render()
 }
 function display(){
  const imp=step===4,lines=clues[+imp].map(x=>Lang7.t(x));
  const phase=['lobby','play','play','vote',part===2?'guess':part===3?'end':'play','lobby','end'][step];
  const log=lines.slice(0,step===3||step===6?4:bot).map((x,i)=>({n:people[i+1],x}));
  if(mine)log.push({n:'Вы',x:mine});
  V={phase,you:0,turn:bot===4?0:bot+1,word:imp?(phase==='end'?Lang7.t('Кинотеатр'):''):Lang7.t('Аэропорт'),cat:imp?'Досуг':'Места',in:true,imp,guesser:0,chat:[],log,
    result:imp?(won?'Верно! Вы спасли раунд.':'Слово не угадано. Мирные победили.'):'Тренировка завершена',imps:[imp?0:3],
    players:people.map((name,id)=>({name:id===0?Lang7.t(name):name,id,on:true,in:true})),voted:[1,2,3,4]};
  lastHtml='';render();
  if((step===2||imp&&part===1)&&bot<4)clock=setTimeout(()=>{bot++;display()},motionOff()?320:1050)
 }
 function view(v){
  const main=page(v);
  const guide=[
   'Вы в тренировочной комнате с четырьмя ботами. У всех мирных одно слово. Импостер скрывает, что его не знает. В обычном лобби ведущий делится кодом с друзьями.',
   'Нажмите на конверт, запомните слово и закройте его вторым нажатием. Роль нельзя показывать соседям.',
   bot<4?'Смотрите, как появляются подсказки в протоколе. В живой игре каждый даёт одну ассоциацию.':'Ваш ход. Напишите ассоциацию или произнесите её и нажмите «Я сказал вслух». Не называйте секретное слово.',
   'Откройте протокол. Чья подсказка подходит почти к любому месту? Обсудите подозрения и подтвердите голос. При равенстве голосов игра продолжается.',
   ['Откройте и закройте конверт. В этот раз вы импостер. Известна только тема.',bot<4?'Послушайте других. Что объединяет их подсказки?':'Дайте свою ассоциацию, чтобы не выдать себя.','Боты раскрыли вас. Остался шанс выиграть. Как называется место, куда идут смотреть фильм?','Если пойманный импостер угадывает слово, он выигрывает. Иначе побеждают мирные.'][part],
   'Вы ведущий. Выберите тему, число ролей и доступность темы. Для двух импостеров нужно пять игроков. Нажмите «Начать игру», чтобы завершить урок. В настоящей партии вы также открываете голосование и запускаете следующий раунд.',
   'Теперь вы готовы к игре. В редком раунде все могут оказаться импостерами с общей подсказкой. Выйдите в меню, чтобы создать комнату.'
  ][step];
  const done=step===6,all=[0,1,2,3,4,5].every(n=>readCase('lesson'+n,''));
  const content=done?`<section class="paper"><h2>Дело № 000</h2><p>${all?'Получена награда «Первое расследование»':'Пройдите первые шесть глав, чтобы открыть награду «Первое расследование».'}</p>${all?'<div class="emboss">Обучение пройдено</div>':''}</section>`:main;
  return `<section class="coach6"><small>ПРАКТИКА · ${step+1} / 7</small><h2>${names[step]}</h2><p aria-live="polite">${esc(wrong||guide)}</p>
  ${step===0||done||step===4&&part===3?btn(done?'В главное меню':'Далее','Lesson.next()'):''}${btn('Выйти из обучения','Lesson.exit()','link')}</section>${content}`
 }
 function card(){
  if(!shown&&(step===1||step===4&&part===0)){
   if(step===1)next();else{part=1;display()}
  }
 }
 function action(m){
  wrong='';
  if(step===5&&m.t==='start')return next();
  if(step===3&&m.t==='vote'){
   if(m.id===3){toast('Верно! Максим знал только тему.');return next()}
   wrong='Эта ассоциация связана с перелётом. А вот «Дорога» подходит и к поездке на машине. Попробуйте ещё раз.';display();window.scrollTo(0,0);return
  }
  if((step===2||step===4&&part===1)&&bot===4&&['say','skip'].includes(m.t)){
   if(step===2&&m.text?.toLowerCase().includes(Lang7.t('Аэропорт').toLowerCase()))return toast('Не называйте слово напрямую');
   if(step===2)return next();
   mine=m.text||'Сказано вслух';part=2;display()
  }else if(step===4&&part===2&&m.t==='guess'){won=[Lang7.t('Кинотеатр').toLowerCase(),...(Lang7.current()==='en'?['movie theater','movie theatre']:[])].includes(m.text.toLowerCase().trim());part=3;display()}
 }
 return {names,start,next,exit,card,view,action,get active(){return step>=0}}
})();
let lastTurn6='',prevPeople=new Map(),prevPhase6='',pendingVote6=null;
function choose6(id){
 if(V?.phase!=='vote'||!V.in||V.voted.includes(V.you))return;
 hideSecret();pendingVote6=id;
 modal(`<div data-dismissible><h2>Подтвердить голос?</h2><p>Подозреваемый · <span translate="no">${esc(V.players.find(p=>p.id===id)?.name||'')}</span></p><p>После отправки изменить выбор нельзя.</p>${btn('Подтвердить','confirm6()')}${btn('Изменить выбор','closeOv()','alt')}</div>`)
}
function confirm6(){
 const id=pendingVote6;pendingVote6=null;closeOv();
 if(V?.phase==='vote'&&Number.isInteger(id)&&V.in&&!V.voted.includes(V.you))send({t:'vote',id})
}
function polish6(){
 if(V?.phase==='play'&&!Lesson.active&&$('.action')&&!$('#speaking6')){
  const line=document.createElement('div');line.id='speaking6';
  line.innerHTML=V.players.filter(p=>p.in).map(p=>`<span translate="no" class="${p.id===V.turn?'speaking':''}">${esc(p.name)}</span>`).join('');
  $('.action').appendChild(line)
 }
 if(prevPhase6!==V?.phase){
  if(V?.phase==='end'&&!Lesson.active)saveCase('rounds6',+readCase('rounds6','0')+1);
  if(pendingVote6!==null){pendingVote6=null;closeOv()}
  if(Lesson.active||prevPhase6&&V)window.scrollTo(0,0);
  prevPhase6=V?.phase
 }
 if(Lesson.active){
  $('#cfab').hidden=true;
  document.querySelector('.coach6 + .caseHead span')?.replaceChildren('Практика');
  if(V.phase==='play'&&!V.log.length&&!V.imp)$('#card')?.classList.add('attention6');
 }
 const current=V?.phase==='play'?String(V.turn):'';
 if(current!==lastTurn6&&current===String(V?.you)&&$('#vibe').checked)window.NativeLAN?.haptic?.();
 lastTurn6=current;
 const roster=$('.roster'),fresh=new Map();
 if(roster){
  for(const el of roster.children){if(el.inert)continue;
   const id=el.dataset.player,old=prevPeople.get(id);
   if(!motionOff()&&!old){
    const special=['dev','creator'].includes(el.dataset.rank)&&document.documentElement.dataset.glow6!=='off';
    el.animate(special?[{opacity:0,transform:'translateX(-15px) rotate(-5deg)'},{opacity:1,transform:'translateX(2px) rotate(1deg)',offset:.74},{transform:'none'}]:[{opacity:0,transform:'translateY(10px) rotate(-2deg)'},{opacity:1,transform:'none'}],{duration:special?460:240,easing:'ease-out'});
   }
   fresh.set(id,{clone:el.cloneNode(true),x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth})
  }
  if(!motionOff())for(const [id,o] of prevPeople)if(!fresh.has(id)){
   const el=o.clone;el.inert=true;
   Object.assign(el.style,{position:'absolute',left:o.x+'px',top:o.y+'px',width:o.w+'px'});
   roster.append(el);el.animate([{opacity:.85},{opacity:0,transform:'translateY(-10px)'}],{duration:180,fill:'forwards'}).onfinish=()=>el.remove()
  }
 }
 prevPeople=fresh
}

