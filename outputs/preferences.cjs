const fs=require('node:fs'),path=require('node:path')
const defaults=require('./settings.example.json')
const file=path.join(__dirname,'settings.json')
function validate(p){
  const activityType=p.activityType??defaults.activityType
  if(!['playing','listening','watching'].includes(activityType))throw Error('Choose a supported Discord activity type.')
  const cards=[0,1,2,3].filter(n=>(p.cards||[0,1,2,3]).includes(n))
  if(!cards.length)throw Error('Select at least one card.')
  const applicationId=String(p.applicationId||'').trim(),claudeId=String(p.claude?.applicationId||'').trim()
  if([applicationId,claudeId].some(id=>id&&!/^\d{17,20}$/.test(id))||(p.enabled&&!applicationId&&!claudeId))throw Error('Enter your public Discord application ID.')
  const looks=look=>['mint','rose','solar','nova'].includes(look)?look:'classic'
  function number(v,min,max){
    if(!Number.isInteger(v)||v<min||v>max)throw Error('Use a whole number from '+min+' to '+max+'.')
    return v
  }
  const pickFrom=(list,v,other)=>list.includes(v)?v:other
  const color=(v,other)=>/^#[0-9a-f]{6}$/i.test(v)?v:other
  const outfit=o=>({hat:pickFrom(['cap','headphones','wizard','crown'],o?.hat,'none'),laptop:pickFrom(['mint','rose','gold'],o?.laptop,'classic'),
    scene:pickFrom(['city','sea','space'],o?.scene,'forest')})
  const captions={}
  for(const k of ['working','thinking','ready'])captions[k]=String(p.captions?.[k]||'').trim().slice(0,90)
  return {...defaults,applicationId,activityType,cards,captions,enabled:!!p.enabled,showModel:p.showModel!==false,
    timer:p.timer!==false,interval:number(p.interval??15,15,300),idleMinutes:number(p.idleMinutes??15,0,240),
    theme:['Midnight','Forest','Plum','Daylight'].includes(p.theme)?p.theme:'Midnight',
    accent:/^#[0-9a-f]{6}$/i.test(p.accent)?p.accent:'#b19aff',
    look:looks(p.look),...outfit(p),both:!!p.both,source:p.source==='claude'?'claude':'codex',
    claude:{applicationId:claudeId,theme:['Clay','Cream'].includes(p.claude?.theme)?p.claude.theme:'Clay',
      accent:/^#[0-9a-f]{6}$/i.test(p.claude?.accent)?p.claude.accent:'#d97757',look:looks(p.claude?.look),...outfit(p.claude)},
    duo:{theme:pickFrom(['Dusk','Dawn'],p.duo?.theme,'Dusk'),accent:color(p.duo?.accent,'#e39ab4'),look:looks(p.duo?.look),...outfit(p.duo)},
    notify:!!p.notify,attention:p.attention!==false,seasonal:p.seasonal!==false,follow:!!p.follow,tray:p.tray!==false,updates:p.updates!==false}
}
// Replaces only the values that are not valid, so one mistake does not reset the rest.
function repair(p){
  const good={...p,enabled:false}
  for(const k of ['activityType','cards','interval','idleMinutes','applicationId'])try{validate({...defaults,[k]:p[k]})}catch{delete good[k]}
  try{validate({...defaults,claude:p.claude})}catch{good.claude={...p.claude,applicationId:''}}
  try{return validate({...good,enabled:p.enabled??!!p.applicationId})}catch{return validate(good)}
}
function load(){
  if(!fs.existsSync(file))return validate(defaults)
  const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
  let p
  try{
    p=JSON.parse(text)
    return validate({...p,enabled:p.enabled??!!p.applicationId})
  }catch(e){
    // Start with defaults instead of failing, and keep a copy of what could not be read.
    console.error('Settings unreadable:',e.message)
    try{fs.writeFileSync(file+'.unreadable',text)}catch{}
    try{return repair(p)}catch{return validate(defaults)}
  }
}
function save(p){
  const v=validate(p)
  fs.writeFileSync(file+'.tmp',JSON.stringify(v,null,2))
  fs.renameSync(file+'.tmp',file)
  return v
}
// Codex and Claude each keep their own Discord app, theme, accent and look.
const own=['applicationId','theme','accent','look','hat','laptop','scene']
const pick=p=>Object.fromEntries(own.map(k=>[k,p[k]]))
// The combined view has its own appearance. Everything else belongs to one side.
const shown=p=>p.both?'both':p.source
function view({claude,duo,...p},side=p.source){
  if(side==='both')return {...p,applicationId:p.applicationId||claude.applicationId,...duo}
  return side==='claude'?{...p,...claude}:p
}
// One Discord application is enough, because the activity carries its own name.
// The combined view uses the first one saved, so it stays connected when the tool in use changes.
const discordId=p=>!p.both&&view(p).applicationId||p.applicationId||p.claude.applicationId
function merge(now,p,side=now.source){
  if(side==='both')return {...p,...pick(now),source:now.source,claude:now.claude,duo:pick(p)}
  p={...p,duo:now.duo}
  return now.source==='claude'?{...p,...pick(now),source:now.source,claude:pick(p)}:{...p,source:now.source,claude:now.claude}
}
module.exports={load,save,validate,view,merge,shown,discordId}
