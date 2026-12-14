param([ValidateSet('protected')][string]$Mode = 'protected')
$ErrorActionPreference = 'Stop'
$backendRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\backend'))
$mainJar = Join-Path $backendRoot 'target\banhcanh-0.0.1-SNAPSHOT.jar'
if (!(Test-Path -LiteralPath $mainJar)) { throw 'Build main app first: .\demos\csrf\maven.ps1 -f backend/pom.xml -Pcsrf-local verify' }
Push-Location $backendRoot
try {
  & java -jar $mainJar '--spring.profiles.active=csrf-local' '--server.address=127.0.0.1' '--server.port=8080' "--csrf.local.mode=$Mode"
  $demoExit = $LASTEXITCODE
} finally { Pop-Location }
exit $demoExit
