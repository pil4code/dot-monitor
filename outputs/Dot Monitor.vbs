Option Explicit
Dim folder, shell, node
Set shell = CreateObject("WScript.Shell")
folder = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
node = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%\pi-node\current\node.exe")
If Not CreateObject("Scripting.FileSystemObject").FileExists(node) Then node = "node.exe"
shell.Run """" & folder & "\Dot Monitor.exe""", 1, False
