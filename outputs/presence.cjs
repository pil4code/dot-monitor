const fs = require('node:fs'), path = require('node:path'), net = require('node:net')
const home = process.env.CODEX_HOME || path.join(require('node:os').homedir(), '.codex')
const config = path.join(__dirname,'settings.json')
const files = new Map()
const names={codex:'Codex',claude:'Claude'}
const mascot=(source,status)=>(source==='claude'?'clawd-':'')+status
// GPT-6.3 Astra Standard API equivalent, USD per million tokens.
// https://developers.openai.com/api/docs/models/gpt-6.3-astra
function astraCost(u) {
  const long = u.input_tokens > 272000
  const cached = Math.min(u.input_tokens,u.cached_input_tokens || 0)
  const writes = Math.min(u.input_tokens-cached,u.cache_write_input_tokens || 0)
  const fresh = u.input_tokens-cached-writes
  return ((fresh*8+cached*0.4+writes*10)*(long?2:1)+u.output_tokens*(long?60:40))/1e6
}
function read(file) {
  const {size,ino} = fs.statSync(file)
  let f = files.get(file) || recall(file)
  if (!f || f.ino !== ino || size < f.end) {
    f = {ino,end:0,days:new Map(),tail:''}
    files.set(file,f)
  }
  files.set(file,f)
  if (size === f.end) return
  f.dirty = true
  const fd = fs.openSync(file,'r'), buf = Buffer.alloc(256*1024)
  try {
    while (f.end < size) {
      const n = fs.readSync(fd,buf,0,Math.min(buf.length,size-f.end),f.end)
      if (!n) break
      f.end += n
      consume(f,buf.subarray(0,n))
    }
  } finally { fs.closeSync(fd) }
}
function question(f,line) {
  const asks=line.includes('"request_user_input')
  if (!asks && !f.asked) return
  const e=JSON.parse(line), p=e.payload
  if (p.type==='function_call') {
    if (/^request_user_input(_async)?$/.test(p.name)) f.asked={at:Date.parse(e.timestamp),id:p.call_id,later:p.name.endsWith('_async')}
  // An async question is only accepted here. Its answer arrives as a message.
  } else if (p.call_id===f.asked?.id && !f.asked.later) f.asked=null
}
function consume(f,chunk) {
      const lines = (f.tail + chunk.toString('latin1')).split('\n')
      f.tail = lines.pop()
      // One unusual line must not stop the rest from being read.
      for (const line of lines) try {
        // Codex logs a question as a tool call. Its permission requests are not logged.
        if (/"type":\s*"function_call(_output)?"/.test(line.slice(0,160))) { question(f,line); continue }
        if (!/"type":\s*"(event_msg|turn_context|session_meta)"/.test(line.slice(0,125))) continue
        let e
        try { e = JSON.parse(Buffer.from(line,'latin1').toString('utf8')) } catch { continue }
        if(e.type==='session_meta'){
          const wd=e.payload.cwd||''
          f.project=/[\\/]chats[\\/]\d{4}-\d\d-\d\d[\\/]/i.test(wd)?'Standalone chats':path.basename(wd)||'Other'
          continue
        }
        if (e.type==='turn_context') {
          const {model,effort}=e.payload
          f.model=model||'Unknown'
          f.effort=effort||'Default'
          const at=Date.parse(e.timestamp)
          if (model && model!=='codex-auto-review' && Number.isFinite(at)) {
            const label=model.replace(/^gpt-([\d.]+)/i,'GPT-$1').replace(/-([a-z])/g,(_,c)=>' '+c.toUpperCase())
            const level={minimal:'Minimal',low:'Low',medium:'Medium',high:'High',xhigh:'Extra high',max:'Max',none:'No'}[effort]
            f.context={at,label:(label+(level?' · '+level+' reasoning':'')).slice(0,128)}
          }
          continue
        }
        if (e.type !== 'event_msg') continue
        const p=e.payload, i=p.item, at=Date.parse(e.timestamp)
        if (!Number.isFinite(at)) continue
        const day=new Date(at).toDateString()
        f.extra ??= new Map()
        if (!f.extra.has(day)) f.extra.set(day,{prompts:0,files:new Set(),lines:0,intervals:[]})
        const x=f.extra.get(day)
        if (p.type==='task_started') { f.start=f.began=at; f.status='thinking' }
        if (i?.type==='UserMessage' || p.type==='user_message') { x.prompts++; f.asked=null }
        if (p.type==='turn_aborted') f.asked=null
        if (i?.type==='Reasoning') f.status='thinking'
        if (['CommandExecution','FileChange','McpToolCall','AgentMessage'].includes(i?.type)) f.status='working'
        if (i?.type==='FileChange' && i.status==='completed') {
          for (const [name,c] of Object.entries(i.changes)) {
            x.files.add(hashFile(name))
            if (c.content) x.lines+=c.content.split('\n').length-Number(c.content.endsWith('\n'))
            if (c.unified_diff) x.lines+=c.unified_diff.split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++ ')).length
          }
        }
        if (['task_complete','turn_aborted'].includes(p.type)) {
          if(p.type==='task_complete'&&f.model!=='codex-auto-review')f.completed=at
          if (f.start) x.intervals.push([f.start,at])
          f.start=0
        }
        if (f.start || p.type==='task_complete') f.lastEvent=at
        if (p.type !== 'token_count') continue
        // Keep only numeric samples from active Codex windows, even on duplicate totals.
        const limits=p.rate_limits
        if(!f.id && (!limits?.limit_id || limits.limit_id==='codex')){
          for(const slot of ['primary','secondary']){
            const w=limits?.[slot], reset=w?.resets_at*1000
            if(!(reset>Date.now() && reset>at && Number.isFinite(w.used_percent) && w.used_percent>=0))continue
            f.windows??={}
            const old=f.windows[slot], last={at,used:w.used_percent}
            if(old && old.last.at>at)continue
            const first=old?.reset===reset && old.last.used<=last.used?old.first:last
            f.windows[slot]={first,last,reset}
          }
        }
        const info = e.payload.info, t = info?.total_token_usage
        if (!t || !Number.isSafeInteger(t.total_tokens) || t.total_tokens === f.prev) continue
        f.prev = t.total_tokens
        const u = info.last_token_usage, time = Date.parse(e.timestamp)
        if (!u || !Number.isFinite(time)) continue
        const key = new Date(time).toDateString()
        const d = f.days.get(key) || [0,0,0,0,0]
        const values = [u.total_tokens,u.input_tokens,u.output_tokens,u.cached_input_tokens || 0]
        if (!values.every(x=>Number.isSafeInteger(x) && x>=0)) continue
        values.forEach((x,i)=>d[i]+=x)
        d[4]+=astraCost(u)
        if (process.argv.includes('--dashboard')) {
          f.hours ??= new Map()
          const h = new Date(time).setMinutes(0,0,0)
          const bucket=f.hours.get(h)||[0,0,0,0,0,0,0,0]
          values.forEach((v,i)=>bucket[i]+=v)
          bucket[4]+=astraCost(u)
          bucket[5]+=u.cached_input_tokens*(u.input_tokens>272000?.8:.4)/1e6 || 0
          bucket[6]+=u.output_tokens*(u.input_tokens>272000?60:40)/1e6
          bucket[7]+=(values[3]*(u.input_tokens>272000?15.2:7.6))/1e6
          f.groups??=new Map()
          const group=JSON.stringify([h,f.model||'Unknown',f.effort||'Default'])
          const row=f.groups.get(group)||[0,0]
          row[0]+=values[0];row[1]+=astraCost(u)
          f.groups.set(group,row)
          f.hours.set(h,bucket)
        }
        f.days.set(key,d)
        f.latest = Math.max(time,f.latest||0)
      } catch {}
}
const {createHash}=require('node:crypto')
// A folder that cannot be read is skipped, so the others still count.
function walk(dir){
  try{return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)])}catch{return []}
}
function logPaths(){
  const byName=new Map()
  for(const folder of ['archived_sessions','sessions']){
    for(const name of walk(path.join(home,folder))){
      if(!/\.jsonl(\.zst)?$/.test(name))continue
      const key=path.basename(name,'.zst')
      if(!name.endsWith('.zst')||!byName.has(key))byName.set(key,name)
    }
  }
  return byName.values()
}
const pack=f=>JSON.stringify(f,(_,v)=>v instanceof Map?{mapEntries:[...v]}:v instanceof Set?{setEntries:[...v]}:v)
const unpack=text=>JSON.parse(text,(_,v)=>v?.mapEntries?new Map(v.mapEntries):v?.setEntries?new Set(v.setEntries):v)
// Current logs can reach gigabytes, so each start continues from the last saved position.
// Any change to this file or the time zone makes the saved results invalid.
const liveDir=path.join(process.env.LOCALAPPDATA||__dirname,'DotMonitor','live-v1')
const livePath=file=>path.join(liveDir,hashFile(file)+'.json')
let recipe
const recipeId=()=>recipe??=hashFile(fs.readFileSync(__filename,'utf8')+Intl.DateTimeFormat().resolvedOptions().timeZone)
// Fingerprints the bytes before a position, to notice a log that was rewritten.
function mark(file,end){
  const buf=Buffer.alloc(Math.min(end,4096)),fd=fs.openSync(file,'r')
  try{fs.readSync(fd,buf,0,buf.length,end-buf.length)}finally{fs.closeSync(fd)}
  return hashFile(buf)
}
function recall(file){
  if(!process.argv.includes('--dashboard'))return
  try{
    const {recipe,mark:known,f}=unpack(fs.readFileSync(livePath(file),'utf8'))
    if(recipe===recipeId()&&f.days instanceof Map&&f.end<=fs.statSync(file).size&&mark(file,f.end)===known)return f
  }catch{}
}
function keep(file,f){
  if(!f.dirty||!process.argv.includes('--dashboard')||Date.now()-(f.kept||0)<60000)return
  f.kept=Date.now()
  try{
    // An unfinished line can hold prompt text. Leave it out and read it again next time.
    const {dirty,kept,tail,...rest}=f,end=f.end-tail.length
    const target=livePath(file),temp=target+'.'+process.pid+'.tmp'
    fs.mkdirSync(liveDir,{recursive:true})
    fs.writeFileSync(temp,pack({recipe:recipeId(),mark:mark(file,end),f:{...rest,end,tail:''}}))
    fs.renameSync(temp,target)
    f.dirty=false
  }catch{}
}
let tidied=false
function tidy(present){
  if(tidied||!process.argv.includes('--dashboard'))return
  tidied=true
  const known=new Set(present.map(f=>path.basename(livePath(f))))
  try{for(const name of fs.readdirSync(liveDir))if(!known.has(name))fs.rmSync(path.join(liveDir,name))}catch{}
}
const archives=new Map()
async function prepareArchives(){
  const cacheDir=path.join(process.env.LOCALAPPDATA||__dirname,'DotMonitor','archive-v2')
  const tz=Intl.DateTimeFormat().resolvedOptions().timeZone
  try{fs.mkdirSync(cacheDir,{recursive:true})}catch{}
  for(const file of logPaths()){
    if(!file.endsWith('.zst'))continue
    try{
      const st=fs.statSync(file)
      const id=createHash('sha256').update(JSON.stringify([file,st.size,st.mtimeMs,tz])).digest('hex')
      if(archives.get(file)?.id===id)continue
      const cache=path.join(cacheDir,id+'.json')
      try{
        const obj=unpack(fs.readFileSync(cache,'utf8'))
        if(obj.id===id && obj.days instanceof Map){archives.set(file,obj);continue}
      }catch{}
      const f={id,tail:'',days:new Map()}
      const src=fs.createReadStream(file)
      const z=require('node:zlib').createZstdDecompress({chunkSize:262144})
      src.on('error',e=>z.destroy(e))
      for await(const chunk of src.pipe(z))consume(f,chunk)
      if(f.tail)consume(f,Buffer.from('\n'))
      archives.set(file,f)
      try{fs.writeFileSync(cache,pack(f))}catch{}
    }catch(e){console.warn('Archive unreadable',e.message)}
  }
}
function hashFile(name){
  return createHash('sha256').update(name).digest('hex')
}
const launched=Date.now()
function discordType(settings){
  return settings.activityType==='playing'?0:settings.activityType==='watching'?3:2
}
function stats(settings,page=0) {
  const changed=new Set(), ranges=[], now=Date.now(), midnight=new Date().setHours(0,0,0,0)
  let prompts=0, lines=0, status='ready', recent=0
  let context
  const sums = [0,0,0,0,0], today = new Date().toDateString()
  let latest = 0, skipped = 0
  const loaded=[],source=settings.source==='claude'?'claude':'codex'
  let logs=[]
  if(source==='claude'){
    const claude=require('./claude.cjs').load()
    logs=claude.loaded;skipped=claude.skipped
  }else{
    const paths=[...logPaths()]
    tidy(paths)
    for(const file of paths){
      const compressed=file.endsWith('.zst')
      if(compressed&&!process.argv.includes('--dashboard'))continue
      if(!compressed)try { read(file) } catch { skipped++; continue }
      if(!compressed)keep(file,files.get(file))
      const f = compressed?archives.get(file):files.get(file)
      if(!f){skipped++;continue}
      logs.push(f)
    }
  }
  for(const f of logs){
      if(process.argv.includes('--dashboard')) loaded.push(f)
      if (f.context && (!context || f.context.at>context.at)) context=f.context
      if (f.start && now-f.lastEvent<180000) {
        ranges.push([f.start,now])
        if (f.lastEvent>recent) { recent=f.lastEvent; status=f.status }
      }
      for(const [day,x] of f.extra||[]) {
        if(settings.period!=='all' && day!==today) continue
        prompts+=x.prompts
        lines+=x.lines
        for(const name of x.files) changed.add(name)
        for(const r of x.intervals) ranges.push(r)
      }
      latest = Math.max(latest,f.latest||0)
      for (const [day,d] of f.days) {
        if (settings.period === 'all' || day === today) d.forEach((x,i)=>sums[i]+=x)
      }
  }
  if (skipped) console.warn('Unreadable logs:',skipped)
  const [total,input,output,cached] = sums.map(x=>x.toLocaleString('en-US'))
  let elapsed=0,end=settings.period==='all'?0:midnight
  for(const [a,b] of ranges.sort((a,b)=>a[0]-b[0])) {
    elapsed+=Math.max(0,b-Math.max(end,a))
    end=Math.max(end,b)
  }
  const fmt=n=>n.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:1})
  const period=settings.period==='all'?'logged':'today'
  const duration=elapsed<3600000?Math.floor(elapsed/60000)+'m':(elapsed/3600000).toFixed(1)+'h'
  const pages=['$'+sums[4].toFixed(2)+' est. '+period+' | '+fmt(sums[0])+' tokens',
    changed.size+' files '+period+' | +'+lines.toLocaleString('en-US')+' lines',
    prompts+' prompts '+period+' | '+duration+' coding']
  if(settings.showSplit) pages.push(fmt(sums[1])+' input | '+fmt(sums[2])+' output')
  const activity={name:names[source],type:discordType(settings),details:pages[page%pages.length],state:context?.label,
    assets:{large_image:status==='ready' && settings.idleIcon || settings.icon?.replace('{status}',mascot(source,status)),large_text:names[source]+' - '+status},timestamps:{start:Math.floor(launched/1000)}}
  return {activity,latest:Math.max(latest,recent),cached,pages,loaded,status,skipped,completed:loaded.reduce((a,f)=>Math.max(a,f.completed||0),0)}
}
function frame(op,data) {
  const body = Buffer.from(JSON.stringify(data)), h = Buffer.alloc(8)
  h.writeUInt32LE(op)
  h.writeUInt32LE(body.length,4)
  return Buffer.concat([h,body])
}
function connect(settings,index=0,live=null) {
  if(live?.stopped)return
  const socket = net.createConnection('\\\\?\\pipe\\discord-ipc-'+index)
  if(live)live.socket=socket
  let pending = Buffer.alloc(0), ready=false, last='', timer, nonce=0, sent=0, refused=''
  const now=()=>live?.settings||settings
  let page=0
  // Discord ignores new connections for a while after a few quick ones, so changes reuse this one.
  function next(wait) {
    clearTimeout(timer)
    if(wait>0){timer=setTimeout(()=>next(0),wait);return}
    update()
    next(live?now().interval*1000:15000)
  }
  function update() {
    const settings=now()
    const snapshot=live?live.read():stats(settings,page++)
    let {activity,latest}=snapshot
    // The combined view brings its own name, picture and status line.
    const who=snapshot.name||names[settings.source]||'Codex'
    if(live){
      const {pages,status,model}=snapshot
      const text=settings.captions[status]||(settings.showModel?model:'')
      // Discord rejects text shorter than two characters.
      const caption=text?.length>1?text:undefined
      activity={name:who,type:discordType(settings),details:pages[settings.cards[page++%settings.cards.length]],state:caption,
        assets:{large_image:settings.icon.replace('{status}',snapshot.art||mascot(settings.source,status)),large_text:snapshot.line||who+' - '+status},
        timestamps:settings.timer?{start:Math.floor(launched/1000)}:undefined}
    }
    const value = settings.idleMinutes>0 && Date.now()-latest>settings.idleMinutes*60000 ? null : activity
    if(live&&!value)live.idle='Hidden · '+who+' idle for '+settings.idleMinutes+'+ min'
    if (JSON.stringify(value)===last && Date.now()-sent<60000) return
    sent=Date.now()
    last = JSON.stringify(value)
    socket.write(frame(1,{cmd:'SET_ACTIVITY',args:{pid:process.pid,activity:value},nonce:String(++nonce)}))
    if(!live)console.log(value || 'Idle. Presence hidden until new usage.')
  }
  socket.setTimeout(45000,()=>socket.destroy())
  socket.on('connect',()=>socket.write(frame(0,{v:1,client_id:settings.applicationId})))
  socket.on('data',chunk=>{
    pending = Buffer.concat([pending,chunk])
    while (pending.length>=8) {
      const op=pending.readUInt32LE(), end=8+pending.readUInt32LE(4)
      if (end>8388608) return socket.destroy()
      if (pending.length<end) break
      let msg
      try { msg=JSON.parse(pending.subarray(8,end)) } catch { return socket.destroy() }
      pending=pending.subarray(end)
      if (op===3) socket.write(frame(4,msg))
      if (op===2 || msg.evt==='ERROR') {
        refused='Discord: '+(msg.message || msg.data?.message || 'Disconnected. Check Application ID.')
        console.error(refused)
        if(live)live.state=refused
        if(op!==2)continue
        return socket.destroy()
      }
      if (msg.evt==='READY' && !ready) {
        socket.setTimeout(0)
        ready=true
        next(0)
        if(live)live.refresh=()=>next(Math.max(0,4000-(Date.now()-sent)))
      }
      if (msg.cmd==='SET_ACTIVITY') {
        refused=''
        if(live){live.state=msg.data?.details?'Connected':live.idle;continue}
        console.log('Discord confirmed:',msg.data?.name,msg.data?.type,msg.data?.details,msg.data?.assets?.large_image?.slice(0,12))
        if(process.argv.includes('--background')) {
          try { fs.writeFileSync(path.join(__dirname,'../work/status.json'),JSON.stringify({pid:process.pid,confirmed:new Date(),details:msg.data?.details,caption:msg.data?.state,asset:msg.data?.assets?.large_image?.startsWith('mp:')})) } catch {}
        }
      }
    }
  })
  socket.on('error',()=>{})
  socket.on('close',()=>{
    clearTimeout(timer)
    if(live?.stopped)return
    if(live){live.refresh=null;live.state=refused||'Waiting for Discord'}
    if (!ready && !refused && index<9) return connect(settings,index+1,live)
    if(!live)console.log('Waiting for Discord desktop...')
    const retry=setTimeout(()=>connect(now(),0,live),refused?60000:15000)
    if(live)live.retry=retry
  })
}
async function main() {
  const settings = JSON.parse(fs.readFileSync(config,'utf8').replace(/^\uFEFF/,''))
  const {activity,cached,pages} = stats(settings)
  console.log(pages)
  console.log('Codex preview',activity,'\nCached input (local only):',cached)
  if (process.argv.includes('--preview')) return
  if (!/^\d{17,20}$/.test(settings.applicationId)) {
    console.log('Create an app named Codex at https://discord.com/developers/applications')
    const rl = require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout})
    const id = (await rl.question('Paste the public Application ID to save and go live (Enter cancels): ')).trim()
    rl.close()
    if (!/^\d{17,20}$/.test(id)) return console.log('No valid ID supplied. Nothing shared.')
    settings.applicationId=id
    fs.writeFileSync(config,JSON.stringify(settings,null,2))
  }
  console.log('Close this window to stop.')
  connect(settings)
}
if (require.main===module) {
  const run=()=>main().catch(e=>{console.error(e.message);process.exit(1)})
  if(process.argv.includes('--preview')) run()
  else {
    const lock=net.createServer(s=>s.destroy())
    lock.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Dot is already running.':e.message);process.exit(1)})
    lock.listen('\\\\.\\pipe\\codex-dot-'+require('./settings.json').applicationId,run)
    lock.unref()
  }
}
// Questions Codex asked that have no answer yet. Very old ones were left on purpose.
function waiting(loaded,now=Date.now()){
  return loaded.filter(f=>f.asked&&now-f.asked.at<1800000).map(f=>({source:'codex',what:'question',project:f.project||'',pid:0,key:'codex-'+hashFile(String(f.asked.id)).slice(0,16)}))
}
module.exports={waiting,names,mascot,stats,connect,frame,astraCost,prepareArchives,hashFile}
