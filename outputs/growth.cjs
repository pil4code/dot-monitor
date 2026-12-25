// Levels come from active days and streaks only, never from tokens, so spending more does not help.
const fs=require('node:fs'),path=require('node:path')
const file=path.join(process.env.LOCALAPPDATA||__dirname,'DotMonitor','growth.json')
const unlocks=[[2,'hat','cap'],[3,'laptop','mint'],[4,'scene','city'],[5,'hat','headphones'],[6,'laptop','rose'],[7,'scene','sea'],[8,'hat','wizard'],[9,'laptop','gold'],[10,'hat','crown'],[11,'scene','space']]
const need=level=>25*level*(level-1)
const stamp=t=>{const d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')}
// An active day is worth 10 XP, plus 1 for each earlier day of its streak, up to 10 more.
function measure(days){
  let xp=0,run=0,prev=0
  for(const day of [...days].sort()){
    const n=Date.parse(day)/864e5
    run=n===prev+1?run+1:1;prev=n
    xp+=10+Math.min(run-1,10)
  }
  let level=1
  while(xp>=need(level+1))level++
  return {xp,level,from:need(level),to:need(level+1),days:days.size}
}
let saved
function recall(){
  let text
  try{text=fs.readFileSync(file,'utf8')}catch(e){
    // Any other error may pass, so try again next time instead of starting over.
    if(e.code!=='ENOENT')return
    return saved={}
  }
  try{
    const o=JSON.parse(text)
    if(!o||typeof o!=='object'||Array.isArray(o))throw Error()
    saved=o
  }catch{
    // Keep the damaged file, and recover the days that are still readable.
    try{fs.writeFileSync(file+'.unreadable',text)}catch{return}
    saved={}
    for(const [,source,list] of text.matchAll(/"(codex|claude)"\s*:\s*\[([^\]]*)/g))saved[source]=list.match(/\d{4}-\d\d-\d\d(?=")/g)||[]
  }
}
// Days are remembered, so removing old logs never lowers a level.
function grow(source,times,now){
  if(!saved)recall()
  const valid=Array.isArray(saved?.[source])?saved[source].filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)):[]
  const days=new Set(valid)
  for(const t of new Set(times))days.add(stamp(t))
  if(saved&&days.size!==valid.length){
    saved[source]=[...days].sort()
    try{
      fs.mkdirSync(path.dirname(file),{recursive:true})
      fs.writeFileSync(file+'.tmp',JSON.stringify(saved));fs.renameSync(file+'.tmp',file)
    }catch{}
  }
  // A wrong clock must not remove later days from the file, so they are only left out here.
  return {...measure(new Set([...days].filter(d=>d<=stamp(now)))),unlocks}
}
// A few weeks a year the pals dress up.
function season(now){
  const d=new Date(now),day=(d.getMonth()+1)*100+d.getDate()
  return day>=1015&&day<=1101?'pumpkin':day===1231||day===101?'party':day>=1201?'santa':undefined
}
module.exports={grow,measure,unlocks,season}
