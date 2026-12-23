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
// Days are remembered, so removing old logs never lowers a level.
function grow(source,times,now){
  if(!saved)try{saved=JSON.parse(fs.readFileSync(file,'utf8'))||{}}catch{saved={}}
  const valid=Array.isArray(saved[source])?saved[source].filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<=stamp(now)):[]
  const days=new Set(valid)
  for(const t of new Set(times))days.add(stamp(t))
  if(days.size!==valid.length){
    saved[source]=[...days].sort()
    try{
      fs.mkdirSync(path.dirname(file),{recursive:true})
      fs.writeFileSync(file+'.tmp',JSON.stringify(saved));fs.renameSync(file+'.tmp',file)
    }catch{}
  }
  return {...measure(days),unlocks}
}
module.exports={grow,measure,unlocks}
