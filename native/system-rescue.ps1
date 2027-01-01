param(
    [ValidateSet("status", "trim", "kill")]
    [string]$Action = "status",
    [int]$TargetPid = 0
)

$ErrorActionPreference = "SilentlyContinue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

if ($Action -eq "trim") {
    $memCode = @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

public static class VantaMem {
    [DllImport("psapi.dll")]
    public static extern bool EmptyWorkingSet(IntPtr hProcess);

    public static int TrimAll() {
        int count = 0;
        foreach (var p in Process.GetProcesses()) {
            try {
                if (p.Id <= 4) continue;
                if (EmptyWorkingSet(p.Handle)) count++;
            } catch {}
        }
        return count;
    }
}
'@
    if (-not ("VantaMem" -as [type])) {
        Add-Type -TypeDefinition $memCode -Language CSharp
    }
    $before = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
    $trimmed = [VantaMem]::TrimAll()
    Start-Sleep -Milliseconds 350
    $after = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
    $freedMB = [Math]::Max(0, [Math]::Round(($after - $before) / 1024, 0))
    Write-Output (@{ ok = $true; trimmed = $trimmed; freedMB = $freedMB; message = "Trimmed $trimmed apps, freed ~$freedMB MB" } | ConvertTo-Json -Compress)
    exit 0
}

if ($Action -eq "kill") {
    if ($TargetPid -le 4) {
        Write-Output (@{ ok = $false; message = "Protected PID" } | ConvertTo-Json -Compress)
        exit 0
    }
    try {
        $proc = Get-Process -Id $TargetPid -ErrorAction Stop
        $name = $proc.ProcessName
        Stop-Process -Id $TargetPid -Force -ErrorAction Stop
        Write-Output (@{ ok = $true; message = "Stopped $name (PID $TargetPid)" } | ConvertTo-Json -Compress)
    } catch {
        Write-Output (@{ ok = $false; message = $_.Exception.Message } | ConvertTo-Json -Compress)
    }
    exit 0
}

$os = Get-CimInstance Win32_OperatingSystem
$totalGB = [Math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
$freeGB = [Math]::Round($os.FreePhysicalMemory / 1MB, 1)
$usedGB = [Math]::Round($totalGB - $freeGB, 1)
$ramPercent = if ($totalGB -gt 0) { [Math]::Round(($usedGB / $totalGB) * 100, 0) } else { 0 }

$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
if ($null -eq $cpu) { $cpu = 0 }
$cpuPercent = [Math]::Round($cpu, 0)

$gpuPercent = 0
try {
    $gpuSamples = (Get-Counter '\GPU Engine(*engtype_3D)\Utilization Percentage' -ErrorAction Stop).CounterSamples
    if ($gpuSamples) {
        $gpuSum = ($gpuSamples | Measure-Object -Property CookedValue -Sum).Sum
        if ($null -ne $gpuSum) {
            $gpuPercent = [Math]::Min(100, [Math]::Max(0, [int][Math]::Round($gpuSum, 0)))
        }
    }
} catch {
    $gpuPercent = 0
}

$procs = Get-Process | Where-Object { $_.Id -gt 4 } | Sort-Object -Property WorkingSet64 -Descending
$top = @($procs | Select-Object -First 10 | ForEach-Object {
    @{
        pid = [int]$_.Id
        name = [string]$_.ProcessName
        memoryMB = [int][Math]::Round($_.WorkingSet64 / 1MB, 0)
        cpuPercent = 0
        responding = [bool]$_.Responding
    }
})

$hung = @($procs | Where-Object { $_.MainWindowHandle -ne 0 -and -not $_.Responding } | Select-Object -First 4 | ForEach-Object {
    @{
        pid = [int]$_.Id
        name = [string]$_.ProcessName
        memoryMB = [int][Math]::Round($_.WorkingSet64 / 1MB, 0)
        cpuPercent = 0
        responding = $false
    }
})

Write-Output (@{
    cpuPercent = [int]$cpuPercent
    gpuPercent = [int]$gpuPercent
    ramUsedGB = [double]$usedGB
    ramTotalGB = [double]$totalGB
    ramPercent = [int]$ramPercent
    topProcesses = $top
    hungProcesses = $hung
} | ConvertTo-Json -Depth 4 -Compress)
