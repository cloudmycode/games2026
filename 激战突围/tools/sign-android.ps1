[CmdletBinding()]
param(
    [string]$UnsignedBundle = (Join-Path $PSScriptRoot '../build/android/SquadBreakout-release-unsigned.aab'),
    [string]$UnsignedApk,
    [string]$KeyDirectory = (Join-Path $env:USERPROFILE '.android/keystores/squad-breakout'),
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '../build/android'),
    [switch]$CreateUploadKey
)

$ErrorActionPreference = 'Stop'
$bundle = (Resolve-Path -LiteralPath $UnsignedBundle).Path
$apk = if ($UnsignedApk) { (Resolve-Path -LiteralPath $UnsignedApk).Path }
$java = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "$env:ProgramFiles/Android/Android Studio/jbr" }
$env:JAVA_HOME = $java
$keyTool = Join-Path $java 'bin/keytool.exe'
$jarSigner = Join-Path $java 'bin/jarsigner.exe'
if (!(Test-Path -LiteralPath $keyTool) -or !(Test-Path -LiteralPath $jarSigner)) { throw 'Set JAVA_HOME to a JDK containing keytool and jarsigner.' }

$signer = $null
if ($apk) {
    $sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA/Android/Sdk" }
    $signer = Join-Path $sdk 'build-tools/36.0.0/apksigner.bat'
    if (!(Test-Path -LiteralPath $signer)) { throw 'Android SDK Build Tools 36.0.0 are required to sign an APK.' }
}

$alias = 'squad-breakout-upload'
$key = Join-Path $KeyDirectory 'upload-key.p12'
$encryptedPassword = Join-Path $KeyDirectory 'password.dpapi'
if (!$CreateUploadKey -and !(Test-Path -LiteralPath $key)) { throw 'Provide the existing upload key or use -CreateUploadKey for a first release.' }

try {
    if ($CreateUploadKey) {
        if ((Test-Path -LiteralPath $key) -or (Test-Path -LiteralPath $encryptedPassword)) { throw 'An upload key or password file already exists.' }
        New-Item -ItemType Directory -Path $KeyDirectory -Force | Out-Null
        $random = New-Object byte[] 32
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($random) } finally { $rng.Dispose() }
        $secret = ConvertTo-SecureString ([Convert]::ToBase64String($random)) -AsPlainText -Force
        [Array]::Clear($random, 0, $random.Length)
        $secret | ConvertFrom-SecureString | Set-Content -LiteralPath $encryptedPassword -Encoding ascii
        $env:SQUAD_BREAKOUT_UPLOAD_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
        & $keyTool '-J-Duser.language=en' -genkeypair -keystore $key -storetype PKCS12 `
            '-storepass:env' SQUAD_BREAKOUT_UPLOAD_PASSWORD -alias $alias -keyalg RSA -keysize 2048 `
            -validity 10000 -dname 'CN=Squad Breakout Upload'
        if ($LASTEXITCODE -ne 0) { throw 'Could not generate the upload key.' }
    } else {
        $secret = if (Test-Path -LiteralPath $encryptedPassword) {
            Get-Content -LiteralPath $encryptedPassword | ConvertTo-SecureString
        } else {
            Read-Host 'Upload key password' -AsSecureString
        }
        $env:SQUAD_BREAKOUT_UPLOAD_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
    }

    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    $signedBundle = Join-Path $OutputDirectory 'SquadBreakout-release.aab'
    $signedApk = Join-Path $OutputDirectory 'SquadBreakout-release.apk'
    $certificate = Join-Path $OutputDirectory 'SquadBreakout-upload-certificate.pem'
    if ($bundle -eq [IO.Path]::GetFullPath($signedBundle) -or ($apk -and $apk -eq [IO.Path]::GetFullPath($signedApk))) {
        throw 'Provide unsigned inputs at paths different from the signed output paths.'
    }
    & $jarSigner '-J-Duser.language=en' -keystore $key -storetype PKCS12 '-storepass:env' SQUAD_BREAKOUT_UPLOAD_PASSWORD -signedjar $signedBundle $bundle $alias
    if ($LASTEXITCODE -ne 0) { throw 'Bundle signing failed.' }
    $verification = & $jarSigner '-J-Duser.language=en' -verify $signedBundle
    if ($LASTEXITCODE -ne 0 -or ($verification -join "`n") -notmatch 'jar verified\.') { throw 'Bundle signature verification failed.' }
    Write-Output "Verified bundle: $signedBundle"

    if ($apk) {
        & $signer sign --ks $key --ks-key-alias $alias --ks-pass 'env:SQUAD_BREAKOUT_UPLOAD_PASSWORD' --out $signedApk $apk
        if ($LASTEXITCODE -ne 0) { throw 'APK signing failed.' }
        & $signer verify --print-certs $signedApk
        if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
        Write-Output "Verified APK: $signedApk"
    }

    & $keyTool '-J-Duser.language=en' -exportcert -rfc -keystore $key '-storepass:env' SQUAD_BREAKOUT_UPLOAD_PASSWORD -alias $alias -file $certificate
    if ($LASTEXITCODE -ne 0) { throw 'Public upload certificate export failed.' }
} finally {
    Remove-Item Env:SQUAD_BREAKOUT_UPLOAD_PASSWORD -ErrorAction SilentlyContinue
    if ($secret) { $secret.Dispose() }
}
