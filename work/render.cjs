const fs=require('fs'),path=require('path')
// Usage: node work/render.cjs [tab] [codex|claude|both] [mood] [settings as JSON]
const [,,,side,mood,extra]=process.argv,source=side||'codex',demo=require('./demo.cjs')(source),prefs=require('../outputs/preferences.cjs')
if(mood)demo.pals.forEach(p=>mood==='waiting'?p.waiting='permission':p.mood=mood)
fs.writeFileSync('work/profile.svg',require('../outputs/monitor.cjs').profileCard(demo))
const html=fs.readFileSync('outputs/monitor.html','utf8').replace('update()\n</script>',`
data=${JSON.stringify({...demo,prefs:{...prefs.view(demo.prefs,source),...extra&&JSON.parse(extra)}})};render()
for(const n of [7,30,1,0]){
 el('range').querySelector('[value="'+n+'"]').click()
 for(const v of [4,0]){
 el('measure').querySelector('[value="'+v+'"]').click()
 if(el('total').textContent!==(v?money:fmt)(data[n].sums[v])||el('chart').children.length!==data[n].points.length)throw Error('view')
 }}
 const t=new Date(data.now).setHours(0,0,0,0)
 const result=streaks(data.daily,t)
 if(result.current>result.longest||!el('cal').querySelector('.cell'))throw Error('streak')
 for(const width of [708,812,1035,1190]){
   el('cal').style.width=width+'px';fitCalendar()
   const cells=[...document.querySelectorAll('.cell')].map(b=>b.getBoundingClientRect())
   if(cells.some(c=>c.width!==c.height||c.width!==cells[0].width))throw Error('uneven calendar')
 }
 el('cal').style.width='';fitCalendar()
 for(const v of ['insights','discord','windows','overview'])el('tabs').querySelector('[value="'+v+'"]').click()
 if(el('hours').querySelectorAll('i').length!==168||!el('headline').textContent)throw Error('panels')
 if(el('badges').children.length!==4||el('look').options[1].disabled)throw Error('wardrobe')
 el('tabs').querySelector('[value="${process.argv[2]||'overview'}"]').click()
 el('sync').textContent='Demo'
</script>`).replaceAll('icon.png','../outputs/icon.png').replaceAll('src="ready.gif"','src="../outputs/ready.gif"').replaceAll('src="clawd-ready.gif"','src="../outputs/clawd-ready.gif"').replace("gifRoot=''","gifRoot='../outputs/'").replace("fetch('pals.json').then(r=>r.json())",'Promise.resolve('+fs.readFileSync('outputs/pals.json','utf8')+')').replace("i.src=n","i.src='../outputs/'+n")
fs.writeFileSync('work/test.html',html)
require('child_process').execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--virtual-time-budget=2500','--hide-scrollbars','--disable-gpu','--no-first-run','--user-data-dir='+path.resolve('work/profile'),'--window-size=1180,1220','--screenshot='+path.resolve('work/view.png'),require('url').pathToFileURL(path.resolve('work/test.html')).href],{windowsHide:true,timeout:20000})
