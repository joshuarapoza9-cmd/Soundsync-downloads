# SoundSync PWA 2.10

This is a browser-installable version of SoundSync adapted from the supplied SoundSync 2.10 APK assets. It is a Progressive Web App (PWA), not an IPA.

## Publish it over HTTPS

A PWA must be served from HTTPS (or localhost) to install and use its service worker. You can publish this folder with Cloudflare Pages Direct Upload, GitHub Pages, or another static HTTPS host. No build command or server runtime is required. Upload the contents of this folder, keeping `index.html`, `app.js`, `pwa.js`, `styles.css`, `manifest.webmanifest`, `sw.js`, and the `icons/` folder together.

## Install on iPhone

1. Open the published HTTPS address in **Safari** on the iPhone.
2. Tap **Share**.
3. Choose **Add to Home Screen**.
4. Keep **Open as Web App** enabled if shown, then tap **Add**.
5. Launch SoundSync from the new Home Screen icon.

## Using the browser version

- Open **Library → Add local files** and choose one or more audio files.
- Choose a track to play it inside SoundSync.
- SoundSync looks up timed lyrics through LRCLIB and attempts to find cover art through the iTunes Search API.
- The lyrics follow the audio playback position; text size, alignment, glow, timing offset, themes, and appearance settings are saved in local storage.
- Supported browsers may show the current track on the lock screen through the Media Session API.

## Important iOS limitations

Safari does not let a website read the current song or control playback inside other apps such as Spotify, SoundCloud, or Apple Music. Those services can be opened from Library, but their external playback cannot be automatically mirrored into SoundSync. Use local audio files played inside SoundSync for synchronized lyrics. iOS web apps also cannot provide Android notification access, a system-wide equalizer, Discord Rich Presence, custom lock-screen overlays, or reliable background beat detection.

The original APK's Android-only functions are intentionally disabled in this browser build rather than pretending they work.
