param(
    [ValidateSet("status", "playPause", "next", "prev")]
    [string]$Action = "status"
)

$ErrorActionPreference = "SilentlyContinue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
}

try {
    [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
    [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null

    $manager = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    if (-not $manager) {
        Write-Output (@{ available = $false; title = ""; artist = ""; status = "unknown"; thumbnailDataUrl = $null; appId = "" } | ConvertTo-Json -Compress)
        exit 0
    }

    $session = $manager.GetCurrentSession()
    $all = $manager.GetSessions()
    if ($all -and $all.Count -gt 0) {
        $playing = $null
        foreach ($s in $all) {
            try {
                $pb = $s.GetPlaybackInfo()
                if ($pb -and $pb.PlaybackStatus.ToString() -eq "Playing") {
                    $playing = $s
                    break
                }
            } catch {}
        }
        if ($playing) {
            $session = $playing
        } elseif (-not $session) {
            $session = $all[0]
        }
    }

    if (-not $session) {
        Write-Output (@{ available = $false; title = ""; artist = ""; status = "unknown"; thumbnailDataUrl = $null; appId = "" } | ConvertTo-Json -Compress)
        exit 0
    }

    if ($Action -eq "playPause") {
        Await ($session.TryTogglePlayPauseAsync()) ([bool]) | Out-Null
        Start-Sleep -Milliseconds 120
    } elseif ($Action -eq "next") {
        Await ($session.TrySkipNextAsync()) ([bool]) | Out-Null
        Start-Sleep -Milliseconds 120
    } elseif ($Action -eq "prev") {
        Await ($session.TrySkipPreviousAsync()) ([bool]) | Out-Null
        Start-Sleep -Milliseconds 120
    }

    $props = Await ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $playback = $session.GetPlaybackInfo()

    $statusStr = "unknown"
    if ($playback) {
        $rawStatus = $playback.PlaybackStatus.ToString()
        if ($rawStatus -eq "Playing") { $statusStr = "playing" }
        elseif ($rawStatus -eq "Paused") { $statusStr = "paused" }
        elseif ($rawStatus -eq "Stopped" -or $rawStatus -eq "Closed") { $statusStr = "stopped" }
    }

    $thumbUrl = $null
    if ($Action -eq "status" -and $props -and $props.Thumbnail) {
        try {
            $stream = Await ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
            if ($stream -and $stream.Size -gt 0 -and $stream.Size -lt 2500000) {
                $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
                Await ($reader.LoadAsync([uint32]$stream.Size)) ([uint32]) | Out-Null
                $bytes = New-Object byte[] $stream.Size
                $reader.ReadBytes($bytes)
                $mime = if ($stream.ContentType) { $stream.ContentType } else { "image/jpeg" }
                $thumbUrl = "data:$mime;base64," + [Convert]::ToBase64String($bytes)
                $reader.Dispose()
            }
            if ($stream) { $stream.Dispose() }
        } catch {
            $thumbUrl = $null
        }
    }

    $result = @{
        available = [bool]($statusStr -eq "playing" -or ($props -and ($props.Title -or $props.Artist)))
        title = if ($props -and $props.Title) { [string]$props.Title } else { "" }
        artist = if ($props -and $props.Artist) { [string]$props.Artist } else { "" }
        status = $statusStr
        thumbnailDataUrl = $thumbUrl
        appId = if ($session.SourceAppUserModelId) { [string]$session.SourceAppUserModelId } else { "" }
    }

    Write-Output ($result | ConvertTo-Json -Compress)
} catch {
    Write-Output (@{ available = $false; title = ""; artist = ""; status = "unknown"; thumbnailDataUrl = $null; appId = ""; error = $_.Exception.Message } | ConvertTo-Json -Compress)
}
