# Campos Technologies - Local Terminal Admin Launcher
Set-Location $PSScriptRoot
Write-Host "Starting Campos Local Admin on http://localhost:4321 ..." -ForegroundColor Cyan
Start-Process "http://localhost:4321"
node local-admin/server.mjs
