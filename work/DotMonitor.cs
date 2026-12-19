using System;
using System.Windows.Forms;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
class MonitorForm:Form {
 [DllImport("shell32.dll",CharSet=CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string id);
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 Process worker;
 WebView2 web=new WebView2();
 [STAThread] static void Main(){
  SetCurrentProcessExplicitAppUserModelID("Pil4code.DotMonitor");
  SetProcessDPIAware();
  Application.EnableVisualStyles();
  Application.Run(new MonitorForm());
 }
 MonitorForm(){
  Text="Dot Monitor"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;
  BackColor=Color.FromArgb(12,13,19);
  var area=Screen.PrimaryScreen.WorkingArea;
  float scale; using(var g=CreateGraphics())scale=g.DpiX/96;
  Size=new Size(Math.Min(area.Width,(int)(1190*scale)),Math.Min(area.Height,(int)(910*scale)));
  MinimumSize=new Size(480,440);
  web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;Controls.Add(web);
  Shown+=LoadMonitor;
  FormClosed+=delegate {try{if(worker!=null&&!worker.HasExited)worker.Kill();}catch{}};
 }
 async void LoadMonitor(object sender,EventArgs args){
  try{
   var root=AppDomain.CurrentDomain.BaseDirectory;
   var local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
   var node=Path.Combine(local,@"pi-node\current\node.exe");
   var start=new ProcessStartInfo(File.Exists(node)?node:"node.exe","monitor.cjs");
   start.WorkingDirectory=root;start.CreateNoWindow=true;start.UseShellExecute=false;start.RedirectStandardOutput=true;
   worker=Process.Start(start);
   var url=await worker.StandardOutput.ReadLineAsync();
   if(url==null||!url.StartsWith("http://127.0.0.1:"))throw new Exception("The local usage service could not start.");
   var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(local,"DotMonitor","WebView"));
   await web.EnsureCoreWebView2Async(env);
   web.CoreWebView2.DocumentTitleChanged+=delegate {Text=web.CoreWebView2.DocumentTitle;};
   web.CoreWebView2.NavigationStarting+=(s,e)=>{if(e.Uri!=url)e.Cancel=true;};
   web.CoreWebView2.Navigate(url);
  }catch(Exception ex){MessageBox.Show(ex.Message,"Dot Monitor");Close();}
 }
}
