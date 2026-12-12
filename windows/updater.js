'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');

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
  const {app,ipcMain,shell,dialog}=require('electron');
  const releases=require(path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),'shared','releases.js'));
  const platform=process.env.PORTABLE_EXECUTABLE_FILE?'portable':'setup';
  let offer=null, busy=false;
  const isMain=e=>e.sender===getWindow()?.webContents && e.senderFrame===e.sender.mainFrame;
  ipcMain.handle('updates:check',async e=>{
    if(!isMain(e) || busy || process.platform!=='win32') throw Error('Unavailable');
    offer=await releases.check(app.getVersion(),platform);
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
      await download(asset,target,p=>{ if(!e.sender.isDestroyed()) e.sender.send('updates:progress',p) });
      if (!isMain(e) || await shell.openPath(target)) throw Error('Launch failed');
      app.quit();
      return 'opened';
    } catch (error) {
      if(folder) await fs.rm(folder,{recursive:true,force:true}).catch(()=>{});
      throw error;
    } finally { busy=false; }
  });
}
module.exports={download,registerUpdater};
