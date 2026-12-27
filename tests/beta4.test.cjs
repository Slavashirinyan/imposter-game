const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {compare}=require('../shared/releases.js');
const version=require('../version.json');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('shared/index.html');
function ui(extra={}) {
  const env=vm.createContext({
    testRoom:false, online:null, isHost:false, G:null, CATEGORIES:['Еда'],
    shown:false, cardAnim:0,shortRevision:x=>x,...extra
  });
  for(const key of ['esc','btn']){
    const line=html.split('\n').find(l=>l.startsWith('const '+key+'='));
    vm.runInContext(line,env);
  }
  vm.runInContext(read('shared/case/views.js'),env);
  return env;
}
function view(n=3){
  return {phase:'play',in:true,word:'СекретныйТест',cat:'КатегорияТест',
    players:Array.from({length:n},(_,id)=>({id,on:true,in:true,name:'Игрок'+id})),
    log:[],voted:[],imps:[],turn:0,you:0};
}
test('Beta v3 can discover this build and both packages agree',()=>{
  assert(compare(version.version,'0.2.3-beta.3')>0);
  assert(version.androidVersionCode>24);
  assert.equal(require('../windows/package.json').version,version.version);
  assert.ok(fs.existsSync(path.resolve(__dirname,'../windows/case.ico')));
});
test('all inline and external game scripts parse and local assets are bundled',()=>{
  const scripts=Array.from(html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g));
  assert(scripts.length>=6);
  for(const [,file,body] of scripts)new vm.Script(file?read('shared/'+file):body);
  const css=read('shared/case/dossier.css');
  for(const [,url] of css.matchAll(/url\(([^)]+)\)/g)){
    if(url.includes('data:'))continue;
    assert(!url.includes('://'));
    assert(fs.statSync(path.resolve(__dirname,'../shared/case',url)).size);
  }
  for(const name of ['suspects.png','noir.ogg','mark.png']){
    assert(fs.statSync(path.resolve(__dirname,'../shared/case',name)).size>1000);
  }
});
test('closed cards and spectators never render private values',()=>{
  const ctx=ui(),v=view();
  v.clue='ПодсказкаТест';
  const privateText=/СекретныйТест|КатегорияТест|ПодсказкаТест/;
  for(const phase of ['play','vote','guess']){
    v.phase=phase;
    assert.doesNotMatch(ctx.page(v),privateText);
  }
  ctx.shown=true;
  assert.match(ctx.page(v),/СекретныйТест/);
  v.imp=true;
  assert.doesNotMatch(ctx.page(v),/СекретныйТест/);
  assert.match(ctx.page(v),/ПодсказкаТест/);
  v.in=false;
  assert.doesNotMatch(ctx.page(v),privateText);
});
test('the host can configure only a sufficiently populated room',()=>{
  const ctx=ui({isHost:true,G:{sel:'*',n:1,hint:true}});
  assert.match(ctx.lobbyView(view(2)),/onclick="start\(\)" disabled/);
  assert.doesNotMatch(ctx.lobbyView(view(3)),/value="2"/);
  assert.match(ctx.lobbyView(view(5)),/value="2"/);
  assert.equal(ctx.lobbyView(view(12)).match(/class="person /g).length,12);
  ctx.isHost=false;
  assert.doesNotMatch(ctx.lobbyView(view()),/onclick="start/);
});
test('ballots exclude self and spectators, guard IDs and escape names and associations',()=>{
  const ctx=ui(),v=view(5);
  v.phase='vote';v.players[1].name='<img>';v.players[3].in=false;
  v.players[4].id='";alert(0)';
  v.log=[{n:'<i>',x:'<script>'}];
  const markup=ctx.page(v);
  assert.doesNotMatch(markup,/<img>|<script>|alert\(0\)|id:0\}/);
  assert.equal(markup.match(/class="alt ballot"/g).length,2);
  v.voted=[0];
  assert.doesNotMatch(ctx.page(v),/alt ballot/);
  assert.match(ctx.page(v),/Ваш голос принят/);
});
test('both modes preserve their join routes and LAN manual discovery',()=>{
  const ctx=ui();
  assert.match(ctx.menu(),/joinOnline\(\)/);
  vm.runInContext("netMode='lan'",ctx);
  for(const route of ['joinLan()','joinManual()','createLan()'])assert(ctx.menu().includes(route));
});

