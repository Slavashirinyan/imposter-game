const fs=require('node:fs');
process.chdir(require('node:path').join(__dirname,'..'));
const issues=require('../shared/news/issues.json'),current=issues[0];
if(current.id!==require('../version.json').version||!current.english||!current.summary||new Set(issues.map(x=>x.id)).size!==issues.length)throw Error('Missing translation, duplicate issue or incorrect version');
const write=(name,s)=>fs.writeFileSync(name,s.trimEnd()+'\n');
write('shared/news/editions.js','const ISSUES='+JSON.stringify(issues,null,2)+';');
const logs=issues.map(x=>`## v${x.id} · ${x.title}\n\n${x.subtitle}\n\n`+Object.entries(x.sections).map(([k,v])=>'### '+k+'\n\n'+v.map(line=>'- '+line).join('\n')).join('\n\n'));
write('CHANGELOG.md','# Вестник расследований\n\n'+logs.join('\n\n'));
write('docs/RELEASE.md',current.english+'\n\n'+logs[0]);
for(const [file,summary] of [['README.md',current.english],['docs/README_RU.md',current.summary]]){
 const source=fs.readFileSync(file,'utf8');
 if(!source.includes('<!-- news -->'))throw Error(file);
 write(file,source.replace(/<!-- news -->[\s\S]*?<!-- end -->/,()=>`<!-- news -->\n**v${current.id}** · ${summary}\n<!-- end -->`))
}
