param([string]$CreatorPath = 'E:/Develop/Game/Tools/CocosCreator.exe', [string]$ConfigPath = 'tools/web-build.json', [string]$OutputDirectory = 'build/web-home-release')
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$config = Join-Path $taskRoot $ConfigPath
$buildLog = Join-Path $env:TEMP 'national-drift-web-home-build.log'
Push-Location -LiteralPath $taskRoot
try {
    & node 'E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js' --project tsconfig.json --noEmit --lib ES2020,DOM --skipLibCheck
    if ($LASTEXITCODE -ne 0) { throw 'Type check failed' }
    $creator = Start-Process -FilePath $CreatorPath -ArgumentList ('--project "' + $taskRoot + '" --build "configPath=' + $config + ';logDest=' + $buildLog + '"') -WindowStyle Hidden -Wait -PassThru
    if ($creator.ExitCode -ne 0 -and $creator.ExitCode -ne 36) { throw ('Creator build failed; see ' + $buildLog) }
    & node tools/prepare-web.cjs $OutputDirectory
    if ($LASTEXITCODE -ne 0) { throw 'Web asset preparation failed' }
} finally { Pop-Location }
