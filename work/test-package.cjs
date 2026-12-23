// Starts the packaged worker with its own node.exe and empty data folders, then loads everything the page needs.
const {execFileSync}=require('child_process')
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),{spawn}=require('child_process')
const root=path.join(__dirname,'package'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'tokenpals-package-')),dir=path.join(temp,'app')
// The .cmd and .vbs launchers are only for running from source.
for(const f of execFileSync('git',['ls-files','outputs'],{cwd:path.join(__dirname,'..'),encoding:'utf8'}).trim().split('\n'))if(!/\.(cmd|vbs)$/.test(f))assert(fs.existsSync(path.join(root,path.basename(f))),'Missing from the package: '+f)
fs.cpSync(root,dir,{recursive:true})
const env={...process.env,CODEX_HOME:path.join(temp,'codex'),CLAUDE_CONFIG_DIR:path.join(temp,'claude'),LOCALAPPDATA:path.join(temp,'local'),USERPROFILE:temp}
const child=spawn(path.join(dir,'node.exe'),['monitor.cjs','--dashboard'],{cwd:dir,env,windowsHide:true,stdio:['pipe','pipe','pipe']})
let out='',err='',done=false
const finish=e=>{
  if(done)return
  done=true;clearTimeout(timer);child.once('exit',()=>{fs.rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:200});if(e){console.error(e,err);process.exitCode=1}else console.log('Packaged app starts and serves every file')})
  if(child.exitCode===null)child.kill();else child.emit('exit')
}
const timer=setTimeout(()=>finish(Error('Packaged app did not start')),30000)
child.stderr.on('data',d=>err+=d)
child.on('exit',()=>finish(Error('Packaged app stopped')))
child.stdout.on('data',async d=>{
  out+=d
  const url=out.match(/http:\/\/127\.0\.0\.1:\d+\/[^\s"]*/)?.[0]
  if(!url||done||child.checked)return
  child.checked=true
  try{
    const get=async name=>{const r=await fetch(new URL(name,url));assert.equal(r.status,200,name||'page');return r}
    assert.match(await (await get('')).text(),/Tokenpals/)
    assert.equal((await (await get('data')).json()).prefs.enabled,false)
    for(const f of fs.readdirSync(root))if(/\.(gif|png)$|^pals\.json$/.test(f))await get(f)
    finish()
  }catch(e){finish(e)}
})
