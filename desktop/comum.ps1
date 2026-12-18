# Funções usadas pelo gravador e pelo host do GitHub Desktop (Windows PowerShell 5.1 ou PowerShell 7).

# Pasta dos dados: %LOCALAPPDATA%\HorasGithub (ou HORAS_GITHUB_DIR, usado nos testes).
function Get-PastaHoras {
    if ($env:HORAS_GITHUB_DIR) { return $env:HORAS_GITHUB_DIR }
    $base = $env:LOCALAPPDATA
    if (-not $base) { $base = [Environment]::GetFolderPath('LocalApplicationData') }
    return (Join-Path $base 'HorasGithub')
}

# Nome do processo do GitHub Desktop (GitHubDesktop.exe) e do que indica tela bloqueada (LogonUI.exe).
function Get-NomeProcessoDesktop { if ($env:HORAS_GITHUB_PROCESSO) { $env:HORAS_GITHUB_PROCESSO } else { 'GitHubDesktop' } }
function Get-NomeProcessoBloqueio { if ($env:HORAS_GITHUB_BLOQUEIO) { $env:HORAS_GITHUB_BLOQUEIO } else { 'LogonUI' } }

function Test-ProcessoAberto([string]$Nome) {
    return [bool](Get-Process -Name $Nome -ErrorAction SilentlyContinue)
}

# Tela bloqueada: o Windows mostra a tela de bloqueio pelo LogonUI.exe, que só roda enquanto está bloqueado.
function Test-Bloqueado { return (Test-ProcessoAberto (Get-NomeProcessoBloqueio)) }

function Test-DesktopContando {
    return ((Test-ProcessoAberto (Get-NomeProcessoDesktop)) -and -not (Test-Bloqueado))
}

function Get-AgoraMs { return [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }

# Um arquivo por dia (UTC) com uma linha "inicioMs fimMs" por trecho com o Desktop aberto.
function Get-ArquivoDoDia([long]$Ms) {
    $dia = [DateTimeOffset]::FromUnixTimeMilliseconds($Ms).UtcDateTime.ToString('yyyy-MM-dd')
    return (Join-Path (Get-PastaHoras) "desktop-$dia.txt")
}
