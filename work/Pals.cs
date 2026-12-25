using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Diagnostics;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
// One side as the worker reports it.
class Pal {
 public string Source,Name,Mood,Hat,Laptop;public long Today,Completed;public double Price;public int Level;public bool Waits;
 public Pal(Dictionary<string,object> d){
  Source=(string)d["source"];Name=(string)d["name"];Mood=(string)d["mood"];Hat=(string)d["hat"];Laptop=(string)d["laptop"];
  Today=Convert.ToInt64(d["today"]);Price=Convert.ToDouble(d["price"]);Completed=Convert.ToInt64(d["completed"]);Level=Convert.ToInt32(d["level"]);Waits=d.ContainsKey("waiting");
 }
}
// A session that cannot go on until the user answers.
class Need {
 public string Source,Name,Key,What,Project;public int Pid;
 public Need(Dictionary<string,object> d){
  Source=(string)d["source"];Name=Source=="claude"?"Claude":"Codex";Key=(string)d["key"];Project=(string)d["project"];Pid=Convert.ToInt32(d["pid"]);
  What=(string)d["what"]=="question"?"Has a question":"Asks permission";
 }
}
// Finds the window a session runs in, so a click can bring it to the front.
static class Finder {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Entry{public int Size,Usage,Id;public IntPtr Heap;public int Module,Threads,Parent,Priority,Flags;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=260)]public string File;}
 [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(int flags,int id);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,EntryPoint="Process32FirstW")] static extern bool First(IntPtr list,ref Entry e);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,EntryPoint="Process32NextW")] static extern bool Next(IntPtr list,ref Entry e);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
 [DllImport("kernel32.dll")] static extern bool AttachConsole(int id);
 [DllImport("kernel32.dll")] static extern bool FreeConsole();
 [DllImport("kernel32.dll")] static extern IntPtr GetConsoleWindow();
 [DllImport("kernel32.dll")] static extern bool SetConsoleCtrlHandler(IntPtr handler,bool ignore);
 [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window,int kind);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window,int command);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 static IntPtr Face(int id){try{using(var p=Process.GetProcessById(id))return p.MainWindowHandle;}catch(Exception){return IntPtr.Zero;}}
 static DateTime Born(int id){try{using(var p=Process.GetProcessById(id))return p.StartTime;}catch(Exception){return DateTime.MinValue;}}
 public static IntPtr Window(Need n){
  if(n.Source!="claude"){
   // The Codex app runs as ChatGPT. Other apps with these names are left out.
   foreach(var name in new[]{"ChatGPT","Codex"})foreach(var p in Process.GetProcessesByName(name))using(p)try{
    if(p.MainWindowHandle!=IntPtr.Zero&&p.MainModule.FileName.IndexOf("Codex",StringComparison.OrdinalIgnoreCase)>=0)return p.MainWindowHandle;
   }catch(Exception){}
   return IntPtr.Zero;
  }
  var all=new Dictionary<int,Entry>();var list=CreateToolhelp32Snapshot(2,0);
  var e=new Entry{Size=Marshal.SizeOf(typeof(Entry))};
  if(First(list,ref e))do all[e.Id]=e;while(Next(list,ref e));
  CloseHandle(list);
  // The session has no window itself. Its app or terminal is one of its parents.
  int id=n.Pid;var born=Born(id);
  for(int i=0;i<12&&all.TryGetValue(id,out e)&&!e.File.Equals("explorer.exe",StringComparison.OrdinalIgnoreCase);i++){
   // Windows reuses process numbers, and a real parent is never younger.
   var time=Born(id);if(time>born)break;if(time!=DateTime.MinValue)born=time;
   var w=Face(id);if(w!=IntPtr.Zero&&IsWindowVisible(w))return w;
   id=e.Parent;
  }
  // Windows Terminal can host a console it did not start. The console knows its window.
  FreeConsole();
  if(!AttachConsole(n.Pid))return IntPtr.Zero;
  SetConsoleCtrlHandler(IntPtr.Zero,true);
  var top=GetConsoleWindow();if(top!=IntPtr.Zero)top=GetAncestor(top,3);
  FreeConsole();
  return top!=IntPtr.Zero&&IsWindowVisible(top)?top:IntPtr.Zero;
 }
 public static bool InFront(Need n){var w=Window(n);return w!=IntPtr.Zero&&w==GetForegroundWindow();}
 public static bool Go(Need n){
  var w=Window(n);if(w==IntPtr.Zero)return false;
  if(IsIconic(w))ShowWindow(w,9);
  return SetForegroundWindow(w);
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
// Finds the top edges of open windows that a pet can stand on.
static class Ledges {
 [StructLayout(LayoutKind.Sequential)] public struct Box{public int L,T,R,B;}
 delegate bool Each(IntPtr window,IntPtr extra);
 [DllImport("user32.dll")] static extern bool EnumWindows(Each each,IntPtr extra);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
 [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
 [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr window);
 [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window,int index);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window,out Box box);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,System.Text.StringBuilder name,int size);
 [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window,int attribute,out int value,int size);
 // The compact window is a tool window, but a nice seat.
 public static IntPtr Compact;
 static bool Solid(IntPtr w,out Box b){
  b=new Box();
  if(!IsWindowVisible(w)||IsIconic(w))return false;
  // Overlays, tool windows and pets cannot carry or hide anything.
  if(w!=Compact&&(GetWindowLong(w,-20)&0x80000A0)!=0)return false;
  if(!GetWindowRect(w,out b)||b.R-b.L<120||b.B-b.T<40)return false;
  int cloaked;if(DwmGetWindowAttribute(w,14,out cloaked,4)==0&&cloaked!=0)return false;
  var name=new System.Text.StringBuilder(64);GetClassName(w,name,64);var c=name.ToString();
  return c!="Progman"&&c!="WorkerW"&&c!="Shell_TrayWnd"&&c!="Shell_SecondaryTrayWnd"&&c!="Windows.UI.Core.CoreWindow";
 }
 public static bool Place(IntPtr w,out Box b){return Solid(w,out b)&&!IsZoomed(w);}
 // The nearest visible edge at or below a height. A window in front hides the edges behind it.
 public static IntPtr Below(int x,int from,int headroom,out int top){
  var front=new List<Box>();IntPtr found=IntPtr.Zero;int best=int.MaxValue;
  EnumWindows((w,extra)=>{
   Box b;if(!Solid(w,out b))return true;
   if(!IsZoomed(w)&&x>=b.L&&x<=b.R&&b.T>=from&&b.T<best&&b.T-headroom>=Screen.FromPoint(new Point(x,b.T)).Bounds.Top&&!front.Exists(f=>x>=f.L&&x<=f.R&&b.T>f.T&&b.T<f.B)){best=b.T;found=w;}
   front.Add(b);return true;
  },IntPtr.Zero);
  top=best;return found;
 }
 // The front window at a point. Overlays, tool windows and pets do not count.
 public static IntPtr Front(Point p){
  IntPtr found=IntPtr.Zero;
  EnumWindows((w,extra)=>{
   Box b;int cloaked;
   if(!IsWindowVisible(w)||IsIconic(w)||(GetWindowLong(w,-20)&0x80000A0)!=0||!GetWindowRect(w,out b)||p.X<b.L||p.X>=b.R||p.Y<b.T||p.Y>=b.B)return true;
   if(DwmGetWindowAttribute(w,14,out cloaked,4)==0&&cloaked!=0)return true;
   found=w;return false;
  },IntPtr.Zero);
  return found;
 }
}
// Closes a menu when the mouse is pressed outside it. Windows only does that for the app in front.
static class Popup {
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 static bool Pressed(){bool left=GetAsyncKeyState(1)!=0,right=GetAsyncKeyState(2)!=0;return left||right;}
 public static void Watch(ToolStripDropDown menu){
  var timer=new Timer{Interval=50};
  timer.Tick+=delegate{if(Pressed()&&!menu.Bounds.Contains(Cursor.Position))menu.Close();};
  // Reading the buttons once forgets the click that opened the menu.
  menu.Opened+=delegate{Pressed();timer.Start();};
  menu.Closed+=delegate{timer.Stop();};
  menu.Disposed+=delegate{timer.Dispose();};
 }
}
// A pal that stands on the taskbar or on a window. Only its pixels are visible and clickable.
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
 // A short act, such as a cheer, replaces what the pal normally does.
 string act="";DateTime acting=DateTime.MinValue,talk=DateTime.MinValue;
 Need need;Action answer;DateTime answered=DateTime.MinValue;
 // Steps away from its place to meet the other pet, and how far it wants to go.
 int lean,goal;DateTime stepped=DateTime.MinValue;
 // Sideways speed of a throw, from where the mouse was a moment ago.
 double drift;readonly List<KeyValuePair<DateTime,Point>> trail=new List<KeyValuePair<DateTime,Point>>();
 // Stroking is a few turns of the mouse without a button.
 int turns,heading,far;DateTime stroke=DateTime.MinValue,purr=DateTime.MinValue;
 double speed;bool falling,holding,moved,dropped;Point grab;
 // The seat is where the pet stands now. Home is the window it was put on, and it returns there.
 IntPtr seat,home;int seatX,homeX;
 DateTime look=DateTime.MinValue,quick=DateTime.MinValue;
 // Where it last landed. If that monitor disappears, the pet comes back with it.
 Point spot;
 int Feet{get{return Top+bubble+54*zoom;}set{Top=value-bubble-54*zoom;}}
 int Headroom{get{return 44*zoom;}}
 public PetForm(Pal pal,float scale,int left,Action open,Action hide,Action<int> placed){
  this.pal=pal;this.scale=scale;this.open=open;this.placed=placed;
  zoom=Math.Max(1,(int)Math.Round(2*scale));bubble=S(38);
  Text="Tokenpals "+pal.Name+" pet";
  FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;AutoScaleMode=AutoScaleMode.None;
  StartPosition=FormStartPosition.Manual;Size=new Size(64*zoom,64*zoom+bubble);
  Location=new Point(left,0);
  Location=new Point(left,Screen.PrimaryScreen.WorkingArea.Bottom-Height);spot=Location;Land();
  var menu=new ContextMenuStrip();
  menu.Items.Add("Open dashboard",null,delegate{open();});
  menu.Items.Add("Hide desktop pets",null,delegate{hide();});
  ContextMenuStrip=menu;Popup.Watch(menu);
  clock.Tick+=delegate{Step();};
 }
 int S(float n){return (int)Math.Round(n*scale);}
 // The ground is row 54 of the 64 rows, so the feet touch the taskbar.
 int Floor(Rectangle area){return area.Bottom-bubble-54*zoom;}
 public Point Middle{get{return new Point(Left+Width/2,Top+Height/2);}}
 Rectangle Area{get{return Screen.FromPoint(Middle).WorkingArea;}}
 public void Land(){
  if(holding||falling||seat!=IntPtr.Zero)return;
  var a=Screen.FromPoint(new Point(spot.X+Width/2,spot.Y+Height/2)).WorkingArea;
  Location=new Point(Math.Max(a.Left-Width/4,Math.Min(spot.X,a.Right-Width*3/4))+lean,Floor(a));
 }
 public void Report(Pal next){pal=next;}
 public void Cheer(string line,string more){Act("happy",3840);Speak(line,more);}
 public void Act(string mood,int time){act=mood;acting=DateTime.UtcNow.AddMilliseconds(time);}
 bool Acting{get{return DateTime.UtcNow<acting;}}
 // Free to spend time with the other pet.
 public bool Free{get{return Visible&&!holding&&!falling&&need==null&&!Acting&&DateTime.UtcNow>=talk;}}
 public bool Settled{get{return Visible&&!holding&&!falling&&need==null;}}
 public bool Arrived{get{return lean==goal;}}
 public Pal Now{get{return pal;}}
 public int Zoom{get{return zoom;}}
 public IntPtr Seat{get{return seat;}}
 public int Ground{get{return Feet;}}
 public int Base{get{return Left+Width/2-lean;}}
 public void Lean(int to){goal=to;}
 public void Ask(Need next,Action go){
  if((need==null?"":need.Key)==(next==null?"":next.Key))return;
  need=next;answer=go;goal=0;
  talk=DateTime.MinValue;Paint();
 }
 // One line in a small bubble.
 public void Say(string line){first=line;second="";talk=DateTime.UtcNow.AddMilliseconds(2100);Paint();}
 void Speak(string line,string more){first=line;second=more;talk=DateTime.UtcNow.AddSeconds(5);Paint();}
 public void Show(bool on){
  if(on==Visible)return;
  if(on){Land();shown="";Show();Paint();clock.Start();}else{clock.Stop();holding=false;lean=goal=0;Hide();}
 }
 void Fall(){seat=IntPtr.Zero;speed=drift=0;lean=goal=0;falling=true;clock.Interval=15;}
 void Step(){
  if(falling){clock.Interval=15;if(!holding)Drop();}else if(!holding){Walk();Sit();}
  Paint();
 }
 void Walk(){
  var now=DateTime.UtcNow;
  if(lean==goal||(now-stepped).TotalMilliseconds<60)return;
  stepped=now;int step=S(3);
  lean+=Math.Max(-step,Math.Min(step,goal-lean));
  Land();
 }
 void Drop(){
  if(drift!=0){
   int middle=Left+Width/2+(int)Math.Round(drift);
   // The outer edges of the monitors are walls. So is a monitor whose floor is higher or that shows a full-screen app.
   var here=Screen.FromPoint(Middle).Bounds;if(Array.Exists(Screen.AllScreens,s=>middle>=s.Bounds.Left&&middle<s.Bounds.Right&&Feet-S(20)<s.Bounds.Bottom&&(s.Bounds==here||!Pets.Busy(s.Bounds))))Left=middle-Width/2;else drift*=-.6;
  }
  int from=Feet,ground=Area.Bottom,top;IntPtr below=IntPtr.Zero;
  speed=Math.Min(speed+S(2),S(48));
  if(speed>0){below=Ledges.Below(Middle.X,from-1,Headroom,out top);if(below!=IntPtr.Zero&&top<ground)ground=top;else below=IntPtr.Zero;}
  int y=from+(int)speed;
  if(speed>0&&y>=ground){
   y=ground;
   // One small bounce, then stand still.
   if(speed>S(14)){speed=-speed*.3;drift*=.7;}
   else if(Math.Abs(drift)>S(2)){speed=0;drift*=.85;}
   else{
    drift=0;
    falling=false;clock.Interval=80;seat=below;Ledges.Box b;
    if(seat!=IntPtr.Zero&&Ledges.Place(seat,out b))seatX=Middle.X-b.L;
    if(dropped){dropped=false;home=seat;homeX=seatX;placed(Left);}
   }
  }
  Feet=y;
  if(!falling)spot=Location;
  Land();
 }
 // A window can be moved mostly off the screen. The pet stays where it can be grabbed.
 bool Reachable(int x,int feet){return Array.Exists(Screen.AllScreens,s=>s.Bounds.Contains(x,feet-S(20)));}
 void Sit(){
  var now=DateTime.UtcNow;Ledges.Box b;
  if(seat!=IntPtr.Zero){
   if(!Ledges.Place(seat,out b)){Fall();return;}
   // Ride along, and stay on the edge when the window gets narrower.
   int x=b.L+Math.Max(0,Math.Min(seatX,b.R-b.L))-Width/2+lean;
   if(!Reachable(x+Width/2,b.T)){var a=Area;Left=Math.Max(a.Left-Width/4,Math.Min(x,a.Right-Width*3/4));Fall();return;}
   if(x!=Left||Feet!=b.T){Left=x;Feet=b.T;quick=now.AddMilliseconds(600);}
   clock.Interval=now<quick?15:80;
  }
  if(now<look)return;
  look=now.AddMilliseconds(300);
  int top;
  if(seat!=IntPtr.Zero&&Ledges.Below(Middle.X,Feet,Headroom,out top)!=seat){Fall();return;}
  if(home==IntPtr.Zero||seat==home)return;
  if(!Ledges.IsWindow(home)){home=IntPtr.Zero;return;}
  if(!Ledges.Place(home,out b))return;
  int back=b.L+Math.Max(0,Math.Min(homeX,b.R-b.L));
  if(!Reachable(back,b.T)||Ledges.Below(back,b.T,Headroom,out top)!=home)return;
  // Dropping in from above could catch the edge of another window, so step right onto it.
  lean=goal=0;Left=back-Width/2;Feet=b.T;seat=home;seatX=homeX;
 }
 new void Paint(){
  if(!IsHandleCreated)return;
  var time=DateTime.UtcNow;int frame=PalArt.Now;
  // Nothing to do when the picture has not changed.
  string mood=time<acting?act:holding&&moved?"happy":need!=null?"waiting":pal.Mood;bool words=need!=null||time<talk;
  // A cheer may speak in between. The request comes back afterwards.
  if(need!=null&&time>=talk){first=need.Source==pal.Source?"I need you!":need.Name+" waits";second=need.What;}
  var next=frame+mood+pal.Hat+pal.Laptop+(words?first+second:"");
  if(next==shown)return;
  shown=next;
  using(var image=new Bitmap(Width,Height,PixelFormat.Format32bppPArgb)){
   using(var g=Graphics.FromImage(image)){
    PalArt.Draw(g,new Rectangle(0,bubble,64*zoom,64*zoom),pal,mood,frame);
    if(words)Bubble(g);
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
  int w=Math.Min(Width-2,(int)Math.Ceiling(Math.Max(g.MeasureString(first,bold).Width,g.MeasureString(second,plain).Width))+S(14)),h=second==""?S(22):bubble-S(3),r=S(12);
  int x=(Width-w)/2,y=bubble-S(3)-h;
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
  if(e.Button==MouseButtons.Left){holding=true;moved=false;trail.Clear();grab=e.Location;clock.Interval=80;}
 }
 protected override void OnMouseMove(MouseEventArgs e){
  base.OnMouseMove(e);
  if(e.Button==MouseButtons.None)Stroke(e.X);
  if(!holding||e.Button!=MouseButtons.Left)return;
  if(!moved&&Math.Abs(e.X-grab.X)+Math.Abs(e.Y-grab.Y)<S(5))return;
  moved=true;falling=false;lean=goal=0;seat=home=IntPtr.Zero;Location=new Point(Left+e.X-grab.X,Top+e.Y-grab.Y);
  trail.Add(new KeyValuePair<DateTime,Point>(DateTime.UtcNow,Location));
 }
 void Stroke(int x){
  var now=DateTime.UtcNow;
  if((now-stroke).TotalMilliseconds>1500){turns=heading=0;far=x;stroke=now;}
  int way=Math.Sign(x-far);
  if(way==0)return;
  if(way==heading){far=x;return;}
  if(Math.Abs(x-far)<S(8))return;
  if(heading!=0)turns++;
  heading=way;far=x;stroke=now;
  if(turns<3||need!=null||holding||falling||now<purr)return;
  turns=0;purr=now.AddSeconds(5);Act("love",2600);
 }
 // The speed over the last tenth of a second. A pause before letting go means a drop, not a throw.
 bool Toss(out double x,out double y){
  x=y=0;var now=DateTime.UtcNow;
  trail.RemoveAll(p=>(now-p.Key).TotalMilliseconds>120);
  if(trail.Count<2)return false;
  double time=Math.Max(15,(trail[trail.Count-1].Key-trail[0].Key).TotalMilliseconds);
  Point a=trail[0].Value,b=trail[trail.Count-1].Value;double top=S(34);
  x=Math.Max(-top,Math.Min(top,(b.X-a.X)*15/time));y=Math.Max(-top,Math.Min(top,(b.Y-a.Y)*15/time));
  return Math.Abs(x)+Math.Abs(y)>S(9);
 }
 protected override void OnMouseUp(MouseEventArgs e){
  base.OnMouseUp(e);
  if(!holding)return;
  double x,y;
  if(moved){
   if(!Toss(out x,out y)){Release();return;}
   Release();drift=x;speed=y;Say("Wheee!");
  }else{
   holding=false;
   if(e.Button==MouseButtons.Left){
    if(need!=null){answered=DateTime.UtcNow;answer();}
    else if(DateTime.UtcNow<talk){talk=DateTime.MinValue;Paint();}
    else Speak(Short(pal.Today)+" tokens","$"+pal.Price.ToString("F2")+" · Level "+pal.Level);
   }
  }
 }
 // The lock screen and permission prompts can end a drag without a mouse-up.
 protected override void OnMouseCaptureChanged(EventArgs e){base.OnMouseCaptureChanged(e);if(holding)Release();}
 void Release(){
  holding=false;
  if(!moved)return;
  // It would vanish behind a full-screen app, so it goes back to where it was.
  if(Pets.Busy(Screen.FromPoint(Middle).Bounds))Location=spot;
  // Come back to the nearest screen before falling.
  var a=Area;Location=new Point(Math.Max(a.Left-Width/4,Math.Min(Left,a.Right-Width*3/4)),Math.Max(a.Top-bubble,Math.Min(Top,Floor(a))));
  // Letting go a little below an edge still counts as putting the pet on it. The nearest edge wins.
  int top,near=int.MinValue,from=Feet-S(34);
  while(Ledges.Below(Middle.X,from,Headroom,out top)!=IntPtr.Zero&&top<Feet){near=top;from=top+1;}
  if(near!=int.MinValue&&(top==int.MaxValue||Feet-near<=top-Feet))Feet=near;
  dropped=true;Fall();
 }
 protected override void OnMouseDoubleClick(MouseEventArgs e){base.OnMouseDoubleClick(e);if(e.Button==MouseButtons.Left&&(DateTime.UtcNow-answered).TotalSeconds>1)open();}
 protected override void OnFormClosing(FormClosingEventArgs e){if(e.CloseReason==CloseReason.UserClosing)e.Cancel=true;base.OnFormClosing(e);}
 protected override void Dispose(bool disposing){if(disposing){clock.Dispose();bold.Dispose();plain.Dispose();}base.Dispose(disposing);}
}
// Shows one pet for each side in view.
class Pets:IDisposable {
 [StructLayout(LayoutKind.Sequential)] struct Box{public int L,T,R,B;}
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window,out Box box);
 [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
 [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window,int index);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,System.Text.StringBuilder name,int size);
 readonly string store;readonly float scale;readonly Action open;
 readonly Dictionary<string,PetForm> pets=new Dictionary<string,PetForm>();
 // Alerts the user has clicked. They stay quiet until the session asks again.
 readonly HashSet<string> seen=new HashSet<string>();
 List<Need> needs=new List<Need>();
 readonly Timer social=new Timer{Interval=500};
 readonly Random luck=new Random();
 DateTime meet=DateTime.MinValue;bool together,playing;
 readonly Timer watch=new Timer{Interval=1500};
 List<Pal> latest=new List<Pal>();
 public event EventHandler Changed;
 public bool On{get;private set;}
 public Pets(string store,float scale,Action open){
  this.store=store;this.scale=scale;this.open=open;
  watch.Tick+=delegate{Refresh();};social.Tick+=delegate{Hang();};
 }
 int Read(string name,int other){try{return Convert.ToInt32(Registry.GetValue(store,name,other)??other);}catch(Exception){return other;}}
 void Write(string name,int value){try{Registry.SetValue(store,name,value);}catch(Exception){}}
 public void Begin(){if(Read("Pets",0)==1)Turn(true);}
 public void Turn(bool on){
  On=on;Write("Pets",on?1:0);
  if(on){watch.Start();social.Start();}else{watch.Stop();social.Stop();}
  Refresh();
  if(Changed!=null)Changed(this,EventArgs.Empty);
 }
 public void Report(List<Pal> pals){latest=pals;Refresh();}
 public void Cheer(string source,string line,string more){
  PetForm pet;if(!On||!pets.TryGetValue(source,out pet))return;
  pet.Cheer(line,more);
  // A finished task is worth a high-five.
  if(together){high=true;meet=DateTime.UtcNow.AddSeconds(5);}
 }
 bool high;
 public void Ask(List<Need> list){needs=list;seen.RemoveWhere(k=>!list.Exists(n=>n.Key==k));Tell();}
 // The tool's own pet waves. When it is not on screen, the other one passes the message on.
 void Tell(){
  var asks=needs.FindAll(n=>!seen.Contains(n.Key));
  foreach(var pair in pets){
   PetForm own;
   var n=asks.Find(q=>q.Source==pair.Key)??asks.Find(q=>!pets.TryGetValue(q.Source,out own)||!own.Visible);
   if(!pair.Value.Visible)n=null;
   pair.Value.Ask(n,n==null?(Action)null:delegate{seen.Add(n.Key);if(!Finder.Go(n))this.open();Tell();});
  }
 }
 // Dot speaks first in the first list, whoever has time in the second.
 static readonly string[][] talks={new[]{"Hi Clawd!","Hi Dot!"},new[]{"Race you!","No legs?"},new[]{"Nice claws","Nice fluff"}},
  chats={new[]{"Ship it?","Ship it!"},new[]{"Tabs?","Spaces!"},new[]{"It's a bug","A feature!"},new[]{"Coffee?","Always."},new[]{"Works here","Ship your PC"},new[]{"Lunch?","Tokens!"}},
  busy={new[]{"Need help?","Almost done"},new[]{"Tests pass?","Shhh..."},new[]{"Go go go!","Typing..."}};
 // Two pets on the same edge and close together spend time with each other.
 void Hang(){
  PetForm a,b;
  if(playing||!pets.TryGetValue("codex",out a)||!pets.TryGetValue("claude",out b))return;
  int gap=Math.Abs(a.Base-b.Base),touch=43*a.Zoom;
  bool near=a.Settled&&b.Settled&&a.Seat==b.Seat&&Math.Abs(a.Ground-b.Ground)<3&&gap>=(int)(40*scale)&&gap<=(int)(240*scale);
  if(!near){together=high=false;a.Lean(0);b.Lean(0);return;}
  var now=DateTime.UtcNow;
  if(!together){together=true;meet=now.AddSeconds(6);}
  bool nap=a.Now.Mood=="sleeping"&&b.Now.Mood=="sleeping";
  // They nap side by side.
  if(nap&&!high){Closer(a,b,gap,touch);return;}
  a.Lean(0);b.Lean(0);
  if(now<meet||!a.Free||!b.Free)return;
  bool idle=a.Now.Mood=="ready"&&b.Now.Mood=="ready",awake=a.Now.Mood!="sleeping"&&b.Now.Mood!="sleeping";
  bool five=high||idle&&luck.Next(2)==0;high=false;
  meet=now.AddSeconds(luck.Next(60,180));
  if(five)Five(a,b,gap,touch);else if(awake)Chat(a,b,idle);
 }
 static void Closer(PetForm a,PetForm b,int gap,int touch){
  int walk=Math.Max(0,gap-touch)/2,way=a.Base<b.Base?1:-1;
  a.Lean(walk*way);b.Lean(-walk*way);
 }
 static bool Fine(PetForm a,PetForm b){return !a.IsDisposed&&!b.IsDisposed&&a.Settled&&b.Settled;}
 async void Five(PetForm a,PetForm b,int gap,int touch){
  playing=true;
  try{
   Closer(a,b,gap,touch);
   for(int i=0;i<40&&Fine(a,b)&&!(a.Arrived&&b.Arrived);i++)await Task.Delay(100);
   if(!Fine(a,b))return;
   a.Act("five",1920);b.Act("five",1920);
   await Task.Delay(2100);
  }finally{playing=false;}
 }
 async void Chat(PetForm a,PetForm b,bool idle){
  playing=true;
  try{
   bool own=idle&&luck.Next(3)==0;var pool=own?talks:idle?chats:busy;var line=pool[luck.Next(pool.Length)];
   // The one with more time starts.
   PetForm one=a,two=b;if(!own&&(idle?luck.Next(2)==0:a.Now.Mood!="ready"&&b.Now.Mood=="ready")){one=b;two=a;}
   one.Say(line[0]);await Task.Delay(1900);
   if(Fine(a,b))two.Say(line[1]);
  }finally{playing=false;}
 }
 // Games, videos and presentations in full screen get their monitor to themselves. Other monitors keep their pets.
 public static bool Busy(Rectangle s){
  var window=Ledges.Front(new Point(s.Left+s.Width/2,s.Top+s.Height/2));Box b;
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
  Tell();
 }
 public void Dispose(){watch.Dispose();social.Dispose();foreach(var pet in pets.Values)pet.Dispose();}
}
