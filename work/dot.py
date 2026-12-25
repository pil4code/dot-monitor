import sys,math
sys.path.insert(0,'work/lib')
from PIL import Image, ImageDraw
def bob(mode,k):
 t=k*math.pi/24
 if mode=='sleeping':return 3+round(math.sin(t))
 if mode in ('happy','five'):return -round(abs(5*math.sin(3*t)))
 if mode=='waiting':return -round(max(0,5*math.sin(4*t)))
 return round(2*math.sin(2*t))
def sparks(box,k):
 n=k//3%3
 for x in (5,57):
  for a,b in ((0,-1),(0,1),(-1,0),(1,0)):box(x+a*(n+1),8+b*(n+1),1,1,'ffd166')
def hearts(box,k):
 for j,(x,c) in enumerate(((5,'ff88ab'),(52,'ff6f98'))):
  p=(k/48+j/2)%1
  if p<.85:
   a,b=x+round(2*math.sin(6*p+j)),round(22-20*p)
   for i,row in enumerate(('01010','11111','11111','01110','00100')):
    for m,on in enumerate(row):
     if on=='1' and b+i>=0:box(a+m,b+i,1,1,c)
def draw(mode,k,clear=False,shadow=True):
 im=Image.new('RGBA',(64,64)) if clear else Image.new('RGB',(64,64),'#0c0d13')
 d=ImageDraw.Draw(im)
 def box(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),'#'+c)
 def oval(x,y,w,h,c):d.ellipse((x,y,x+w-1,y+h-1),'#'+c)
 t=k*math.pi/24
 if not clear:
  for j,(a,b) in enumerate([(7,32),(55,26),(13,11),(56,43),(23,7)]):
   box(a,b,1,1,'515570')
   if (k+10*j)%48<10:
    box(a-1,b,3,1,'989ec7');box(a,b-1,1,3,'fffaff')
 if shadow:oval(15,51,34,4,'040509')
 x=31
 y=30+bob(mode,k)
 for dy,col in [(2,'828ba9'),(1,'bbc5df'),(0,'e6eafb'),(-1,'f6f7ff')]:
  for a,b in [(-10,-2),(-3,-9),(7,-7),(10,3),(3,10),(-8,7),(0,0)]:
   oval(x+a-8,y+b-8+dy,17,17,col)
 for a,b in [(-10,-2),(-3,-9),(7,-7),(10,3),(3,10),(-8,7),(0,0)]:
  oval(x+a-7,y+b-6,15,15,'e6eafb')
 # Dot only grows hands when it needs them: one to wave, two for a high-five.
 hands={'waiting':[(45,y-15+(3 if k//3%2 else 0))],'five':[(9,y-12),(45,y-12)]}.get(mode,[])
 for a,b in hands:oval(a,b+1,9,9,'bbc5df');oval(a,b,9,9,'f6f7ff')
 for s in [-1,1]:
  u=x+4*s-2+(2 if mode=='thinking' else 0)
  v=y-6+({'working':1,'thinking':-1}.get(mode,0))
  if mode=='sleeping' or k in (15,16,40):box(u,v+3,4,1,'16151b')
  elif mode in ('happy','five','love'):box(u,v+2,1,2,'16151b');box(u+1,v+1,2,1,'16151b');box(u+3,v+2,1,2,'16151b')
  else:oval(u,v,4,6,'16151b')
 if mode=='working':
  box(18,38,28,14,'415369');box(19,37,26,14,'a6c0d1')
  box(19,38,26,12,'7895aa');box(20,39,24,1,'8daabd')
  box(31,43,2,3,'d3faff');box(30,44,4,1,'d3faff')
  box(15,51,34,2,'abc3d4');box(17,53,30,1,'516278');box(29,51,6,1,'607991')
  for b in range(7):
   v=5+b+round(math.sin(2*t))
   box(42+abs(b-3),v,2,1,'87e5fc')
   box(51-b//2,v,2,1,'c4abff')
   box(57-abs(b-3),v,2,1,'87e5fc')
 elif mode=='thinking':
  for j in range(3):
   oval(43+6*j,7-round(2*math.sin(t*2-j)),4,4,'ffffff' if (k//6)%4==j else '858eb4')
  oval(x+3,y+6,8,8,'b7c0da');oval(x+3,y+5,8,7,'ffffff')
 elif mode=='sleeping':
  for j in range(3):
   p=(k/48+j/3)%1
   if p<.85:
    a,b,n=44+round(9*p),20-round(15*p),2+round(2*p)
    box(a,b,n+1,1,'c4c9ea');box(a,b+n,n+1,1,'c4c9ea')
    for i in range(n):box(a+n-i,b+i,1,1,'c4c9ea')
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
    if c=='1':box(47+a,8+j+round(math.sin(2*t)),1,1,'ff88ab')
 return im
if __name__=='__main__':
 for mode in (sys.argv[1:] or ['working','thinking','ready']):
  frames=[draw(mode,k).resize((256,256),Image.Resampling.NEAREST) for k in range(48)]
  path='outputs/'+mode+'.gif'
  frames[0].save(path,save_all=True,append_images=frames[1:],duration=80,loop=0,disposal=2)
  assert sum(f.info['duration'] for f in __import__('PIL.ImageSequence',fromlist=['Iterator']).Iterator(Image.open(path)))==3840
  frames[0].save('work/'+mode+'.png')
