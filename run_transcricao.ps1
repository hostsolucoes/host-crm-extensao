$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
    Write-Host 'Preencha .env (ID da extensao e chave/modelo). Execute novamente.'
    exit 0
}
if (Get-Command py -ErrorAction SilentlyContinue) {
    & py -3 (Join-Path $PSScriptRoot 'transcription_proxy.py')
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
    & python (Join-Path $PSScriptRoot 'transcription_proxy.py')
} else {
    throw 'Python 3.10+ nao encontrado.'
}
if ($LASTEXITCODE -ne 0) { throw "Transcricao encerrada com codigo $LASTEXITCODE" }
