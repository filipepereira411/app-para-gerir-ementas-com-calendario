# Espera pelo APK e transfere-o para o telemóvel (ADB ou MTP).
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$apkDir = Join-Path $raiz 'android\app\build\outputs\apk\debug'
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'

$apk = $null
for ($i = 0; $i -lt 300; $i++) {
  $apk = Get-ChildItem $apkDir -Filter '*.apk' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($apk) { break }
  Start-Sleep -Seconds 2
}
if (-not $apk) { throw 'APK não apareceu após 10 minutos.' }
Write-Host "APK encontrado: $($apk.FullName) ($($apk.Length) bytes)"

$dispositivos = & $adb devices | Select-String 'device$'
if ($dispositivos) {
  Write-Host 'A instalar por ADB...'
  & $adb install -r $apk.FullName
  if ($LASTEXITCODE -eq 0) { Write-Host 'INSTALADO por ADB.'; exit 0 }
  Write-Warning 'Falha no ADB; a tentar MTP.'
}

$shell = New-Object -ComObject Shell.Application
$computador = $shell.NameSpace(17)
$telemovel = $computador.Items() | Where-Object { $_.Name -match 'Redmi' } | Select-Object -First 1
if (-not $telemovel) { throw 'Telemóvel não encontrado no Windows.' }
$raizTel = $telemovel.GetFolder.Items() | Where-Object { $_.Name -match 'Armazen|Internal storage|Telemóvel|Phone' } | Select-Object -First 1
if (-not $raizTel) { $raizTel = $telemovel }
$pasta = $raizTel.GetFolder.Items() | Where-Object { $_.Name -match 'Download|Transfer' } | Select-Object -First 1
if (-not $pasta) { throw 'Pasta Download não encontrada no telemóvel.' }
$pasta.GetFolder.CopyHere($apk.FullName, 20)
Write-Host 'TRANSFERIDO para a pasta Download do telemóvel.'
