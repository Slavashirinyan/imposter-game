'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');

// Electron 35 net.fetch does not expose manual redirects reliably.
// Use net.request to vet every redirect before requesting the next hop.
function systemRequest(net,url,signal) {
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const req=net.request({url,method:'GET',credentials:'omit',redirect:'manual',cache:'no-store'});
    req.setHeader('User-Agent','Imposter-Game-Updater/1.0');
    const stop=()=>{ reject(signal.reason); req.abort(); };
    signal.addEventListener('abort',stop,{once:true});
    req.once('close',()=>signal.removeEventListener('abort',stop));
    req.on('error',reject);
    req.once('redirect',(status,_method,location)=>{
      resolve({status,headers:new Headers({location})});
      req.abort();
    });
    req.once('response',body=>{
      if(body.statusCode!==200) {
        reject(Error('Download HTTP '+body.statusCode));
        req.abort();
      } else resolve({status:200,body});
    });
    req.end();
  });
}

function transport(net) {
  return async (url,options)=>{
    if(net?.request) {
      try { return await systemRequest(net,url,options.signal); }
      catch(error) {
        if(options.signal.aborted || error.message.startsWith('Download HTTP')) throw error;
      }
    }
    return fetch(url,{...options,credentials:'omit',headers:{'User-Agent':'Imposter-Game-Updater/1.0'}});
  };
}

async function download(asset, target, progress, request=fetch) {
  let handle, complete=false;
  const signal=AbortSignal.timeout(300000);
  try {
    let url=asset.url, response;
    for (let i=0;i<4;++i) {
      response=await request(url,{signal,redirect:'manual'});
      if (![301,302,303,307,308].includes(response.status)) break;
      await response.body?.cancel();
      const next=new URL(response.headers.get('location') || '', url);
      if (next.protocol!=='https:' || next.port || next.username || next.password ||
          !['release-assets.githubusercontent.com','objects.githubusercontent.com','github.com'].includes(next.hostname))
        throw Error('Unexpected redirect');
      url=next.href;
    }
    if(response.status!==200 || !response.body) throw Error('Download failed');
    handle=await fs.open(target,'wx',0o600);
    const hash=createHash('sha256');
    let bytes=0, last=-1;
    for await (const chunk of response.body) {
      bytes+=chunk.length;
      if(bytes>asset.size) throw Error('Unexpected size');
      hash.update(chunk);
      await handle.writeFile(chunk);
      const percent=Math.floor(bytes*100/asset.size);
      if(last!==percent) progress(last=percent);
    }
    if(bytes!==asset.size || hash.digest('hex')!==asset.hash) throw Error('Invalid digest');
    await handle.sync();
    complete=true;
  } finally {
    if(handle) {
      await handle.close();
      if(!complete) await fs.unlink(target).catch(()=>{});
    }
  }
}

function registerUpdater(getWindow) {
  const {app,ipcMain,shell,dialog,net}=require('electron');
  const releases=require(path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),'shared','releases.js'));
  const platform=process.env.PORTABLE_EXECUTABLE_FILE?'portable':'setup';
  let offer=null, busy=false;
  const isMain=e=>e.sender===getWindow()?.webContents && e.senderFrame===e.sender.mainFrame;
  ipcMain.handle('updates:check',async e=>{
    if(!isMain(e) || busy || process.platform!=='win32') throw Error('Unavailable');
    offer=null;
    offer=await releases.check(app.getVersion(),platform,undefined,undefined,fetch);
    return offer;
  });
  ipcMain.handle('updates:install',async (e,version)=>{
    if(!isMain(e) || busy || !offer || offer.version!==version) throw Error('Invalid update');
    const asset=offer;
    busy=true;
    let folder;
    try {
      let target;
      if (platform==='portable') {
        const choice=await dialog.showSaveDialog(getWindow(),{
          title:'Сохранить новую Portable-версию отдельным файлом',
          defaultPath:path.join(path.dirname(process.env.PORTABLE_EXECUTABLE_FILE),'Imposter-Portable-v'+version+'.exe'),
          filters:[{name:'Приложение',extensions:['exe']}]
        });
        if (choice.canceled) return 'cancel';
        target=choice.filePath;
        if (path.extname(target).toLowerCase()!=='.exe') throw Error('Invalid extension');
      } else {
        folder=await fs.mkdtemp(path.join(app.getPath('temp'),'Imposter-'));
        target=path.join(folder,'Imposter-Windows-Setup.exe');
      }
      await download(asset,target,p=>{ if(!e.sender.isDestroyed()) e.sender.send('updates:progress',p) },transport(net));
      if (!isMain(e) || await shell.openPath(target)) throw Error('Launch failed');
      app.quit();
      return 'opened';
    } catch (error) {
      if(folder) await fs.rm(folder,{recursive:true,force:true}).catch(()=>{});
      if(error.code==='EEXIST')return 'exists';
      if(error.code==='ENOSPC')return 'disk';
      if(['EPERM','EACCES'].includes(error.code))return 'blocked';
      if(/digest|size/i.test(error.message))return 'digest';
      if(error.message==='Launch failed')return 'error';
      return 'network';
    } finally { busy=false; }
  });
}
module.exports={download,registerUpdater,transport};
