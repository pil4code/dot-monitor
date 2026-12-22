const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os')
const {spawn}=require('child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dot-app-'))
for(const f of ['monitor.cjs','claude.cjs','preferences.cjs','presence.cjs','settings.example.json','monitor.html'])fs.copyFileSync('outputs/'+f,path.join(dir,f))
fs.mkdirSync(path.join(dir,'sessions'))
const now=new Date().toISOString()
const events=[['session_meta',{cwd:'C:\\demo\\Orbit'}],['turn_context',{model:'test',effort:'high'}],['event_msg',{type:'token_count',info:{total_token_usage:{total_tokens:120},last_token_usage:{input_tokens:100,output_tokens:20,cached_input_tokens:40,total_tokens:120}}}]]
const sample=(ago,used)=>JSON.stringify({timestamp:new Date(Date.parse(now)-ago).toISOString(),type:'event_msg',
 payload:{type:'token_count',rate_limits:{primary:{used_percent:used,resets_at:Math.floor(Date.parse(now)/1000)+3600},
 secondary:{used_percent:70,resets_at:1}}}})
fs.writeFileSync(path.join(dir,'sessions/demo.jsonl'),[sample(600000,40),sample(0,50),...events.map(([type,payload])=>JSON.stringify({timestamp:now,type,payload}))].join('\n')+'\n')
// One reply over two lines, a resumed copy of it, a tool result, an edit and system text.
const claude=path.join(dir,'claude/projects/demo')
fs.mkdirSync(claude,{recursive:true})
const row=(type,message,more={})=>JSON.stringify({type,timestamp:now,cwd:'C:\\demo\\Clay',message,...more})
const reply=row('assistant',{id:'msg_1',model:'claude-opus-5-6',stop_reason:'end_turn',content:[{type:'text',text:'Hi'}],
 usage:{input_tokens:1000,cache_read_input_tokens:100000,cache_creation_input_tokens:10000,output_tokens:2000,cache_creation:{ephemeral_1h_input_tokens:10000}}},{effort:'high'})
const prompt=row('user',{content:'Hello'})
fs.writeFileSync(path.join(claude,'a.jsonl'),[prompt,row('user',{content:'<local-command-stdout>x</local-command-stdout>'}),
 row('user',{content:[{type:'tool_result'}]},{toolUseResult:{filePath:'C:\\demo\\a.txt',structuredPatch:[{lines:[' a','-b','+c','+d']}]}}),reply,reply].join('\n')+'\n')
fs.writeFileSync(path.join(claude,'b.jsonl'),reply+'\n')
const proc=spawn(process.execPath,['monitor.cjs'],{cwd:dir,env:{...process.env,CODEX_HOME:dir,CLAUDE_CONFIG_DIR:path.join(dir,'claude'),LOCALAPPDATA:dir},stdio:['ignore','pipe','inherit']})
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
  const change=source=>fetch(root+'source',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({source})})
  assert.equal((await change('other')).status,400)
  const c=await (await change('claude')).json()
  assert.equal(c.source,'claude');assert.equal(c.model,'Claude Opus 5.6 · High effort')
  assert.deepEqual(c[0].sums.slice(0,4),[113000,111000,2000,100000])
  // 1K input at $4, 10K one-hour writes at $8, 100K reads at $0.20 and 2K output at $20.
  assert.equal(c[0].sums[4].toFixed(4),'0.1440')
  assert.deepEqual([c[1].prompts,c[1].files,c[1].lines,c[1].projects[0].name],[1,1,2,'Clay'])
  assert.equal(c.prefs.theme,'Clay');assert.equal(c.prefs.applicationId,'')
  assert.equal((await save({theme:'Cream',accent:'#b9553a',cards:[2]})).status,200)
  assert.match(await (await fetch(root+'profile.svg')).text(),/CLAUDE/)
  // Claude Code removes old logs. Totals must survive that and a restart.
  fs.rmSync(claude,{recursive:true})
  const again=JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"const f=require('./claude.cjs').load().loaded;console.log(JSON.stringify(f.reduce((s,x)=>s+[...x.hours.values()].reduce((a,v)=>a+v[0],0),0)))"],
   {cwd:dir,env:{...process.env,LOCALAPPDATA:dir,CLAUDE_CONFIG_DIR:path.join(dir,'claude')}}))
  assert.equal(again,113000)
  const back=await (await change('codex')).json()
  assert.equal(back.prefs.theme,'Forest');assert.equal(back.prefs.look,'solar');assert.equal(back[1].sums[0],120)
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'settings.json'))).claude.theme,'Cream')
  console.log('Claude usage, pricing, switching and saved history passed')
  console.log('Clean start, analytics, settings validation and persistence passed')
 }finally{clearTimeout(timeout);proc.kill()}
})
