# Compila o APK e instala no Android ligado por USB.
# Pré-requisitos tratados pelo script: JDK 21, Android SDK e adb.
$ErrorActionPreference = 'Stop'

$raiz = Split-Path -Parent $PSScriptRoot
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$temp = Join-Path $env:TEMP 'opencode'
$zipCmd = Join-Path $temp 'cmdline-tools-par.zip'
if (-not (Test-Path $zipCmd)) { $zipCmd = Join-Path $temp 'commandlinetools.zip' }
$zipAdb = Join-Path $temp 'platform-tools-par.zip'
if (-not (Test-Path $zipAdb)) { $zipAdb = Join-Path $temp 'platform-tools.zip' }
$zipJdk = Join-Path $temp 'jdk21.zip'

# 1. JDK
$javaHome = $env:JAVA_HOME
if (-not $javaHome -or -not (Test-Path (Join-Path $javaHome 'bin\java.exe'))) {
  $candidatos = @(
    (Get-ChildItem 'C:\Program Files\Microsoft\jdk-*' -Directory -ErrorAction SilentlyContinue),
    (Get-ChildItem 'C:\Program Files\Eclipse Adoptium\jdk-*' -Directory -ErrorAction SilentlyContinue),
    (Get-ChildItem 'C:\Program Files\Java\jdk-*' -Directory -ErrorAction SilentlyContinue),
    (Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Programs\jdk-*') -Directory -ErrorAction SilentlyContinue)
  )
  foreach ($grupo in $candidatos) { if (-not $javaHome -and $grupo) { $javaHome = $grupo[0].FullName } }
}
if (-not $javaHome -or -not (Test-Path (Join-Path $javaHome 'bin\java.exe'))) {
  if (-not (Test-Path $zipJdk)) { throw 'JDK não encontrado e o zip de transferência ainda não chegou.' }
  $extrairJdk = Join-Path $temp 'jdk-extract'
  if (Test-Path $extrairJdk) { Remove-Item $extrairJdk -Recurse -Force }
  Expand-Archive -Path $zipJdk -DestinationPath $extrairJdk -Force
  $pastaJdk = Get-ChildItem $extrairJdk -Directory | Select-Object -First 1
  $javaHome = Join-Path $env:LOCALAPPDATA 'Programs\jdk-21'
  if (Test-Path $javaHome) { Remove-Item $javaHome -Recurse -Force }
  New-Item -ItemType Directory -Force -Path (Split-Path $javaHome) | Out-Null
  Move-Item $pastaJdk.FullName $javaHome -Force
}
if (-not (Test-Path (Join-Path $javaHome 'bin\java.exe'))) { throw 'JDK inválido.' }
$env:JAVA_HOME = $javaHome
Write-Host "JAVA_HOME = $javaHome"

# 2. Android cmdline-tools
$sdkmanager = Join-Path $sdk 'cmdline-tools\latest\bin\sdkmanager.bat'
if (-not (Test-Path $sdkmanager)) {
  if (-not (Test-Path $zipCmd)) { throw "Falta o ficheiro $zipCmd (transferência do SDK ainda em curso?)." }
  $extrair = Join-Path $temp 'cmdline-tools-extract'
  if (Test-Path $extrair) { Remove-Item $extrair -Recurse -Force }
  Expand-Archive -Path $zipCmd -DestinationPath $extrair -Force
  New-Item -ItemType Directory -Force -Path (Join-Path $sdk 'cmdline-tools') | Out-Null
  $destino = Join-Path $sdk 'cmdline-tools\latest'
  if (Test-Path $destino) { Remove-Item $destino -Recurse -Force }
  Move-Item (Join-Path $extrair 'cmdline-tools') $destino -Force
}
if (-not (Test-Path (Join-Path $sdk 'platform-tools\adb.exe'))) {
  if (Test-Path $zipAdb) {
    $extrairAdb = Join-Path $temp 'platform-tools-extract'
    if (Test-Path $extrairAdb) { Remove-Item $extrairAdb -Recurse -Force }
    Expand-Archive -Path $zipAdb -DestinationPath $extrairAdb -Force
    New-Item -ItemType Directory -Force -Path $sdk | Out-Null
    Move-Item (Join-Path $extrairAdb 'platform-tools') (Join-Path $sdk 'platform-tools') -Force
  }
}
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk

# 3. Licenças e pacotes
"y`ny`ny`ny`ny`ny`n" | & $sdkmanager --licenses | Out-Null
& $sdkmanager 'platform-tools' 'platforms;android-36' 'build-tools;36.0.0'
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar pacotes do Android SDK.' }

# 4. Compilar
Push-Location $raiz
try {
  & 'C:\Program Files\nodejs\npm.cmd' run apk:sync
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao sincronizar os assets.' }
} finally { Pop-Location }

Push-Location (Join-Path $raiz 'android')
try {
  & '.\gradlew.bat' assembleDebug --no-daemon
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o APK.' }
} finally { Pop-Location }

$apk = Get-ChildItem (Join-Path $raiz 'android\app\build\outputs\apk\debug') -Filter '*.apk' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $apk) { throw 'APK não encontrado após a compilação.' }
Write-Host "APK: $($apk.FullName)"

# 5. Instalar por USB
$adb = Join-Path $sdk 'platform-tools\adb.exe'
if (-not (Test-Path $adb)) { $adb = 'adb' }
$dispositivos = & $adb devices | Select-String 'device$'
if ($dispositivos) {
  & $adb install -r $apk.FullName
  if ($LASTEXITCODE -eq 0) { Write-Host 'APK instalado no telemóvel por ADB.' }
  exit 0
}

# Sem ADB: copiar o APK para a pasta Download pelo MTP e deixar a instalação ao utilizador.
Write-Warning 'Sem dispositivo ADB autorizado. A tentar copiar o APK para o telemóvel por MTP.'
try {
  $shell = New-Object -ComObject Shell.Application
  $computador = $shell.NameSpace(17)
  $telemovel = $computador.Items() | Where-Object { $_.Name -match 'Redmi' } | Select-Object -First 1
  if ($telemovel) {
    $raizTel = $telemovel.GetFolder.Items() | Where-Object { $_.Name -match 'Armazen|Internal storage|Telemóvel|Phone' } | Select-Object -First 1
    if (-not $raizTel) { $raizTel = $telemovel }
    $pastaDownload = $raizTel.GetFolder.Items() | Where-Object { $_.Name -match 'Download|Transfer' } | Select-Object -First 1
    if ($pastaDownload) {
      $pastaDownload.GetFolder.CopyHere($apk.FullName, 20)
      Write-Host 'APK copiado para Download no telemóvel. Abre o ficheiro no telemóvel para instalar.'
      exit 0
    }
  }
} catch {
  Write-Warning "Cópia MTP falhou: $($_.Exception.Message)"
}
Write-Host "Instala depois com: `"$adb`" install -r `"$($apk.FullName)`""
exit 2
