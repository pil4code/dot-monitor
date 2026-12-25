using System;
using System.Drawing;
using System.Collections.Generic;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;
// A small always-on-top window with the pals and today's usage.
class CompactForm:Form {
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window,int attribute,ref int value,int size);
 readonly string store;
 readonly float scale;
 readonly Action open;
 readonly Font small,big;
 readonly StringFormat line=new StringFormat(StringFormatFlags.NoWrap){Trimming=StringTrimming.EllipsisCharacter};
 string source="",status="",alert="",tokens="Reading history…",cost="";
 List<Pal> pals=new List<Pal>();
 readonly Bitmap cell=new Bitmap(128,128,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
 readonly Timer clock=new Timer{Interval=80};
 bool hover,moved,framed;
 Point grab;
 // Where the user put it. Every width and monitor change starts from here, so it never drifts.
 Rectangle spot;
 public event EventHandler Changed;
 public bool On{get;private set;}
 public CompactForm(string store,Icon icon,float scale,Action open){
  this.store=store;this.scale=scale;this.open=open;
  Text="Tokenpals compact";Icon=icon;
  FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;DoubleBuffered=true;
  StartPosition=FormStartPosition.Manual;AutoScaleMode=AutoScaleMode.None;
  // The saved position belongs to the width it was saved with.
  Size=new Size(S(Read("CompactW",0)>=S(300)?300:236),S(80));
  small=new Font("Segoe UI",9);big=new Font("Segoe UI",15,FontStyle.Bold);
  var menu=new ContextMenuStrip();
  menu.Items.Add("Open dashboard",null,delegate{open();});
  menu.Items.Add("Hide compact window",null,delegate{Turn(false);});
  ContextMenuStrip=menu;Popup.Watch(menu);
  var area=Screen.PrimaryScreen.WorkingArea;
  Location=new Point(Read("CompactX",area.Right-Width-S(16)),Read("CompactY",area.Bottom-Height-S(16)));
  spot=Bounds;
  SystemEvents.DisplaySettingsChanged+=OnDisplay;
  clock.Tick+=delegate{for(int i=0;i<pals.Count;i++)Invalidate(PalBox(i));};
 }
 int S(float n){return (int)Math.Round(n*scale);}
 int Read(string name,int other){
  try{return Convert.ToInt32(Registry.GetValue(store,name,other)??other);}catch(Exception){return other;}
 }
 void Write(string name,int value){try{Registry.SetValue(store,name,value);}catch(Exception){}}
 public void Begin(){if(Read("Compact",0)==1)Turn(true);}
 public void Turn(bool on){
  On=on;Write("Compact",on?1:0);
  if(on){Arrange(Width);Show();clock.Start();}else{Hide();clock.Stop();}
  if(Changed!=null)Changed(this,EventArgs.Empty);
 }
 public void Report(string source,string status,long today,double price,List<Pal> pals,string alert){
  this.source=source;this.alert=alert;this.status=status;
  tokens=today.ToString("N0");cost="tokens today · $"+price.ToString("F2");
  this.pals=pals;
  int width=S(pals.Count>1?300:236);
  if(width!=Width)Arrange(width);
  if(IsHandleCreated)Frame();
  Invalidate();
 }
 void Arrange(int width){
  // Near the right side the window grows to the left.
  var a=Screen.FromRectangle(spot).WorkingArea;bool right=spot.Left+spot.Width/2>a.Left+a.Width/2;
  SetBounds(right?spot.Right-width:spot.Left,spot.Top,width,Height);Keep();
 }
 // Keeps the window reachable after a drag or a monitor change.
 void Keep(){
  var a=Screen.FromRectangle(Bounds).WorkingArea;
  Location=new Point(Math.Max(a.Left,Math.Min(Left,a.Right-Width)),Math.Max(a.Top,Math.Min(Top,a.Bottom-Height)));
 }
 void OnDisplay(object sender,EventArgs e){if(IsHandleCreated&&!IsDisposed)BeginInvoke((Action)delegate{Arrange(Width);});}
 Rectangle PalBox(int i){int n=S(72);return new Rectangle(S(6)+i*S(62),(Height-n)/2,n,n);}
 Rectangle CloseBox{get{return new Rectangle(Width-S(24),S(4),S(20),S(20));}}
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
  var edge=PalArt.Edge(source);int color=edge.R|edge.G<<8|edge.B<<16;
  try{DwmSetWindowAttribute(Handle,34,ref color,4);}catch(Exception){}
 }
 protected override void OnPaint(PaintEventArgs e){
  var g=e.Graphics;
  g.Clear(PalArt.Back(source));
  if(!framed)using(var edge=new Pen(PalArt.Edge(source)))g.DrawRectangle(edge,0,0,Width-1,Height-1);
  for(int i=0;i<pals.Count;i++){
   // Enlarging whole pixels first keeps them even at any display scale.
   using(var c=Graphics.FromImage(cell)){c.Clear(Color.Transparent);PalArt.Draw(c,new Rectangle(0,0,128,128),pals[i],pals[i].Waits?"waiting":pals[i].Mood,PalArt.Now);}
   g.InterpolationMode=InterpolationMode.HighQualityBilinear;g.PixelOffsetMode=PixelOffsetMode.Half;
   g.DrawImage(cell,PalBox(i));
  }
  g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
  float x=S(pals.Count>1?146:84),w=Width-x-S(8);
  var head=alert!=""?alert:source==""?"Tokenpals":source=="Both"?"Codex + Claude":source+" · "+(status==""?"":char.ToUpper(status[0])+status.Substring(1));
  using(var b=new SolidBrush(PalArt.Accent(source)))g.DrawString(head,small,b,new RectangleF(x,S(8),w-S(16),S(20)),line);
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
  if(moved){Keep();spot=Bounds;Write("CompactX",Left);Write("CompactY",Top);Write("CompactW",Width);}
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
  if(disposing){SystemEvents.DisplaySettingsChanged-=OnDisplay;clock.Dispose();cell.Dispose();small.Dispose();big.Dispose();line.Dispose();}
  base.Dispose(disposing);
 }
}
