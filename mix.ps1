# Baku's editor uses 48 kHz PCM and sample-based automation. Use a fresh project per take.
param(
    [Parameter(Mandatory)][string]$Take,
    [Parameter(Mandatory)][string]$Movie,
    [string]$Ba = "$env:LOCALAPPDATA\baku\current\bin\ba.exe",
    [switch]$NoBoat,
    [switch]$NoBirds
)
$ErrorActionPreference = 'Stop'
function Invoke-CoastEdit {
    $reply = & $Ba edit @args
    if ($LASTEXITCODE -ne 0) { throw ($reply -join [Environment]::NewLine) }
    return ($reply | ConvertFrom-Json)
}
$Take = (Resolve-Path -LiteralPath $Take).Path
$ops = Get-Content -LiteralPath "$PSScriptRoot/audio/mix.json" -Raw | ConvertFrom-Json
$cues = foreach ($op in $ops) {
    if ($op.op -eq 'stem.set') {
        if ($NoBoat -and $op.stem.id -eq 'engine') { continue }
        if ($NoBirds -and $op.stem.id -eq 'birds') { continue }
        Copy-Item -LiteralPath (Join-Path "$PSScriptRoot/audio" $op.stem.source) -Destination $Take -Force
    }
    $op
}
$opsFile = Join-Path $Take 'soundtrack.json'
ConvertTo-Json -InputObject @($cues) -Depth 14 | Set-Content -Encoding utf8 -LiteralPath $opsFile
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
