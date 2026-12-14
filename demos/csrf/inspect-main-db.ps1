$ErrorActionPreference = 'Stop'
$backendRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\backend'))
$database = Join-Path $backendRoot '.local\csrf-system.mv.db'
if (!(Test-Path -LiteralPath $database)) { throw 'Local database does not exist yet. Start the main backend first.' }
$jarPath = Join-Path $backendRoot 'target\banhcanh-0.0.1-SNAPSHOT.jar'
$toolsRoot = Join-Path $backendRoot 'target\csrf-db-tools'
[IO.Directory]::CreateDirectory($toolsRoot) | Out-Null
$h2Jar = Join-Path $toolsRoot 'h2.jar'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($jarPath)
try {
  $entry = $archive.Entries | Where-Object FullName -Match '^BOOT-INF/lib/h2-[^/]+\.jar$' | Select-Object -First 1
  if (!$entry) { throw 'Build backend with -Pcsrf-local first.' }
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $h2Jar, $true)
} finally { $archive.Dispose() }
$databaseBase = (Join-Path $backendRoot '.local\csrf-system').Replace('\','/')
# Read-only inspection, no new database creation; stop backend before opening the file.
& java -cp $h2Jar org.h2.tools.Shell -url "jdbc:h2:file:$databaseBase;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;IFEXISTS=TRUE;ACCESS_MODE_DATA=r" -user sa -sql "SELECT id, username, address, updated_at FROM users WHERE username = 'csrf_demo';"
exit $LASTEXITCODE
