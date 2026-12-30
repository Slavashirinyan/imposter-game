const t=require('node:test'),assert=require('node:assert/strict');
const old=require('./fixtures/releases6.cjs'),app=require('../shared/releases.js');
const tag_name='v0.6.0-beta.7';
const prefix='https://github.com/Slavashirinyan/imposter-game/releases/download/'+tag_name+'/';
const files={android:'Android.apk',setup:'Windows-Setup.exe',portable:'Windows-Portable.exe'};
const assets=['Imposter','Bunkro'].flatMap(project=>Object.values(files).map(suffix=>{
 const name=project+'-'+suffix;
 return {name,state:'uploaded',size:12345,browser_download_url:prefix+name,digest:'sha256:'+'1'.repeat(64)}
}));
const data=[{tag_name,prerelease:true,draft:false,assets}];
for(const version of ['0.5.0-beta.6','0.5.5-beta.6']) for(const [platform,name] of Object.entries(files)){
 t(version+' -> 7 '+platform,async()=>{
   const offer=await old.check(version,platform,async()=>Response.json(data));
   assert.equal(offer.version,tag_name.slice(1));
   assert.equal(offer.url,prefix+'Imposter-'+name);
   assert.equal(app.select(data,version,platform).url,prefix+'Bunkro-'+name);
   assert.equal(app.select([{...data[0],assets:assets.slice(0,3)}],version,platform).url,offer.url);
   assert.equal(old.select([{...data[0],draft:true}],version,platform),null);
   assert.equal(app.select(data,offer.version,platform),null)
 })
}
t('GitHub limit, verified fallback, reject corrupt metadata',async()=>{
 for(const status of [403,429,503]){
  const a=await app.check('0.5.5-beta.6','android',async()=>new Response('',{status}),null,async url=>{
   assert(url.endsWith('/api/v7/releases'));
   return Response.json(data)
  });
  assert.equal(a.url,prefix+'Bunkro-Android.apk')
 }
 assert.throws(()=>app.select([{...data[0],assets:assets.map(a=>({...a,digest:null}))}],'0.5.5-beta.6','android'));
 assert.throws(()=>app.select([{...data[0],assets:assets.map(a=>({...a,browser_download_url:a.browser_download_url+'.txt'}))}],'0.5.5-beta.6','android'));
});
t('catalog script loads, automatic and manual languages',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const ctx=vm.createContext({navigator:{language:'uz-UZ'},document:{body:{nodeType:8},documentElement:{},getElementById:()=>({})},saveCase(){},Identity:{token(){}}});
 vm.runInContext(fs.readFileSync(require.resolve('../shared/case/languages.js'),'utf8')+'\nthis.lang=Lang7;',ctx);
 for(const [locale,code] of [['auto','uz'],['en','en'],['ru','ru']]){
   ctx.lang.set(locale);
   assert.equal(ctx.lang.current(),code);
   assert.equal(ctx.lang.t('Настройки')==='Настройки',code==='ru')
 }
})
