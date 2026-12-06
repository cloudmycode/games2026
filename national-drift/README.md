# national-drift

## Android release

Run `./tools/build-android.ps1 -Release` in PowerShell to export the game and build the signed AAB and APK in `output/android-release`. The Play build uses `com.nationaldrift.game`, targets Android 16 (API 36), and includes `arm64-v8a` and `x86_64`. Its minimum version is Android 7.0 (API 24) for Play automatic protection. Supply a higher `-VersionCode` for each subsequent Play upload.

Set `ORG_GRADLE_PROJECT_RELEASE_STORE_FILE`, `ORG_GRADLE_PROJECT_RELEASE_STORE_PASSWORD`, `ORG_GRADLE_PROJECT_RELEASE_KEY_ALIAS`, and `ORG_GRADLE_PROJECT_RELEASE_KEY_PASSWORD` in the build process using the existing upload key. Keep the keystore and passwords outside the repository.
