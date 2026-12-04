# Campos Technologies - Local Terminal Admin Launcher
Set-Location $PSScriptRoot
Get-NetTCPConnection -LocalPort 4321 -ErrorAction SilentlyContinue | ForEach-Object {
  Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
}
Write-Host "Starting Campos Local Admin on http://localhost:4321 ..." -ForegroundColor Cyan
Start-Process "http://localhost:4321"
node local-admin/server.mjs
