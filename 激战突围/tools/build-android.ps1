[CmdletBinding()]
param(
    [string]$CreatorPath,
    [string]$WebBuild,
    [string]$GradlePath,
    [ValidateSet('Debug', 'Release', 'Both')][string]$BuildType = 'Both',
    [string]$StageRoot = [System.IO.Path]::GetTempPath()
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$stage = Join-Path (Resolve-Path -LiteralPath $StageRoot).Path "SquadBreakout-$([guid]::NewGuid().ToString('N'))"
if ($stage -match '[^\u0000-\u007F]') { throw 'Pass an ASCII-only -StageRoot for the Android build tools.' }
New-Item -ItemType Directory -Path $stage | Out-Null

function Copy-Directory($source, $destination, [string[]]$more = @()) {
    & robocopy $source $destination /E /NFL /NDL /NJH /NJS /NP @more
    if ($LASTEXITCODE -ge 8) { throw "Copy failed for $source ($LASTEXITCODE)." }
}

if ($WebBuild) {
    $gameWeb = Join-Path $stage 'build/web-android'
    Copy-Directory (Resolve-Path -LiteralPath $WebBuild).Path $gameWeb @('/XD', 'audio-review', '/XF', 'audio-review.zip')
} else {
    if (!$CreatorPath) {
        $CreatorPath = Join-Path $project '../../Tools/CocosCreator.exe'
    }
    $CreatorPath = (Resolve-Path -LiteralPath $CreatorPath).Path
    Copy-Directory "$project/assets" "$stage/assets"
    Copy-Directory "$project/settings" "$stage/settings"
    Copy-Item -LiteralPath "$project/tsconfig.json" -Destination "$stage/tsconfig.json"
    $package = Get-Content -LiteralPath "$project/package.json" -Raw | ConvertFrom-Json
    $package.name = 'SquadBreakout'
    $package.creator.version = '3.8.8'
    $config = Get-Content -LiteralPath "$project/build-config/web-mobile.json" -Raw | ConvertFrom-Json
    $config.name = 'SquadBreakout'
    $config.outputName = 'web-android'
    $config.taskName = 'Squad Breakout Android assets'
    $utf8 = [System.Text.UTF8Encoding]::new($false)
    [System.IO.File]::WriteAllText("$stage/package.json", ($package | ConvertTo-Json -Depth 15), $utf8)
    [System.IO.File]::WriteAllText("$stage/web-android.json", ($config | ConvertTo-Json -Depth 15), $utf8)

    $creatorArgs = '--project "{0}" --home "{0}/creator-home" --user-data-dir "{0}/creator-home/electron" --nologin --build "configPath={0}/web-android.json"' -f $stage
    $creator = Start-Process -FilePath $CreatorPath -ArgumentList $creatorArgs -WindowStyle Hidden -Wait -PassThru `
        -RedirectStandardOutput "$stage/creator.out.log" -RedirectStandardError "$stage/creator.err.log"
    $gameWeb = Join-Path $stage 'build/web-android'
    # Creator 3.8.8 returns 36 when its command-line build finishes successfully.
    if ($creator.ExitCode -notin @(0, 36) -or !(Test-Path -LiteralPath "$gameWeb/index.html")) {
        throw "Creator build failed ($($creator.ExitCode)). See $stage/creator.err.log."
    }
    & node "$project/tools/prepare-web.cjs" $gameWeb --android
    if ($LASTEXITCODE -ne 0) { throw 'Preparing the Android web assets failed.' }
}

Copy-Directory "$project/android" "$stage/android" @('/XD', '.gradle', 'build', '/XF', 'local.properties')
if (!$env:JAVA_HOME -and (Test-Path "$env:ProgramFiles/Android/Android Studio/jbr")) {
    $env:JAVA_HOME = "$env:ProgramFiles/Android/Android Studio/jbr"
}
if (!$env:ANDROID_HOME -and !$env:ANDROID_SDK_ROOT -and (Test-Path "$env:LOCALAPPDATA/Android/Sdk")) {
    $env:ANDROID_HOME = "$env:LOCALAPPDATA/Android/Sdk"
}
$tasks = @()
if ($BuildType -in @('Debug', 'Both')) { $tasks += ':app:assembleDebug' }
if ($BuildType -in @('Release', 'Both')) { $tasks += ':app:bundleRelease' }
if (!$GradlePath) { $GradlePath = "$stage/android/gradlew.bat" }
& $GradlePath -p "$stage/android" "-PgameWebDir=$gameWeb" --console=plain @tasks
if ($LASTEXITCODE -ne 0) { throw "Android build failed. Build directory: $stage/android" }

$artifacts = Join-Path $project 'build/android'
New-Item -ItemType Directory -Path $artifacts -Force | Out-Null
if ($BuildType -in @('Debug', 'Both')) {
    Copy-Item -LiteralPath "$stage/android/app/build/outputs/apk/debug/app-debug.apk" -Destination "$artifacts/SquadBreakout-test.apk" -Force
}
if ($BuildType -in @('Release', 'Both')) {
    Copy-Item -LiteralPath "$stage/android/app/build/outputs/bundle/release/app-release.aab" -Destination "$artifacts/SquadBreakout-release-unsigned.aab" -Force
}
Write-Output "Android artifacts: $artifacts"
