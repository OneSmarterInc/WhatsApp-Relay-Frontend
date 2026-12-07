# Relay: web-first React Native frontend

**One active UI:** `mobile/` contains the shared React Native components.
`web/` is archived reference code; its old Vite commands are disabled.
Android source and APK build configuration remain available for later mobile work.

## Standard commands (frontend repository root)

```powershell
npm.cmd run setup
npm.cmd start
```

`setup` installs the locked dependencies. `start`, `dev`, and `web` build the current
web UI, then serve it at **http://127.0.0.1:5174/** with `/api` forwarded to Django
on port 8000. Start the backend separately. Stop any existing preview with Ctrl+C first.
These commands use an export, not hot reload: after source changes stop and start again.

`build` exports web only. `preview` serves the existing export. `build:all` exports
Android and web. `android` and `build:apk` retain the native development/build path.

Both computers should use the same commit, install locked dependencies and rebuild.
Window width affects layout; local backend databases can contain different chat data.

---

# Use the same UI on every computer

The current app is `mobile/` (React Native + React Native Web). `web/` is the archived
Vite interface: do not run it when comparing the current Relay UI.

From the frontend repository root, stop any old preview server first:

```powershell
git pull --ff-only origin main
npm.cmd --prefix mobile ci
npm.cmd run build
npm.cmd run preview
```

Open **http://127.0.0.1:5174/ask**, then press **Ctrl+Shift+R**. Both computers must
use the same Git commit (`git rev-parse --short HEAD`). Builds are deliberately not
committed: pulling source does not rebuild an old `mobile/dist` directory.

For convenience, `npm.cmd run setup` installs the locked mobile dependencies and
`npm.cmd run web` builds and opens the preview server. The build must succeed before
preview starts. Run these from the repository root, not the archived `web/` folder.

Compare at the same browser zoom (Ctrl+0) and window width. Mobile and desktop share
components but intentionally use responsive navigation/history layouts. Each local
backend has its own database, so chats, history and cards can differ even with identical UI.
Do not copy `.env`, credentials, or private chat data merely to compare appearance.

---

# Relay frontend — React Native

The default frontend is now the Expo/React Native Android app in `mobile/`. The previous React/Vite application is preserved in `web/` as a reference and rollback option. The repository root still contains only `backend/` and `frontend/`.

## Run the native app

Start the existing backend and Ollama first. Then:

```powershell
cd "C:\Onesmarter\Wattsapp Relay\frontend\mobile"
npm.cmd ci
npm.cmd start
```

Use a compatible Expo Go SDK 58 installation, or an Expo development build. Press `a` with an Android emulator installed/running. This PC does not currently have Java/adb available on PATH, so emulator/device execution has not been verified here.

The debug Android emulator API defaults to `http://10.0.2.2:8000/api`. Django's local-development allowed hosts include the emulator alias. This does not expose the backend to the internet. On a physical Android device connected by USB with adb installed:

```powershell
adb reverse tcp:8000 tcp:8000
$env:EXPO_PUBLIC_API_URL="http://127.0.0.1:8000/api"
npm.cmd start
```

The device must also reach Metro (Expo's QR/server connection). Alternatively use a deployed HTTPS backend and set its URL. `EXPO_PUBLIC_API_URL` is a public server address, never a password or secret. Keep backend secrets only in `backend/.env`.

## Build an installable Android APK

Requires your Expo/EAS account and a deployed HTTPS Django backend (with its domain in DJANGO_ALLOWED_HOSTS). From `frontend/mobile`:

```powershell
$env:EXPO_PUBLIC_API_URL="https://YOUR-BACKEND-DOMAIN/api"
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest build:configure
npx.cmd eas-cli@latest build --platform android --profile preview
```

Replace the domain before running. Configure the same public variable in the EAS preview environment if using remote environment variables. `eas.json` selects APK for preview and AAB for production. EAS will guide project linking and signing credentials. The app config intentionally rejects cloud builds without an HTTPS API URL. No EAS project, account, or paid build has been created automatically. No signed APK has been generated yet.

For Google Play use the production profile after production security review. The model stays on the backend; it is not embedded in the APK. QR/live WhatsApp sync is not included.

## Local browser preview of the native components

```powershell
cd "C:\Onesmarter\Wattsapp Relay\frontend"
npm.cmd run build
npm.cmd run preview
```

Open http://127.0.0.1:5174/. This is React Native Web rendering the same components, not an Android emulator. The loopback preview server proxies API requests to Django on port 8000. Browser authentication uses the Django session cookie. Android tokens are persisted in Expo SecureStore.

## Verification

- PASS: strict TypeScript, ESLint, Expo Doctor (20/20), Android Hermes bundle and web bundle export.
- PASS: 56 backend tests including native signup/login, hashed-token storage, expiry, inactive-user denial, owner isolation, logout revocation, and unchanged web CSRF checks.
- Native auth: Knox tokens expire after seven days, maximum five active devices, re-login required after expiry; logout revokes the current token. No password is stored on the client.
- NOT VERIFIED: physical Android file picker, keyboard/back behavior, SecureStore on a device, signed APK installation, release networking and production deployment.
- Dependency audit reports three moderate findings along the Expo fingerprint/minimatch build-tool chain. No high/critical findings were reported in that audit. An automatic SDK downgrade was not applied; review upstream updates before release.

Supported flows: signup/login/logout, TXT selection and preview, new/existing-chat import with deduplication, Discover metrics/topics, topic sources and pagination, Explore text search/chat scope/pagination/delete confirmation, Ask semantic indexing and English answers with original sources. Screens include retry/error/loading states and four bottom tabs.

Browser verification (2026-11-23): the React Native Web preview successfully created a synthetic account, selected a TXT export, showed four original preview messages, confirmed import, searched for designs, generated an English local-model answer with Rahul's original Friday message, and completed logout/login. Phone-width layout checked at 390px. Screenshot: `backend/.local/relay-native-ask.jpg`. This verifies the shared UI and API flow, not Android hardware APIs or an installed APK.
