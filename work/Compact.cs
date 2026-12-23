using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;
// A small always-on-top window with the pal and today's usage.
class CompactForm:Form {
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window,int attribute,ref int value,int size);
 readonly string home,store;
 readonly float scale;
 readonly Action open;
 readonly Font small,big;
 readonly StringFormat line=new StringFormat(StringFormatFlags.NoWrap){Trimming=StringTrimming.EllipsisCharacter};
 string source="",status="",tokens="Reading history…",cost="",file="";
 Image pal;
 bool hover,moved,framed;
 Point grab;
 public event EventHandler Changed;
 public bool On{get;private set;}
 public CompactForm(string home,string store,Icon icon,float scale,Action open){
  this.home=home;this.store=store;this.scale=scale;this.open=open;
  Text="Tokenpals compact";Icon=icon;
  FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;DoubleBuffered=true;
  StartPosition=FormStartPosition.Manual;AutoScaleMode=AutoScaleMode.None;
  Size=new Size(S(236),S(80));
  small=new Font("Segoe UI",9);big=new Font("Segoe UI",15,FontStyle.Bold);
  var menu=new ContextMenuStrip();
  menu.Items.Add("Open dashboard",null,delegate{open();});
  menu.Items.Add("Hide compact window",null,delegate{Turn(false);});
  ContextMenuStrip=menu;
  var area=Screen.PrimaryScreen.WorkingArea;
  Location=new Point(Read("CompactX",area.Right-Width-S(16)),Read("CompactY",area.Bottom-Height-S(16)));
  SystemEvents.DisplaySettingsChanged+=OnDisplay;
 }
 int S(float n){return (int)Math.Round(n*scale);}
 int Read(string name,int other){
  try{return Convert.ToInt32(Registry.GetValue(store,name,other)??other);}catch(Exception){return other;}
 }
 void Write(string name,int value){try{Registry.SetValue(store,name,value);}catch(Exception){}}
 public void Begin(){if(Read("Compact",0)==1)Turn(true);}
 public void Turn(bool on){
  On=on;Write("Compact",on?1:0);
  if(on){Keep();Show();Animate(true);}else{Hide();Animate(false);}
  if(Changed!=null)Changed(this,EventArgs.Empty);
 }
 public void Report(string source,string status,long today,double price){
  this.source=source;this.status=status;
  tokens=today.ToString("N0");cost="tokens today · $"+price.ToString("F2");
  if(IsHandleCreated)Frame();
  if(Visible)Animate(true);
  Invalidate();
 }
 // Keeps the window reachable after a drag or a monitor change.
 void Keep(){
  var a=Screen.FromRectangle(Bounds).WorkingArea;
  Location=new Point(Math.Max(a.Left,Math.Min(Left,a.Right-Width)),Math.Max(a.Top,Math.Min(Top,a.Bottom-Height)));
 }
 void OnDisplay(object sender,EventArgs e){if(IsHandleCreated&&!IsDisposed)BeginInvoke((Action)Keep);}
 void OnFrame(object sender,EventArgs e){
  try{if(IsHandleCreated&&!IsDisposed)BeginInvoke((Action)delegate{Invalidate(PalBox);});}catch(InvalidOperationException){}
 }
 Rectangle PalBox{get{int n=S(72);return new Rectangle(S(6),(Height-n)/2,n,n);}}
 Rectangle CloseBox{get{return new Rectangle(Width-S(24),S(4),S(20),S(20));}}
 void Animate(bool show){
  var want=show&&status!=""?(source=="Claude"?"clawd-":"")+status+"-clear.gif":"";
  if(want==file)return;
  file=want;
  if(pal!=null){ImageAnimator.StopAnimate(pal,OnFrame);pal.Dispose();pal=null;}
  if(want=="")return;
  // Reading into memory leaves the file free for updates.
  try{pal=Image.FromStream(new MemoryStream(File.ReadAllBytes(Path.Combine(home,want))));ImageAnimator.Animate(pal,OnFrame);}
  catch(Exception){pal=null;}
 }
 protected override bool ShowWithoutActivation{get{return true;}}
 protected override CreateParams CreateParams{
  // WS_EX_TOOLWINDOW keeps it out of Alt+Tab. WS_EX_TOPMOST applies before the first activation.
  get{var p=base.CreateParams;p.ExStyle|=0x80|0x8;return p;}
 }
 protected override void OnHandleCreated(EventArgs e){
  base.OnHandleCreated(e);
  // Rounded corners on Windows 11. Older versions refuse this and get a drawn border.
  try{int round=2;framed=DwmSetWindowAttribute(Handle,33,ref round,4)==0;}catch(Exception){}
  Frame();
 }
 void Frame(){
  if(!framed)return;
  // Windows expects the color as 0x00BBGGRR.
  int color=source=="Claude"?0x323E5C:0x62363E;
  try{DwmSetWindowAttribute(Handle,34,ref color,4);}catch(Exception){}
 }
 protected override void OnPaint(PaintEventArgs e){
  bool claude=source=="Claude";
  var g=e.Graphics;
  g.Clear(claude?Color.FromArgb(38,38,36):Color.FromArgb(21,21,33));
  if(!framed)using(var edge=new Pen(claude?Color.FromArgb(92,62,50):Color.FromArgb(62,54,98)))g.DrawRectangle(edge,0,0,Width-1,Height-1);
  if(pal!=null){
   ImageAnimator.UpdateFrames(pal);
   g.InterpolationMode=InterpolationMode.HighQualityBilinear;g.PixelOffsetMode=PixelOffsetMode.Half;
   g.DrawImage(pal,PalBox);
  }
  g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
  float x=S(84),w=Width-x-S(8);
  var accent=claude?Color.FromArgb(232,146,115):Color.FromArgb(189,168,255);
  var head=source==""?"Tokenpals":source+" · "+(status==""?"":char.ToUpper(status[0])+status.Substring(1));
  using(var b=new SolidBrush(accent))g.DrawString(head,small,b,new RectangleF(x,S(8),w-S(16),S(20)),line);
  using(var b=new SolidBrush(Color.White))g.DrawString(tokens,cost==""?small:big,b,new RectangleF(x-S(2),S(24),w+S(6),S(32)),line);
  using(var b=new SolidBrush(Color.FromArgb(176,176,190)))g.DrawString(cost,small,b,new RectangleF(x,S(53),w,S(20)),line);
  if(hover){
   var c=CloseBox;int p=S(6);
   using(var pen=new Pen(Color.FromArgb(200,200,210),Math.Max(1f,scale*1.3f))){
    g.SmoothingMode=SmoothingMode.AntiAlias;
    g.DrawLine(pen,c.Left+p,c.Top+p,c.Right-p,c.Bottom-p);g.DrawLine(pen,c.Right-p,c.Top+p,c.Left+p,c.Bottom-p);
   }
  }
 }
 protected override void OnMouseEnter(EventArgs e){base.OnMouseEnter(e);hover=true;Invalidate();}
 protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hover=false;Invalidate();}
 protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);grab=e.Location;moved=false;}
 protected override void OnMouseMove(MouseEventArgs e){
  base.OnMouseMove(e);
  if(e.Button!=MouseButtons.Left)return;
  if(!moved&&Math.Abs(e.X-grab.X)+Math.Abs(e.Y-grab.Y)<S(4))return;
  moved=true;Location=new Point(Left+e.X-grab.X,Top+e.Y-grab.Y);
 }
 protected override void OnMouseUp(MouseEventArgs e){
  base.OnMouseUp(e);
  if(e.Button!=MouseButtons.Left)return;
  if(moved){Keep();Write("CompactX",Left);Write("CompactY",Top);}
  else if(CloseBox.Contains(e.Location)&&CloseBox.Contains(grab))Turn(false);
 }
 protected override void OnMouseDoubleClick(MouseEventArgs e){
  base.OnMouseDoubleClick(e);
  if(e.Button==MouseButtons.Left&&!CloseBox.Contains(e.Location))open();
 }
 protected override void OnFormClosing(FormClosingEventArgs e){
  if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Turn(false);}
  base.OnFormClosing(e);
 }
 protected override void Dispose(bool disposing){
  if(disposing){SystemEvents.DisplaySettingsChanged-=OnDisplay;Animate(false);small.Dispose();big.Dispose();line.Dispose();}
  base.Dispose(disposing);
 }
}
