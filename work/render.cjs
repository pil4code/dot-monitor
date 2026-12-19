const fs=require('fs'),path=require('path')
const html=fs.readFileSync('outputs/monitor.html','utf8').replace('update()\n</script>',`
data=${fs.readFileSync('work/sample.json','utf8')};render()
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
 el('sync').textContent='Live'
</script>`).replaceAll('src="ready.gif"','src="../outputs/ready.gif"').replaceAll("data.status+'.gif'","'../outputs/'+data.status+'.gif'")
fs.writeFileSync('work/test.html',html)
require('child_process').execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+path.resolve('work/profile'),'--window-size=1180,1220','--screenshot='+path.resolve('work/view.png'),require('url').pathToFileURL(path.resolve('work/test.html')).href],{windowsHide:true,timeout:20000})
