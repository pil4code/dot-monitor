// Entirely synthetic dashboard for public previews and UI checks.
const prefs=require('../outputs/preferences.cjs').validate({enabled:false})
const now=+new Date(2026,9,14,17),day=86400000,base=new Date(now).setHours(0,0,0,0)
// The render script passes the side, so each preview gets its own numbers.
const claude=process.argv[3]==='claude',seed=claude?71:113,scale=claude?.62:1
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
 return {points,from:base-265*day,sums:[total,total-125000,125000,total-410000,total/1e6,total/2e6,total/5e6,total/150000],step:1,sessions:claude?74:112,ms:claude?262800000:390000000,prompts:claude?640:912,files:claude?218:347,lines:claude?11206:18549,
 projects:rows(['Orbit Studio','Tokenpals','Garden Notes','Canvas']),models:rows(['GPT-6.3 Astra','Other']),efforts:rows(['High','Low']),hours:Array.from({length:168},(_,i)=>Math.round(1000000*(1+Math.sin(i*4))*(i%24<8?.1:1)))}
}
const data={prefs,now,limits:claude?[]:[{slot:'primary',at:now-60000,used:42,reset:now+7200000,eta:now+14400000},{slot:'secondary',at:now-60000,used:61,reset:now+3*day,eta:now+5*day}],status:'working',daily,discord:'Preview',pages:['$12.80 est. today | 8.4M tokens','12 files today | +586 lines','38 prompts today | 2h coding','8.3M input | 100K output'],model:'GPT-6.3 Astra · High reasoning',comparisons:['Today','This week','This month'].map((name,i)=>({name,current:8400000*(i+1),previous:6000000*(i+1),cost:12.8*(i+1),priorCost:10*(i+1),forecast:163.8}))}
for(const n of [0,1,7,30])data[n]=report(n)
module.exports=data
