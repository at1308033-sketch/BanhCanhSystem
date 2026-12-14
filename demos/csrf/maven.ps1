param([Parameter(ValueFromRemainingArguments=$true)][string[]]$MavenArguments)
$ErrorActionPreference = 'Stop'
$installed = Get-Command mvn.cmd -ErrorAction SilentlyContinue
if ($installed) { & $installed.Source @MavenArguments; exit $LASTEXITCODE }
$cache = Join-Path $env:USERPROFILE '.m2\wrapper\dists\apache-maven-3.9.16'
$cached = Get-ChildItem -LiteralPath $cache -Filter mvn.cmd -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if ($cached) { & $cached.FullName @MavenArguments; exit $LASTEXITCODE }
& (Join-Path $PSScriptRoot '..\..\backend\mvnw.cmd') @MavenArguments
exit $LASTEXITCODE
