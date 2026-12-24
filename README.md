# SoundSync GitHub Pages download site

## What's included
- `index.html`: one permanent, device-aware download page.
- `latest.json`: tells the page which release is current.
- `downloads/SoundSync-2.10.apk`: the uploaded Android APK release.

## Publish
1. Upload the contents of this folder into the root of your GitHub repository `soundsync-downloads`.
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
4. Wait for GitHub Pages to publish. The permanent page will be:
   https://joshuarapoza9-cmd.github.io/soundsync-downloads/

## Update to a newer release
1. Upload the new APK into `downloads/` using a versioned name, e.g. `SoundSync-2.11.apk`.
2. Edit `latest.json` and change `version`, `android.version`, and `android.url` to the new file.
3. Commit the changes. The same download page will automatically point to the newest APK.

## Platform support in this release
The uploaded APK is an Android app. The APK contains HTML/CSS/JavaScript assets, but the app's music-notification access, music-app controls, local library, lock-screen features and other core functions call the Android native bridge (`SoundSyncNative`). Those features are not a standalone iOS or desktop web app. No IPA or desktop installer was included, so the page correctly reports those platforms as not available rather than offering an incompatible download.
