// Damaged files, copied sessions and unusual log lines, with made-up data only.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),net=require('net'),{EventEmitter}=require('events')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tokenpals-data-')),at=(...p)=>path.join(dir,...p)
Object.assign(process.env,{LOCALAPPDATA:at('local'),CODEX_HOME:at('codex'),CLAUDE_CONFIG_DIR:at('claude')})
process.argv.push('--dashboard')
for(const d of ['local/DotMonitor','codex/sessions','claude/projects/p'])fs.mkdirSync(at(d),{recursive:true})
const fresh=name=>{const f=require.resolve('../outputs/'+name);delete require.cache[f];return require(f)}
const now=new Date().toISOString(),rows=list=>list.map(r=>typeof r==='string'?r:JSON.stringify(r)).join('\n')+'\n'
try{
  // A cut-off level file keeps its readable days, and a wrong clock removes nothing.
  const levels=at('local/DotMonitor/growth.json'),day=86400000
  fs.writeFileSync(levels,'{"claude":["2026-01-01","2026-01-02","2026-01-0')
  assert.equal(fresh('growth.cjs').grow('claude',[Date.now()],Date.now()).days,3)
  assert(fs.existsSync(levels+'.unreadable'))
  const past=Date.parse('2020-05-05T12:00:00')
  assert.equal(fresh('growth.cjs').grow('claude',[past],past).days,1)
  assert.equal(fresh('growth.cjs').grow('claude',[],Date.now()).days,4)
  fs.writeFileSync(levels,'[]')
  assert.equal(fresh('growth.cjs').grow('codex',[Date.now()],Date.now()).days,1)
  assert.equal(JSON.parse(fs.readFileSync(levels)).codex.length,1)
  fs.rmSync(levels);fs.mkdirSync(levels)
  assert.equal(fresh('growth.cjs').grow('codex',[Date.now()-day],Date.now()).days,1)

  // A resumed session copies its rows. A moved project keeps its totals.
  const row=(type,uuid,message,more)=>({type,uuid,timestamp:now,cwd:'C:\\demo\\Clay',message,...more})
  const reply=(id,n)=>row('assistant',id,{id,model:'claude-opus-5-6',stop_reason:'end_turn',content:[],usage:{input_tokens:n,output_tokens:0}})
  const session=[row('user','u1',{content:'Hello'}),row('user','u2',{content:[{type:'tool_result'}]},{toolUseResult:{filePath:'a',structuredPatch:[{lines:['+a','+b']}]}}),
    row('user','u3',{content:[null]}),row('user','u4',{content:[{type:'tool_result'}]},{toolUseResult:{filePath:'b',type:'create',structuredPatch:[],content:5}}),reply('m1',100)]
  const total=files=>files.reduce((a,f)=>{for(const x of f.extra.values()){a[0]+=x.prompts;a[1]+=x.lines}for(const d of f.days.values())a[2]+=d[0];return a},[0,0,0])
  fs.writeFileSync(at('claude/projects/p/a.jsonl'),rows(session))
  assert.deepEqual(total(fresh('claude.cjs').load().loaded),[1,2,100])
  fs.writeFileSync(at('claude/projects/p/b.jsonl'),rows([...session,row('user','u5',{content:'More'}),reply('m2',10)]))
  assert.deepEqual(total(fresh('claude.cjs').load().loaded),[2,2,110])
  fs.renameSync(at('claude/projects/p'),at('claude/projects/q'))
  assert.deepEqual(total(fresh('claude.cjs').load().loaded),[2,2,110])

  // One odd line does not hide the rest of a Codex log.
  const count=n=>({timestamp:now,type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{total_tokens:n},last_token_usage:{input_tokens:10,output_tokens:0,total_tokens:10}}}})
  const event=payload=>({timestamp:now,type:'event_msg',payload})
  fs.writeFileSync(at('codex/sessions/a.jsonl'),rows([count(10),event(null),event({type:'item_completed',item:{type:'FileChange',status:'completed'}}),{timestamp:now,type:'session_meta',payload:{cwd:5}},count(20),count(30)]))
  const prefs=fresh('preferences.cjs'),{stats,connect}=fresh('presence.cjs')
  const codex=()=>stats({...prefs.validate({}),source:'codex',period:'all'}).loaded.reduce((a,f)=>a+[...f.days.values()].reduce((s,d)=>s+d[0],0),0)
  assert.equal(codex(),30)
  fs.rmSync(at('codex/archived_sessions'),{recursive:true,force:true});fs.writeFileSync(at('codex/archived_sessions'),'')
  assert.equal(codex(),30)

  // One bad setting is replaced alone.
  const id='123456789012345678',app=at('app');fs.mkdirSync(app)
  for(const f of ['preferences.cjs','settings.example.json'])fs.copyFileSync(path.join(__dirname,'../outputs',f),path.join(app,f))
  for(const bad of [{interval:10},{idleMinutes:'15'},{cards:[]},{cards:5},{activityType:'x'},{claude:{applicationId:'1'}}]){
    fs.writeFileSync(path.join(app,'settings.json'),JSON.stringify({applicationId:id,enabled:true,theme:'Plum',...bad}))
    const p=require(path.join(app,'preferences.cjs')).load()
    assert.deepEqual([p.applicationId,p.enabled,p.theme,p.interval],[id,true,'Plum',15],JSON.stringify(bad))
  }
  for(const text of ['null','{','5'])fs.writeFileSync(path.join(app,'settings.json'),text),assert.equal(require(path.join(app,'preferences.cjs')).load().enabled,false)

  // A refused application ID stays visible instead of trying the other pipes.
  let opened=0;const socket=Object.assign(new EventEmitter(),{setTimeout(){},write(){},destroy(){socket.emit('close')}})
  net.createConnection=()=>{opened++;return socket}
  const live={settings:prefs.validate({applicationId:id})},body=Buffer.from(JSON.stringify({code:4000,message:'Invalid Client ID'})),head=Buffer.alloc(8)
  head.writeUInt32LE(2);head.writeUInt32LE(body.length,4)
  connect(live.settings,0,live);socket.emit('data',Buffer.concat([head,body]))
  assert.equal(opened,1);assert.equal(live.state,'Discord: Invalid Client ID');clearTimeout(live.retry)
  console.log('Damaged files, copied sessions and odd log lines passed')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
