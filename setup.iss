[Setup]
; The app was called Dot Monitor. This ID lets setup upgrade those installs in place.
AppId=Dot Monitor
AppName=Tokenpals
AppVersion=2.3.0
AppPublisher=pil4code
AppPublisherURL=https://github.com/pil4code/tokenpals
DefaultDirName={localappdata}\Programs\Tokenpals
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=work\dist
OutputBaseFilename=Tokenpals-Setup
SetupIconFile=outputs\Tokenpals.ico
UninstallDisplayIcon={app}\Tokenpals.exe
Compression=lzma2/fast
SolidCompression=yes
DisableProgramGroupPage=yes
UsePreviousAppDir=yes
; Tells Windows to reload icons, so shortcuts and pins do not keep an old one.
ChangesAssociations=yes
AppMutex=Local\Pil4code.DotMonitor.Instance
[Files]
Source: "work\package\*"; DestDir: "{app}"; Flags: ignoreversion
; Keeps old taskbar pins and startup entries working.
Source: "work\package\Tokenpals.exe"; DestDir: "{app}"; DestName: "Dot Monitor.exe"; Flags: ignoreversion onlyifdestfileexists
[InstallDelete]
Type: files; Name: "{app}\Dot.ico"
Type: files; Name: "{app}\*-clear.gif"
Type: files; Name: "{userprograms}\Dot Monitor.lnk"
Type: files; Name: "{userdesktop}\Dot Monitor.lnk"
[Icons]
Name: "{userprograms}\Tokenpals"; Filename: "{app}\Tokenpals.exe"
Name: "{userdesktop}\Tokenpals"; Filename: "{app}\Tokenpals.exe"
[Run]
Filename: "{app}\Tokenpals.exe"; Description: "Open Tokenpals"; Flags: postinstall nowait skipifsilent
[UninstallRun]
Filename: "{app}\Tokenpals.exe"; Parameters: "--remove-startup"; Flags: runhidden waituntilterminated
