using System;
using System.Windows.Forms;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Win32;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Net;
using System.Security.Cryptography;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
class MonitorForm:Form {
 [DllImport("shell32.dll",CharSet=CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string id);
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 Process worker;
 const string VersionText="2.3.0";
 [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr window,int id,uint modifiers,uint key);
 [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr window,int id);
 const string ShortcutPath=@"HKEY_CURRENT_USER\Software\Pil4code\DotMonitor";
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 int shortcut;
 string warning="";
 void Bind(int number,bool save){
  if(number!=0 && (number<6 || number>11))return;
  // Register the replacement first so a conflict leaves the original binding intact.
  warning="";
  if(number!=shortcut){
   if(number!=0 && !RegisterHotKey(Handle,number,0x4006,(uint)Keys.F1+(uint)number-1)){
    warning="Shortcut unavailable. Choose another key.";
    return;
   }
   if(shortcut!=0)UnregisterHotKey(Handle,shortcut);
   shortcut=number;
  }
  if(save)try{Registry.SetValue(ShortcutPath,"Shortcut",number);}
  catch(Exception){warning="Applied for this session only. Windows could not save the shortcut.";}
 }
 protected override void OnHandleCreated(EventArgs e){
  base.OnHandleCreated(e);
  int key=9;
  try{key=Convert.ToInt32(Registry.GetValue(ShortcutPath,"Shortcut",9)??9);}catch{}
  Bind(key,false);
 }
 protected override void OnHandleDestroyed(EventArgs e){
  if(shortcut!=0)UnregisterHotKey(Handle,shortcut);
  shortcut=0;
  base.OnHandleDestroyed(e);
 }
 protected override void WndProc(ref Message m){
  if(m.Msg==0x0312 && shortcut!=0 && m.WParam.ToInt32()==shortcut){
   summary.Close();
   if(Visible && WindowState!=FormWindowState.Minimized && GetForegroundWindow()==Handle)Hide();
   else Restore();
   return;
  }
  base.WndProc(ref m);
 }
 ToolStripDropDown summary=new ToolStripDropDown();
 Label heading=new Label(),usage=new Label(),details=new Label(),connection=new Label();
 Button open=new Button();
 void SetupSummary(float scale){
  var box=new Panel{Size=new Size(330,206),BackColor=Color.FromArgb(24,24,38),ForeColor=Color.White};
  int y=15;
  foreach(var label in new[]{heading,usage,details,connection}){
   label.SetBounds(18,y,294,label==usage?40:29);
   label.AutoEllipsis=true;
   label.Font=new Font("Segoe UI",label==usage?17:10,label==usage?FontStyle.Bold:FontStyle.Regular);
   box.Controls.Add(label);y+=label.Height;
  }
  heading.ForeColor=Color.FromArgb(189,168,255);heading.Text="TOKENPALS   /   TODAY";
  usage.Text="Reading history…";
  connection.ForeColor=Color.FromArgb(131,239,215);
  open.Text="Open dashboard";open.FlatStyle=FlatStyle.Flat;open.BackColor=Color.FromArgb(61,51,99);
  open.SetBounds(18,151,294,38);
  open.Click+=delegate{summary.Close();Restore();};
  box.Controls.Add(open);box.Scale(new SizeF(scale,scale));
  summary.Padding=Padding.Empty;
  summary.Items.Add(new ToolStripControlHost(box){Padding=Padding.Empty,Margin=Padding.Empty,AutoSize=false,Size=box.Size});
  tray.MouseClick+=(s,e)=>{
   if(e.Button!=MouseButtons.Left)return;
   var p=Cursor.Position;
   var a=Screen.FromPoint(p).WorkingArea;
   summary.Show(Math.Max(a.Left,Math.Min(p.X-box.Width/2,a.Right-box.Width-6)),
    Math.Max(a.Top,Math.Min(p.Y-box.Height-8,a.Bottom-box.Height-6)));
  };
  tray.DoubleClick+=delegate{summary.Close();Restore();};
  Popup.Watch(summary);
  FormClosed+=delegate{summary.Dispose();};
 }
 NotifyIcon tray=new NotifyIcon();
 ContextMenuStrip menu=new ContextMenuStrip();
 CompactForm compact;
 Pets pets;
 readonly Dictionary<string,Pal> before=new Dictionary<string,Pal>();
 readonly HashSet<string> told=new HashSet<string>();
 // What a click on the current notification does.
 Action clicked;
 void Notify(int time,string title,string text,Action click){clicked=click;tray.ShowBalloonTip(time,title,text,ToolTipIcon.Info);}
 bool stay=true,quit=false,checking=false;
 DateTime nextCheck=DateTime.MinValue;
 readonly long launched=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
 [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int process);
 static Mutex guard;
 static EventWaitHandle wake;
 System.Windows.Forms.Timer wakeTimer=new System.Windows.Forms.Timer();
 bool silent=Array.IndexOf(Environment.GetCommandLineArgs(),"--tray")>=0;
 WebView2 web=new WebView2();
 const string RunPath=@"Software\Microsoft\Windows\CurrentVersion\Run";
 static string Home{get{return Path.GetDirectoryName(Application.ExecutablePath);}}
 static string StartupCommand{get{return "\""+Path.Combine(Home,"Tokenpals.exe")+"\" --tray";}}
 // Releases up to 1.2.1 were called Dot Monitor and registered startup under that name.
 static void MoveStartup(){
  try{
   using(var key=Registry.CurrentUser.OpenSubKey(RunPath,true)){
    if(key==null||(string)key.GetValue("Dot Monitor")!="\""+Path.Combine(Home,"Dot Monitor.exe")+"\" --tray")return;
    key.SetValue("Tokenpals",StartupCommand);key.DeleteValue("Dot Monitor",false);
   }
  }catch(Exception){}
 }
 [STAThread] static void Main(){
  ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
  if(Array.IndexOf(Environment.GetCommandLineArgs(),"--remove-startup")>=0){
   MoveStartup();
   using(var key=Registry.CurrentUser.OpenSubKey(RunPath,true)){
    if(key!=null&&(string)key.GetValue("Tokenpals")==StartupCommand)key.DeleteValue("Tokenpals",false);
   }
   return;
  }
  MoveStartup();
  bool first;
  guard=new Mutex(true,@"Local\Pil4code.DotMonitor.Instance",out first);
  wake=new EventWaitHandle(false,EventResetMode.AutoReset,@"Local\Pil4code.DotMonitor.Show");
  // Only the app the user just opened may bring the running window to the front.
  if(!first){AllowSetForegroundWindow(-1);wake.Set();return;}
  SetCurrentProcessExplicitAppUserModelID("Pil4code.DotMonitor");
  SetProcessDPIAware();
  Application.EnableVisualStyles();
  Application.Run(new MonitorForm());GC.KeepAlive(guard);
 }
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window,int command);
 // 9 is SW_RESTORE, which brings a maximized window back maximized.
 void Restore(){Show();if(WindowState==FormWindowState.Minimized)ShowWindow(Handle,9);Activate();}
 void Say(string s){if(web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsString(s);}
 void Settings(string msg){
  if(msg.StartsWith("shortcut:")){
   int key;
   if(int.TryParse(msg.Substring(9),out key))Bind(key,true);
   Say("shortcut:"+shortcut+":"+warning);
   return;
  }
  if(msg=="update"){CheckUpdate(true);return;}
  if(msg.StartsWith("compact")){
   if(msg!="compact?")compact.Turn(msg=="compact:1");
   else Say("compact:"+(compact.On?"1":"0"));
   return;
  }
  if(msg.StartsWith("pets")){
   if(msg!="pets?")pets.Turn(msg=="pets:1");
   else Say("pets:"+(pets.On?"1":"0"));
   return;
  }
  try{
   using(var key=Registry.CurrentUser.CreateSubKey(RunPath)){
    var cmd=StartupCommand;
    if(msg=="startup:1")key.SetValue("Tokenpals",cmd);
    if(msg=="startup:0" && (string)key.GetValue("Tokenpals")==cmd)key.DeleteValue("Tokenpals",false);
    Say("startup:"+((string)key.GetValue("Tokenpals")==cmd?"1":"0"));
   }
  }catch(Exception ex){MessageBox.Show(ex.Message,"Startup setting");}
 }
 async void CheckUpdate(bool manual){
  if(checking)return;
  checking=true;nextCheck=DateTime.UtcNow.AddDays(1);
  try{
   using(var client=new WebClient()){
    client.Headers["User-Agent"]="Tokenpals/"+VersionText;
    var active=DateTime.UtcNow;
    client.DownloadProgressChanged+=delegate{active=DateTime.UtcNow;};
    var asked=client.DownloadStringTaskAsync("https://api.github.com/repos/pil4code/tokenpals/releases/latest");
    await Alive(asked,client,()=>active);
    var json=asked.Result;
    dynamic release=new JavaScriptSerializer().DeserializeObject(json);
    string tag=release["tag_name"];
    if(new Version(tag.TrimStart('v'))<=new Version(VersionText)){Say("Up to date · "+VersionText);return;}
    Say("Available · "+tag);
    if(!manual&&!Visible){Notify(5000,"Tokenpals "+tag,"Open Settings to install the update.",Restore);return;}
    foreach(dynamic asset in release["assets"]){
     string name=asset["name"];
     if(name!="Tokenpals-Setup.exe")continue;
     string url=asset["browser_download_url"],digest=asset["digest"];
     string path="/releases/download/"+tag+"/"+name;
     if(url!="https://github.com/pil4code/tokenpals"+path||digest==null||!digest.StartsWith("sha256:"))throw new Exception();
     if(MessageBox.Show("Download and install "+tag+" from pil4code on GitHub? Tokenpals will close.","Tokenpals update",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
     string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DotMonitor","Updates",Guid.NewGuid().ToString("N"));
     Directory.CreateDirectory(dir);
     string target=Path.Combine(dir,name);
     active=DateTime.UtcNow;
     await Alive(client.DownloadFileTaskAsync(url,target),client,()=>active);
     using(var stream=File.OpenRead(target))using(var sha=SHA256.Create()){
       if("sha256:"+BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant()!=digest)throw new Exception();
     }
     Process.Start(target);quit=true;Close();return;
    }
    Say("No Windows installer available");
   }
  }catch{Say("Update unavailable or verification failed");}
  finally{checking=false;}
 }
 // WebClient waits forever on a silent connection, which would block every later check.
 static async Task Alive(Task work,WebClient client,Func<DateTime> active){
  while(await Task.WhenAny(work,Task.Delay(1000))!=work)
   if(DateTime.UtcNow-active()>TimeSpan.FromSeconds(30)){client.CancelAsync();throw new TimeoutException();}
  await work;
 }
 async void Watch(){
  int wait=2000;
  while(!closed){
   string line=null;
   try{line=await worker.StandardOutput.ReadLineAsync();}catch(Exception){}
   if(closed)return;
   if(line!=null){wait=2000;Take(line);continue;}
   // The usage service stopped. Start it again and show its new address.
   menu.Items[2].Text=connection.Text="Restarting…";
   await Task.Delay(wait);wait=Math.Min(wait*2,60000);
   if(closed)return;
   try{
    var next=await StartWorker();
    if(closed)return;
    if(next!=null){address=next;if(web.CoreWebView2!=null)web.CoreWebView2.Navigate(address);}
   }catch(Exception){}
  }
 }
 void Take(string line){
  try{
    var d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(line);
    stay=(bool)d["tray"];
    string name=(string)d["source"];
    menu.Items[0].Text=name+" today · "+Convert.ToInt64(d["today"]).ToString("N0")+" tokens";
    menu.Items[1].Text=String.Format("{0} prompts  ·  USD {1:F2} est.",d["prompts"],Convert.ToDouble(d["price"]));
    menu.Items[2].Text="Discord · "+d["discord"];
    heading.Text=name.ToUpperInvariant()+"   /   TODAY   ·   "+d["status"];
    heading.ForeColor=PalArt.Accent(name);
    open.BackColor=PalArt.Button(name);
    usage.Text=Convert.ToInt64(d["today"]).ToString("N0")+" tokens";
    details.Text=menu.Items[1].Text;
    connection.Text=menu.Items[2].Text;
    tray.Text=name+" · "+d["status"]+" · "+Convert.ToInt64(d["today"]).ToString("N0")+" tokens";
    var pals=new List<Pal>();
    foreach(object p in (System.Collections.IEnumerable)d["pals"])pals.Add(new Pal((Dictionary<string,object>)p));
    var needs=new List<Need>();
    foreach(object n in (System.Collections.IEnumerable)d["waiting"])needs.Add(new Need((Dictionary<string,object>)n));
    compact.Report(name,(string)d["status"],Convert.ToInt64(d["today"]),Convert.ToDouble(d["price"]),pals,needs.Count>0?needs[0].Name+" needs you":"");
    pets.Report(pals);pets.Ask(needs);
    foreach(var n in needs){
     // Without pets, or with notifications on, Windows tells it once. Not while that window is already in front.
     if(!told.Add(n.Key)||pets.On&&!(bool)d["notify"]||Finder.InFront(n))continue;
     var asked=n;
     Notify(5000,n.Name+" needs you",n.What+(n.Project==""?"":" · "+n.Project),delegate{if(!Finder.Go(asked))Restore();});
    }
    told.RemoveWhere(k=>!needs.Exists(n=>n.Key==k));
    foreach(var p in pals){
     Pal old;
     // Switching tools can reveal an older completion or level, which is not news.
     if(before.TryGetValue(p.Source,out old)){
      bool notify=(bool)d["notify"];
      if(p.Completed>Math.Max(old.Completed,launched)){
       pets.Cheer(p.Source,"Done!","Task finished");
       if(notify)Notify(4000,p.Name+" finished","A task is complete.",Restore);
      }
      if(p.Level>old.Level){
       string pet=p.Source=="claude"?"Clawd":"Dot";
       pets.Cheer(p.Source,"Level "+p.Level+"!","See the wardrobe");
       if(notify)Notify(4000,pet+" reached level "+p.Level,"See what is new in Settings.",Restore);
      }
     }
    }
    before.Clear();foreach(var p in pals)before[p.Source]=p;
    if((bool)d["updates"]&&DateTime.UtcNow>=nextCheck)CheckUpdate(false);
  }catch(Exception ex){if(!IsDisposed)Say(ex.Message);}
 }
 static Icon LoadIcon(Size size){
  try{return new Icon(Path.Combine(Home,"Tokenpals.ico"),size);}
  catch(Exception){return Icon.ExtractAssociatedIcon(Application.ExecutablePath);}
 }
 MonitorForm(){
  Text="Tokenpals"; Icon=LoadIcon(SystemInformation.IconSize);
  StartPosition=FormStartPosition.CenterScreen;
  BackColor=Color.FromArgb(12,13,19);
  var area=Screen.PrimaryScreen.WorkingArea;
  float scale; using(var g=CreateGraphics())scale=g.DpiX/96;
  Size=new Size(Math.Min(area.Width,(int)(1190*scale)),Math.Min(area.Height,(int)(910*scale)));
  MinimumSize=new Size(Math.Min(area.Width,(int)(480*scale)),Math.Min(area.Height,(int)(440*scale)));
  AddWeb();
  // The tray needs the image drawn for small sizes.
  tray.Icon=LoadIcon(SystemInformation.SmallIconSize);tray.Text="Tokenpals";tray.ContextMenuStrip=menu;
  foreach(string s in new[]{"Reading history…","Today","Discord"})menu.Items.Add(s).Enabled=false;
  menu.Items.Add(new ToolStripSeparator());
  menu.Items.Add("Open Tokenpals",null,delegate{Restore();});
  var toggle=new ToolStripMenuItem("Compact window",null,delegate{compact.Turn(!compact.On);});
  menu.Items.Add(toggle);
  var pet=new ToolStripMenuItem("Desktop pets",null,delegate{pets.Turn(!pets.On);});
  menu.Items.Add(pet);
  menu.Items.Add("Check for updates",null,delegate{Restore();CheckUpdate(true);});
  menu.Items.Add("Exit",null,delegate{quit=true;Close();});
  SetupSummary(scale);tray.Visible=true;
  tray.BalloonTipClicked+=delegate{if(clicked!=null)clicked();};
  PalArt.Load(Home);
  pets=new Pets(ShortcutPath,scale,Restore);
  pets.Changed+=delegate{pet.Checked=pets.On;Say("pets:"+(pets.On?"1":"0"));};
  compact=new CompactForm(ShortcutPath,Icon,scale,Restore);
  Ledges.Compact=compact.Handle;
  compact.Changed+=delegate{toggle.Checked=compact.On;Say("compact:"+(compact.On?"1":"0"));};
  Shown+=delegate{compact.Begin();pets.Begin();};
  wakeTimer.Interval=500;wakeTimer.Tick+=delegate{if(wake.WaitOne(0))Restore();};wakeTimer.Start();
  if(silent){WindowState=FormWindowState.Minimized;ShowInTaskbar=false;}
  Shown+=delegate{if(silent){Hide();ShowInTaskbar=true;}};
  // A finished update leaves its installer behind.
  Shown+=delegate{ThreadPool.QueueUserWorkItem(x=>{try{Directory.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DotMonitor","Updates"),true);}catch(Exception){}});};
  Shown+=LoadMonitor;
  FormClosing+=(s,e)=>{if(stay&&!quit&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();}};
  FormClosed+=delegate {closed=true;compact.Dispose();pets.Dispose();tray.Dispose();wakeTimer.Dispose();try{if(worker!=null&&!worker.HasExited)worker.Kill();}catch{}};
 }
 bool closed;
 string address;
 DateTime revived=DateTime.MinValue;
 void AddWeb(){web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;Controls.Add(web);}
 async Task<string> StartWorker(){
  var root=AppDomain.CurrentDomain.BaseDirectory;
  var node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"pi-node\current\node.exe");
  if(File.Exists(Path.Combine(root,"node.exe")))node=Path.Combine(root,"node.exe");
  var start=new ProcessStartInfo(File.Exists(node)?node:"node.exe","monitor.cjs");
  start.WorkingDirectory=root;start.CreateNoWindow=true;start.UseShellExecute=false;start.RedirectStandardOutput=true;
  worker=Process.Start(start);
  var url=await worker.StandardOutput.ReadLineAsync();
  return url!=null&&url.StartsWith("http://127.0.0.1:")?url:null;
 }
 async Task OpenPage(){
  var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DotMonitor","WebView"));
  await web.EnsureCoreWebView2Async(env);
  var page=web.CoreWebView2;
  page.DocumentTitleChanged+=delegate {Text=page.DocumentTitle;};
  page.NavigationStarting+=(s,e)=>{if(e.Uri==address)return;e.Cancel=true;if(e.IsUserInitiated&&e.Uri.StartsWith("https://platform.claude.com/"))Process.Start(e.Uri);};
  page.WebMessageReceived+=(s,e)=>{if(e.Source==address)Settings(e.TryGetWebMessageAsString());};
  page.ProcessFailed+=(s,e)=>{
   if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited)BeginInvoke((Action)Revive);
   else if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)page.Reload();
  };
  page.Navigate(address);
 }
 // The page's browser process ended, so its control is useless. Replace it.
 async void Revive(){
  try{
   var soon=revived.AddSeconds(30)-DateTime.UtcNow;
   Controls.Remove(web);web.Dispose();web=new WebView2();AddWeb();
   if(soon>TimeSpan.Zero)await Task.Delay(soon);
   if(closed)return;
   revived=DateTime.UtcNow;
   await OpenPage();
  }catch(Exception){}
 }
 async void LoadMonitor(object sender,EventArgs args){
  try{
   address=await StartWorker();
   if(address==null)throw new Exception("The local usage service could not start.");
   Watch();
   await OpenPage();
  }catch(Exception ex){if(closed)return;MessageBox.Show(ex.Message,"Tokenpals");quit=true;Close();}
 }
}
