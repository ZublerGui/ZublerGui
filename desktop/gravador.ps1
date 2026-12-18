# Gravador do GitHub Desktop: roda escondido desde o logon (chave Run do HKCU, sem admin) e, a cada
# 30 s, anota se o GitHub Desktop está aberto com a tela desbloqueada. Grava só trechos em
# %LOCALAPPDATA%\HorasGithub\desktop-AAAA-MM-DD.txt; quem soma e envia para o data/hours.json é a
# extensão do Chrome (um único escritor). Assim o Desktop conta mesmo com o Chrome fechado.
#
# Com o computador dormindo o script não roda: a próxima amostra vem com um buraco grande e esse
# buraco não é contado.
param(
    [int]$Intervalo = 30,
    [switch]$UmaVez   # uma amostra só (testes)
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'comum.ps1')

$pasta = Get-PastaHoras
New-Item -ItemType Directory -Force -Path $pasta | Out-Null
$arquivoUltima = Join-Path $pasta 'ultima-amostra.txt'
$buracoMaxMs = [long]($Intervalo * 1000 * 2.5)

function Invoke-Amostra {
    $agora = Get-AgoraMs
    $anterior = $null
    if (Test-Path $arquivoUltima) {
        $texto = (Get-Content -Raw $arquivoUltima).Trim()
        if ($texto -match '^\d+$') { $anterior = [long]$texto }
    }
    if (Test-DesktopContando) {
        if ($null -ne $anterior -and $agora -gt $anterior -and ($agora - $anterior) -le $buracoMaxMs) {
            Add-Content -Path (Get-ArquivoDoDia $agora) -Value "$anterior $agora" -Encoding Ascii
        }
        Set-Content -Path $arquivoUltima -Value "$agora" -Encoding Ascii
    } elseif (Test-Path $arquivoUltima) {
        Remove-Item $arquivoUltima -Force
    }
}

function Remove-Antigos {
    $limite = [DateTime]::UtcNow.AddDays(-40).ToString('yyyy-MM-dd')
    Get-ChildItem -Path $pasta -Filter 'desktop-*.txt' -ErrorAction SilentlyContinue |
        Where-Object { $_.BaseName.Substring(8) -lt $limite } |
        Remove-Item -Force -ErrorAction SilentlyContinue
}

if ($UmaVez) { Invoke-Amostra; exit 0 }

# Um gravador por sessão.
$mutex = New-Object System.Threading.Mutex($false, 'Local\HorasGithubGravador')
$dono = $false
try { $dono = $mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $dono = $true }
if (-not $dono) { exit 0 }

$voltas = 0
while ($true) {
    try {
        if ($voltas % 2880 -eq 0) { Remove-Antigos }
        Invoke-Amostra
    } catch {
        # Disco cheio, arquivo preso etc.: tenta de novo na próxima volta.
    }
    $voltas++
    Start-Sleep -Seconds $Intervalo
}
