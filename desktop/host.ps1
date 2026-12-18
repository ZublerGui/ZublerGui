# Host de Native Messaging da extensão "Horas no GitHub" (com.zublergui.horas_github).
# O Chrome abre este script a cada pergunta (chrome.runtime.sendNativeMessage), manda uma mensagem
# JSON precedida de 4 bytes com o tamanho e espera a resposta no mesmo formato. Responde se o
# GitHub Desktop está aberto agora e quais trechos o gravador anotou desde `desde` (ms).
# Nada pode ser escrito na saída padrão além da resposta.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'comum.ps1')

$entrada = [Console]::OpenStandardInput()
$saida = [Console]::OpenStandardOutput()

function Read-Exato([int]$Tamanho) {
    $buffer = New-Object byte[] $Tamanho
    $lido = 0
    while ($lido -lt $Tamanho) {
        $n = $entrada.Read($buffer, $lido, $Tamanho - $lido)
        if ($n -le 0) { return $null }
        $lido += $n
    }
    return ,$buffer
}

function Write-Resposta([string]$Json) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Json)
    $tamanho = [BitConverter]::GetBytes([int]$bytes.Length)
    $saida.Write($tamanho, 0, 4)
    $saida.Write($bytes, 0, $bytes.Length)
    $saida.Flush()
}

function Get-Trechos([long]$Desde) {
    $pasta = Get-PastaHoras
    $diaDesde = [DateTimeOffset]::FromUnixTimeMilliseconds([Math]::Max([long]0, $Desde)).UtcDateTime.ToString('yyyy-MM-dd')
    $limite = [DateTime]::UtcNow.AddDays(-35).ToString('yyyy-MM-dd')
    if ($limite -gt $diaDesde) { $diaDesde = $limite }
    $pares = New-Object System.Collections.Generic.List[long[]]
    foreach ($arquivo in (Get-ChildItem -Path $pasta -Filter 'desktop-*.txt' -ErrorAction SilentlyContinue | Sort-Object Name)) {
        if ($arquivo.BaseName.Substring(8) -lt $diaDesde) { continue }
        foreach ($linha in [System.IO.File]::ReadAllLines($arquivo.FullName)) {
            if ($linha -match '^\s*(\d+)\s+(\d+)\s*$') {
                $a = [long]$Matches[1]; $b = [long]$Matches[2]
                if ($b -gt $Desde -and $b -gt $a) { $pares.Add([long[]]@($a, $b)) }
            }
        }
    }
    # Junta trechos encostados (o gravador anota um a cada 30 s) para a resposta ficar pequena.
    $pares.Sort([Comparison[long[]]] { param($x, $y) $x[0].CompareTo($y[0]) })
    $juntos = New-Object System.Collections.Generic.List[long[]]
    foreach ($p in $pares) {
        if ($juntos.Count -gt 0 -and $p[0] -le $juntos[$juntos.Count - 1][1]) {
            $ultimo = $juntos[$juntos.Count - 1]
            if ($p[1] -gt $ultimo[1]) { $ultimo[1] = $p[1] }
        } else {
            $juntos.Add([long[]]@($p[0], $p[1]))
        }
    }
    return ,$juntos
}

try {
    $cabecalho = Read-Exato 4
    if ($null -eq $cabecalho) { exit 0 }
    $tamanho = [BitConverter]::ToInt32($cabecalho, 0)
    $corpo = Read-Exato $tamanho
    if ($null -eq $corpo) { exit 0 }
    $msg = [System.Text.Encoding]::UTF8.GetString($corpo) | ConvertFrom-Json
    $desde = 0
    if ($msg.desde) { $desde = [long]$msg.desde }
    $trechos = Get-Trechos $desde
    $lista = ($trechos | ForEach-Object { "[$($_[0]),$($_[1])]" }) -join ','
    $rodando = if (Test-DesktopContando) { 'true' } else { 'false' }
    Write-Resposta "{""ok"":true,""versao"":1,""rodando"":$rodando,""trechos"":[$lista]}"
} catch {
    $erro = ($_.Exception.Message -replace '[\\"]', "'" -replace '[\r\n]+', ' ')
    Write-Resposta "{""ok"":false,""erro"":""$erro""}"
}
