param([string]$Compiler='ISCC.exe')
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
  & .\build.ps1
  $package=New-Item -Path work\package -ItemType Directory -Force
  $assets=@('Tokenpals.exe','Tokenpals.ico','icon.png','monitor.html','monitor.cjs','presence.cjs','preferences.cjs','claude.cjs','settings.example.json','working.gif','thinking.gif','ready.gif','clawd-working.gif','clawd-thinking.gif','clawd-ready.gif','working-clear.gif','thinking-clear.gif','ready-clear.gif','clawd-working-clear.gif','clawd-thinking-clear.gif','clawd-ready-clear.gif','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','LICENSE.txt','NOTICE.txt')
  foreach($name in $assets){Copy-Item -LiteralPath "outputs\$name" -Destination $package.FullName}
  $node=(Get-Command node.exe).Source
  Copy-Item -LiteralPath $node -Destination "$package\node.exe"
  Copy-Item -LiteralPath (Join-Path (Split-Path $node) 'LICENSE') -Destination "$package\Node-LICENSE.txt"
  Copy-Item LICENSE -Destination "$package\Dot-MIT.txt"
  $allowed=$assets+@('node.exe','Node-LICENSE.txt','Dot-MIT.txt')
  foreach($file in Get-ChildItem $package.FullName -Force){if($allowed -notcontains $file.Name){throw "Unexpected file in package: $file"}}
  & $Compiler /Qp setup.iss
  if($LASTEXITCODE){throw 'Installer build failed'}
} finally {Pop-Location}
