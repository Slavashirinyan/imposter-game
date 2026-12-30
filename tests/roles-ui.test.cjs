const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('retired mode falls back to classic without changing language or exposing other players', () => {
  let guide, request;
  const ctx = vm.createContext({
    G: {players: Array.from({length:6},()=>({on:true}))},
    Lesson:{active:false}, CATEGORIES:[], Lang7:{current:()=>'ru'},
    shown:true, online:true, testRoom:false, saveCase:()=>{},
    onlineAction: msg=>{ request=msg },
    readCase:(key,otherwise)=>key==='rules7'?'{"special":"traitor","lang":"en"}':otherwise,
    dictionaries:{refresh:async()=>{throw Error('offline')}},
    fetch:()=>{}, btn:()=>'', modal:s=>{guide=s}
  });
  vm.runInContext(fs.readFileSync(require.resolve('../shared/case/seven.js'),'utf8')+';this.game=Game7;',ctx);
  const html=ctx.game.settings(6);
  ctx.game.guide();
  for (const view of [html,guide]) {
    assert.doesNotMatch(view,/traitor|Предатель/);
    assert.match(view,/Шут/);
    assert.match(view,/Двойник/);
  }
  assert.equal(ctx.G.special,'classic');
  ctx.G.special='traitor';
  ctx.game.start();
  assert.equal(request.special,'classic');
  assert.equal(request.lang,'en');
  assert.equal(ctx.game.secret({role7:'traitor',accomplices:[1]}),'');
  assert.match(ctx.game.secret({role7:'jester'}),/Шут/);
});
