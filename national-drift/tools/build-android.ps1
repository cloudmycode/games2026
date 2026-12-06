param(
    [string]$CreatorPath = 'E:/Develop/Game/Tools/CocosCreator.exe',
    [string]$GradlePath = 'E:/Develop/Game/Tools/gradle-8.11.1/bin/gradle.bat',
    [string]$JavaPath = 'C:/Program Files/Android/Android Studio/jbr',
    [switch]$Release,
    [ValidateRange(0, 2100000000)][int]$VersionCode = 0
)
$ErrorActionPreference = 'Stop'
$androidTaskRoot = Split-Path -Parent $PSScriptRoot
$exportName = if ($Release) { 'android-release' } else { 'android' }
$androidOutput = Join-Path $androidTaskRoot "output\$exportName"
$androidBuild = Join-Path $androidTaskRoot "build\$exportName"
$androidConfig = Join-Path $PSScriptRoot 'android-build.json'
New-Item -ItemType Directory -Path $androidOutput -Force | Out-Null
if ($Release) {
    foreach ($property in 'RELEASE_STORE_FILE', 'RELEASE_STORE_PASSWORD', 'RELEASE_KEY_ALIAS', 'RELEASE_KEY_PASSWORD') {
        if (-not [Environment]::GetEnvironmentVariable("ORG_GRADLE_PROJECT_$property")) {
            throw "Set ORG_GRADLE_PROJECT_$property in the build process before signing."
        }
    }
    $config = Get-Content -LiteralPath $androidConfig -Raw | ConvertFrom-Json
    $config.debug = $false
    $config.outputName = $exportName
    $config.taskName = 'National Drift Release'
    $config.packages.android.packageName = 'com.nationaldrift.game'
    $config.packages.android.apiLevel = 36
    $config.packages.android.isSoFileCompressed = $false
    $config.packages.android.useDebugKeystore = $false
    $config.packages.android.appBundle = $true
    $androidConfig = Join-Path $androidOutput 'cocos-release-config.json'
    $config | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $androidConfig -Encoding utf8
}
Push-Location -LiteralPath $androidTaskRoot
try {
    & node 'E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js' --project tsconfig.json --noEmit --lib ES2020,DOM --skipLibCheck
    if ($LASTEXITCODE -ne 0) { throw 'Android source type check failed' }
    $cocosLog = Join-Path $androidOutput 'cocos-export.log'
    $exportStarted = Get-Date
    $creator = Start-Process -FilePath $CreatorPath -ArgumentList ('--project "' + $androidTaskRoot + '" --build "configPath=' + $androidConfig + ';logDest=' + $cocosLog + '"') -WindowStyle Hidden -Wait -PassThru
    if ($creator.ExitCode -ne 0 -and $creator.ExitCode -ne 36) { throw ('Android export failed; see ' + $cocosLog) }
    $gameScript = Get-Item -LiteralPath (Join-Path $androidBuild 'data\assets\main\index.js')
    if ($gameScript.LastWriteTime -lt $exportStarted.AddSeconds(-2)) { throw 'Cocos did not export fresh Android game resources' }
    & node tools/prepare-android.cjs $androidBuild
    if ($LASTEXITCODE -ne 0) { throw 'Current Android presentation preparation failed' }
    $env:JAVA_HOME = $JavaPath
    Push-Location -LiteralPath (Join-Path $androidBuild 'proj')
    try {
        $gradleLog = Join-Path $androidOutput 'gradle-build.log'
        $tasks = if ($Release) { @(':CocosGame:bundleRelease', ':CocosGame:assembleRelease') } else { @(':CocosGame:assembleDebug') }
        $gradleOptions = @('--offline', '--console=plain')
        if ($Release) {
            $releaseVersionCode = if ($VersionCode) { $VersionCode } else { 4 }
            $gradleOptions += '-PPROP_MIN_SDK_VERSION=24', "-PDRIFT_VERSION_CODE=$releaseVersionCode"
        }
        & $GradlePath @tasks @gradleOptions *> $gradleLog
        if ($LASTEXITCODE -ne 0) { Get-Content -LiteralPath $gradleLog -Tail 45; throw 'Android Gradle build failed' }
    } finally { Pop-Location }
    $variant = if ($Release) { 'release' } else { 'debug' }
    $apk = Join-Path $androidBuild "proj\build\CocosGame\outputs\apk\$variant\CocosGame-$variant.apk"
    & (Join-Path $PSScriptRoot 'verify-android-apk.ps1') -ApkPath $apk -BuildDirectory $androidBuild -Release:$Release
    $publishedApk = Join-Path $androidOutput "NationalDrift-latest-$variant.apk"
    Copy-Item -LiteralPath $apk -Destination $publishedApk -Force
    $buildInfo = Get-Content -LiteralPath (Join-Path $androidBuild 'data\android-build-info.json') -Raw | ConvertFrom-Json
    $buildInfo | Add-Member -NotePropertyName apkSha256 -NotePropertyValue (Get-FileHash -LiteralPath $publishedApk -Algorithm SHA256).Hash
    if ($Release) {
        $bundle = Join-Path $androidBuild 'proj\build\CocosGame\outputs\bundle\release\CocosGame-release.aab'
        $publishedBundle = Join-Path $androidOutput 'NationalDrift-latest-release.aab'
        Copy-Item -LiteralPath $bundle -Destination $publishedBundle -Force
        $buildInfo | Add-Member -NotePropertyName bundleSha256 -NotePropertyValue (Get-FileHash -LiteralPath $publishedBundle -Algorithm SHA256).Hash
        Write-Output ('Signed Android App Bundle: ' + $publishedBundle)
    }
    $buildInfo | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $androidOutput 'build-info.json') -Encoding utf8
    Write-Output ('Current Android APK: ' + $publishedApk)
    Write-Output ('Approved UI hash: ' + $buildInfo.uiHash)
} finally { Pop-Location }
