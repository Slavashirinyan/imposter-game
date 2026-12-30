'use strict';
const Game7=(()=>{
 const roles=['jester','twin'];
 const names={classic:'Классика',jester:'Шут',twin:'Двойник',mix:'Случайная роль'};
 const marks={bluff:'Мастер обмана',sleuth:'Лучший следователь',suspect:'Главный подозреваемый',follow:'За компанию',last:'Последнее слово',twinVote:'Зоркий Двойник',show:'Спектакль окончен'};
 const tips={jester:'Соберите больше половины чужих голосов. Если против вас все, вы проиграли. Ваша победа считается отдельно.',twin:'Вы увидите похожее слово и обычную карточку. Помогайте мирным. Правду узнаете в финале.',mix:'Выпадет одна из доступных ролей. До итогов её знает только обладатель. Двойник не знает о подмене.',classic:'Обычные правила без особых ролей.'};
 const min={classic:3,jester:5,twin:5,mix:5};
 const packs={};
 const langs={ru:'Русский',en:'English',uz:'O‘zbekcha'};
 for(const lang of ['en','uz']){
  const key='words7.'+lang;
  let items=[];
  try{items=JSON.parse(readCase(key,'[]')).slice(0,3).filter(p=>p.rev&&dictionaries.history(p.history)[0]===p.rev&&dictionaries.validate(p.words))}catch{items=[]}
  packs[lang]=items;
  dictionaries.refresh(items[0],fetch,()=>{},lang).then(p=>{
    if(p===items[0])return;
    packs[lang]=[p,...items].slice(0,3);saveCase(key,JSON.stringify(packs[lang]));
    if(host&&!online)host.send({t:'dictionary',history:currentHistory(),langs:histories()})
  }).catch(()=>{})
 }
 function histories(){return Object.fromEntries(Object.entries(packs).map(([l,v])=>[l,v[0]?.history||[]]))}
 function dictionary(){
  if(!G?.lang||G.lang==='ru')return null;
  return dictionaries.choose(packs[G.lang], [...G.links.values()].map(link=>link.langs?.[G.lang]||[]))
 }
 function prepare(n){
  if(!G||Lesson.active)return;
  if(!G.lang){
    let o={};try{o=JSON.parse(readCase('rules7','{}'))||{}}catch{}
    G.lang=Object.hasOwn(langs,o.lang)?o.lang:Lang7.current();
    G.special=Object.hasOwn(min,o.special)?o.special:'classic';
    G.chance=[25,50,75,100].includes(o.chance)?o.chance:25;
    G.sel=CATEGORIES.includes(o.cat)?o.cat:'*';G.hint=o.hint!==false;G.desired=o.n===2?2:1;
  }
  if(!Object.hasOwn(min,G.special))G.special='classic';
  G.n=n>=5?(G.desired||1):1
 }
 function settings(n){
  if(Lesson.active)return '';
  prepare(n);
  const opt=(list,key)=>Object.entries(list).map(([v,t])=>`<option value="${v}" ${String(G[key])===v?'selected':''}>${t}</option>`).join('');
  const selected=G.special,allowed=min[selected]<=n;
  return `<label>Язык словаря<select onchange="Game7.choose('lang',this.value)">${opt(langs,'lang')}</select></label>
  <label>Особая роль<select onchange="Game7.choose('special',this.value)">${opt(names,'special')}</select></label>
  <p class="mut">${tips[selected]}</p>${selected!=='classic'?`<label>Шанс появления<select onchange="Game7.choose('chance',+this.value)">${opt({25:'25%',50:'50%',75:'75%',100:'100%'},'chance')}</select></label>${!allowed?`<p class="mut">От ${min[selected]} игроков · пока действует классика</p>`:''}`:''}`
 }
 function choose(key,value){G[key]=value;render()}
 function start(){
  if(Lesson.active)return Lesson.action({t:'start'});
  const count=G.players.filter(x=>x.on).length;
  if(count<3)return toast('Нужно минимум 3 игрока');
  prepare(count);
  const rules={cat:G.sel,n:G.n,hint:G.hint,lang:G.lang,special:count>=min[G.special]?G.special:'classic',chance:G.chance};
  if(!testRoom)saveCase('rules7',JSON.stringify({...rules,n:G.desired,special:G.special}));
  if(!online&&rules.special!=='classic'&&[...G.links.values()].some(l=>!l.langs))return toast('Особые роли требуют Beta 7 у всех игроков');
  if(online)return onlineAction({t:'start',...rules});
  act(0,{t:'start',...rules,mode:testRoom&&devOn?G.testRound:'random',fixed:testRoom&&devOn?testWord:''})
 }
 function report(v,nm){
  const f=v.final7;if(!f)return '';
  return `<div class="report7">${roles.includes(f.extra)?`<p><b>${names[f.extra]}</b> · <span translate="no">${nm(f.actor)}</span>${f.twin?' · <span translate="no">'+esc(f.twin)+'</span>':''}</p>`:''}
  ${(f.marks||[]).filter(([k])=>Object.hasOwn(marks,k)).map(([k,id],i)=>`<div style="animation-delay:${i*130}ms"><span>${marks[k]}</span><b translate="no">${nm(id)}</b></div>`).join('')}</div>`
 }
 function secret(v){
  if(!shown||v.role7!=='jester')return '';
  return `<small class="role7">${names.jester}</small><small>${tips.jester}</small>`
 }
 function guide(){
  modal(`<div class="guide" data-dismissible><h2>Особые роли</h2>${roles.map(k=>`<h3>${names[k]} · ${min[k]}+</h3><p>${tips[k]}</p>`).join('')}<p>Шут в компании из пяти человек выигрывает при трёх голосах против него. Четыре голоса — поражение.</p><p>Если особая роль выпала, раунда «Все импостеры» не будет.</p>${btn('Понятно','closeOv()')}</div>`)
 }
 async function copy(t){
  try{if(!window.NativeLAN?.copyLog?.(t))await navigator.clipboard.writeText(t);toast('Скопировано')}
  catch{modal(`<input readonly value="${esc(t)}" onclick="this.select()"><button onclick="closeOv()">OK</button>`)}
 }
 function share(){
  const code=String(V?.code);if(!/^[1-9]\d{3}$/.test(code))return;
  const link=ONLINE_BASE+'/join/'+code,qr=qrcode(0,'M');qr.addData(link);qr.make();
  modal(`<div class="guide" data-dismissible><h2>Код комнаты · ${code}</h2><div class="qr7">${qr.createSvgTag({scalable:true,margin:16})}</div>
    <p>Отсканируйте QR или вставьте ссылку в поле кода комнаты.</p>${btn('Скопировать ссылку',"Game7.copy('"+link+"')")}${btn('Закрыть','closeOv()','alt')}</div>`)
 }
 let last=0;
 function react(emoji){if(Date.now()-last<2200)return;last=Date.now();send({t:'chat',text:emoji})}
 function lobby(){return `<div class="signals7">${['👍','👀','🤡','🕵️'].map(e=>btn(e,"Game7.react('"+e+"')",'alt')).join('')}</div>${online?btn('QR и ссылка','Game7.share()','alt'):''}`}
 return {settings,choose,start,report,secret,guide,copy,lobby,share,react,histories,dictionary,prepare}
})();

