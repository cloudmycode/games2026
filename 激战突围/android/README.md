# Squad Breakout Android

Android application ID `com.powerboth.squadbreakout`. The Android app packages the Cocos game locally and uses the Google Mobile Ads SDK for native ads. Debug builds use Google's sample app and ad unit IDs. The release build uses the Squad Breakout AdMob app and its three ad units.

## Build

Run `pwsh -File tools/build-android.ps1` from the project root. Pass `-CreatorPath` if Cocos Creator 3.8.8 is installed outside the shared `Tools` directory. The script stages the project in an ASCII path for Android Gradle Plugin on Windows. Use `-StageRoot` to select an existing ASCII directory, or `-WebBuild` to package an already prepared Cocos web build with the Android bridge. It writes `SquadBreakout-test.apk` and `SquadBreakout-release-unsigned.aab` under `build/android`.

## Placement

- The adaptive banner occupies a separate native area below the lobby. It is hidden while playing, during settlement, and while a game modal is visible.
- An interstitial may appear before settlement after three finished rounds. Full-screen ads have a two-minute cooldown before the next interstitial. The game continues directly when the cached interstitial is unavailable.
- Reward offers describe the in-game reward and let the player decline. AdMob's earned-reward callback is required before granting anything. Reviving uses a rewarded offer. Victory and defeat each expose the Android Sharesheet by tapping Share.
- The release build checks UMP before requesting ads. It exposes Ad privacy choices in game settings when UMP requires it.

## Store release

Run `pwsh -File tools/sign-android.ps1` from the project root to sign a new release bundle with the existing upload key. The local key is stored under `%USERPROFILE%\.android\keystores\squad-breakout`, with its password encrypted using Windows DPAPI for this Windows user. Keep a secure backup of the upload key and its password before moving to another computer. The script can prompt for the password when only the key is available on the new computer.

After listing the application, link the listing in AdMob under the same application ID and complete the readiness review. Set up any regional consent messages for this AdMob app in Privacy & messaging.
