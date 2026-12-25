# Draws the sprite sheets used by the dashboard, the compact window and the desktop pets.
# pals.png has one row per pal and mood with 48 frames. gear.png has one row per pal.
import sys,json
sys.path.insert(0,'work/lib');sys.path.insert(0,'work')
from PIL import Image, ImageDraw
import dot,clawd
pets={'codex':dot,'claude':clawd};moods=['working','thinking','ready','sleeping','happy','waiting','five','love'];gear=['cap','headphones','wizard','crown','mint','rose','gold','santa','pumpkin','party']
# Without a shadow the feet have to reach the ground, which is row 54.
drop={'codex':{'thinking':1,'ready':1,'sleeping':-1,'happy':3,'waiting':3,'five':3,'love':1},'claude':{'thinking':2,'ready':2,'sleeping':2,'happy':2,'waiting':2,'five':2,'love':2}}
sheet=Image.new('RGBA',(64*48,64*len(pets)*len(moods)))
for i,(name,pet) in enumerate(pets.items()):
 for j,mood in enumerate(moods):
  for k in range(48):
   cell=Image.new('RGBA',(64,64));cell.paste(pet.draw(mood,k,True,False),(0,drop[name].get(mood,0)))
   sheet.paste(cell,(64*k,64*(i*len(moods)+j)))
sheet.save('outputs/pals.png',optimize=True)
# The laptop keeps its shape and only changes color: edge, lid light, lid, line, base light, base dark, latch.
metal={'mint':('1f5b50','b8f5e3','63cdb0','84dcc4','c8f7ea','2c7263','3f9a85'),'rose':('70334b','ffd3e1','ee8fb0','f6a9c3','ffdce7','8c4560','b9607f'),'gold':('6e4d12','fff0b8','e9b93f','f4cd62','fff3c4','8a6420','b98a2a')}
def item(name,pet):
 im=Image.new('RGBA',(64,64));d=ImageDraw.Draw(im)
 def box(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),'#'+c)
 claude=pet=='claude'
 if name in metal:
  edge,top,lid,line,base,under,latch=metal[name];y=39 if claude else 38
  box(18,y,28,52-y,edge);box(19,y-1,26,52-y,top);box(19,y,26,50-y,lid);box(20,y+1,24,1,line)
  box(31,43,2,4,'ffffff');box(30,44,4,2,'ffffff')
  box(15,51,34,2,base);box(17,53,30,1,under);box(29,51,6,1,latch)
  return im
 # x is the middle of the head and y its top edge when the pal stands still.
 x,y,w=(32,25,34) if claude else (32,14,22)
 if name=='cap':
  n=w//2-(5 if claude else 0)
  box(x-n+3,y-6,2*n-6,1,'6fa0ff');box(x-n+1,y-5,2*n-2,2,'4f83f1');box(x-n,y-3,2*n,4,'4f83f1')
  box(x-n,y,2*n,1,'2f5cc0');box(x+n-3,y,9,2,'2f5cc0');box(x-1,y-7,3,1,'dbe7ff');box(x-3,y-4,5,2,'dbe7ff')
 if name=='headphones':
  left,right,ear=(13,51,y+5) if claude else (12,52,y+11)
  if claude:
   box(left+3,y-3,right-left-6,2,'5a5f8a');box(left+1,y-1,3,1,'5a5f8a');box(right-4,y-1,3,1,'5a5f8a');box(left,y,2,6,'5a5f8a');box(right-2,y,2,6,'5a5f8a')
  else:
   d.pieslice((left,y-3,right-1,y+27),180,360,'#5a5f8a');d.pieslice((left+2,y-1,right-3,y+27),180,360,(0,0,0,0))
  for a in (left-2,right-3):box(a,ear,5,8,'3c3f5c');box(a+1,ear+1,3,6,'7df0d0')
 if name=='wizard':
  n=11 if not claude else 13
  box(x-n,y-1,2*n,2,'4a2f8f');box(x-n+2,y-1,2*n-4,1,'ffd166')
  for i in range(11):
   h=round((n-4)*(1-i/11))+1
   box(x-h+i//4,y-2-i,2*h,1,'7a55d6' if i%5 else '6542bd')
  for a,b in ((-3,-4),(2,-6),(0,-9)):box(x+a,y+b,1,1,'ffe9a8')
 if name=='crown':
  n=8 if not claude else 10
  box(x-n,y-3,2*n,4,'f2bd3c');box(x-n,y,2*n,1,'b98420');box(x-n,y-3,2*n,1,'ffe08a')
  for a in (-n,-1,n-2):box(x+a,y-7,2,4,'f2bd3c');box(x+a,y-8,2,1,'fff0b8')
  for a in (-n//2-1,n//2):box(x+a,y-5,2,2,'f2bd3c')
  box(x-1,y-2,2,2,'e2557f');box(x-n+2,y-2,2,2,'62d6c4');box(x+n-4,y-2,2,2,'62d6c4')
 # Seasonal hats are worn for a few weeks a year and are not in the wardrobe.
 if name=='santa':
  n=11 if not claude else 13
  for i in range(9):
   h=round((n-2)*(1-i/10))
   box(x-h+i*i//9,y-3-i,2*h,1,'d8344a' if i%4 else 'b9283c')
  box(x+9,y-12,5,5,'ffffff');box(x+10,y-8,4,1,'dfe4f2')
  box(x-n,y-2,2*n,4,'ffffff');box(x-n,y+1,2*n,1,'dfe4f2')
 if name=='pumpkin':
  n=9 if not claude else 11
  box(x-n+2,y-9,2*n-4,1,'f7a04a');box(x-n,y-8,2*n,8,'ee7f2d');box(x-n+1,y,2*n-2,1,'c85f1b')
  for a in (-n//2,n//2-1):box(x+a,y-8,1,8,'c85f1b')
  box(x-1,y-12,3,4,'5c8a3a');box(x+2,y-12,2,1,'5c8a3a')
  for a in (-5,3):box(x+a,y-6,2,2,'3a1c0c')
  box(x-4,y-2,8,1,'3a1c0c')
 if name=='party':
  for i in range(12):
   h=round(8*(1-i/12))
   box(x-h,y-i,2*h,1,['7df0d0','ff88ab','ffd166'][i//2%3])
  box(x-2,y-14,4,3,'ffffff')
 return im
extra=Image.new('RGBA',(64*len(gear),128))
for i,pet in enumerate(pets):
 for j,name in enumerate(gear):extra.paste(item(name,pet),(64*j,64*i))
extra.save('outputs/gear.png',optimize=True)
json.dump({'pals':list(pets),'moods':moods,'gear':gear,'bob':{p:{m:[a.bob(m,k)+drop[p].get(m,0) for k in range(48)] for m in moods} for p,a in pets.items()}},open('outputs/pals.json','w',newline='\n'),separators=(',',':'))
