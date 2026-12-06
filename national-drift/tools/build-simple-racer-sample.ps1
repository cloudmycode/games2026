$ErrorActionPreference = 'Stop'
$sampleRoot = Split-Path -Parent $PSScriptRoot
$sampleConfigPath = Join-Path $PSScriptRoot 'simple-racer-sample-build.json'
$sampleBuildLog = Join-Path $sampleRoot 'output\simple-racer-sample-build.log'
Push-Location -LiteralPath $sampleRoot
try {
    & node 'E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js' --project tsconfig.json --noEmit --lib ES2020,DOM --skipLibCheck
    if ($LASTEXITCODE -ne 0) { throw 'Simple Racer type check failed' }
    $sampleBuilder = Start-Process -FilePath 'E:/Develop/Game/Tools/CocosCreator.exe' -ArgumentList ('--project "' + $sampleRoot + '" --build "configPath=' + $sampleConfigPath + ';logDest=' + $sampleBuildLog + '"') -WindowStyle Hidden -Wait -PassThru
    if ($sampleBuilder.ExitCode -ne 0 -and $sampleBuilder.ExitCode -ne 36) { throw ('Sample build failed; see ' + $sampleBuildLog) }
    if (-not (Test-Path -LiteralPath 'build\web-simple-racer-sample\index.html')) { throw 'Sample output is missing; inspect the Cocos build log' }
    & node tools/prepare-web.cjs build/web-simple-racer-sample
    if ($LASTEXITCODE -ne 0) { throw 'Sample web presentation preparation failed' }
    & node tools/prepare-simple-racer-preview.cjs build/web-simple-racer-sample
    if ($LASTEXITCODE -ne 0) { throw 'Sample preview entry preparation failed' }
} finally { Pop-Location }
