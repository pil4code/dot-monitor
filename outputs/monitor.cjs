const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
process.argv.push('--dashboard')
const {stats,prepareArchives,hashFile}=require('./presence.cjs')
const root='/'+require('node:crypto').randomUUID()+'/'
const local=file=>path.join(__dirname,file)
function snapshot(){
  const {loaded,status,activity,skipped}=stats(require('./settings.json'))
  const now=Date.now(), today=new Date().setHours(0,0,0,0)
  const day=n=>new Date(today).setDate(new Date(today).getDate()+n)
  let first=today
  for(const f of loaded){
    for(const t of f.hours?.keys()||[])first=Math.min(first,t)
    for(const d of f.extra?.keys()||[])first=Math.min(first,Date.parse(d))
  }
  function report(n){
    const from=n?day(1-n):new Date(first).setHours(0,0,0,0), points=[]
    const step=n?1:Math.max(1,Math.ceil((today-from+86400000)/86400000/32))
    for(let t=from;t<day(1);t=n===1?t+3600000:new Date(t).setDate(new Date(t).getDate()+step))
      points.push({t,v:Array(7).fill(0)})
    const sums=Array(7).fill(0), files=new Set(), intervals=[]
    let prompts=0,lines=0,sessions=0
    for(const f of loaded){
      let used=false
      for(const [t,values] of f.hours||[]){
        if(t<from||t>now)continue
        const p=points.findLast(p=>p.t<=t)
        values.forEach((v,i)=>{sums[i]+=v;p.v[i]+=v})
        used=true
      }
      if(used)sessions++
      for(const [date,x] of f.extra||[]){
        if(Date.parse(date)<from)continue
        prompts+=x.prompts;lines+=x.lines
        for(const name of x.files)files.add(f.id?name:hashFile(name))
        for(const r of x.intervals)intervals.push(r)
      }
      if(f.start&&now-f.lastEvent<180000)intervals.push([f.start,now])
    }
    let ms=0,end=from
    for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){
      ms+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)
    }
    return {points,sums,prompts,lines,sessions,ms,files:files.size,step,from}
  }
  const daily={}
  for(const f of loaded)for(const [t,v] of f.hours||[]){
    if(t>now)continue
    const key=new Date(t).setHours(0,0,0,0)
    daily[key]=(daily[key]||0)+v[0]
  }
  let profileBest
  try{
    const n=JSON.parse(fs.readFileSync(local('profile-record.json'),'utf8')).longestStreak
    if(Number.isSafeInteger(n)&&n>0)profileBest=n
  }catch{}
  return {now,status,model:activity.state,skipped,daily,profileBest,0:report(0),1:report(1),7:report(7),30:report(30)}
}
async function test(){
  await prepareArchives()
  const data=snapshot()
  require('assert').strictEqual(Object.values(data.daily).reduce((a,b)=>a+b,0),data[0].sums[0])
  for(const n of [0,1,7,30])console.log(n,data[n].sums,data[n].prompts)
  const check=stats({...require('./settings.json'),period:'all'})
  require('assert')(check.pages[0].startsWith('$'+data[0].sums[4].toFixed(2)+' ') && !data.skipped)
  fs.writeFileSync(local('../work/sample.json'),JSON.stringify(data))
  process.exit()
}
let last=Date.now(),data
const server=http.createServer(async(req,res)=>{
  if(req.headers.host!==host||req.method!=='GET'||!req.url.startsWith(root)){res.writeHead(404).end();return}
  const key=req.url.slice(root.length)
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  res.setHeader('Referrer-Policy','no-referrer')
  last=Date.now()
  try{
    if(key==='data'){
      if(!data||last-data.now>10000){await prepareArchives();data=snapshot()}
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))
    }else if(['','working.gif','thinking.gif','ready.gif'].includes(key)){
      res.setHeader('Content-Type',key?'image/gif':'text/html; charset=utf-8')
      res.end(fs.readFileSync(local(key||'monitor.html')))
    }else res.writeHead(404).end()
  }catch{res.writeHead(500).end()}
})
let host
if(process.argv.includes('--test'))test()
else server.listen(0,'127.0.0.1',()=>{
  host='127.0.0.1:'+server.address().port
  console.log('http://'+host+root)
  const parent=process.ppid
  setInterval(()=>{try{process.kill(parent,0)}catch{process.exit()}},15000)
})
