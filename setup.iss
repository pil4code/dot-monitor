[Setup]
AppName=Dot Monitor
AppVersion=1.0.0
AppPublisher=pil4code
AppPublisherURL=https://github.com/pil4code/dot-monitor
DefaultDirName={localappdata}\Programs\Dot Monitor
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=work\dist
OutputBaseFilename=DotMonitor-Setup
SetupIconFile=outputs\Dot.ico
UninstallDisplayIcon={app}\Dot Monitor.exe
Compression=lzma2/fast
SolidCompression=yes
DisableProgramGroupPage=yes
AppMutex=Local\Pil4code.DotMonitor.Instance
[Files]
Source: "work\package\*"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{userprograms}\Dot Monitor"; Filename: "{app}\Dot Monitor.exe"
Name: "{userdesktop}\Dot Monitor"; Filename: "{app}\Dot Monitor.exe"
[Run]
Filename: "{app}\Dot Monitor.exe"; Description: "Open Dot Monitor"; Flags: postinstall nowait skipifsilent
[UninstallRun]
Filename: "{app}\Dot Monitor.exe"; Parameters: "--remove-startup"; Flags: runhidden waituntilterminated
