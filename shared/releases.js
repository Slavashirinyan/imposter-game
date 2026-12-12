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
    const name=names[platform];
    let result=null, incomplete=false;
    for (const item of list) {
      if (!item || item.draft || typeof item.tag_name!=='string' || !item.tag_name.startsWith('v')) continue;
      const version=item.tag_name.slice(1);
      if (!parse(version) || compare(version,result?.version || current)<=0) continue;
      if (parse(current)[3]===3 && (item.prerelease || parse(version)[3]<3)) continue;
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
  async function check(current, platform, request=fetch) {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
    try {
      const r=await request(api,{redirect:'error',cache:'no-store',headers:{Accept:'application/vnd.github+json'},signal:controller.signal});
      if(!r.ok) throw Error('Release API unavailable');
      return select(await r.json(),current,platform);
    } finally {clearTimeout(timer)}
  }
  const lib={check,select,compare};
  if(typeof module!=='undefined' && module.exports) module.exports=lib;
  else root.ImposterReleases=lib;
})(globalThis);
