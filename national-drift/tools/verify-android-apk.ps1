param([Parameter(Mandatory=$true)][string]$ApkPath, [string]$BuildDirectory, [switch]$Release)
$ErrorActionPreference = 'Stop'
if (-not $BuildDirectory) { $BuildDirectory = Join-Path (Split-Path -Parent $PSScriptRoot) 'build\android' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($ApkPath)
function Read-ApkText([string]$Name) {
    $entry = $archive.GetEntry($Name)
    if (-not $entry) { throw "Required APK asset missing: $Name" }
    $reader = [System.IO.StreamReader]::new($entry.Open())
    try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
}
function Assert-ApkFile([string]$EntryName, [string]$LocalPath) {
    $entry = $archive.GetEntry($EntryName)
    if (-not $entry) { throw "Required APK asset missing: $EntryName" }
    $stream = $entry.Open()
    $algorithm = [System.Security.Cryptography.SHA256]::Create()
    try { $packedHash = [BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-','') }
    finally { $algorithm.Dispose(); $stream.Dispose() }
    if ($packedHash -ne (Get-FileHash -LiteralPath $LocalPath -Algorithm SHA256).Hash) { throw "APK contains stale content: $EntryName" }
}
try {
    $data = Join-Path $BuildDirectory 'data'
    Assert-ApkFile 'assets/android-build-info.json' (Join-Path $data 'android-build-info.json')
    Assert-ApkFile 'assets/assets/main/index.js' (Join-Path $data 'assets/main/index.js')
    if ((Read-ApkText 'assets/assets/main/index.js').Contains('NATIONAL_DRIFT_FX_PROBE')) { throw 'Disposable render fixture must not ship in the player APK' }
    Assert-ApkFile 'assets/native-ui/android-bridge.js' (Join-Path $data 'native-ui/android-bridge.js')
    Assert-ApkFile 'assets/native-ui/index.html' (Join-Path $data 'native-ui/index.html')
    Assert-ApkFile 'assets/native-ui/privacy.html' (Join-Path $data 'native-ui/privacy.html')
    $uiManifest = Read-ApkText 'assets/native-ui/home-ui/manifest.json' | ConvertFrom-Json
    foreach ($file in $uiManifest.files) {
        $relative = 'native-ui/' + $uiManifest.base + $file
        Assert-ApkFile ('assets/' + $relative) (Join-Path $data $relative)
    }
    Assert-ApkFile 'assets/native-ui/loading/missile-chase.png' (Join-Path $data 'native-ui/loading/missile-chase.png')
    $settings = Read-ApkText 'assets/src/settings.json' | ConvertFrom-Json
    if ($settings.splashScreen.totalTime -ne 0) { throw 'Default Cocos startup splash is still enabled' }
    if ($Release -and (Read-ApkText 'assets/assets/resources/cc.config.json') -match 'aigei|start-f1') {
        throw 'Audio previews pending distribution rights are present in the release.'
    }
    Write-Output ('PASS APK content: freshly exported game, current UI ' + $uiManifest.hash + ', all presentation assets, custom startup artwork.')
} finally { $archive.Dispose() }
