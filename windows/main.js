const {app,BrowserWindow,ipcMain,clipboard,shell}=require('electron');
const net=require('node:net'),udp=require('node:dgram'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
// Keep Electron's v6 data directory, including encrypted login and local storage.
if(app.isPackaged){
  const legacy=path.join(app.getPath('appData'),'Imposter');
  require('node:fs').mkdirSync(legacy,{recursive:true});
  app.setPath('userData',legacy);
}
let win,server,discovery,seq=0,epoch=0,search;const peers=new Map(),pending=new Map();
const emit=(...a)=>{if(win&&!win.isDestroyed())win.webContents.send('lan-event',...a)};
const err=e=>emit('error',String(e.message||e),'');
function attach(s,id,handle){let buf='';peers.set(id,s);s.setEncoding('utf8');s.on('data',chunk=>{buf+=chunk;if(buf.length>1048576)return s.destroy();let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).replace(/\r$/,'');buf=buf.slice(i+1);handle(line)}});s.on('error',err);s.on('close',()=>{peers.delete(id);for(const [c,v] of pending)if(v===id)pending.delete(c);emit('closed','',id)});}
const write=(s,m)=>s?.write(m+'\n');
function host(){if(server)return err('Сервер уже запущен');server=net.createServer(s=>{const id=String(++seq);let hello=false,accepted=false;s.setTimeout(120000,()=>s.destroy());attach(s,id,line=>{if(!hello){if(line!=='HELLO')return s.destroy();hello=true;let c;do{c=String(crypto.randomInt(1000,10000))}while(pending.has(c));pending.set(c,id);write(s,'CODE:'+c)}else if(![...pending.values()].includes(id)){emit('message',line,id)}})});server.on('error',err);server.listen(37842,'0.0.0.0',()=>{discovery=udp.createSocket('udp4');discovery.on('error',err);discovery.on('message',(m,r)=>{if(m.toString()==='IMPOSTER_DISCOVER')discovery.send('IMPOSTER_HOST',r.port,r.address)});discovery.bind(37841,()=>emit('hostStarted','',''))})}
function connectHost(address){const s=net.createConnection(37842,address);let phase=0;s.setTimeout(120000,()=>s.destroy());attach(s,'host',line=>{if(phase===0&&line.startsWith('CODE:')){phase=1;emit('code',line.slice(5),'')}else if(phase===1&&line==='ACCEPT'){phase=2;s.setTimeout(0);emit('accepted','','host')}else if(phase===2)emit('message',line,'host')});s.on('connect',()=>write(s,'HELLO'))}
function join(manual){if(manual){connectHost(manual);return;}const gen=epoch;const d=search=udp.createSocket('udp4');let done=false;const timer=setTimeout(()=>{if(!done&&gen===epoch){done=true;d.close();err('Хост не найден')}},5000);d.on('error',e=>{if(!done){done=true;clearTimeout(timer);d.close();err(e)}});d.on('message',(m,r)=>{if(gen!==epoch||done||m.toString()!=='IMPOSTER_HOST')return;done=true;clearTimeout(timer);d.close();connectHost(r.address)});d.bind(0,()=>{d.setBroadcast(true);const targets=new Set(['255.255.255.255']);for(const list of Object.values(os.networkInterfaces()))for(const n of list||[]){if(n.family==='IPv4'&&!n.internal){const a=n.address.split('.').map(Number),b=n.netmask.split('.').map(Number);targets.add(a.map((v,i)=>v|(~b[i]&255)).join('.'))}}for(const t of targets)d.send('IMPOSTER_DISCOVER',37841,t,()=>{})})}
ipcMain.on('lan',(_,op,a,b)=>{try{if(op==='host')host();else if(op==='join')join(a);else if(op==='stop'){epoch++;try{search?.close()}catch{};search=null;for(const s of peers.values())s.destroy();peers.clear();pending.clear();try{server?.close()}catch{};try{discovery?.close()}catch{};server=discovery=null;}else if(op==='accept'){const id=pending.get(a),s=peers.get(id);if(!s)return err('Код не найден или истёк');pending.delete(a);s.setTimeout(0);emit('hostPeer','',id);write(s,'ACCEPT')}else if(op==='send')write(peers.get(a),b)}catch(e){err(e)}});
ipcMain.on('identity5',(e,value)=>{
  const fs=require('node:fs'),safe=require('electron').safeStorage;
  const file=path.join(app.getPath('userData'),'session5');
  e.returnValue = identity();
  function identity(){
    try{
      if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||!e.senderFrame.url.startsWith('file:'))return false;
      if(value===''){fs.rmSync(file,{force:true});return true}
      if(!safe.isEncryptionAvailable())return false;
      if(value===undefined)return fs.existsSync(file)?safe.decryptString(fs.readFileSync(file)):'';
      if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))return false;
      const tmp=file+'.tmp';
      fs.writeFileSync(tmp,safe.encryptString(value),{mode:0o600,flush:true});
      fs.renameSync(tmp,file);return true;
    }catch{return false}
  }
});
require('./updater').registerUpdater(()=>win);
async function askNotifications(){
 const fs=require('node:fs'), file=path.join(app.getPath('userData'),'notification-preferences.json');
 try { if(fs.existsSync(file))return; const result=await require('electron').dialog.showMessageBox(win,{type:'question',title:'Уведомления',message:'Разрешить уведомления игры?',detail:'Для будущих обновлений и приглашений. Это можно отключить в настройках Windows.',buttons:['Разрешить','Не сейчас'],defaultId:0,cancelId:1});fs.writeFileSync(file,JSON.stringify({allowed:result.response===0})); } catch(e){console.warn('Notification preferences unavailable');}
}
ipcMain.on('app-version' ,e=>e.returnValue=app.getVersion());
ipcMain.on('secure',(e,v)=>{win.setContentProtection(!!v);e.returnValue=true});ipcMain.on('copy',(e,t)=>{clipboard.writeText(String(t));e.returnValue=true});
app.whenReady().then(()=>{win=new BrowserWindow({width:1180,height:820,minWidth:360,minHeight:520,backgroundColor:'#271f18',icon:path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),'shared','case','mark.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',(e,url)=>{e.preventDefault();try{const u=new URL(url);if(u.protocol==='https:'&&(['github.com','t.me'].includes(u.hostname)||/^https:\/\/imposter-server-v2\.imposter-64a7ce48\.workers\.dev\/api\/v5\/open\?state=[a-f0-9]{64}$/.test(url)))shell.openExternal(url)}catch{}});win.webContents.once('did-finish-load',()=>askNotifications());win.loadFile(path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),'shared','index.html'))});app.on('window-all-closed',()=>{for(const s of peers.values())s.destroy();server?.close();discovery?.close();app.quit()});

const {spawn}=require('node:child_process');
let roundProc, roundPending=[], roundBuffer='';
function roundFail(){for(const e of roundPending.splice(0))e.returnValue=JSON.stringify({ok:false,error:'Python backend unavailable'});roundProc=null;roundBuffer='';}
ipcMain.on('round',(e,raw)=>{try{if(!roundProc){const exe=path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),'backend','round-engine.exe');roundProc=spawn(exe,[],{windowsHide:true,stdio:['pipe','pipe','ignore']});roundProc.stdout.setEncoding('utf8');roundProc.stdout.on('data',chunk=>{roundBuffer+=chunk;let i;while((i=roundBuffer.indexOf('\n'))>=0){const line=roundBuffer.slice(0,i);roundBuffer=roundBuffer.slice(i+1);const ev=roundPending.shift();if(ev)ev.returnValue=line;}});roundProc.on('error',roundFail);roundProc.on('exit',roundFail);roundProc.stdin.on('error',roundFail);}roundPending.push(e);roundProc.stdin.write(raw+'\n');}catch{roundFail();e.returnValue=JSON.stringify({ok:false,error:'Python backend unavailable'});}});
app.on('before-quit',()=>roundProc?.kill());

// One ephemeral loopback listener. Never pass session tokens through the browser.
let authListener, authTimer, authState, authResult='';
function stopAuth(){
 clearTimeout(authTimer);
 authState=null;
 const server=authListener;
 authListener=null;
 if(server){server.close();server.closeAllConnections()}
}
ipcMain.handle('oauth5',async(e,op,state)=>{
 if(!win||win.isDestroyed()||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||!e.senderFrame.url.startsWith('file:'))return false;
 if(op==='take'){const v=authResult;authResult='';return v}
 if(op==='begin'){
  stopAuth();authResult='';
  return new Promise(resolve=>{
   const listener=authListener=require('node:http').createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Connection','close');
    const match=/^\/oauth\/([a-f0-9]{64})\/([a-f0-9]{64})$/.exec(req.url);
    if(listener!==authListener||req.method!=='GET'||req.headers.host!=='127.0.0.1:'+listener.address().port||!match||match[1]!==authState){
     res.writeHead(404);res.end();return
    }
    authState=null;authResult=match[1]+'/'+match[2];
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end('<meta charset="utf-8"><script>history.replaceState(null,"","/")</script><body style="background:#231c17;color:#ffedcc;padding:10%;font:20px sans-serif">Ответ передан в игру. Эту вкладку можно закрыть.</body>');
    listener.close();clearTimeout(authTimer);authListener=null;
    if(win&&!win.isDestroyed()){
     if(win.isMinimized())win.restore();
     win.show();win.focus();win.webContents.send('oauth-ready')
    }
   });
   listener.on('error',()=>{if(listener===authListener)stopAuth();resolve(false)});
   listener.listen(0,'127.0.0.1',()=>{
    if(listener!==authListener)return resolve(false);
    authTimer=setTimeout(stopAuth,13*60000);
    resolve(String(listener.address().port))
   })
  })
 }
 if(op==='cancel'){stopAuth();authResult='';return true}
 if(op==='open'&&authListener&&/^[a-f0-9]{64}$/.test(state)){
  authState=state;
  await shell.openExternal('https://imposter-server-v2.imposter-64a7ce48.workers.dev/api/v5/open?state='+state);
  return true
 }
 return false
});
app.on('before-quit',stopAuth);

