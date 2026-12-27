'use strict';
const THEMES=[
  ['paper','Классика','#ebd5ae'],['night','Ночная смена','#27201c'],
  ['noir','Нуар','#181818'],['archive','Архив','#ced1ac']
];
let theme='paper', soundContext, noiseBuffer, music, trackSource, hasInput=false;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function readCase(key,fallback) {
  try{return localStorage.getItem('case.'+key)??fallback}catch{return fallback}
}
function saveCase(key,value) {try{localStorage.setItem('case.'+key,value)}catch{}}
function themeBar(){
  return `<div class="palette">${THEMES.map(([k,label,color])=>`<button data-k="${k}" aria-pressed="${k===theme}" class="alt" onclick="setTheme('${k}')"><i style="background:${color}"></i>${label}</button>`).join('')}</div>`;
}
function setTheme(k){
  const pick=THEMES.find(t=>t[0]===k)||THEMES[0];
  document.documentElement.dataset.t=theme=pick[0];
  $('#tc').content=pick[2];
  try{localStorage.setItem('theme',theme)}catch{}
  document.querySelectorAll('.palette button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===theme)));
}
function ensureAudio(){
  if(!hasInput||document.hidden)return;
  if(!soundContext && window.AudioContext){
    try{soundContext=new AudioContext()}catch{return}
  }
  if(soundContext?.state==='suspended')soundContext.resume().catch(()=>{});
}
function fx(kind){
  const level=Number($('#fxVolume').value)/100;
  if(!level||document.hidden)return;
  ensureAudio();
  const a=soundContext;
  if(!a||a.state==='closed')return;
  if(!noiseBuffer){
    noiseBuffer=a.createBuffer(1,Math.floor(.4*a.sampleRate),a.sampleRate);
    const samples=noiseBuffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  function burst(delay,length,hz,volume,band){
    const t=a.currentTime+delay;
    const source=a.createBufferSource(),filter=a.createBiquadFilter(),amp=a.createGain();
    source.buffer=noiseBuffer;
    filter.type=band?'bandpass':'lowpass';
    filter.frequency.setValueAtTime(hz,t);
    filter.frequency.exponentialRampToValueAtTime(hz*.46,t+length);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(volume*level,t+.004);
    amp.gain.exponentialRampToValueAtTime(.0001,t+length);
    source.connect(filter).connect(amp).connect(a.destination);
    source.start(t);source.stop(t+length);
  }
  if(kind==='paper'){
    burst(0,.18,3700,.23,true);burst(.065,.23,1700,.31,true);
  }else if(kind==='stamp'){
    burst(0,.20,340,2.5,false);burst(.018,.09,1700,.36,true);burst(.09,.09,440,.68,false);
  }else{
    burst(0,.065,2600,.30,true);burst(.022,.05,700,.44,false);
  }
}
function syncMusic(){
  const level=Number($('#scoreVolume').value)/100;
  if(!level||!hasInput||V||document.hidden){music?.pause();return}
  if(!music){
    music=new Audio();
    music.loop=true;
    const src='case/noir.ogg';
    // A blob avoids HTTP byte-range requests against Android's bundled WebView assets.
    if(location.hostname==='appassets.androidplatform.net'){
      trackSource=fetch(src).then(r=>{if(!r.ok)throw Error();return r.blob()})
        .then(b=>{music.src=URL.createObjectURL(b);trackSource=null;syncMusic()})
        .catch(()=>{trackSource=null;music=null;toast('Не удалось загрузить музыку')});
    }else music.src=src;
  }
  music.volume=level*.65;
  if(!trackSource&&music.paused)music.play().catch(e=>{
    if(e.name!=='AbortError'&&e.name!=='NotAllowedError')toast('Устройство не смогло воспроизвести музыку');
  });
}
let frame=0,moveX=0,moveY=0,tiltOrigin;
function movePoster(x,y){
  moveX=Math.min(1,Math.max(-1,x));moveY=Math.min(1,Math.max(-1,y));
  if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    const art=$('#evidence');
    if(art)art.style.transform=`translate3d(${moveX*5}px,${moveY*4}px,0) rotate(${moveX*.75}deg)`;
  });
}
function pointerMotion(e){
  if(e.pointerType==='mouse')movePoster(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1);
}
function tiltMotion(e){
  if(!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return;
  tiltOrigin||=e.beta;
  movePoster(e.gamma/20,(e.beta-tiltOrigin)/25);
}
function refreshMotion(){
  const enabled=!document.hidden&&!V&&$('#parallax').checked&&!reducedMotion.matches&&!document.documentElement.classList.contains('perfMotion');
  const listen=enabled?'addEventListener':'removeEventListener';
  window[listen]('pointermove',pointerMotion);
  window[listen]('deviceorientation',tiltMotion);
  if(!enabled){
    cancelAnimationFrame(frame);
    frame=0;tiltOrigin=null;
    $('#evidence')?.style.removeProperty('transform');
  }
}
function onScene(phase,previous){
  if(previous){
    fx(phase==='end'||phase==='vote'?'stamp':'paper');
    if(!chatOpen)window.scrollTo(0,0);
  }
  refreshMotion();syncMusic();
}
function initCase(){
  const old=document.documentElement.dataset.t;
  setTheme(old==='black'?'noir':old);
  netMode=readCase('mode','online')==='lan'?'lan':'online';
  myName=readCase('name','').slice(0,16);
  for(const key of ['vibe','parallax']){
    const f=$('#'+key);
    f.checked=readCase(key,'true')==='true';
    f.onchange=()=>{saveCase(key,f.checked);refreshMotion()};
  }
  $('#vibeRow').hidden=typeof window.NativeLAN?.haptic!=='function';
  for(const key of ['fx','score']){
    const slider=$('#'+key+'Volume'),label=$('#'+key+'Level');
    slider.value=readCase(key,slider.value);
    label.value=slider.value+'%';
    slider.oninput=()=>{
      label.value=slider.value+'%';
      saveCase(key,slider.value);
      hasInput=true;
      if(key==='score')syncMusic();
    };
    if(key==='fx')slider.onchange=()=>fx('stamp');
  }
  function unlock(){
    hasInput=true;
    if(+$('#fxVolume').value)ensureAudio();
    syncMusic();
  }
  document.addEventListener('pointerdown',unlock,{passive:true});
  document.addEventListener('keydown',unlock);
  document.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b||b.disabled)return;
    const big=b.matches('.stamp,.ballot');
    fx(big?'stamp':b.matches('#card,[data-mode],#settingsBtn')?'paper':'key');
    if((big||b.id==='card')&&$('#vibe').checked)window.NativeLAN?.haptic?.();
  },true);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){hideSecret();soundContext?.suspend().catch(()=>{})}
    refreshMotion();syncMusic();
  });
  reducedMotion.addEventListener?.('change',refreshMotion);
  window.addEventListener('blur',hideSecret);
}
