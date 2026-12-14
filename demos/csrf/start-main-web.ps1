param([ValidateSet('protected')][string]$Mode = 'protected')
$ErrorActionPreference = 'Stop'
$previous = @{}
foreach ($name in @('CSRF_DEMO_MODE','PORT','NODE_ENV')) { $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$env:CSRF_DEMO_MODE = $Mode; $env:PORT = '3000'; $env:NODE_ENV = 'development'
Push-Location (Join-Path $PSScriptRoot '..\..\frontend')
try { & npm run dev; $demoExit = $LASTEXITCODE }
finally {
  Pop-Location
  foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
}
exit $demoExit
