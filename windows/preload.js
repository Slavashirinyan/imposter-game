const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('NativeLAN',{
 oauth:(op,state)=>ipcRenderer.invoke('oauth5',op,state),
 onOAuth:fn=>ipcRenderer.on('oauth-ready',()=>fn()),
 readIdentity:()=>ipcRenderer.sendSync('identity5'),
 writeIdentity:value=>ipcRenderer.sendSync('identity5',value),
 version:()=>ipcRenderer.sendSync("app-version"),round:q=>ipcRenderer.sendSync('round',q),stop:()=>ipcRenderer.send('lan','stop'),startHost:()=>ipcRenderer.send('lan','host'),join:()=>ipcRenderer.send('lan','join'),joinAddress:a=>ipcRenderer.send('lan','join',a),accept:c=>ipcRenderer.send('lan','accept',c),send:(id,m)=>ipcRenderer.send('lan','send',id,m),secure:v=>ipcRenderer.sendSync('secure',v),checkUpdates:()=>ipcRenderer.invoke('updates:check'),
 installUpdate:version=>ipcRenderer.invoke('updates:install',version),
 updateProgress:callback=>{ipcRenderer.on('updates:progress',(_,percent)=>callback(percent))},
 copyLog:t=>ipcRenderer.sendSync('copy',t)
});
ipcRenderer.on('lan-event',(_, ...args)=>window.postMessage({type:'lan-event',args},'*'));
