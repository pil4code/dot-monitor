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
fs.rmdirSync(process.env.CODEX_HOME)
console.log('Passed')
process.exit()
