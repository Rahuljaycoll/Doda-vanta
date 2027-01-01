$ErrorActionPreference = "SilentlyContinue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Get-ActiveApps($capability) {
    $apps = @()
    $basePath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\$capability"
    if (-not (Test-Path $basePath)) { return $apps }

    $checkKey = {
        param($keyPath, $label)
        $props = Get-ItemProperty -Path $keyPath -ErrorAction SilentlyContinue
        if ($props -and $null -ne $props.LastUsedTimeStart -and $props.LastUsedTimeStart -gt 0 -and ($props.LastUsedTimeStop -eq 0 -or $null -eq $props.LastUsedTimeStop)) {
            $clean = $label -replace '#', '\'
            $clean = [System.IO.Path]::GetFileNameWithoutExtension($clean)
            if ($clean.Length -gt 28) { $clean = $clean.Substring(0, 28) }
            $apps += $clean
        }
    }

    Get-ChildItem -Path $basePath -ErrorAction SilentlyContinue | ForEach-Object {
        if ($_.PSChildName -eq "NonPackaged") {
            Get-ChildItem -Path $_.PSPath -ErrorAction SilentlyContinue | ForEach-Object {
                $props = Get-ItemProperty -Path $_.PSPath -ErrorAction SilentlyContinue
                if ($props -and $null -ne $props.LastUsedTimeStart -and $props.LastUsedTimeStart -gt 0 -and $props.LastUsedTimeStop -eq 0) {
                    $clean = ($_.PSChildName -split '#')[-1]
                    $clean = [System.IO.Path]::GetFileNameWithoutExtension($clean)
                    if ($clean) { $apps += $clean }
                }
            }
        } else {
            $props = Get-ItemProperty -Path $_.PSPath -ErrorAction SilentlyContinue
            if ($props -and $null -ne $props.LastUsedTimeStart -and $props.LastUsedTimeStart -gt 0 -and $props.LastUsedTimeStop -eq 0) {
                $clean = ($_.PSChildName -split '_')[0]
                if ($clean) { $apps += $clean }
            }
        }
    }

    return @($apps | Select-Object -Unique)
}

$micApps = @(Get-ActiveApps "microphone")
$camApps = @(Get-ActiveApps "webcam")

$result = @{
    micActive = ($micApps.Count -gt 0)
    camActive = ($camApps.Count -gt 0)
    micApps = $micApps
    camApps = $camApps
}

Write-Output ($result | ConvertTo-Json -Compress)
