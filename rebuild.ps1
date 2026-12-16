# Use a new Baku session and unique output names for every run.
param(
    [ValidateSet('scene', 'preview', 'render')][string]$Command = 'scene',
    [string]$Ba = "$env:LOCALAPPDATA\baku\current\bin\ba.exe"
)
$ErrorActionPreference = 'Stop'
$session = 'pacific-' + [guid]::NewGuid().ToString('N').Substring(0,10)
$dst = Join-Path $PSScriptRoot "$session.blend"
function Invoke-Pacific {
    $reply = & $Ba --session $session @args
    if ($LASTEXITCODE -ne 0) { throw ($reply -join [Environment]::NewLine) }
    return ($reply | ConvertFrom-Json)
}
Push-Location $PSScriptRoot
try {
    Invoke-Pacific session.reset --width 1080 --height 1920 --fps 24 | Out-Null
    $build = Invoke-Pacific script --root $PSScriptRoot --timeout_ms 180000 Pacific.js
    Write-Output ($build.result | ConvertTo-Json -Compress)
    Invoke-Pacific session.save --path $dst --compress true | Out-Null
    Invoke-Pacific script --root $PSScriptRoot portable.js | Out-Null
    Invoke-Pacific session.save --path $dst --compress true | Out-Null
    Write-Output $dst
    if ($Command -eq 'preview') {
        $previewPath = Join-Path $PSScriptRoot "$session.png"
        Invoke-Pacific render.frame --path $previewPath --frame 89 --width 540 --height 960 --samples 6 --attach none | Out-Null
        Write-Output $previewPath
    }
    if ($Command -eq 'render') {
        $movie = Join-Path $PSScriptRoot "$session.mp4"
        $take = Join-Path $PSScriptRoot "$session-take"
        $frames = Join-Path $take "frames"
        $job = Invoke-Pacific render.sequence --frame_start 1 --frame_end 192 --samples $build.result.samples --out_dir $frames --chunk_size 48 --background
        do {
            $done = Invoke-Pacific job.wait --job_id $job.job_id --timeout_ms 600000
        } while ($done.timed_out)
        if ($done.state -ne "succeeded") { throw ($done | ConvertTo-Json -Depth 6) }
        & "$PSScriptRoot/mix.ps1" -Ba $Ba -Take $take -Movie $movie
        Write-Output $movie
    }
} finally {
    & $Ba --session $session session.shutdown | Out-Null
    Pop-Location
}
