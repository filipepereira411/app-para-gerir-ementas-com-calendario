# Controlo simples do Android por ADB (sem aplicação no telemóvel).
param(
  [Parameter(Mandatory = $true)][ValidateSet('shot', 'tap', 'key', 'text', 'install')][string]$Acao,
  [string]$X,
  [string]$Y,
  [string]$Valor
)

$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$raiz = Split-Path -Parent $PSScriptRoot
$apk = Join-Path $raiz 'android\app\build\outputs\apk\debug\app-debug.apk'

function Adb([string[]]$Argumentos) {
  $linhas = & $adb devices 2>$null
  $disp = $linhas | Where-Object { $_ -match '^\S+\s+device$' } | Select-Object -First 1
  if (-not $disp) { throw 'Sem dispositivo ADB. Ativa a Depuração USB e aceita o aviso no telemóvel.' }
  $serial = ($disp -split '\s+')[0]
  & $adb -s $serial @Argumentos
  if ($LASTEXITCODE -ne 0) { throw "ADB falhou: $($Argumentos -join ' ')" }
}

switch ($Acao) {
  'shot' {
    $local = Join-Path $env:TEMP 'opencode\phone-screen.png'
    Adb @('shell', 'screencap', '-p', '/sdcard/phone-screen.png')
    Adb @('pull', '/sdcard/phone-screen.png', $local)
    Write-Host $local
  }
  'tap' { Adb @('shell', 'input', 'tap', $X, $Y) }
  'key' { Adb @('shell', 'input', 'keyevent', $Valor) }
  'text' { Adb @('shell', 'input', 'text', $Valor) }
  'install' { Adb @('install', '-r', $apk) }
}
