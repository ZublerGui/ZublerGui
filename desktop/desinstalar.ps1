# Desfaz o instalar.ps1: para o gravador, tira a chave Run e o registro do host e apaga o programa.
# Os trechos já gravados (%LOCALAPPDATA%\HorasGithub\desktop-*.txt) só são apagados com -ApagarDados.
#   powershell -ExecutionPolicy Bypass -File .\desktop\desinstalar.ps1
param(
    [string]$Destino = (Join-Path $env:LOCALAPPDATA 'HorasGithub\programa'),
    [string[]]$ChavesRegistro = @('Software\Google\Chrome\NativeMessagingHosts'),
    [switch]$ApagarDados
)
$ErrorActionPreference = 'Stop'
$nomeHost = 'com.zublergui.horas_github'
$ChavesRegistro = @($ChavesRegistro | ForEach-Object { $_ -split ',' } | Where-Object { $_ })

Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*HorasGithub*gravador.ps1*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'HorasGithubDesktop' -ErrorAction SilentlyContinue
foreach ($chave in $ChavesRegistro) {
    Remove-Item -Path "HKCU:\$chave\$nomeHost" -Recurse -Force -ErrorAction SilentlyContinue
}
if (Test-Path $Destino) { Remove-Item -Path $Destino -Recurse -Force }
if ($ApagarDados) {
    $dados = Split-Path $Destino -Parent
    Get-ChildItem -Path $dados -Filter 'desktop-*.txt' -ErrorAction SilentlyContinue | Remove-Item -Force
    Remove-Item -Path (Join-Path $dados 'ultima-amostra.txt') -Force -ErrorAction SilentlyContinue
}
Write-Host 'Contagem do GitHub Desktop removida.' -ForegroundColor Green
