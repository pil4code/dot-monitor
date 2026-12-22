# Makes transparent copies of the mascots for the dashboard, so the sky never shows through them.
import sys
sys.path.insert(0,'work/lib')
from PIL import Image, ImageSequence
for pet in ('','clawd-'):
 for mode in ('working','thinking','ready'):
  frames=[];times=[]
  for f in ImageSequence.Iterator(Image.open('outputs/'+pet+mode+'.gif')):
   times.append(f.info['duration'])
   im=f.convert('RGB').resize((64,64),Image.Resampling.NEAREST)
   back=im.getpixel((0,0))
   out=Image.new('RGBA',im.size)
   out.putdata([(0,0,0,0) if p==back else p+(255,) for p in im.getdata()])
   frames.append(out.resize((256,256),Image.Resampling.NEAREST))
  path='outputs/'+pet+mode+'-clear.gif'
  frames[0].save(path,save_all=True,append_images=frames[1:],duration=times,loop=0,disposal=2)
  check=Image.open(path);total=0
  for f in ImageSequence.Iterator(check):
   total+=f.info['duration']
   assert f.convert('RGBA').getpixel((0,0))[3]==0
  assert total==sum(times)
