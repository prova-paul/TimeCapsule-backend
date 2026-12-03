# Android and iOS: build and distribution

The phone apps are **not hosted on Render**. They are built on a Mac from the same Flutter code (`frontend/`) and handed to users as files or through the stores. Once installed they talk to the hosted API (`frontend/config/prod.json` → `https://<service>.onrender.com/api`), the same API, Supabase database and storage bucket as the web app, so one account works everywhere (ADR-0015, ADR-0016).

| Target | Config file | API |
|---|---|---|
| Web (Render) | built inside the `Dockerfile` with `API_BASE_URL=/api` | same origin |
| Android / iOS, hosted | `config/prod.json` | `https://<service>.onrender.com/api` |
| Local development | `config/web.json`, `android-emulator.json`, `ios-simulator.json`, `device.json` | `http://…:3000` (no `/api`) |

If Render gives the service another address than `timecapsule-zctu.onrender.com`, change `config/prod.json` before building. Release builds only talk HTTPS.

## Version number

`frontend/pubspec.yaml` → `version: 0.1.0+1` = name `0.1.0`, build `1`. Raise the build number for every store upload (both stores refuse a number they have seen).

## Android

App ID `app.timecapsule.time_capsule` (permanent once on the Play Store).

**Installable APK** (side-load, share the file):

```bash
cd frontend && flutter build apk --release --dart-define-from-file=config/prod.json
```
→ `build/app/outputs/flutter-apk/app-release.apk`. Without an upload key it is signed with the debug key: fine to install, not for the Play Store.

**Upload key** (once; keep the file and passwords forever, a lost key means a new app listing):

```bash
keytool -genkey -v -keystore ~/timecapsule-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```
Then create `frontend/android/key.properties` (git-ignored, never committed):
```
storePassword=<the store password>
keyPassword=<the key password>
keyAlias=upload
storeFile=/Users/<you>/timecapsule-upload.jks
```
`android/app/build.gradle.kts` uses it automatically when the file exists.

**Play Store bundle (AAB):**

```bash
cd frontend && flutter build appbundle --release --dart-define-from-file=config/prod.json
```
→ `build/app/outputs/bundle/release/app-release.aab`. In Play Console (one-time $25 developer account): create the app → **Internal testing** → upload the AAB → add testers → later promote to production. Play Console needs a privacy policy URL, the data-safety form (email, name, photos, messages are collected) and screenshots.

## iOS

Bundle ID `app.timecapsule.timeCapsule` (permanent once on the App Store). Needs a Mac with Xcode (16.4 here; plugins come through Swift Package Manager, no CocoaPods).

**Simulator** (no Apple account): `flutter build ios --simulator --dart-define-from-file=config/prod.json`. Keep it signed (the default); an unsigned build cannot use the Keychain.

**Real iPhones and the App Store** need the **Apple Developer Program** ($99/year):
1. Open `frontend/ios/Runner.xcworkspace` in Xcode → Runner → **Signing & Capabilities** → tick **Automatically manage signing** → pick your **Team**.
2. In App Store Connect create the app with bundle ID `app.timecapsule.timeCapsule`.
3. Build the signed archive and IPA:
   ```bash
   cd frontend && flutter build ipa --release --dart-define-from-file=config/prod.json
   ```
   → `build/ios/ipa/*.ipa`.
4. Upload with the **Transporter** app (or Xcode → Organizer → Distribute). It appears in **TestFlight** for testers; submit for review from App Store Connect. App Store Connect also asks for a privacy policy URL, privacy "nutrition" labels and screenshots.

Without a team, `flutter build ipa --no-codesign` only proves the release build compiles (it makes an unsigned `.xcarchive`, no IPA).

## Not included yet

App Links / Universal Links (email links open the web app; needs an own domain), push notifications (notifications stay in-app, PRD §6.3), and CI jobs that build the phone apps.
