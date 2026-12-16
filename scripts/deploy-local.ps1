param(
    [switch]$Rollback,
    [ValidateRange(60, 600)]
    [int]$HealthTimeoutSeconds = 180
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$backendImage = 'intellispray-mlops-backend:local'
$frontendImage = 'intellispray-mlops-frontend:local'
$rollbackBackendImage = 'intellispray-mlops-backend:rollback'
$rollbackFrontendImage = 'intellispray-mlops-frontend:rollback'

function Invoke-DockerCommand {
    param([Parameter(Mandatory = $true)][string[]]$Arguments)

    & docker @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "docker $($Arguments -join ' ') failed with exit code $LASTEXITCODE."
    }
}

function Get-DockerImageId {
    param([Parameter(Mandatory = $true)][string]$Image)

    $imageId = & docker image inspect --format '{{.Id}}' $Image 2>$null
    if ($LASTEXITCODE -ne 0) {
        return $null
    }
    return ([string]$imageId).Trim()
}

function Get-ContainerHealth {
    param([Parameter(Mandatory = $true)][string]$Service)

    $containerId = & docker compose ps -q $Service
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace([string]$containerId)) {
        return 'missing'
    }

    $health = & docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' ([string]$containerId).Trim()
    if ($LASTEXITCODE -ne 0) {
        return 'unknown'
    }
    return ([string]$health).Trim()
}

function Wait-ForDeploymentHealth {
    param(
        [Parameter(Mandatory = $true)][int]$TimeoutSeconds,
        [switch]$RequireMonitoring
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $backendHealth = Get-ContainerHealth -Service 'backend'
        $frontendHealth = Get-ContainerHealth -Service 'frontend'
        if ($backendHealth -eq 'healthy' -and $frontendHealth -eq 'healthy') {
            $backend = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/health' -TimeoutSec 5
            if ($backend.status -ne 'online' -or -not $backend.model_loaded) {
                throw 'Backend health endpoint did not report a loaded model.'
            }
            if ($RequireMonitoring) {
                $monitoring = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/monitoring' -TimeoutSec 5
                if ($monitoring.api_health -ne 'online') {
                    throw 'Monitoring endpoint did not report an available API.'
                }
            }
            $frontend = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/healthz' -UseBasicParsing -TimeoutSec 5
            if ($frontend.StatusCode -ne 200) {
                throw "Frontend health endpoint returned HTTP $($frontend.StatusCode)."
            }
            return
        }
        Start-Sleep -Seconds 3
    }

    $backendHealth = Get-ContainerHealth -Service 'backend'
    $frontendHealth = Get-ContainerHealth -Service 'frontend'
    throw "Deployment health check timed out. Backend: $backendHealth; frontend: $frontendHealth."
}

Push-Location $repositoryRoot
try {
    if (-not (Test-Path -LiteralPath '.\models\intellispray_mlops_best.pth' -PathType Leaf)) {
        throw 'Selected MobileNetV2 checkpoint is missing. Restore the local DVC-managed model before deploying.'
    }

    Invoke-DockerCommand -Arguments @('info', '--format', '{{.ServerVersion}}') | Out-Null
    Invoke-DockerCommand -Arguments @('compose', 'config', '--quiet')

    if ($Rollback) {
        $currentBackend = Get-DockerImageId -Image $backendImage
        $currentFrontend = Get-DockerImageId -Image $frontendImage
        $previousBackend = Get-DockerImageId -Image $rollbackBackendImage
        $previousFrontend = Get-DockerImageId -Image $rollbackFrontendImage
        if (-not $currentBackend -or -not $currentFrontend -or -not $previousBackend -or -not $previousFrontend) {
            throw 'Rollback needs both current images and a previously saved backend/frontend image pair.'
        }

        try {
            Invoke-DockerCommand -Arguments @('image', 'tag', $previousBackend, $backendImage)
            Invoke-DockerCommand -Arguments @('image', 'tag', $previousFrontend, $frontendImage)
            Invoke-DockerCommand -Arguments @('compose', 'up', '-d', '--no-build', '--force-recreate')
            Wait-ForDeploymentHealth -TimeoutSeconds $HealthTimeoutSeconds
        }
        catch {
            $rollbackFailure = $_.Exception.Message
            $restoreFailure = $null
            try {
                Invoke-DockerCommand -Arguments @('image', 'tag', $currentBackend, $backendImage)
                Invoke-DockerCommand -Arguments @('image', 'tag', $currentFrontend, $frontendImage)
                Invoke-DockerCommand -Arguments @('compose', 'up', '-d', '--no-build', '--force-recreate')
                Wait-ForDeploymentHealth -TimeoutSeconds $HealthTimeoutSeconds
            }
            catch {
                $restoreFailure = $_.Exception.Message
            }
            if ($restoreFailure) {
                throw "Rollback target failed ($rollbackFailure); restoring the previous running version also failed ($restoreFailure)."
            }
            throw "Rollback target failed ($rollbackFailure); the version that was running before rollback was restored and healthy."
        }

        Invoke-DockerCommand -Arguments @('image', 'tag', $currentBackend, $rollbackBackendImage)
        Invoke-DockerCommand -Arguments @('image', 'tag', $currentFrontend, $rollbackFrontendImage)
        Write-Host 'Rollback completed. The prior image pair is now available through the rollback tags.'
        Write-Host 'Monitoring data remains in the persistent Compose volume.'
        return
    }

    $previousBackend = Get-DockerImageId -Image $backendImage
    $previousFrontend = Get-DockerImageId -Image $frontendImage
    $hasPreviousPair = $previousBackend -and $previousFrontend
    if ($hasPreviousPair) {
        Invoke-DockerCommand -Arguments @('image', 'tag', $previousBackend, $rollbackBackendImage)
        Invoke-DockerCommand -Arguments @('image', 'tag', $previousFrontend, $rollbackFrontendImage)
    }

    try {
        Invoke-DockerCommand -Arguments @('compose', 'build', 'backend', 'frontend')
        Invoke-DockerCommand -Arguments @('compose', 'up', '-d', '--no-build')
        Wait-ForDeploymentHealth -TimeoutSeconds $HealthTimeoutSeconds -RequireMonitoring
    }
    catch {
        $deploymentFailure = $_.Exception.Message
        if ($hasPreviousPair) {
            $restoreFailure = $null
            try {
                Invoke-DockerCommand -Arguments @('image', 'tag', $previousBackend, $backendImage)
                Invoke-DockerCommand -Arguments @('image', 'tag', $previousFrontend, $frontendImage)
                Invoke-DockerCommand -Arguments @('compose', 'up', '-d', '--no-build', '--force-recreate')
                Wait-ForDeploymentHealth -TimeoutSeconds $HealthTimeoutSeconds
            }
            catch {
                $restoreFailure = $_.Exception.Message
            }
            if ($restoreFailure) {
                throw "Deployment failed ($deploymentFailure); automatic rollback also failed ($restoreFailure). Inspect docker compose ps and logs."
            }
            throw "Deployment failed ($deploymentFailure); the previous image pair was restored and is healthy."
        }

        $stopFailure = $null
        try {
            Invoke-DockerCommand -Arguments @('compose', 'stop', 'backend', 'frontend')
        }
        catch {
            $stopFailure = $_.Exception.Message
        }
        if ($stopFailure) {
            throw "First deployment failed ($deploymentFailure); stopping the partial deployment also failed ($stopFailure)."
        }
        throw "First deployment failed ($deploymentFailure); services were stopped. The monitoring volume was preserved."
    }

    Write-Host 'Local Docker deployment is healthy.'
    Write-Host 'Frontend: http://localhost:5173'
    Write-Host 'Backend:  http://localhost:8000'
    if ($hasPreviousPair) {
        Write-Host 'One previous image pair was saved. Run .\scripts\deploy-local.ps1 -Rollback to restore it.'
    }
    Write-Host 'Services are bound to loopback only; monitoring data remains in the Compose volume.'
}
finally {
    Pop-Location
}
