# SoundSync Windows 2.10

This package builds a Windows desktop installer that bundles the SoundSync PWA interface locally.
It does **not** load the Base44 website as its main screen.

## Build using GitHub Actions
1. Upload/replace the project files in your `Soundsync-downloads` repository on the `main` branch.
2. Keep the `.github/workflows/windows-desktop.yml` file in that exact folder.
3. Open the repository's **Actions** tab.
4. Select **Build SoundSync Windows Installer** and choose **Run workflow**.
5. When it finishes green, open **Releases** and download `SoundSync-Setup.exe`.

## Local build on Windows
Install Node.js 22, extract this project, open a terminal in the project folder, then run:
```powershell
npm install
npm run dist:win
```
The installer will be in `release/`.

## Notes
- The app uses the bundled PWA files (`index.html`, `app.js`, `styles.css`, `pwa.js`, and assets).
- Some functions still rely on internet services (for example lyrics and artwork lookup).
- This desktop bundle does not recreate Android-only operating-system integrations from the APK.
