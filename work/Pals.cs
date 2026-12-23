using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
// One side as the worker reports it.
class Pal {
 public string Source,Name,Mood,Hat,Laptop;public long Today,Completed;public double Price;public int Level;
 public Pal(Dictionary<string,object> d){
  Source=(string)d["source"];Name=(string)d["name"];Mood=(string)d["mood"];Hat=(string)d["hat"];Laptop=(string)d["laptop"];
  Today=Convert.ToInt64(d["today"]);Price=Convert.ToDouble(d["price"]);Completed=Convert.ToInt64(d["completed"]);Level=Convert.ToInt32(d["level"]);
 }
}
// Draws pals from the same sprite sheets as the dashboard.
static class PalArt {
 static Bitmap pals,gear;
 static readonly List<string> names=new List<string>(),moods=new List<string>(),items=new List<string>();
 static Dictionary<string,object> bob;
 public static void Load(string home){
  try{
   var d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(home,"pals.json")));
   Fill(names,d["pals"]);Fill(moods,d["moods"]);Fill(items,d["gear"]);bob=(Dictionary<string,object>)d["bob"];
   gear=Open(Path.Combine(home,"gear.png"));pals=Open(Path.Combine(home,"pals.png"));
  }catch(Exception){pals=null;}
 }
 static void Fill(List<string> list,object values){list.Clear();foreach(object v in (IEnumerable)values)list.Add((string)v);}
 // Copying into memory leaves the file free for updates.
 static Bitmap Open(string file){using(var s=new MemoryStream(File.ReadAllBytes(file)))using(var b=new Bitmap(s)){
  // Premultiplied pixels draw much faster.
  var fast=new Bitmap(b.Width,b.Height,PixelFormat.Format32bppPArgb);
  using(var g=Graphics.FromImage(fast))g.DrawImage(b,new Rectangle(0,0,b.Width,b.Height),new Rectangle(0,0,b.Width,b.Height),GraphicsUnit.Pixel);
  return fast;
 }}
 public static int Now{get{return (int)(DateTime.UtcNow.Ticks/TimeSpan.TicksPerMillisecond/80%48);}}
 public static void Draw(Graphics g,Rectangle box,Pal p,string mood,int frame){
  int row=names.IndexOf(p.Source),kind=moods.IndexOf(mood);
  if(pals==null||row<0||kind<0)return;
  var state=g.Save();
  g.InterpolationMode=InterpolationMode.NearestNeighbor;g.PixelOffsetMode=PixelOffsetMode.Half;
  g.DrawImage(pals,box,new Rectangle(64*frame,64*(row*moods.Count+kind),64,64),GraphicsUnit.Pixel);
  if(mood=="working")Add(g,box,row,p.Laptop,0);
  int n=0,dy=0;
  foreach(object v in (IEnumerable)((Dictionary<string,object>)bob[p.Source])[mood])if(n++==frame){dy=Convert.ToInt32(v);break;}
  Add(g,box,row,p.Hat,dy);
  g.Restore(state);
 }
 static void Add(Graphics g,Rectangle box,int row,string name,int dy){
  int i=items.IndexOf(name);if(i<0)return;
  box.Offset(0,(int)Math.Round(dy*box.Height/64.0));
  g.DrawImage(gear,box,new Rectangle(64*i,64*row,64,64),GraphicsUnit.Pixel);
 }
 public static Color Accent(string name){return name=="Claude"?Color.FromArgb(232,146,115):name=="Both"?Color.FromArgb(227,154,180):Color.FromArgb(189,168,255);}
 public static Color Back(string name){return name=="Claude"?Color.FromArgb(38,38,36):name=="Both"?Color.FromArgb(29,26,34):Color.FromArgb(21,21,33);}
 public static Color Edge(string name){return name=="Claude"?Color.FromArgb(92,62,50):name=="Both"?Color.FromArgb(88,60,80):Color.FromArgb(62,54,98);}
 public static Color Button(string name){return name=="Claude"?Color.FromArgb(122,62,43):name=="Both"?Color.FromArgb(110,58,84):Color.FromArgb(61,51,99);}
}
// A pal that stands on the taskbar. Only its pixels are visible and clickable.
class PetForm:Form {
 [StructLayout(LayoutKind.Sequential)] struct Spot{public int X,Y;public Spot(int x,int y){X=x;Y=y;}}
 [StructLayout(LayoutKind.Sequential,Pack=1)] struct Blend{public byte Op,Flags,Alpha,Format;}
 [DllImport("user32.dll")] static extern bool UpdateLayeredWindow(IntPtr window,IntPtr screen,IntPtr place,ref Spot size,IntPtr source,ref Spot from,int key,ref Blend blend,int flags);
 [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr window);
 [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr window,IntPtr dc);
 [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
 [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
 [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr item);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr item);
 readonly int zoom,bubble;
 readonly Action open;
 readonly Action<int> placed;
 readonly Font bold=new Font("Segoe UI",9,FontStyle.Bold),plain=new Font("Segoe UI",8);
 readonly Timer clock=new Timer{Interval=80};
 readonly float scale;
 Pal pal;
 string first,second;
 string shown="";
 DateTime happy=DateTime.MinValue,talk=DateTime.MinValue;
 double speed;bool falling,holding,moved;Point grab;
 public PetForm(Pal pal,float scale,int left,Action open,Action hide,Action<int> placed){
  this.pal=pal;this.scale=scale;this.open=open;this.placed=placed;
  zoom=Math.Max(1,(int)Math.Round(2*scale));bubble=S(38);
  Text="Tokenpals "+pal.Name+" pet";
  FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;AutoScaleMode=AutoScaleMode.None;
  StartPosition=FormStartPosition.Manual;Size=new Size(64*zoom,64*zoom+bubble);
  Location=new Point(left,0);
  Location=new Point(left,Screen.PrimaryScreen.WorkingArea.Bottom-Height);Land();
  var menu=new ContextMenuStrip();
  menu.Items.Add("Open dashboard",null,delegate{open();});
  menu.Items.Add("Hide desktop pets",null,delegate{hide();});
  ContextMenuStrip=menu;
  clock.Tick+=delegate{Step();};
 }
 int S(float n){return (int)Math.Round(n*scale);}
 // The ground is row 54 of the 64 rows, so the feet touch the taskbar.
 int Floor(Rectangle area){return area.Bottom-bubble-54*zoom;}
 public Point Middle{get{return new Point(Left+Width/2,Top+Height/2);}}
 Rectangle Area{get{return Screen.FromPoint(Middle).WorkingArea;}}
 public void Land(){
  if(holding||falling)return;
  var a=Area;
  Location=new Point(Math.Max(a.Left-Width/4,Math.Min(Left,a.Right-Width*3/4)),Floor(a));
 }
 public void Report(Pal next){pal=next;}
 public void Cheer(string line,string more){happy=DateTime.UtcNow.AddMilliseconds(3840);Speak(line,more);}
 void Speak(string line,string more){first=line;second=more;talk=DateTime.UtcNow.AddSeconds(5);Paint();}
 public void Show(bool on){
  if(on==Visible)return;
  if(on){Land();shown="";Show();Paint();clock.Start();}else{clock.Stop();holding=false;Hide();}
 }
 void Step(){
  if(falling){
   speed+=S(2);int floor=Floor(Area),y=Top+(int)speed;
   if(y>=floor){
    y=floor;
    // One small bounce, then stand still.
    if(speed>S(14))speed=-speed*.3;else{falling=false;clock.Interval=80;Land();placed(Left);}
   }
   Top=y;
  }
  Paint();
 }
 new void Paint(){
  if(!IsHandleCreated)return;
  var time=DateTime.UtcNow;int frame=PalArt.Now;
  // Nothing to do when the picture has not changed.
  var next=frame+pal.Mood+pal.Hat+pal.Laptop+(time<happy)+(time<talk?first+second:"")+(holding&&moved);
  if(next==shown)return;
  shown=next;
  using(var image=new Bitmap(Width,Height,PixelFormat.Format32bppPArgb)){
   using(var g=Graphics.FromImage(image)){
    PalArt.Draw(g,new Rectangle(0,bubble,64*zoom,64*zoom),pal,time<happy||holding&&moved?"happy":pal.Mood,frame);
    if(time<talk)Bubble(g);
   }
   IntPtr screen=GetDC(IntPtr.Zero),memory=CreateCompatibleDC(screen),bits=image.GetHbitmap(Color.FromArgb(0)),old=SelectObject(memory,bits);
   try{
    var size=new Spot(Width,Height);var from=new Spot(0,0);var blend=new Blend{Alpha=255,Format=1};
    UpdateLayeredWindow(Handle,screen,IntPtr.Zero,ref size,memory,ref from,0,ref blend,2);
   }finally{SelectObject(memory,old);DeleteObject(bits);DeleteDC(memory);ReleaseDC(IntPtr.Zero,screen);}
  }
 }
 void Bubble(Graphics g){
  g.SmoothingMode=SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
  int w=Math.Min(Width-2,(int)Math.Ceiling(Math.Max(g.MeasureString(first,bold).Width,g.MeasureString(second,plain).Width))+S(14)),h=bubble-S(3),r=S(12);
  // Clawd is shorter than Dot, so the bubble sits a little lower.
  int x=(Width-w)/2,y=pal.Source=="claude"&&pal.Hat=="none"?S(2):0;
  using(var shape=new GraphicsPath())using(var back=new SolidBrush(PalArt.Back(pal.Name)))using(var edge=new Pen(PalArt.Accent(pal.Name),Math.Max(1f,scale)))
  using(var middle=new StringFormat(StringFormatFlags.NoWrap){Alignment=StringAlignment.Center,Trimming=StringTrimming.EllipsisCharacter})using(var soft=new SolidBrush(Color.FromArgb(200,200,212))){
   shape.AddArc(x+1,y+1,r,r,180,90);shape.AddArc(x+w-r-1,y+1,r,r,270,90);shape.AddArc(x+w-r-1,y+h-r-1,r,r,0,90);shape.AddArc(x+1,y+h-r-1,r,r,90,90);shape.CloseFigure();
   g.FillPath(back,shape);g.DrawPath(edge,shape);
   g.DrawString(first,bold,Brushes.White,new RectangleF(x,y+S(2),w,S(18)),middle);
   g.DrawString(second,plain,soft,new RectangleF(x,y+S(17),w,S(16)),middle);
  }
 }
 static string Short(long n){return n>=1000000000?(n/1e9).ToString("0.##")+"B":n>=1000000?(n/1e6).ToString("0.#")+"M":n>=1000?(n/1e3).ToString("0.#")+"K":n.ToString();}
 protected override bool ShowWithoutActivation{get{return true;}}
 protected override CreateParams CreateParams{
  // Layered, out of Alt+Tab, on top and never focused.
  get{var p=base.CreateParams;p.ExStyle|=0x80000|0x80|0x8|0x8000000;return p;}
 }
 protected override void OnMouseDown(MouseEventArgs e){
  base.OnMouseDown(e);
  if(e.Button==MouseButtons.Left){holding=true;falling=false;moved=false;grab=e.Location;clock.Interval=80;}
 }
 protected override void OnMouseMove(MouseEventArgs e){
  base.OnMouseMove(e);
  if(!holding||e.Button!=MouseButtons.Left)return;
  if(!moved&&Math.Abs(e.X-grab.X)+Math.Abs(e.Y-grab.Y)<S(5))return;
  moved=true;Location=new Point(Left+e.X-grab.X,Top+e.Y-grab.Y);
 }
 protected override void OnMouseUp(MouseEventArgs e){
  base.OnMouseUp(e);
  if(!holding)return;
  holding=false;
  if(moved){
   // Come back to the nearest screen before falling.
   var a=Area;Location=new Point(Math.Max(a.Left-Width/4,Math.Min(Left,a.Right-Width*3/4)),Math.Max(a.Top-bubble,Math.Min(Top,Floor(a))));
   speed=0;falling=true;clock.Interval=15;}
  else if(e.Button==MouseButtons.Left){
   if(DateTime.UtcNow<talk){talk=DateTime.MinValue;Paint();}
   else Speak(Short(pal.Today)+" tokens","$"+pal.Price.ToString("F2")+" · Level "+pal.Level);
  }
 }
 protected override void OnMouseDoubleClick(MouseEventArgs e){base.OnMouseDoubleClick(e);if(e.Button==MouseButtons.Left)open();}
 protected override void OnFormClosing(FormClosingEventArgs e){if(e.CloseReason==CloseReason.UserClosing)e.Cancel=true;base.OnFormClosing(e);}
 protected override void Dispose(bool disposing){if(disposing){clock.Dispose();bold.Dispose();plain.Dispose();}base.Dispose(disposing);}
}
// Shows one pet for each side in view.
class Pets:IDisposable {
 [StructLayout(LayoutKind.Sequential)] struct Box{public int L,T,R,B;}
 [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
 [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window,int kind);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window,out Box box);
 [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
 [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window,int index);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,System.Text.StringBuilder name,int size);
 readonly string store;readonly float scale;readonly Action open;
 readonly Dictionary<string,PetForm> pets=new Dictionary<string,PetForm>();
 readonly Timer watch=new Timer{Interval=1500};
 List<Pal> latest=new List<Pal>();
 public event EventHandler Changed;
 public bool On{get;private set;}
 public Pets(string store,float scale,Action open){
  this.store=store;this.scale=scale;this.open=open;
  watch.Tick+=delegate{Refresh();};
 }
 int Read(string name,int other){try{return Convert.ToInt32(Registry.GetValue(store,name,other)??other);}catch(Exception){return other;}}
 void Write(string name,int value){try{Registry.SetValue(store,name,value);}catch(Exception){}}
 public void Begin(){if(Read("Pets",0)==1)Turn(true);}
 public void Turn(bool on){
  On=on;Write("Pets",on?1:0);
  if(on)watch.Start();else watch.Stop();
  Refresh();
  if(Changed!=null)Changed(this,EventArgs.Empty);
 }
 public void Report(List<Pal> pals){latest=pals;Refresh();}
 public void Cheer(string source,string line,string more){PetForm pet;if(On&&pets.TryGetValue(source,out pet))pet.Cheer(line,more);}
 // Games, videos and presentations in full screen get their monitor to themselves. Other monitors keep their pets.
 static bool Busy(Rectangle s){
  var window=GetAncestor(WindowFromPoint(new Point(s.Left+s.Width/2,s.Top+s.Height/2)),2);Box b;
  if(window==IntPtr.Zero||!GetWindowRect(window,out b)||b.L>s.Left||b.T>s.Top||b.R<s.Right||b.B<s.Bottom)return false;
  // A maximized window with a title bar can also cover the monitor when the taskbar hides itself.
  if(IsZoomed(window)&&(GetWindowLong(window,-16)&0xC00000)==0xC00000)return false;
  var name=new System.Text.StringBuilder(64);GetClassName(window,name,64);
  return name.ToString()!="Progman"&&name.ToString()!="WorkerW";
 }
 void Refresh(){
  for(int i=0;i<latest.Count;i++){
   var p=latest[i];PetForm pet;
   if(!pets.TryGetValue(p.Source,out pet)){
    if(!On)continue;
    int step=(int)Math.Round(120*scale),side=p.Source=="claude"?1:2;
    var key="Pet-"+p.Source;
    pet=pets[p.Source]=new PetForm(p,scale,Read(key,Screen.PrimaryScreen.WorkingArea.Right-(int)Math.Round(325*scale)-side*step),open,delegate{Turn(false);},x=>Write(key,x));
   }
   bool show=On&&!Busy(Screen.FromPoint(pet.Middle).Bounds);
   pet.Report(p);pet.Show(show);
   if(show)pet.Land();
  }
  foreach(var pair in pets)if(!latest.Exists(p=>p.Source==pair.Key))pair.Value.Show(false);
 }
 public void Dispose(){watch.Dispose();foreach(var pet in pets.Values)pet.Dispose();}
}
