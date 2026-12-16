# Baku's editor uses 48 kHz PCM and sample-based automation. Use a fresh project per take.
param(
    [Parameter(Mandatory)][string]$Take,
    [Parameter(Mandatory)][string]$Movie,
    [string]$Ba = "$env:LOCALAPPDATA\baku\current\bin\ba.exe"
)
$ErrorActionPreference = 'Stop'
function Invoke-CoastEdit {
    $reply = & $Ba edit @args
    if ($LASTEXITCODE -ne 0) { throw ($reply -join [Environment]::NewLine) }
    return ($reply | ConvertFrom-Json)
}
$Take = (Resolve-Path -LiteralPath $Take).Path
$opsFile = Join-Path $PSScriptRoot 'audio/mix.json'
foreach ($op in (Get-Content -LiteralPath $opsFile -Raw | ConvertFrom-Json)) {
    if ($op.op -eq 'stem.set') {
        Copy-Item -LiteralPath (Join-Path "$PSScriptRoot/audio" $op.stem.source) -Destination $Take -Force
    }
}
$clip = '{"clips":[{"images":"frames/*.png","range":[1,193]}]}'
Invoke-CoastEdit conform --project $Take --rate 24/1 --size 1080x1920 --args $clip | Out-Null
$info = Invoke-CoastEdit get --project $Take
if ($info.end -ne 192) { throw 'Expected 192 frames in the shot.' }
$r = Invoke-CoastEdit apply --project $Take --rev $info.revision --id soundtrack --ops "@$opsFile"
$receipt = Invoke-CoastEdit build --project $Take --rev $r.revision
Invoke-CoastEdit verify --project $Take --rev $r.revision | Out-Null
$file = $receipt.movies[0]
if ($file.frames -ne 192 -or $file.samples -ne 384000) { throw 'Unexpected picture or audio length.' }
Copy-Item -LiteralPath (Join-Path $receipt.directory $file.file) -Destination $Movie -Force
$file
