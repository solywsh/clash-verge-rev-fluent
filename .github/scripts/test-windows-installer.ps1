# Only run on a disposable Windows runner. No user profiles or existing services.
param([Parameter(Mandatory)][string]$BundleDir)

$ErrorActionPreference = 'Stop'
$serviceName = 'clash_verge_service'
$installDir = Join-Path $env:ProgramFiles 'Clash Verge'
$dataDir = Join-Path $env:ProgramData 'clash-verge-service'
if ($env:VERGE_RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows' -or
    (Test-Path $installDir) -or (Test-Path $dataDir) -or (Get-Service $serviceName -ErrorAction SilentlyContinue)) {
    throw 'This test requires a clean GitHub-hosted Windows runner'
}
$packages = @(Get-ChildItem $BundleDir -Filter '*-setup.exe' -File)
if ($packages.Count -ne 1) { throw 'Expected exactly one NSIS installer' }

function Invoke-VergeSetup {
    $proc = Start-Process -FilePath $packages[0].FullName -ArgumentList '/S', '/UPDATE', '/LANG=1033' -PassThru
    if (-not $proc.WaitForExit(120000)) { throw 'NSIS installation timed out' }
    if ($proc.ExitCode -ne 0) { throw "NSIS exited with $($proc.ExitCode)" }
}

function Assert-VergePayload([string]$Source, [string]$Installed) {
    if ((Get-FileHash -LiteralPath $Source).Hash -ne (Get-FileHash -LiteralPath $Installed).Hash) {
        throw "Unexpected binary at $Installed"
    }
}

Invoke-VergeSetup
if (Get-Service $serviceName -ErrorAction SilentlyContinue) { throw 'Fresh install enabled service mode' }
foreach ($core in 'verge-mihomo.exe', 'verge-mihomo-alpha.exe') {
    Assert-VergePayload "$installDir\$core" "$dataDir\cores\$core"
}
Write-Host 'Fresh install staged both cores without registering a service'

# A stopped registration at the old location must be replaced, not just restarted.
$source = "$installDir\resources\clash-verge-service.exe"
New-Service -Name $serviceName -BinaryPathName ('"' + $source + '"') -StartupType Manual | Out-Null
Invoke-VergeSetup
$service = Get-CimInstance Win32_Service -Filter "Name='$serviceName'"
$expected = "$dataDir\bin\clash-verge-service.exe"
if ($service.State -ne 'Running' -or $service.PathName.Trim('"') -ne $expected) {
    throw "Service not migrated: $($service.PathName) ($($service.State))"
}
Assert-VergePayload $source $expected
foreach ($core in 'verge-mihomo.exe', 'verge-mihomo-alpha.exe') {
    Assert-VergePayload "$installDir\$core" "$dataDir\cores\$core"
}
Write-Host 'Upgrade migrated the registration and started the matching service'

Invoke-VergeSetup
if ((Get-Service $serviceName).Status -ne 'Running') { throw 'Reinstall did not restart the service' }
Assert-VergePayload $source $expected
Write-Host 'Reinstall with a running service succeeded'
