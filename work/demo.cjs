// Entirely synthetic dashboard for public previews and UI checks.
const prefs=require('../outputs/preferences.cjs').validate({enabled:false})
const now=+new Date(2026,9,14,17),day=86400000,base=new Date(now).setHours(0,0,0,0)
// Each side gets its own numbers. The combined view adds them up.
const {measure,unlocks}=require('../outputs/growth.cjs')
function make(source){
const claude=source==='claude',seed=claude?71:113,scale=claude?.62:1
const daily={}
for(let i=0;i<266;i++)if(i<16||i%6!==0)daily[base-i*day]=Math.floor(9500000*scale*Math.pow(.5+.5*Math.sin(seed*i+.9),2))
const report=n=>{
 const count=n||28
 const points=Array.from({length:n===1?24:count},(_,i)=>{
   const t=n===1?base+i*3600000:base-(count-i-1)*day
   const v=n===1?(i>17?0:Math.round(240000*(1+Math.sin(i*7)))):daily[t]||0
   return {t,v:[v,0,0,0,v/1e6]}
 })
 const total=n?points.reduce((s,p)=>s+p.v[0],0):Object.values(daily).reduce((a,b)=>a+b,0)
 const rows=names=>names.map((name,i)=>({name,tokens:Math.round(total*[.48,.32,.14,.06][i]),cost:total*[.48,.32,.14,.06][i]/1e6}))
 return {points,from:base-265*day,sums:[total,total-125000,125000,total-410000,total/1e6,total/2e6,total/5e6,total/150000],step:1,sessions:claude?74:112,ms:claude?262800000:390000000,prompts:claude?640:912,files:claude?218:347,lines:claude?11206:18549,split:{},
 projects:rows(['Orbit Studio','Tokenpals','Garden Notes','Canvas']),models:rows(['GPT-6.3 Astra','Other']),efforts:rows(['High','Low']),hours:Array.from({length:168},(_,i)=>Math.round(1000000*(1+Math.sin(i*4))*(i%24<8?.1:1)))}
}
const data={prefs,now,limits:claude?[]:[{slot:'primary',at:now-60000,used:42,reset:now+7200000,eta:now+14400000},{slot:'secondary',at:now-60000,used:61,reset:now+3*day,eta:now+5*day}],status:'working',daily,discord:'Preview',pages:['$12.80 est. today | 8.4M tokens','12 files today | +586 lines','38 prompts today | 2h coding','8.3M input | 100K output'],model:'GPT-6.3 Astra · High reasoning',comparisons:['Today','This week','This month'].map((name,i)=>({name,current:8400000*(i+1),previous:6000000*(i+1),cost:12.8*(i+1),priorCost:10*(i+1),forecast:163.8}))}
for(const n of [0,1,7,30])data[n]=report(n)
const iso=t=>new Date(t+43200000).toISOString().slice(0,10)
data.source=data.lead=claude?'claude':'codex'
data.pals=[{source:data.source,name:claude?'Claude':'Codex',status:'working',mood:'working',completed:1,model:data.model,today:data[1].sums[0],price:data[1].sums[4],
 hat:claude?'wizard':'headphones',laptop:claude?'gold':'mint',growth:{...measure(new Set(Object.keys(daily).map(t=>iso(+t)))),unlocks}}]
if(claude){
 const swap=rows=>rows.map((r,i)=>({...r,name:['Claude Opus 5.6','Claude Haiku 5.5'][i]}))
 data.model=data.pals[0].model='Claude Opus 5.6 · High effort'
 for(const n of [0,1,7,30])data[n].models=swap(data[n].models)
}
return data
}
function both(){
 const a=make('codex'),b=make('claude'),sum=(x,y)=>x.map((v,i)=>v+y[i])
 for(const n of [0,1,7,30]){
  const x=a[n],y=b[n],cut=r=>({tokens:r.sums[0],cost:r.sums[4],prompts:r.prompts})
  const merge=k=>[...x[k],...y[k]].reduce((m,r)=>{const o=m.find(q=>q.name===r.name);if(o){o.tokens+=r.tokens;o.cost+=r.cost}else m.push({...r});return m},[]).sort((p,q)=>q.tokens-p.tokens)
  a[n]={...x,sums:sum(x.sums,y.sums),points:x.points.map((p,i)=>({t:p.t,v:sum(p.v,y.points[i].v),part:{codex:[p.v[0],p.v[4]],claude:[y.points[i].v[0],y.points[i].v[4]]}})),
   sessions:x.sessions+y.sessions,ms:x.ms+y.ms,prompts:x.prompts+y.prompts,files:x.files+y.files,lines:x.lines+y.lines,projects:merge('projects'),models:merge('models'),efforts:merge('efforts'),hours:sum(x.hours,y.hours),split:{codex:cut(x),claude:cut(y)}}
 }
 for(const [t,v] of Object.entries(b.daily))a.daily[t]=(a.daily[t]||0)+v
 return {...a,source:'both',model:'GPT-6.3 Astra + Claude Opus 5.6',pals:[...a.pals,...b.pals]}
}
module.exports=source=>source==='both'?both():make(source)
