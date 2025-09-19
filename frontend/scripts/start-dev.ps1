Param(
    [switch]$ForceRestart
)

# start-dev.ps1 for frontend
$port = 5173
$logDir = Join-Path $PSScriptRoot "..\logs"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
$logFile = Join-Path $logDir "dev.log"

$listeners = netstat -ano | findstr ":$port"
if ($listeners -and $listeners -ne "") {
    $pidList = $listeners -split "`n" | ForEach-Object { ($_ -replace '\s+',' ') -split ' ' | Select-Object -Last 1 } | Sort-Object -Unique
    Write-Output "Port $port is in use by PID(s): $($pidList -join ', ')"
    if ($ForceRestart) {
        foreach ($p in $pidList) {
            try {
                Stop-Process -Id $p -Force -ErrorAction Stop
                Write-Output "Stopped PID $p"
            } catch {
                $msg = $_.Exception.Message
                Write-Output ("Failed to stop PID " + $p + ": " + $msg)
            }
        }
    } else {
        Write-Output "Use -ForceRestart to kill existing processes and start fresh. Exiting."
        exit 1
    }
} else {
    Write-Output "Port $port is free. Proceeding to start frontend dev server."
}

Write-Output "Starting frontend dev server in background. Logs: $logFile"

$startInfo = {
    param($root, $logFile)
    Set-Location $root
    npm run dev --silent *>&1 | Out-File -FilePath $logFile -Encoding utf8 -Append
}

Get-Job -Name DealsTrackerFrontendDev -ErrorAction SilentlyContinue | Remove-Job -Force -ErrorAction SilentlyContinue

$root = Split-Path -Path $PSScriptRoot -Parent
$job = Start-Job -Name DealsTrackerFrontendDev -ScriptBlock $startInfo -ArgumentList $root, $logFile
Start-Sleep -Seconds 2
Write-Output "Frontend dev job started (Id=$($job.Id)). Use 'Get-Job' and 'Receive-Job -Id $($job.Id)' to view output."
