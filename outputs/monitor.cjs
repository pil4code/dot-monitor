const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
process.argv.push('--dashboard')
const {stats,prepareArchives,names,waiting}=require('./presence.cjs'),claude=require('./claude.cjs')
const root='/'+require('node:crypto').randomUUID()+'/'
const local=file=>path.join(__dirname,file)
const options=require('./preferences.cjs'),growth=require('./growth.cjs')
let prefs=options.load()
function forecast(files,now){
  const result=[]
  for(const slot of ['primary','secondary']){
    const windows=files.map(f=>f.windows?.[slot]).filter(w=>w && w.reset>now && w.last.at<=now)
    const w=windows.sort((a,b)=>b.last.at-a.last.at)[0]
    if(!w)continue
    const {last,reset}=w
    const first=windows.filter(x=>x.reset===reset).map(x=>x.first).sort((a,b)=>a.at-b.at)[0]
    const elapsed=last.at-first.at, delta=last.used-first.used
    const eta=elapsed>=300000 && delta>0 && last.used<100 && now-last.at<=1800000
      ?last.at+elapsed*(100-last.used)/delta:null
    result.push({slot,reset,...last,eta})
  }
  return result
}
const sides=Object.keys(names)
const gather=source=>stats({...prefs,source,period:'today',showSplit:true})
const dayStart=t=>new Date(t).setHours(0,0,0,0)
const costume=now=>prefs.seasonal?growth.season(now):undefined
// What one side is doing now, for the pets, tray and compact window.
function side(source,s,now){
  const today=[0,0],days=[]
  for(const f of s.loaded)for(const [t,v] of f.hours||[]){
    if(t>now)continue
    days.push(dayStart(t))
    if(t>=dayStart(now)){today[0]+=v[0];today[1]+=v[4]}
  }
  const wear=options.view(prefs,source)
  return {source,name:names[source],status:s.status,mood:s.status==='ready'&&now-s.latest>300000?'sleeping':s.status,model:s.activity.state,completed:s.completed,
    today:today[0],price:today[1],hat:costume(now)||wear.hat,laptop:wear.laptop,growth:growth.grow(source,days,now)}
}
let lead
function snapshot(view=options.shown(prefs)){
  const both=view==='both',found=(both?sides:[view]).map(s=>[s,gather(s)])
  const main=(found.find(([s])=>s===prefs.source)||found[0])[1]
  let {status,pages,latest}=main,model=main.activity.state
  const {completed}=main,skipped=found.reduce((n,[,s])=>n+s.skipped,0)
  const loaded=found.flatMap(([source,s])=>s.loaded.map(f=>[source,f]))
  const now=Date.now(), today=new Date().setHours(0,0,0,0)
  // Building each date anew keeps midnight right where clocks change at midnight.
  const move=(t,n)=>{const d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n).getTime()},day=n=>move(today,n)
  let first=today
  for(const [,f] of loaded){
    for(const t of f.hours?.keys()||[])first=Math.min(first,t)
    for(const d of f.extra?.keys()||[])first=Math.min(first,Date.parse(d))
  }
  function report(n){
    const from=n?day(1-n):new Date(first).setHours(0,0,0,0), points=[]
    const step=n?1:Math.max(1,Math.ceil((today-from+86400000)/86400000/32))
    for(let t=from;t<day(1);t=n===1?t+3600000:move(t,step))
      points.push({t,v:Array(8).fill(0),...both&&{part:{codex:[0,0],claude:[0,0]}}})
    const sums=Array(8).fill(0), files=new Set(), intervals=[]
    const projects=new Map(),models=new Map(),efforts=new Map(),hours=Array(168).fill(0)
    function add(map,key,tokens,cost){
      const row=map.get(key)||{name:key,tokens:0,cost:0}
      row.tokens+=tokens;row.cost+=cost;map.set(key,row)
    }
    const rank=map=>Array.from(map.values()).sort((a,b)=>b.tokens-a.tokens)
    let prompts=0,lines=0,sessions=0
    const split={codex:{tokens:0,cost:0,prompts:0},claude:{tokens:0,cost:0,prompts:0}}
    for(const [source,f] of loaded){
      const mine=split[source]
      let used=false
      for(const [t,values] of f.hours||[]){
        if(t<from||t>now)continue
        const p=points.findLast(p=>p.t<=t)
        values.forEach((v,i)=>{sums[i]+=v;p.v[i]+=v})
        mine.tokens+=values[0];mine.cost+=values[4]
        if(both){p.part[source][0]+=values[0];p.part[source][1]+=values[4]}
        add(projects,f.project||'Other',values[0],values[4])
        const dt=new Date(t)
        hours[((dt.getDay()+6)%7)*24+dt.getHours()]+=values[0]
        used=true
      }
      if(used)for(const [key,[tokens,cost]] of f.groups||[]){
        const [t,model,effort]=JSON.parse(key)
        if(t>=from&&t<=now){add(models,model,tokens,cost);add(efforts,effort,tokens,cost)}
      }
      if(used)sessions++
      for(const [date,x] of f.extra||[]){
        if(Date.parse(date)<from)continue
        prompts+=x.prompts;mine.prompts+=x.prompts;lines+=x.lines
        for(const name of x.files)files.add(name)
        for(const r of x.intervals)intervals.push(r)
      }
      if(f.start&&now-f.lastEvent<180000)intervals.push([f.start,now])
    }
    let ms=0,end=from
    for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){
      ms+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)
    }
    return {points,sums,prompts,lines,sessions,ms,files:files.size,step,from,projects:rank(projects),models:rank(models),efforts:rank(efforts),hours,split}
  }
  const daily={}
  for(const [,f] of loaded)for(const [t,v] of f.hours||[]){
    if(t>now)continue
    const key=new Date(t).setHours(0,0,0,0)
    daily[key]=(daily[key]||0)+v[0]
  }
  let profileBest
  try{
    const n=JSON.parse(fs.readFileSync(local('profile-record.json'),'utf8')).longestStreak
    if(Number.isSafeInteger(n)&&n>0)profileBest=n
  }catch{}
  const comparisons=[]
  const start=new Date(today)
  start.setDate(1)
  for(const [name,a,b,c] of [
    ['Today',today,day(-1),day(1)],
    ['This week',day(-((new Date(today).getDay()+6)%7)),day(-7-((new Date(today).getDay()+6)%7)),day(7-((new Date(today).getDay()+6)%7))],
    ['This month',+start,+new Date(start.getFullYear(),start.getMonth()-1,1),+new Date(start.getFullYear(),start.getMonth()+1,1)]
  ]){
    const row={name,current:0,previous:0,cost:0,priorCost:0}
    for(const [,f] of loaded)for(const [t,v] of f.hours||[]){
      if(t<b||t>now)continue
      row[t<a?'previous':'current']+=v[0];row[t<a?'priorCost':'cost']+=v[4]
    }
    if(name==='This month')row.forecast=row.cost*(c-a)/Math.max(now-a,86400000)
    comparisons.push(row)
  }
  const reports={0:report(0),1:report(1),7:report(7),30:report(30)}
  let together
  if(both){
    const all=Object.fromEntries(found),r=reports[1],short=n=>n.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:1})
    status=['working','thinking','ready'].find(s=>sides.some(n=>all[n].status===s))
    latest=Math.max(...sides.map(n=>all[n].latest))
    model=sides.map(n=>all[n].activity.state?.split(' · ')[0]).filter(Boolean).join(' + ').slice(0,128)
    pages=['$'+r.sums[4].toFixed(2)+' est. today | '+short(r.sums[0])+' tokens',r.files+' files today | +'+r.lines.toLocaleString('en-US')+' lines',
      r.prompts+' prompts today | '+(r.ms<3600000?Math.floor(r.ms/60000)+'m':(r.ms/3600000).toFixed(1)+'h')+' coding',short(r.sums[1])+' input | '+short(r.sums[2])+' output']
    together={name:sides.map(n=>names[n]).join(' + '),art:'duo-'+sides.map(n=>all[n].status).join('-'),line:sides.map(n=>names[n]+' '+all[n].status).join(' · ')}
  }
  if(view===options.shown(prefs))lead={status,model,pages,latest,...together}
  return {limits:forecast(loaded.map(([,f])=>f),now),now,status,model,skipped,daily,profileBest:view==='claude'?undefined:profileBest,completed,season:growth.season(now),pages,latest,comparisons,source:view,lead:both?prefs.source:view,pals:found.map(([source,s])=>side(source,s,now)),prefs:options.view(prefs,view),...reports}
}
// Explicit allowlist for public exports. Never serialize a dashboard report.
function profileCard(d){
  const claude=d.source==='claude',both=d.source==='both',[top,bar,label,back]=both?['#f3c6a5','#c98bc0','#e3b3cf','#1d1a24']:claude?['#f3c6a5','#d97757','#e8a68c','#262624']:['#83f1d6','#a28afa','#bcabff','#151524']
  const r=d[7], values=r.points.map(p=>p.v[0]), peak=Math.max(1,...values)
  const bars=values.map((v,i)=>{
    const h=Math.max(4,Math.round(v/peak*75))
    return '<rect x="'+(395+i*26)+'" y="'+(123-h)+'" width="18" height="'+h+'" rx="4" fill="'+(v===peak?top:bar)+'"/>'
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="166" viewBox="0 0 600 166">
  <rect width="600" height="166" fill="${back}" rx="18"/>
  <g font-family="Segoe UI, sans-serif" fill="#f4f1ff">
  <text x="28" y="36" fill="${label}" font-size="13" letter-spacing="2">${both?'CODEX + CLAUDE':claude?'CLAUDE':'CODEX'}  /  LAST 7 DAYS</text>
  <text x="28" y="84" font-size="30" font-weight="700">${r.sums[0].toLocaleString('en-US')} tokens</text>
  <text x="28" y="114" font-size="16">${r.prompts.toLocaleString('en-US')} prompts · ${values.filter(Boolean).length} active days</text>
  <text x="28" y="144" fill="#aaaac4" font-size="12">Tokenpals · ${new Date(d.now).toLocaleDateString('en-US',{dateStyle:'medium'})}</text>
  ${bars}</g></svg>`
}
async function test(){
  await prepareArchives()
  const data=snapshot()
  require('assert').strictEqual(Object.values(data.daily).reduce((a,b)=>a+b,0),data[0].sums[0])
  for(const n of [0,1,7,30]){
    for(const key of ['projects','models','efforts','hours'])
      require('assert').strictEqual(data[n][key].reduce((s,x)=>s+(x.tokens??x),0),data[n].sums[0])
  }
  for(const n of [0,1,7,30])console.log(n,data[n].sums,data[n].prompts)
  const check=stats({...prefs,period:'all'})
  require('assert')(check.pages[0].startsWith('$'+data[0].sums[4].toFixed(2)+' ') && !data.skipped)
  fs.writeFileSync(local('../work/sample.json'),JSON.stringify(data))
  process.exit()
}
// Sessions that cannot go on without the user. Claude is checked more often because its files are tiny.
let asked=[],needs=[]
function look(){
  const old=needs.map(n=>n.key).join()
  needs=prefs.attention?[...claude.waiting(),...asked]:[]
  if(data)for(const p of data.pals)p.waiting=needs.find(n=>n.source===p.source)?.what
  return old!==needs.map(n=>n.key).join()
}
let data,live,reading,warm=false,picked=0
const other=()=>prefs.source==='claude'?'codex':'claude'
// Helper sessions, such as automatic reviews and subagents, have no context and do not count.
const lastPrompt=source=>stats({...prefs,source,period:'today'}).loaded.reduce((a,f)=>f.context?Math.max(a,f.began||0):a,0)
// The newest prompt decides, so two tools working at once do not switch back and forth.
function follow(){
  if(!(prefs.both||prefs.follow&&warm))return false
  const next=other(),at=lastPrompt(next)
  if(!prefs.both&&at<=picked||at<=lastPrompt(prefs.source))return false
  prefs=options.save({...prefs,source:next})
  return true
}
function discord(){
  const settings={...options.view(prefs,prefs.source),applicationId:options.discordId(prefs)}
  if(live&&prefs.enabled&&live.settings.applicationId===settings.applicationId){
    live.settings=settings;live.refresh?.()
    return
  }
  const old=live
  if(live){live.stopped=true;clearTimeout(live.retry);live.socket?.destroy();live=null}
  if(!prefs.enabled)return
  const mine=live={read:()=>lead,state:'Connecting',settings}
  // Let Discord finish closing the old connection, which would otherwise clear the new activity.
  live.retry=setTimeout(()=>require('./presence.cjs').connect(mine.settings,0,mine),old?1500:0)
}
async function refresh(){
  if(!reading)reading=prepareArchives().then(()=>{
    const initial=!data
    const moved=follow()
    data=snapshot()
    if(prefs.attention&&(warm||options.shown(prefs)!=='claude'))asked=waiting(gather('codex').loaded)
    look()
    if(moved)discord()
    if(initial){
      discord()
      // Read the other tool's history early, so the first switch does not have to wait for it.
      setTimeout(()=>{try{side(other(),gather(other()),Date.now())}catch(e){console.error(e.message)}warm=true},4000)
    }
    report()
  }).finally(()=>{reading=null})
  return reading
}
function report(){
    console.log(JSON.stringify({source:names[data.source]||'Both',waiting:needs,pals:data.pals.map(({growth,model,...p})=>({...p,level:growth.level})),today:data[1].sums[0],price:data[1].sums[4],prompts:data[1].prompts,completed:data.completed,notify:prefs.notify,tray:prefs.tray,updates:prefs.updates,status:data.status,discord:live?.state||'Off'}))
}
const server=http.createServer(async(req,res)=>{
  if(req.headers.host!==host||!req.url.startsWith(root)){res.writeHead(404).end();return}
  const key=req.url.slice(root.length).split('?')[0]
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  res.setHeader('Referrer-Policy','no-referrer')
  if(req.method==='POST'&&['preferences','source'].includes(key)&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'){
    try{
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){raw+=chunk;if(raw.length>8192)throw Error('Settings too large')}
      await refresh()
      const body=JSON.parse(raw)
      if(key==='source'){
        if(body.source==='both'){prefs=options.save({...prefs,both:true});follow()}
        else if(!Object.hasOwn(names,body.source))throw Error('Unknown source')
        else{prefs=options.save({...prefs,both:false,source:body.source});picked=Date.now()}
        data=snapshot();look();discord();report()
        res.setHeader('Content-Type','application/json')
        res.end(JSON.stringify({...data,discord:live?.state||'Off'}))
        return
      }
      // The page may still show the other tool after an automatic switch. Save to the one it shows.
      const shown=body.source==='both'||Object.hasOwn(names,body.source||'')?body.source:options.shown(prefs)
      if(body.follow&&!prefs.follow)picked=0
      prefs=options.save({...options.merge(shown==='both'?prefs:{...prefs,source:shown},body,shown),source:prefs.source,both:prefs.both})
      data.prefs=options.view(prefs,options.shown(prefs))
      for(const p of data.pals){({hat:p.hat,laptop:p.laptop}=options.view(prefs,p.source));p.hat=costume(Date.now())||p.hat}
      look()
      discord();report()
      res.end(JSON.stringify(options.view(prefs,shown)))
    }catch(e){res.writeHead(400).end(e.message)}
    return
  }
  if(req.method!=='GET'){res.writeHead(405).end();return}
  try{
    if(key==='data'){
      if(!data||Date.now()-data.now>10000)await refresh()
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify({...data,discord:live?.state||'Off'}))
    }else if(key==='profile.svg'){
      if(!data)await refresh()
      res.setHeader('Content-Type','image/svg+xml')
      res.end(profileCard(data))
    }else if(['icon.png','pals.png','gear.png','pals.json'].includes(key)){
      res.setHeader('Content-Type',key.endsWith('.json')?'application/json':'image/png')
      res.end(fs.readFileSync(local(key)))
    }else if(!key||/^((clawd-)?|duo-(working|thinking|ready)-)(working|thinking|ready)\.gif$/.test(key)){
      res.setHeader('Content-Type',key?'image/gif':'text/html; charset=utf-8')
      res.end(fs.readFileSync(local(key||'monitor.html')))
    }else res.writeHead(404).end()
  }catch{res.writeHead(500).end()}
})
let host
if(require.main!==module)module.exports={profileCard}
else if(process.argv.includes('--profile')){
  prepareArchives().then(()=>fs.writeFileSync(fs.existsSync('dot-monitor.svg')?'dot-monitor.svg':'tokenpals.svg',profileCard(snapshot(process.argv.includes('--both')?'both':process.argv.includes('--claude')?'claude':'codex'))))
}else if(process.argv.includes('--test'))test()
else server.listen(0,'127.0.0.1',()=>{
  host='127.0.0.1:'+server.address().port
  console.log('http://'+host+root)
  const poll=()=>refresh().catch(e=>console.error(e.message))
  poll();setInterval(poll,8000)
  setInterval(()=>{if(data&&!reading&&look())report()},2000)
  const parent=process.ppid
  setInterval(()=>{try{process.kill(parent,0)}catch{process.exit()}},15000)
})
