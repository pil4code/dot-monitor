import sys,math
sys.path.insert(0,'work/lib')
from PIL import Image, ImageDraw
from dot import sparks,hearts
def bob(mode,k):
 t=k*math.pi/24
 if mode=='sleeping':return 5+round(math.sin(t))
 if mode in ('happy','five'):return -round(abs(5*math.sin(3*t)))
 if mode=='waiting':return -round(max(0,7*math.sin(4*t)))
 return round(math.sin(2*t))
def draw(mode,k,clear=False,shadow=True):
 im=Image.new('RGBA',(64,64)) if clear else Image.new('RGB',(64,64),'#050404')
 d=ImageDraw.Draw(im)
 def box(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),'#'+c)
 t=k*math.pi/24
 if not clear:
  for j,(a,b) in enumerate([(7,32),(57,26),(11,11),(58,43),(23,7)]):
   box(a,b,1,1,'6b5648')
   if (k+10*j)%48<10:
    box(a-1,b,3,1,'c79a80');box(a,b-1,1,3,'fff4ea')
 body,shade,light='d97757','b95d40','e58d6f'
 y=25+bob(mode,k)
 if shadow:box(14,52,36,2,'040509')
 # The feet stay on the ground while the body bobs.
 for a in (18,24,37,43):
  box(a,y+20,3,(7 if mode in ('happy','five','waiting') else 51-y-20+1),shade if a in (24,37) else body)
 # Side arms: typing, chin scratch or an idle wave.
 left=right=0
 if mode=='working':left,right=(1,-1) if k//3%2 else (-1,1)
 if mode=='ready' and k%48>=30:right=-4 if k//3%2 else -2
 if mode=='happy':left=right=-6 if k//3%2 else -8
 if mode=='five':left=right=-9
 if mode=='waiting':right=-6 if k//3%2 else -11
 box(11,y+9+left,5,5,body);box(48,y+9+right,5,5,body)
 box(11,y+13+left,5,1,shade);box(48,y+13+right,5,1,shade)
 box(15,y,34,21,body);box(15,y,34,1,light);box(15,y+19,34,2,shade)
 shift=2 if mode=='thinking' else 0
 v=y+5+{'working':1,'thinking':-2}.get(mode,0)
 for u in (22,39):
  if mode=='sleeping' or k in (15,16,40):box(u+shift,v+4,3,1,'1d1512')
  elif mode in ('happy','five','love'):box(u,v+2,1,2,'1d1512');box(u+1,v+1,1,1,'1d1512');box(u+2,v+2,1,2,'1d1512')
  else:box(u+shift,v,3,6,'1d1512')
 if mode=='working':
  box(18,39,28,13,'57504a');box(19,38,26,13,'cfc7ba')
  box(19,39,26,11,'a89f92');box(20,40,24,1,'bdb4a7')
  box(31,43,2,4,'fff1e6');box(30,44,4,2,'fff1e6')
  box(15,51,34,2,'d8d0c4');box(17,53,30,1,'6d655c');box(29,51,6,1,'8b8277')
  for b in range(7):
   v=5+b+round(math.sin(2*t))
   box(42+abs(b-3),v,2,1,'f3c6a5')
   box(51-b//2,v,2,1,'e58d6f')
   box(57-abs(b-3),v,2,1,'f3c6a5')
 elif mode=='thinking':
  for j in range(3):
   a,b=43+6*j,8-round(2*math.sin(t*2-j))
   box(a,b,4,4,'fff1e6' if (k//6)%4==j else '94705d')
 elif mode=='sleeping':
  for j in range(3):
   p=(k/48+j/3)%1
   if p<.85:
    a,b,n=44+round(9*p),20-round(15*p),2+round(2*p)
    box(a,b,n+1,1,'ecc3b0');box(a,b+n,n+1,1,'ecc3b0')
    for i in range(n):box(a+n-i,b+i,1,1,'ecc3b0')
 elif mode=='happy':
  for j in range(14):
   p=(k/24+j*.37)%1
   box(round(6+j*52/13+2*math.sin(j+t)),round(3+p*46),2,2 if (k//3+j)%2 else 1,['ff88ab','87e5fc','ffd166','c4abff','8bf1d3'][j%5])
 elif mode=='waiting':
  box(8,6,4,9,'ffd166');box(8,17,4,4,'ffd166')
 elif mode=='five':
  sparks(box,k)
 elif mode=='love':
  hearts(box,k)
 else:
  for j,row in enumerate(['0110110','1111111','1111111','0111110','0011100','0001000']):
   for a,c in enumerate(row):
    if c=='1':box(47+a,8+j+bob(mode,k),1,1,'ff88ab')
 return im
if __name__=='__main__':
 for mode in (sys.argv[1:] or ['working','thinking','ready']):
  frames=[draw(mode,k).resize((256,256),Image.Resampling.NEAREST) for k in range(48)]
  frames[0].save('outputs/clawd-'+mode+'.gif',save_all=True,append_images=frames[1:],duration=80,loop=0,disposal=2)
  frames[0].save('work/clawd-'+mode+'.png')
