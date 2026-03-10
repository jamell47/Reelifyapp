Mobile & device testing notes

When running the app on a physical device (Capacitor Android/iOS), the webview runs from `http://localhost` which cannot reach your local development server by default. To test from a real device:

- Set `VITE_API_BASE` in `frontend/.env` (or copy from `.env.example`) to your dev machine's LAN IP, e.g. `http://192.168.43.139:3002`.
- Alternatively, open **Network settings** from the Register screen in the app and enter the API base (this persists in localStorage).

The app also shows the effective API base on the Register page to help debugging.

Troubleshooting tips:

- If your phone is on the same Wi‑Fi but the app still cannot reach the API, try using **ADB reverse** (Android with USB debugging):

  1. Connect your Android device via USB and enable USB debugging.
  2. Run on your dev machine: `adb reverse tcp:3002 tcp:3002`.
  3. In the app, set API base to `http://localhost:3002` and tap **Check API**.

- If you’re using a native Android build, Android may block cleartext (HTTP) traffic by default depending on API level and network security configuration. To allow cleartext for your dev server you can:

  - Add `android:usesCleartextTraffic="true"` in `android/app/src/main/AndroidManifest.xml` (development only), or
  - Add a `network_security_config.xml` that allows your dev host, and reference it from the manifest.

If you'd like, I can add a short script to automate the `adb reverse` step and a small diagnostics screen to the app.