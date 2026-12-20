const fs=require('fs'),path=require('path')
fs.writeFileSync('work/profile.svg',require('../outputs/monitor.cjs').profileCard(require('./demo.cjs')))
const html=fs.readFileSync('outputs/monitor.html','utf8').replace('update()\n</script>',`
data=${JSON.stringify(require('./demo.cjs'))};render()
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
 if(el('badges').children.length!==4||el('look').options[1].disabled||!el('look').options[4].disabled)throw Error('wardrobe')
 el('tabs').querySelector('[value="${process.argv[2]||'overview'}"]').click()
 el('sync').textContent='Demo'
</script>`).replaceAll('src="ready.gif"','src="../outputs/ready.gif"').replaceAll("data.status+'.gif'","'../outputs/'+data.status+'.gif'")
fs.writeFileSync('work/test.html',html.replaceAll("state+'.gif'","state+'.gif'").replace('el(\'previewPet\').src=state','el(\'previewPet\').src="../outputs/"+state'))
require('child_process').execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+path.resolve('work/profile'),'--window-size=1180,1220','--screenshot='+path.resolve('work/view.png'),require('url').pathToFileURL(path.resolve('work/test.html')).href],{windowsHide:true,timeout:20000})
