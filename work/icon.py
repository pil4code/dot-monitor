# Draws the app icon: Dot and Clawd together. Small sizes are drawn by hand, not shrunk.
import sys
sys.path.insert(0,'work/lib')
from PIL import Image,ImageDraw
LOBES=[(-10,-2),(-3,-9),(7,-7),(10,3),(3,10),(-8,7),(0,0)]
INK='#16151b';CLAY='#d97757';DARK='#b95d40';LIGHT='#ee9a7c'
def tile(n,radius):
 im=Image.new('RGBA',(n,n));d=ImageDraw.Draw(im)
 d.rounded_rectangle((0,0,n-1,n-1),radius,fill='#100e1a')
 return im,d
def dot(d,x,y,k):
 # The same seven lobes as the animated Dot, so it reads as a soft floating cloud.
 r=8.5*k
 for dy,col in ((2,'#8f9ac0'),(1,'#c3cce6'),(0,'#f6f7ff')):
  for a,b in LOBES:
   cx,cy=x+a*k,y+b*k+dy
   d.ellipse((round(cx-r),round(cy-r),round(cx+r),round(cy+r)),fill=col)
def box(d,x,y,w,h,col):d.rectangle((x,y,x+w-1,y+h-1),fill=col)
def big():
 im,d=tile(64,13)
 for a,b in ((9,9),(54,12),(48,24),(8,51)):
  box(d,a,b,1,1,'#fff4ea')
 box(d,53,12,3,1,'#fff4ea');box(d,54,11,1,3,'#fff4ea')
 dot(d,25,25,1.0)
 for a in (17,26):d.ellipse((a,20,a+3,26),fill=INK)
 x,y=27,34
 for a,col in ((3,CLAY),(8,DARK),(19,DARK),(24,CLAY)):box(d,x+a,y+17,3,5,col)
 box(d,x-3,y+7,3,4,CLAY);box(d,x+30,y+7,3,4,CLAY);box(d,x-3,y+10,3,1,DARK);box(d,x+30,y+10,3,1,DARK)
 box(d,x,y,30,18,CLAY);box(d,x,y,30,1,LIGHT);box(d,x,y+16,30,2,DARK)
 box(d,x+6,y+5,3,6,INK);box(d,x+21,y+5,3,6,INK)
 return im
def rows(n,radius,art,ox,oy):
 im,d=tile(n,radius);key={'w':'#f6f7ff','s':'#aab4d6','k':INK,'o':CLAY,'d':DARK,'l':LIGHT}
 for y,row in enumerate(art):
  for x,ch in enumerate(row):
   if ch in key:box(d,ox+x,oy+y,1,1,key[ch])
 return im
def mid():
 im,d=tile(32,7)
 dot(d,12,12,.52)
 for a in (8,13):box(d,a,10,2,4,INK)
 x,y=13,17
 for a,col in ((1,CLAY),(4,DARK),(10,DARK),(13,CLAY)):box(d,x+a,y+9,2,3,col)
 box(d,x-1,y+4,1,2,CLAY);box(d,x+16,y+4,1,2,CLAY)
 box(d,x,y,16,9,CLAY);box(d,x,y,16,1,LIGHT);box(d,x,y+8,16,1,DARK)
 box(d,x+3,y+3,2,3,INK);box(d,x+11,y+3,2,3,INK)
 return im
def small():
 return rows(16,3,[
 '...www........',
 '..wwwwww......',
 '.wwwwwwww.....',
 'wwkwwkwwww....',
 'wwkwwkwwww....',
 'wwwwwwwwww....',
 '.wwwwoooooooo.',
 '.swwwoooooooo.',
 '..sswokooooko.',
 '.....okooooko.',
 '.....oooooooo.',
 '.....dddddddd.',
 '.....o.d..d.o.'],1,1)
sizes={16:small(),32:mid(),64:big()}
def at(n):
 if n in sizes:return sizes[n]
 if n%64==0:return sizes[64].resize((n,n),0)
 if n==48:return sizes[64].resize((48,48),Image.Resampling.LANCZOS)
 base=16 if n<28 else 32
 return sizes[base].resize((n,n),Image.Resampling.LANCZOS)
if __name__=='__main__':
 at(128).save('outputs/icon.png')
 images=[at(n) for n in (256,128,64,48,40,32,24,20,16)]
 images[0].save('outputs/Tokenpals.ico',sizes=[i.size for i in images],append_images=images[1:])
 for i in images:
  if Image.open('outputs/Tokenpals.ico').ico.getimage(i.size).convert('RGBA').tobytes()!=i.tobytes():raise SystemExit('Icon size '+str(i.size)+' differs')
