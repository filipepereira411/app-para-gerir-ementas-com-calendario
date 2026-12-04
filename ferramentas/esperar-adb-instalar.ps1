# Fica à espera de um dispositivo ADB e instala o APK automaticamente.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$apk = Join-Path $raiz 'android\app\build\outputs\apk\debug\app-debug.apk'

if (-not (Test-Path $apk)) { throw 'APK não encontrado.' }
Write-Host 'A aguardar dispositivo ADB...'

for ($i = 0; $i -lt 900; $i++) {
  $linhas = & $adb devices 2>$null
  $dispositivo = $linhas | Where-Object { $_ -match '^\S+\s+device$' } | Select-Object -First 1
  if ($dispositivo) {
    $serial = ($dispositivo -split '\s+')[0]
    Write-Host "Dispositivo detectado: $serial"
    & $adb -s $serial install -r $apk
    if ($LASTEXITCODE -eq 0) { Write-Host 'INSTALADO COM SUCESSO.'; exit 0 }
    Write-Warning 'Falha na instalação; a tentar novamente.'
  }
  Start-Sleep -Seconds 2
}
Write-Warning 'Tempo esgotado sem dispositivo ADB.'
exit 2
