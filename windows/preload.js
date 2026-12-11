const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('NativeLAN',{
 version:()=>ipcRenderer.sendSync("app-version"),round:q=>ipcRenderer.sendSync('round',q),stop:()=>ipcRenderer.send('lan','stop'),startHost:()=>ipcRenderer.send('lan','host'),join:()=>ipcRenderer.send('lan','join'),joinAddress:a=>ipcRenderer.send('lan','join',a),accept:c=>ipcRenderer.send('lan','accept',c),send:(id,m)=>ipcRenderer.send('lan','send',id,m),secure:v=>ipcRenderer.sendSync('secure',v),cpu:()=>ipcRenderer.sendSync('cpu'),copyLog:t=>ipcRenderer.sendSync('copy',t)
});
ipcRenderer.on('lan-event',(_, ...args)=>window.postMessage({type:'lan-event',args},'*'));
