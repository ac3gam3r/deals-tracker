Param(
    [switch]$ForceRestart
)

# start-dev.ps1
# Checks whether port 4000 is in use, optionally stops the processes, and starts `npm run dev` as a background job.

$port = 4000
$logDir = Join-Path $PSScriptRoot "..\logs"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$logFile = Join-Path $logDir "dev.log"

# Try PowerShell-native query first, fallback to netstat/findstr for older systems
$pidList = @()
try {
    $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction Stop
    if ($connections) { $pidList = $connections | Select-Object -ExpandProperty OwningProcess | Sort-Object -Unique }
} catch {
    # Fallback: use netstat and Select-String to avoid shell parsing issues with ':' and variable interpolation
    $pattern = ":" + $port
    $listeners = netstat -ano | Select-String -SimpleMatch $pattern | ForEach-Object { $_.Line }
    if ($listeners) {
        $lines = $listeners | Where-Object { $_ -match '\S' }
        foreach ($ln in $lines) {
            $parts = $ln -split '\s+' | Where-Object { $_ -ne '' }
            if ($parts.Length -gt 0) {
                $candidate = $parts[-1].Trim()
                if ($candidate -match '^\d+$') { $pidList += $candidate }
            }
        }
        $pidList = $pidList | Sort-Object -Unique
    }
}

if ($pidList.Count -gt 0) {
    Write-Output "Port $port is in use by PID(s): $($pidList -join ', ')"
    if ($ForceRestart) {
        foreach ($p in $pidList) {
            try {
                # Ensure PID is a number before attempting to stop
                $pidInt = 0
                if (-not [int]::TryParse([string]$p, [ref]$pidInt)) {
                    Write-Output "Skipping invalid PID value: $p"
                    continue
                }
                Stop-Process -Id $pidInt -Force -ErrorAction Stop
                Write-Output "Stopped PID $pidInt"
            } catch {
                # Safely obtain message from the error record
                $err = $_
                $msg = if ($err -and $err.Exception -and $err.Exception.Message) { $err.Exception.Message } else { $err.ToString() }
                Write-Output ("Failed to stop PID " + $p + ": " + $msg)
            }
        }
    } else {
        Write-Output "Use -ForceRestart to kill existing processes and start fresh. Exiting."
        exit 1
    }
} else {
    Write-Output "Port $port is free. Proceeding to start dev server."
}

Write-Output "Starting dev server in background. Logs: $logFile"

$startInfo = {
    param($root, $logFile)
    try {
        Set-Location $root
        if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
            Write-Output "npm not found in PATH inside job. Exiting."
            return
        }
        $env:DATABASE_URL = "file:./dev.db"
        # Run npm in this background job and append stdout/stderr to the log
        npm run dev *>&1 | Out-File -FilePath $logFile -Encoding utf8 -Append
    } catch {
        Write-Output "Dev job error: $($_.Exception.Message)" | Out-File -FilePath $logFile -Encoding utf8 -Append
    }
}

Get-Job -Name DealsTrackerDev -ErrorAction SilentlyContinue | Remove-Job -Force -ErrorAction SilentlyContinue

 $root = Split-Path -Path $PSScriptRoot -Parent
 # Remove any previous jobs with the same name
 $existing = Get-Job -Name DealsTrackerDev -ErrorAction SilentlyContinue
 if ($existing) { $existing | Remove-Job -Force -ErrorAction SilentlyContinue }
 $job = Start-Job -Name DealsTrackerDev -ScriptBlock $startInfo -ArgumentList $root, $logFile
 Start-Sleep -Seconds 2
 if ($job -and $job.State -ne 'Failed') {
    Write-Output "Dev server job started (Id=$($job.Id)). Use 'Get-Job' and 'Receive-Job -Id $($job.Id)' to view output. Logs: $logFile"
} else {
    Write-Output "Failed to start dev server job. Check $logFile for details."
}
