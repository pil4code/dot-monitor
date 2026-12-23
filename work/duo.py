# Draws Dot and Clawd together for Discord, one GIF for each pair of states: duo-<Codex>-<Claude>.gif.
import sys
sys.path.insert(0,'work/lib');sys.path.insert(0,'work')
from PIL import Image, ImageDraw
import dot,clawd
states=['working','thinking','ready']
for a in states:
 for b in states:
  frames=[]
  for k in range(48):
   im=Image.new('RGBA',(88,88),'#0a090d');d=ImageDraw.Draw(im)
   for j,(x,y) in enumerate([(9,14),(30,8),(62,16),(80,30),(5,40),(24,79),(70,80)]):
    d.point((x,y),'#6a6076')
    if (k+7*j)%48<10:d.line((x-1,y,x+1,y),'#b7a6c4');d.line((x,y-1,x,y+1),'#fff8ff')
   im.alpha_composite(dot.draw(a,k,True),(0,16),(9,0,64,64));im.alpha_composite(clawd.draw(b,k,True),(29,16))
   frames.append(im.convert('RGB').resize((264,264),Image.Resampling.NEAREST))
  frames[0].save('outputs/duo-'+a+'-'+b+'.gif',save_all=True,append_images=frames[1:],duration=80,loop=0,disposal=2)
