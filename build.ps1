$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
  $version='1.0.2903.40'
  $archive='work\webview.zip'
  if (!(Test-Path $archive)) {
    Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $archive
  }
  $sha=[System.Security.Cryptography.SHA256]::Create()
  $hash=[BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes((Resolve-Path $archive).Path))).Replace('-','')
  if ($hash -ne 'ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74') { throw 'Unexpected WebView2 package checksum' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip=[IO.Compression.ZipFile]::OpenRead((Resolve-Path $archive).Path)
  try {
    foreach($name in 'lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt'){
      $entry=$zip.GetEntry($name)
      [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path "$PSScriptRoot\outputs" $entry.Name),$true)
    }
  } finally { $zip.Dispose() }
  if (!(Test-Path outputs\settings.json)) { Copy-Item outputs\settings.example.json outputs\settings.json }
  & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 '/out:outputs\Tokenpals.exe' /win32icon:outputs\Tokenpals.ico /r:System.Web.Extensions.dll /r:Microsoft.CSharp.dll /r:outputs\Microsoft.Web.WebView2.Core.dll /r:outputs\Microsoft.Web.WebView2.WinForms.dll work\Tokenpals.cs work\Compact.cs work\Pals.cs
  if ($LASTEXITCODE) { throw 'Tokenpals build failed' }
} finally { Pop-Location }
