const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os')
const {spawn}=require('child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dot-app-'))
for(const f of ['monitor.cjs','preferences.cjs','presence.cjs','settings.example.json','monitor.html'])fs.copyFileSync('outputs/'+f,path.join(dir,f))
fs.mkdirSync(path.join(dir,'sessions'))
const now=new Date().toISOString()
const events=[['session_meta',{cwd:'C:\\demo\\Orbit'}],['turn_context',{model:'test',effort:'high'}],['event_msg',{type:'token_count',info:{total_token_usage:{total_tokens:120},last_token_usage:{input_tokens:100,output_tokens:20,cached_input_tokens:40,total_tokens:120}}}]]
const sample=(ago,used)=>JSON.stringify({timestamp:new Date(Date.parse(now)-ago).toISOString(),type:'event_msg',
 payload:{type:'token_count',rate_limits:{primary:{used_percent:used,resets_at:Math.floor(Date.parse(now)/1000)+3600},
 secondary:{used_percent:70,resets_at:1}}}})
fs.writeFileSync(path.join(dir,'sessions/demo.jsonl'),[sample(600000,40),sample(0,50),...events.map(([type,payload])=>JSON.stringify({timestamp:now,type,payload}))].join('\n')+'\n')
const proc=spawn(process.execPath,['monitor.cjs'],{cwd:dir,env:{...process.env,CODEX_HOME:dir,LOCALAPPDATA:dir},stdio:['ignore','pipe','inherit']})
const timeout=setTimeout(()=>{proc.kill();process.exitCode=1},15000)
proc.stdout.once('data',async b=>{
 try{
  const root=b.toString().split('\n')[0],origin=new URL(root).origin
  const d=await (await fetch(root+'data')).json()
  assert.equal(d.limits.length,1)
  const card=await (await fetch(root+'profile.svg')).text()
  assert.match(card,/120 tokens/)
  assert.doesNotMatch(card,/Orbit|test|applicationId|cost/i)
  assert.equal(d.limits[0].eta,Date.parse(now)+3000000)
  assert.equal(d.prefs.enabled,false);assert.equal(d[1].projects[0].name,'Orbit')
  assert.equal(d[1].models[0].tokens,120);assert.equal(d[1].efforts[0].name,'high')
  const save=(prefs,o=origin)=>fetch(root+'preferences',{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify(prefs)})
  assert.equal((await save({},'http://example.org')).status,405)
  assert.equal((await save({cards:[]})).status,400)
  assert.equal((await save({interval:3})).status,400)
  assert.equal(d.prefs.activityType,'listening')
  assert.equal((await save({activityType:'streaming'})).status,400)
  assert.equal((await save({look:'solar',activityType:'playing',cards:[1],theme:'Forest',captions:{ready:'Hi'}})).status,200)
  const saved=JSON.parse(fs.readFileSync(path.join(dir,'settings.json')))
  assert.equal(saved.activityType,'playing')
  assert.equal(saved.look,'solar')
  assert.deepEqual(saved.cards,[1]);assert.equal(saved.theme,'Forest');assert.equal(saved.captions.ready,'Hi')
  console.log('Clean start, analytics, settings validation and persistence passed')
 }finally{clearTimeout(timeout);proc.kill()}
})
