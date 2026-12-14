# Mobile PWA

The mobile experience is the responsive app in `../app`. Deploy the `app/` directory to GitHub Pages using `.github/workflows/pages.yml`. Open the HTTPS Pages URL on Android and use the browser's Install/Add to Home screen command. Visit once while online so the service worker caches the interface; after that the UI can reopen offline.

This is an installable web app, not a native APK. Browser security restrictions for HTTPS-to-local-HTTP requests can prevent direct ESP32 control. Confirm behaviour on the target Android phone before relying on hardware control. If blocked, the next engineering step is a small native Android network bridge; it does not change the shared React/HTML interface.
