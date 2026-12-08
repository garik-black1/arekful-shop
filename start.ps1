# Запуск сайта Arekful_shop с локальным HTTP-сервером.
# 3D-сцена (GLB + ES-модули) не работает через file:// — нужен http://.
# Запуск: правый клик → «Выполнить с помощью PowerShell»
#         или: powershell -NoProfile -ExecutionPolicy Bypass -File .\start.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 8123

$python = $null
foreach ($candidate in @(
    "C:\Program Files\Python312\python.exe",
    "C:\Users\$env:USERNAME\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe",
    "python"
)) {
    if ($candidate -eq "python") {
        $cmd = Get-Command python -ErrorAction SilentlyContinue
        if ($cmd) { $python = $cmd.Source; break }
    } elseif (Test-Path $candidate) {
        $python = $candidate
        break
    }
}

if (-not $python) {
    Write-Host "Python не найден. Установите Python 3 или запустите сервер вручную." -ForegroundColor Red
    Read-Host "Нажмите Enter, чтобы закрыть"
    exit 1
}

$already = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $already) {
    Start-Process -FilePath $python `
        -ArgumentList @("-m", "http.server", "$port", "--bind", "127.0.0.1") `
        -WorkingDirectory $root `
        -WindowStyle Hidden
    Start-Sleep -Milliseconds 900
}

Start-Process "http://127.0.0.1:$port/"
Write-Host "Arekful_shop: http://127.0.0.1:$port/" -ForegroundColor Green
Write-Host "Сервер работает в фоне. Закрыть его: Stop-Process -Id (Get-NetTCPConnection -LocalPort $port).OwningProcess"
