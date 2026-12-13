$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

Write-Host "Building production bundle..."
npm run build
if ($LASTEXITCODE -ne 0) {
    throw "Production build failed."
}

$ReleaseDir = Join-Path $Root "release"
New-Item -ItemType Directory -Force -Path $ReleaseDir | Out-Null
$ZipPath = Join-Path $ReleaseDir "a-bell-beneath-ash-crazygames.zip"
if (Test-Path $ZipPath) {
    Remove-Item $ZipPath -Force
}

$DistDir = Join-Path $Root "dist"
if (-not (Test-Path (Join-Path $DistDir "index.html"))) {
    throw "dist/index.html not found!"
}

Compress-Archive -Path "$DistDir\*" -DestinationPath $ZipPath -CompressionLevel Optimal

$Files = Get-ChildItem -Path $DistDir -Recurse -File
$TotalBytes = ($Files | Measure-Object -Property Length -Sum).Sum
$TotalMB = [math]::Round($TotalBytes / 1MB, 2)
$ZipMB = [math]::Round((Get-Item $ZipPath).Length / 1MB, 2)

Write-Host "CrazyGames package created: $ZipPath"
Write-Host "Files in dist/: $($Files.Count) (limit: 1500)"
Write-Host "Uncompressed size: $TotalMB MB (limit: 250 MB; initial download target <= 20 MB)"
Write-Host "ZIP archive size: $ZipMB MB"
