const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const os=require('node:os');
const crypto=require('node:crypto');
const {compare,select,check}=require('../shared/releases');
const {download}=require('../windows/updater');
const payload=Buffer.from('test-only application data');
const digest='sha256:'+crypto.createHash('sha256').update(payload).digest('hex');
const release=(tag_name, draft=false)=>({
  tag_name,draft,prerelease:tag_name.includes('-'),
  assets:['Android.apk','Windows-Setup.exe','Windows-Portable.exe'].map(file=>{
    const name='Imposter-'+file;
    return {name,size:payload.length,state:'uploaded',digest,
      browser_download_url:'https://github.com/Slavashirinyan/imposter-game/releases/download/'+tag_name+'/'+name};
  })
});
const current='0.2.2-beta.3';
const latest=()=>release('v0.2.2-beta.10');
const asset=select([latest()],current,'setup');
test('stable and beta ordering, draft exclusion, all three packages',()=>{
  assert(compare('0.2.2','0.2.2-rc.99')>0);
  assert(compare('0.2.2-beta.10','0.2.2-beta.9')>0);
  assert(compare('0.10.1','0.9.99')>0);
  const list=[release('v2.2.2',true),latest(),release('v0.2.2-beta.4'),release('v0.2.1-beta.2'),release('v../bad')];
  for(const platform of ['setup','portable','android']) {
    const item=select(list,current,platform);
    assert.equal(item.version,'0.2.2-beta.10');
    assert(item.url.toLowerCase().includes(platform));
    assert.equal(select(list,item.version,platform),null);
    assert.equal(select(list,'0.2.0',platform),null);
  }
  assert.equal(select([release('v0.2.2')],current,'android').version,'0.2.2');
});
test('missing hash, wrong URL and untrusted size fail closed',async()=>{
  for (const props of [{digest:null},{state:'open'},{browser_download_url:'https://example.org/Bad.exe'},{size:-1},{size:1e9}]) {
    const r=latest();Object.assign(r.assets[1],props);
    assert.throws(()=>select([r],current,'setup'));
  }
  await assert.rejects(check(current,'setup',async()=>new Response('',{status:403})));
  const r=await check(current,'setup',async url=>{
    assert(url.includes('/releases?'));
    return Response.json([latest()]);
  });
  assert.deepEqual(r,asset);
});
test('Windows stream, redirect, size, hash, no overwrite, cleanup',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'imposter-test-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const target=path.join(dir,'test.exe');
  const progress=[];
  const ok=async()=>new Response(payload);
  const ready=url=>url===asset.url?Response.redirect('https://release-assets.githubusercontent.com/path'):ok();
  await download(asset,target,n=>progress.push(n),ready);
  assert.equal(progress.at(-1),100);
  await assert.rejects(download(asset,target,()=>{},ok));
  assert.deepEqual(await fs.readFile(target),payload);
  await fs.unlink(target);
  for(const request of [async()=>new Response('short'),async()=>new Response(Buffer.alloc(payload.length)),
    async()=>new Response(Buffer.alloc(payload.length+1)),async()=>Response.redirect('https://example.org/file'),
    async()=>Response.redirect('http://github.com/path')]) {
    await assert.rejects(download(asset,target,()=>{},request));
    assert.deepEqual(await fs.readdir(dir),[]);
  }
});

test('Electron main process rejects untrusted frames and launches only the offered release',async t=>{
  const Module=require('node:module');
  const handlers=new Map(),opened=[];
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'imposter-electron-'));
  const previous=Object.getOwnPropertyDescriptor(process,'platform');
  const portable=process.env.PORTABLE_EXECUTABLE_FILE;
  const originalLoad=Module._load;
  const oldFetch=global.fetch;
  t.after(async()=>{
    Module._load=originalLoad;
    Object.defineProperty(process,'platform',previous);
    if(portable===undefined) delete process.env.PORTABLE_EXECUTABLE_FILE;
    else process.env.PORTABLE_EXECUTABLE_FILE=portable;
    global.fetch=oldFetch;
    await fs.rm(tmp,{recursive:true,force:true});
  });
  Object.defineProperty(process,'platform',{value:'win32'});
  delete process.env.PORTABLE_EXECUTABLE_FILE;
  const sender={mainFrame:{},isDestroyed:()=>false,send:()=>{}};
  const event={sender,senderFrame:sender.mainFrame};
  const mock={
    app:{isPackaged:false,getPath:()=>tmp,getVersion:()=>current,quit:()=>opened.push('closed')},
    shell:{openPath:async file=>{opened.push(await fs.readFile(file));return ''}},
    ipcMain:{handle:(key,fn)=>handlers.set(key,fn)}
  };
  Module._load=function(name,...args){return name==='electron'?mock:originalLoad.call(this,name,...args)};
  require('../windows/updater').registerUpdater(()=>({webContents:sender}));
  Module._load=originalLoad;
  const check=handlers.get('updates:check'),install=handlers.get('updates:install');
  global.fetch=async url=>url===asset.url?new Response(payload):Response.json([latest()]);
  await assert.rejects(check({...event,senderFrame:{}}));
  await assert.rejects(install(event,asset.version));
  assert.deepEqual(await check(event),asset);
  await assert.rejects(install(event,'v7.0.1'));
  assert.equal(opened.length,0);
  assert.equal(await install(event,asset.version),'opened');
  assert.deepEqual(opened,[payload,'closed']);
});

test('Windows checks via Chromium first and uses Node on a network failure', async t=>{
  const before=global.fetch;
  t.after(()=>{global.fetch=before});
  let used=0;
  global.fetch=async()=>{used++;return Response.json([latest()])};
  const network={fetch:async (url,opts)=>{
    assert.equal(new URL(url).hostname,'api.github.com');
    assert.equal(opts.credentials,'omit');
    assert.ok(opts.headers['User-Agent']);
    return Response.json([release('v'+current)]);
  }};
  assert.equal(await check(current,'setup',null,network),null);
  assert.equal(used,0);
  network.fetch=async()=>{throw Error('net::ERR_NAME_NOT_RESOLVED')};
  assert.deepEqual(await check(current,'setup',null,network),asset);
  assert.equal(used,1);
  network.fetch=async()=>new Response('',{status:403,headers:{'X-RateLimit-Remaining':'0'}});
  await assert.rejects(check(current,'setup',null,network),/RATE_LIMIT/);
  assert.equal(used,1);
});
test('release errors stay distinguishable from up-to-date',async()=>{
  for(const [response,error] of [[new Response('',{status:429}),/RATE_LIMIT/],
    [new Response('',{status:403}),/HTTP_403/],[new Response('<html>'),/BAD_RESPONSE/],
    [Response.json([]),/BAD_RESPONSE/]]) {
    await assert.rejects(check(current,'android',async()=>response),error);
  }
  await assert.rejects(check(current,'setup',async()=>{throw Error('net::ERR_CERT_AUTHORITY_INVALID')}),/TLS/);
  await assert.rejects(check(current,'setup',async()=>{throw Error('getaddrinfo EAI_AGAIN')}),/DNS/);
});
test('Chromium download follows only verified hosts and keeps digest validation',async t=>{
  const {transport}=require('../windows/updater');
  const {EventEmitter}=require('node:events');
  const {Readable}=require('node:stream');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'imp-download-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  let dest='https://example.org/wrong.exe';
  const hits=[];
  const network={request:opts=>{
    hits.push(opts.url);
    assert.equal(opts.redirect,'manual');
    const req=new EventEmitter();
    req.setHeader=()=>{};
    req.abort=()=>req.emit('close');
    req.end=()=>{
      if(opts.url===asset.url) req.emit('redirect',302,'GET',dest);
      else req.emit('response',Object.assign(Readable.from([payload]),{statusCode:200}));
    };
    return req;
  }};
  const target=path.join(dir,'data');
  await assert.rejects(download(asset,target,()=>{},transport(network)),/Unexpected redirect/);
  assert.deepEqual(hits,[asset.url]);
  dest='https://release-assets.githubusercontent.com/file';
  await assert.rejects(download({...asset,hash:'0'.repeat(64)},target,()=>{},transport(network)),/Invalid digest/);
  await download(asset,target,()=>{},transport(network));
  assert.deepEqual(await fs.readFile(target),payload);
});
