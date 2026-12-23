const net=require('net'), assert=require('assert'), {EventEmitter}=require('events')
const fs=require('node:fs'),path=require('node:path')
process.env.CODEX_HOME=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'dot-test-'))
const {connect,frame,astraCost}=require('../outputs/presence.cjs')
assert.equal(astraCost({input_tokens:100000,cached_input_tokens:90000,output_tokens:1000}),.156)
assert.equal(astraCost({input_tokens:300000,cached_input_tokens:200000,output_tokens:1000}),1.82)
const s=new EventEmitter(), sent=[]
net.createConnection=()=>s
s.setTimeout=()=>{}
s.write=b=>sent.push(JSON.parse(b.subarray(8)))
connect({applicationId:'123456789012345678',showSplit:true})
s.emit('connect')
assert.equal(sent[0].v,1)
const b=frame(1,{evt:'READY'})
s.emit('data',b.subarray(0,5))
s.emit('data',Buffer.concat([b.subarray(5),frame(3,{ping:true})]))
assert.equal(sent[1].cmd,'SET_ACTIVITY')
assert.equal(sent[1].args.activity.details,'$0.00 est. today | 0 tokens')
assert(sent[2].ping)
assert.equal(sent[1].args.activity.type,2)
for(const [activityType,type] of [['playing',0],['listening',2],['watching',3]]){
  const socket=new EventEmitter()
  net.createConnection=()=>socket
  socket.setTimeout=()=>{}
  socket.write=s.write
  connect(require('../outputs/preferences.cjs').validate({activityType,idleMinutes:0}),0,
    {read:()=>({status:'ready',pages:['Testing Dot']})})
  socket.emit('data',b)
  assert.equal(sent.at(-1).args.activity.type,type)
}
const prefs=require('../outputs/preferences.cjs'),id='123456789012345678',other='223456789012345678'
assert.equal(prefs.discordId(prefs.validate({applicationId:id,source:'claude'})),id)
assert.equal(prefs.discordId(prefs.validate({applicationId:id,source:'claude',claude:{applicationId:other}})),other)
assert.equal(prefs.discordId(prefs.validate({applicationId:id,claude:{applicationId:other}})),id)
for(const [source,name] of [['codex','Codex'],['claude','Claude']]){
  const socket=new EventEmitter()
  net.createConnection=()=>socket
  socket.setTimeout=()=>{};socket.write=s.write
  connect(prefs.validate({source,idleMinutes:0}),0,{read:()=>({status:'ready',pages:['Test']})})
  socket.emit('data',b)
  const {activity}=sent.at(-1).args
  assert.equal(activity.name,name);assert.equal(activity.assets.large_text,name+' - ready')
}
{
  const socket=new EventEmitter()
  net.createConnection=()=>socket
  socket.setTimeout=()=>{};socket.write=s.write
  connect(prefs.validate({both:true,idleMinutes:0}),0,{read:()=>({status:'working',pages:['Test'],model:'A + B',name:'Codex + Claude',art:'duo-working-ready',line:'Codex working · Claude ready'})})
  socket.emit('data',b)
  const {activity}=sent.at(-1).args
  assert.equal(activity.name,'Codex + Claude');assert.equal(activity.state,'A + B')
  assert.match(activity.assets.large_image,/duo-working-ready\.gif$/);assert.equal(activity.assets.large_text,'Codex working · Claude ready')
}
assert.equal(prefs.discordId(prefs.validate({both:true,applicationId:id,source:'claude',claude:{applicationId:other}})),id)
assert.equal(prefs.discordId(prefs.validate({both:true,claude:{applicationId:other}})),other)
for(const a of ['working','thinking','ready'])for(const c of ['working','thinking','ready'])assert(fs.existsSync(path.join(__dirname,'../outputs/duo-'+a+'-'+c+'.gif')))
const {claudeCost,modelName}=require('../outputs/claude.cjs')
const million={input_tokens:1e6}
for(const [model,price] of [['claude-opus-5-6',4],['claude-opus-5',5],['claude-opus-4-8',5],['claude-opus-4-5-20251101',5],['claude-opus-4-1-20250805',15],['claude-opus-4-20250514',15],
  ['claude-fable-5-2',8],['claude-fable-5-1',10],['claude-fable-5',10],['claude-sonnet-5-6',2],['claude-sonnet-5',2],['claude-sonnet-4-6',3],['claude-haiku-4-5-20251001',1],['claude-haiku-5-5',.5]])
  assert.equal(+claudeCost(model,million).cost.toFixed(6),price,model)
assert.equal(+claudeCost('claude-haiku-5-5',{input_tokens:1e5}).cost.toFixed(6),.01)
assert.equal(+claudeCost('claude-opus-5-6',{...million,speed:'fast'}).cost.toFixed(6),8)
assert.equal(modelName('claude-haiku-4-5-20251001'),'Claude Haiku 4.5')
assert.equal(modelName('claude-sonnet-4-20250514'),'Claude Sonnet 4')
// Switching tools keeps the Discord connection, because quick reconnects are ignored by Discord.
async function switching(){
  const socket=new EventEmitter(),wait=ms=>new Promise(r=>setTimeout(r,ms))
  let opened=0
  net.createConnection=()=>{opened++;return socket}
  socket.setTimeout=()=>{};socket.write=s.write;socket.destroy=()=>{throw Error('Connection dropped')}
  const make=(source,ready='')=>prefs.validate({source,idleMinutes:15,captions:{ready}})
  const now=Date.now(),live={settings:make('codex'),read:()=>({status:'ready',latest:live.settings.source==='codex'?now-3600000:now,pages:['Test'],model:'M'})}
  connect(live.settings,0,live)
  socket.emit('data',b);await wait(50)
  assert.equal(sent.at(-1).args.activity,null)
  socket.emit('data',frame(1,{cmd:'SET_ACTIVITY',data:null}))
  assert.equal(live.state,'Hidden · Codex idle for 15+ min')
  const before=sent.length
  for(const source of ['claude','codex','claude','codex','claude']){live.settings=make(source,'x');live.refresh();await wait(20)}
  await wait(4200)
  assert.equal(sent.length,before+1);assert.equal(opened,1)
  assert.equal(sent.at(-1).args.activity.name,'Claude');assert.equal(sent.at(-1).args.activity.state,undefined)
  socket.emit('data',frame(1,{cmd:'SET_ACTIVITY',evt:'ERROR',data:{message:'Nope'}}))
  assert.equal(live.state,'Discord: Nope')
  live.stopped=true;socket.emit('close')
}
fs.rmdirSync(process.env.CODEX_HOME)
switching().then(()=>{console.log('Passed');process.exit()},e=>{console.error(e);process.exit(1)})
