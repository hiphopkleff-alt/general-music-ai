# GENERAL MUSIC AI — Android app

The Android wrapper uses Capacitor and is built in GitHub Actions, so the HP G62 is not needed for Android compilation.

## Build

1. Open the repository's Actions tab.
2. Select **Build GENERAL MUSIC AI Android APK**.
3. Choose **Run workflow** on the `android-standalone-app` branch.
4. When the run completes, open its summary and download the `general-music-ai-android-debug` artifact.
5. Extract the ZIP and install `app-debug.apk` on the Android phone. Android may ask you to allow installation from that source.

## Current architecture

The APK is a native Android application shell that opens the existing secure GENERAL MUSIC AI service at https://general-music-ai.onrender.com. It therefore requires an internet connection for the hosted application and its server-side features. This first build does not claim offline music generation or native DSP mastering.

Mureka generation and stem separation remain disabled in the server until credits and explicit authorization are available. Local recording, beat-making and mastering tools must be implemented and tested in the app before they can be described as ready.

## Android compatibility

Capacitor 7 supports Android 6.0/API 23 and later at the framework level, so Android 9 is within its baseline. Device-specific testing is still required.
