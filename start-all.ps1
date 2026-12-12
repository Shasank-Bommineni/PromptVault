$ErrorActionPreference = "Stop"

$backendScript = Join-Path $PSScriptRoot "start-backend.ps1"
$frontendScript = Join-Path $PSScriptRoot "start-frontend.ps1"

Write-Host "Starting PromptVault backend on http://127.0.0.1:8000 ..."
$backendJob = Start-Job -ScriptBlock {
    param($scriptPath)
    & powershell -NoProfile -ExecutionPolicy Bypass -File $scriptPath
} -ArgumentList $backendScript

try {
    $deadline = (Get-Date).AddSeconds(60)
    $healthy = $false
    while ((Get-Date) -lt $deadline) {
        if ($backendJob.State -eq "Failed" -or $backendJob.State -eq "Stopped") {
            Receive-Job -Job $backendJob
            throw "Backend job terminated unexpectedly."
        }
        try {
            $resp = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -TimeoutSec 2
            if ($resp.status -eq "ok") {
                $healthy = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 750
        }
    }

    if (-not $healthy) {
        throw "Backend did not become healthy within 60 seconds."
    }

    Write-Host "Backend healthy. Starting PromptVault frontend on http://127.0.0.1:5173 ..."
    & powershell -NoProfile -ExecutionPolicy Bypass -File $frontendScript
} finally {
    Write-Host "Stopping PromptVault backend job..."
    Stop-Job -Job $backendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $backendJob -Force -ErrorAction SilentlyContinue
}
