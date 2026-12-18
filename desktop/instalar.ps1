# Instala a contagem do GitHub Desktop para a extensão "Horas no GitHub". Não precisa de administrador:
# tudo fica no seu usuário (pasta %LOCALAPPDATA%\HorasGithub e chaves do HKCU).
#
#   1. Copia host.cmd, host.ps1, gravador.ps1 e comum.ps1 para %LOCALAPPDATA%\HorasGithub\programa.
#   2. Registra o host de Native Messaging com.zublergui.horas_github para o Google Chrome
#      (HKCU\Software\Google\Chrome\NativeMessagingHosts), liberado só para a sua extensão.
#   3. Põe o gravador para abrir escondido no logon (HKCU\...\CurrentVersion\Run) e já o inicia.
#
# Uso (na pasta do repositório, numa janela do PowerShell):
#   powershell -ExecutionPolicy Bypass -File .\desktop\instalar.ps1 -IdExtensao <ID da extensão>
# O ID aparece em chrome://extensions (no cartão "Horas no GitHub") e na página de opções da extensão.
param(
    [string]$IdExtensao,
    [string]$Destino = (Join-Path $env:LOCALAPPDATA 'HorasGithub\programa'),
    [string[]]$ChavesRegistro = @('Software\Google\Chrome\NativeMessagingHosts'),
    [switch]$SemGravador   # só o host (usado nos testes)
)
$ErrorActionPreference = 'Stop'
$nomeHost = 'com.zublergui.horas_github'
$ChavesRegistro = @($ChavesRegistro | ForEach-Object { $_ -split ',' } | Where-Object { $_ })

if ($IdExtensao -notmatch '^[a-p]{32}$') {
    Write-Host 'Informe o ID da extensão: 32 letras de a até p.' -ForegroundColor Red
    Write-Host 'Ele aparece em chrome://extensions (ligue o Modo do desenvolvedor) e na página de opções da extensão.'
    Write-Host 'Exemplo: powershell -ExecutionPolicy Bypass -File .\desktop\instalar.ps1 -IdExtensao abcdefghijklmnopabcdefghijklmnop'
    exit 1
}

function Stop-Gravador {
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like '*HorasGithub*gravador.ps1*' } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

if (-not $SemGravador) { Stop-Gravador }

New-Item -ItemType Directory -Force -Path $Destino | Out-Null
foreach ($nome in 'comum.ps1', 'host.ps1', 'host.cmd', 'gravador.ps1') {
    Copy-Item -Path (Join-Path $PSScriptRoot $nome) -Destination $Destino -Force
}

# Manifesto do host: o Chrome só deixa a extensão com este ID conversar com ele.
$manifesto = Join-Path $Destino "$nomeHost.json"
$conteudo = [ordered]@{
    name            = $nomeHost
    description     = 'Horas no GitHub: diz se o GitHub Desktop está aberto'
    path            = (Join-Path $Destino 'host.cmd')
    type            = 'stdio'
    allowed_origins = @("chrome-extension://$IdExtensao/")
} | ConvertTo-Json
[System.IO.File]::WriteAllText($manifesto, $conteudo, (New-Object System.Text.UTF8Encoding($false)))

foreach ($chave in $ChavesRegistro) {
    $caminho = "HKCU:\$chave\$nomeHost"
    New-Item -Path $caminho -Force | Out-Null
    Set-Item -Path $caminho -Value $manifesto
}

if (-not $SemGravador) {
    $gravador = Join-Path $Destino 'gravador.ps1'
    # conhost --headless roda o PowerShell sem abrir janela (nem no Windows Terminal).
    $argumentos = "--headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$gravador`""
    Set-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'HorasGithubDesktop' -Value "conhost.exe $argumentos"
    Start-Process -FilePath 'conhost.exe' -ArgumentList $argumentos -WindowStyle Hidden
}

Write-Host ''
Write-Host 'Pronto: contagem do GitHub Desktop instalada.' -ForegroundColor Green
Write-Host "  Programa: $Destino"
Write-Host "  Host de Native Messaging: $nomeHost (extensão $IdExtensao)"
if (-not $SemGravador) { Write-Host '  Gravador: rodando agora e a cada logon do Windows.' }
Write-Host 'Abra as opções da extensão: em "GitHub Desktop" deve aparecer "Conectado".'
