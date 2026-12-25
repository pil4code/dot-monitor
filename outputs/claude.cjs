// Reads Claude Code session logs into the same per-file summary that Codex logs produce.
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const root=path.join(process.env.CLAUDE_CONFIG_DIR||path.join(require('node:os').homedir(),'.claude'),'projects')
const cacheDir=path.join(process.env.LOCALAPPDATA||__dirname,'DotMonitor','claude-v1')
const hash=text=>createHash('sha256').update(text).digest('hex')
// Standard API prices in USD per million tokens: input, cache read, output.
// Cache writes cost 1.25x input for five minutes and 2x input for one hour.
// https://platform.claude.com/docs/en/about-claude/pricing
const prices=[
  [/(fable|mythos)-5-1/,10,.25,50],[/(fable|mythos)-5(?!-\d(?!\d))/,10,1,50],[/fable|mythos/,8,.2,40],
  [/opus-4-(1(?!\d)|0|2\d{7})|opus-4$|3-opus/,15,1.5,75],[/opus-4|opus-5(?!-\d(?!\d))/,5,.5,25],[/opus/,4,.2,20],
  [/sonnet-4|3-\d-sonnet|3-sonnet/,3,.3,15],[/sonnet-5(?!-\d(?!\d))/,2,.2,10],[/sonnet/,2,.1,10],
  [/haiku-4/,1,.1,5],[/haiku/,.1,.01,.5]
]
function claudeCost(model,u){
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0
  const read=count(u.cache_read_input_tokens),writes=count(u.cache_creation_input_tokens)
  const fresh=count(u.input_tokens),output=count(u.output_tokens),input=fresh+read+writes
  const hour=Math.min(writes,count(u.cache_creation?.ephemeral_1h_input_tokens))
  const [,base,hit,out]=prices.find(p=>p[0].test(model))||[0,4,.2,20]
  const rate=(/haiku-5-5/.test(model)&&input>100000?5:1)*(u.speed==='fast'?2:1)*(u.inference_geo==='us'?1.1:1)/1e6
  const cached=read*hit*rate,written=output*out*rate
  return {total:input+output,input,output,read,cached,written,saved:read*(base-hit)*rate,
    cost:(fresh+(writes-hour)*1.25+hour*2)*base*rate+cached+written}
}
function modelName(model){
  const m=/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-|$|\[)/.exec(model)
  return m?'Claude '+m[1][0].toUpperCase()+m[1].slice(1)+' '+m[2]+(m[3]?'.'+m[3]:''):model
}
const files=new Map(),owners=new Map(),turns=new Set()
const levels={low:'Low',medium:'Medium',high:'High',xhigh:'Extra high',max:'Max'}
const fresh=ino=>({id:true,ino,end:0,tail:'',days:new Map(),hours:new Map(),groups:new Map(),extra:new Map(),seen:new Map(),turns:new Set()})
// Resumed sessions copy old prompts and edits too. Count each one once.
function claim(f,id){
  if(!id)return true
  if(turns.has(id))return false
  turns.add(id);f.turns.add(id)
  return true
}
function consume(f,chunk){
  const lines=(f.tail+chunk.toString('latin1')).split('\n')
  f.tail=lines.pop()
  for(const line of lines){
    if(!/"type":\s*"(user|assistant)"/.test(line))continue
    let e
    try{e=JSON.parse(Buffer.from(line,'latin1').toString('utf8'))}catch{continue}
    if(e&&['user','assistant'].includes(e.type)&&e.message)try{event(f,e)}catch{}
  }
}
function event(f,e){
  const at=Date.parse(e.timestamp),content=e.message.content
  if(!Number.isFinite(at))return
  if(!f.project&&e.cwd)f.project=path.basename(e.cwd)||'Other'
  const day=new Date(at).toDateString()
  if(!f.extra.has(day))f.extra.set(day,{prompts:0,files:new Set(),lines:0,intervals:[]})
  const x=f.extra.get(day)
  const finish=end=>{if(f.start)x.intervals.push([f.start,Math.max(f.start,end)]);f.start=0}
  if(e.type==='user'){
    const blocks=Array.isArray(content)?content:[{type:'text',text:String(content??'')}]
    if(blocks.some(b=>b.type==='tool_result')){
      const r=e.toolUseResult
      if(r?.filePath&&Array.isArray(r.structuredPatch)){
        x.files.add(hash(r.filePath))
        if(!claim(f,e.uuid));
        else if(r.structuredPatch.length)for(const h of r.structuredPatch)x.lines+=(h.lines||[]).filter(l=>l.startsWith('+')).length
        else if(r.type==='create'&&r.content)x.lines+=r.content.split('\n').length-Number(r.content.endsWith('\n'))
      }
      if(f.start)f.lastEvent=at
      return
    }
    const text=blocks.find(b=>b.type==='text')?.text||''
    if(text.startsWith('[Request interrupted')){finish(at);return}
    if(e.isMeta||e.isCompactSummary||/^<(local-command|command-|bash-)/.test(text))return
    // A session that stopped mid-task only counts up to its last logged event.
    if(f.start)finish(f.lastEvent)
    if(!e.isSidechain&&(e.origin?e.origin.kind==='human':!text.startsWith('<task-notification'))){if(claim(f,e.uuid))x.prompts++;f.began=at}
    f.start=f.lastEvent=at;f.status='thinking'
    return
  }
  const m=e.message,u=m.usage
  if(!m.model||m.model==='<synthetic>'){if(e.isApiErrorMessage)finish(at);return}
  f.start||=at
  f.lastEvent=at
  f.status=Array.isArray(content)&&content.at(-1)?.type==='thinking'?'thinking':'working'
  const model=modelName(m.model),effort=levels[e.effort]
  if(!e.isSidechain)f.context={at,label:(model+(effort?' · '+effort+' effort':'')).slice(0,128)}
  if(m.stop_reason&&!['tool_use','pause_turn'].includes(m.stop_reason)){
    finish(at)
    if(!e.isSidechain)f.completed=at
  }
  // One reply spans several lines and resumed sessions copy old replies. Count each reply once.
  if(!u||!m.id||(owners.has(m.id)&&owners.get(m.id)!==f))return
  const c=claudeCost(m.model,u),old=f.seen.get(m.id)
  if(old&&c.total<=old[0])return
  owners.set(m.id,f)
  const values=[c.total,c.input,c.output,c.read,c.cost,c.cached,c.written,c.saved]
  const hour=old?.[8]??new Date(at).setMinutes(0,0,0)
  const delta=values.map((v,i)=>v-(old?old[i]:0))
  f.seen.set(m.id,[...values,hour])
  const add=(map,key,row)=>{
    const sum=map.get(key)||Array(row.length).fill(0)
    row.forEach((v,i)=>sum[i]+=v);map.set(key,sum)
  }
  add(f.days,new Date(hour).toDateString(),delta.slice(0,5))
  add(f.hours,hour,delta)
  add(f.groups,JSON.stringify([hour,model,effort||'Default']),[delta[0],delta[4]])
  f.latest=Math.max(at,f.latest||0)
}
function read(file){
  const {size,ino}=fs.statSync(file)
  let f=files.get(file)
  if(!f||f.ino!==ino||size<f.end){
    if(f){for(const id of f.seen.keys())owners.delete(id);for(const id of f.turns)turns.delete(id)}
    f=fresh(ino);files.set(file,f)
  }
  if(size===f.end)return
  const fd=fs.openSync(file,'r'),buf=Buffer.alloc(256*1024)
  try{
    while(f.end<size){
      const n=fs.readSync(fd,buf,0,Math.min(buf.length,size-f.end),f.end)
      if(!n)break
      f.end+=n;consume(f,buf.subarray(0,n))
    }
  }finally{fs.closeSync(fd)}
  f.dirty=true
}
// Claude Code deletes old transcripts, so numeric summaries are kept to preserve history.
const cachePath=file=>path.join(cacheDir,hash(file)+'.json')
function restore(present){
  const known=new Set([...present].map(f=>path.basename(cachePath(f))))
  let names=[]
  try{names=fs.readdirSync(cacheDir)}catch{return}
  for(const name of names){
    if(!name.endsWith('.json')||known.has(name))continue
    try{
      const o=JSON.parse(fs.readFileSync(path.join(cacheDir,name),'utf8'))
      const f={...fresh(0),project:o.project,latest:o.latest,saved:true,days:new Map(o.days),hours:new Map(o.hours),groups:new Map(o.groups),
        extra:new Map(o.extra.map(([d,x])=>[d,{...x,files:new Set(x.files)}])),seen:new Map(o.ids.map(id=>[id,[Infinity]])),turns:new Set(o.turns)}
      for(const id of o.ids)owners.set(id,f)
      for(const id of f.turns)turns.add(id)
      files.set(name,f)
    }catch{}
  }
}
function keep(file,f){
  if(!f.dirty||Date.now()-(f.kept||0)<60000)return
  f.kept=Date.now()
  try{
    fs.mkdirSync(cacheDir,{recursive:true})
    const target=cachePath(file)
    fs.writeFileSync(target+'.tmp',JSON.stringify({project:f.project,latest:f.latest,days:[...f.days],hours:[...f.hours],groups:[...f.groups],
      extra:[...f.extra].map(([d,x])=>[d,{...x,files:[...x.files]}]),ids:[...f.seen.keys()],turns:[...f.turns]}))
    fs.renameSync(target+'.tmp',target)
    f.dirty=false
  }catch{}
}
let restored=false
function load(){
  let skipped=0,found=[]
  try{found=fs.readdirSync(root,{recursive:true}).filter(n=>n.endsWith('.jsonl')).map(n=>path.join(root,n))}catch{}
  if(!restored){restore(found);restored=true}
  for(const file of found){
    try{read(file)}catch{skipped++;continue}
    keep(file,files.get(file))
  }
  return {loaded:[...files.values()],skipped}
}
// Each open session keeps its live status in a small file: busy, idle or waiting.
// https://code.claude.com/docs/en/agent-view
function waiting(now=Date.now()){
  const dir=path.join(root,'..','sessions'),list=[]
  let names=[]
  try{names=fs.readdirSync(dir).filter(n=>/^\d+\.json$/.test(n))}catch{}
  for(const name of names)try{
    const s=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8')),since=s.statusUpdatedAt||s.updatedAt
    // An open menu or dialog is something the user started, so it needs no reminder.
    if(s.status!=='waiting'||s.waitingFor==='dialog open'||!Number.isSafeInteger(s.pid)||!Number.isFinite(since)||now-since<3000)continue
    // A session that crashed can leave its file behind.
    try{process.kill(s.pid,0)}catch(e){if(e.code!=='EPERM')continue}
    list.push({source:'claude',what:s.waitingFor==='input needed'?'question':'permission',project:path.basename(String(s.cwd||'')),pid:s.pid,key:'claude-'+s.pid+'-'+since})
  }catch{}
  return list
}
module.exports={load,waiting,claudeCost,modelName}
