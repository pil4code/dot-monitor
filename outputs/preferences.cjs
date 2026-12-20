const fs=require('node:fs'),path=require('node:path')
const defaults=require('./settings.example.json')
const file=path.join(__dirname,'settings.json')
function validate(p){
  const activityType=p.activityType??defaults.activityType
  if(!['playing','listening','watching'].includes(activityType))throw Error('Choose a supported Discord activity type.')
  const cards=[0,1,2,3].filter(n=>(p.cards||[0,1,2,3]).includes(n))
  if(!cards.length)throw Error('Select at least one card.')
  const applicationId=String(p.applicationId||'').trim()
  if((p.enabled||applicationId)&&!/^\d{17,20}$/.test(applicationId))throw Error('Enter your public Discord application ID.')
  function number(v,min,max){
    if(!Number.isInteger(v)||v<min||v>max)throw Error('Use a whole number from '+min+' to '+max+'.')
    return v
  }
  const captions={}
  for(const k of ['working','thinking','ready'])captions[k]=String(p.captions?.[k]||'').trim().slice(0,90)
  return {...defaults,applicationId,activityType,cards,captions,enabled:!!p.enabled,showModel:p.showModel!==false,
    timer:p.timer!==false,interval:number(p.interval??15,15,300),idleMinutes:number(p.idleMinutes??15,0,240),
    theme:['Midnight','Forest','Plum','Daylight'].includes(p.theme)?p.theme:'Midnight',
    accent:/^#[0-9a-f]{6}$/i.test(p.accent)?p.accent:'#b19aff',
    look:['mint','rose','solar','nova'].includes(p.look)?p.look:'classic',
    notify:!!p.notify,tray:p.tray!==false,updates:p.updates!==false}
}
function load(){
  if(!fs.existsSync(file))return validate(defaults)
  const p=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
  return validate({...p,enabled:p.enabled??!!p.applicationId})
}
function save(p){
  const v=validate(p)
  fs.writeFileSync(file+'.tmp',JSON.stringify(v,null,2))
  fs.renameSync(file+'.tmp',file)
  return v
}
module.exports={load,save,validate}
