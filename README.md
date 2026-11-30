# Tier List Maker — Android project

This is an Android Studio/AndroidIDE project wrapping the supplied Tier List Maker web app in a full-screen Android WebView.

## Build on an Android phone
1. Install AndroidIDE from its official project/release page: https://github.com/AndroidIDEOfficial/AndroidIDE
2. Download and extract this ZIP on your phone.
3. In AndroidIDE, open/import the extracted `TierListMaker-Android` folder as an existing Gradle project.
4. Allow Gradle sync. The project uses Android Gradle Plugin 8.6.1, Gradle 8.7-compatible configuration, JDK 17, compile SDK 35.
5. If AndroidIDE asks to install SDK 35 / build tools, install them in its SDK manager.
6. Choose the `app` run/build variant and build an APK (usually Build > Assemble Project or the Build APK action).
7. The debug APK is normally under `app/build/outputs/apk/debug/app-debug.apk`. Install it and allow installation from that file manager when Android asks.

## App features
- Local offline HTML app in `app/src/main/assets/index.html`
- Image picker integration via Android document picker
- WebView local storage for saved boards
- Drag/drop tier placement and blue/red rank arrows
- PNG export uses the browser canvas download mechanism; behavior can vary by Android WebView version.

## Notes
- No image/media permissions are declared: Android's system photo picker/document picker grants access only to images the user selects.
- This is a debug-build project. A release APK should be signed with your own keystore before distribution.
