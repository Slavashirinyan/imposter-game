// Shared by the Android WebView, Electron main process and tests.
(function (root) {
  'use strict';
  const repo = 'Slavashirinyan/imposter-game';
  const api = 'https://api.github.com/repos/' + repo + '/releases?per_page=100';
  const names = {
    android: 'Imposter-Android.apk',
    setup: 'Imposter-Windows-Setup.exe',
    portable: 'Imposter-Windows-Portable.exe'
  };
  function parse(s) {
    const m = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})(?:-(alpha|beta|rc)\.(0|[1-9]\d{0,8}))?$/.exec(s);
    return m && [+m[1], +m[2], +m[3], ({alpha:0,beta:1,rc:2})[m[4]] ?? 3, +(m[5] || 0)];
  }
  function compare(a,b) {
    const x=parse(a), y=parse(b);
    if (!x || !y) throw Error('Invalid version');
    for (let i=0; i<x.length; ++i) if(x[i]!==y[i]) return x[i]-y[i];
    return 0;
  }
  function select(list, current, platform) {
    if (!Array.isArray(list) || !parse(current) || !Object.prototype.hasOwnProperty.call(names,platform)) throw Error('Invalid release data');
    const old=names[platform],modern=old.replace("Imposter-","Bunkro-");
    let result=null, incomplete=false;
    for (const item of list) {
      if (!item || item.draft || typeof item.tag_name!=='string' || !item.tag_name.startsWith('v')) continue;
      const version=item.tag_name.slice(1);
      if (!parse(version) || compare(version,result?.version || current)<=0) continue;
      if (parse(current)[3]===3 && (item.prerelease || parse(version)[3]<3)) continue;
      const name=Array.isArray(item.assets)&&item.assets.some(a=>a?.name===modern)?modern:old;
      const asset=Array.isArray(item.assets) && item.assets.find(a=>a?.name===name);
      const url='https://github.com/'+repo+'/releases/download/v'+version+'/'+name;
      if (!asset || asset.state!=='uploaded' || asset.browser_download_url!==url ||
          !Number.isSafeInteger(asset.size) || asset.size<=0 || asset.size>536870912 ||
          !/^sha256:[0-9a-f]{64}$/.test(asset.digest)) { incomplete=true; continue; }
      result={platform,version,url,size:asset.size,hash:asset.digest.slice(7)};
    }
    if (!result && incomplete) throw Error('Missing verified asset');
    return result;
  }
  // Keep the Electron transport here: installed Beta 3 also loads this file
  // in its main process from resources/shared. Never give the renderer IPC URLs.
  function desktopNetwork() {
    if (typeof module==='undefined' || !module.exports || typeof process==='undefined' ||
        process.type!=='browser' || !process.versions?.electron) return null;
    return require('electron').net;
  }
  async function readList(request,desktop) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),16000);
    try {
      const headers={Accept:'application/vnd.github+json'};
      if(desktop) headers['User-Agent']='Imposter-Game-Updater/1.0';
      const r=await request(api,{redirect:'error',cache:'no-store',credentials:'omit',headers,signal:controller.signal});
      if(!r.ok) {
        if(r.status===429 || (r.status===403 && (r.headers.get('x-ratelimit-remaining')==='0' ||
           r.headers.has('retry-after')))) throw Error('RATE_LIMIT');
        throw Error('HTTP_'+r.status);
      }
      let items;
      try { items=await r.json(); }
      catch { throw Error('BAD_RESPONSE'); }
      if(!Array.isArray(items) || !items.some(r=>typeof r?.tag_name==='string' && !r.draft &&
          r.tag_name.startsWith('v') && parse(r.tag_name.slice(1)))) throw Error('BAD_RESPONSE');
      return items;
    } catch(error) {
      if(controller.signal.aborted) throw Error('TIMEOUT');
      const msg=String(error?.message || '');
      if(/^(RATE_LIMIT|HTTP_\d{3}|BAD_RESPONSE)$/.test(msg)) throw error;
      const cause=String(error?.cause?.code || '')+' '+msg;
      if(/CERT|SSL|TLS/i.test(cause)) throw Error('TLS');
      if(/EAI_AGAIN|ENOTFOUND|NAME_NOT_RESOLVED/i.test(cause)) throw Error('DNS');
      if(/TIMED_OUT|TIMEOUT/i.test(cause)) throw Error('TIMEOUT');
      throw Error('NETWORK');
    } finally {clearTimeout(timer)}
  }
  async function direct(current,platform,request,network=desktopNetwork()) {
    let list;
    if(request || !network) list=await readList(request || fetch,!!network);
    else {
      try {
        list=await readList((url,opts)=>network.fetch(url,opts),true);
      } catch(first) {
        if(first.message==='RATE_LIMIT' || /^HTTP_4/.test(first.message)) throw first;
        try { list=await readList(fetch,true); }
        catch(second) {
          if(first.message==='TLS' && !/^(HTTP_|RATE_LIMIT)/.test(second.message)) throw first;
          throw second;
        }
      }
    }
    return select(list,current,platform);
  }
  async function check(current,platform,request,network=desktopNetwork(),backup) {
    try {return await direct(current,platform,request,network)}
    catch(original){
      if(!backup || !/^(RATE_LIMIT|HTTP_|NETWORK|DNS|TIMEOUT|BAD_RESPONSE|TLS)/.test(original.message))throw original;
      try{
        const mirror='https://imposter-server-v2.imposter-64a7ce48.workers.dev/api/v7/releases';
        const list=await readList((_,opts)=>backup(mirror,opts),!!network);
        return select(list,current,platform);
      }catch{throw original}
    }
  }
  const lib={check,select,compare};
  if(typeof module!=='undefined' && module.exports) module.exports=lib;
  else root.ImposterReleases=lib;
})(globalThis);
