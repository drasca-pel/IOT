# INCOG IoT — ESP32 control platform

INCOG is a local-first ESP32 controller with a responsive web/PWA dashboard, a Windows desktop wrapper, and selectable TFT/OLED firmware builds.

## What's included

- `app/` — mobile-responsive dashboard and installable PWA.
- `firmware/` — PlatformIO firmware for the classic ESP32 DevKit.
- `desktop/` — Electron wrapper for Windows.
- `.github/workflows/pages.yml` — deploys the PWA to GitHub Pages.
- `.github/workflows/windows-build.yml` — builds a Windows installer; pushing a `v*` tag also creates a GitHub Release and attaches the `.exe`.

## Display selection

The same API and dashboard work with either display. Select the matching PlatformIO environment before building:

### ST7735 TFT (existing setup)

```powershell
pio run -e esp32dev_tft
pio run -e esp32dev_tft -t upload --upload-port COM4
```

Existing wiring: TFT VCC → 3.3V, GND → GND, SCK → GPIO18, MOSI/SDA → GPIO23, CS → GPIO13, DC/A0 → GPIO27, RST → GPIO26. The firmware uses `INITR_BLACKTAB` and rotation 3.

### SSD1306 I2C OLED (128×64, typical 0.96-inch module)

```powershell
pio run -e esp32dev_oled
pio run -e esp32dev_oled -t upload --upload-port COM4
```

Typical wiring on the classic ESP32 DevKit:

- OLED VCC → 3.3V (check your module's specification)
- OLED GND → GND
- OLED SDA → GPIO21
- OLED SCL → GPIO22

The firmware currently expects I²C address `0x3C`. Some modules use `0x3D`; change `OLED_ADDRESS` in `firmware/src/main.cpp` if required. The OLED build uses Adafruit SSD1306 and Adafruit GFX. Do not connect the TFT and OLED to the same display pins and expect both drivers to operate simultaneously; choose one firmware environment per connected display.

## Local ESP32 connection

1. Build and upload the selected firmware environment.
2. Join Wi-Fi `INCOG-SETUP` (prototype password: `incogsetup`).
3. In the app, open Device & connection.
4. Use `http://192.168.4.1` and the prototype API token `incog-local-01`, then select Connect.
5. The dashboard polls `/api/status` every 3 seconds while connected. Output cards show `ON` or `OFF` from the device response.

The ESP32 currently runs as its own Wi-Fi access point. The status endpoint reports its access-point name, IP address, connected client count, display build, and output states. `wifi_connected` and `internet_connected` are explicitly false in this build; this release does not yet join a home router or provide remote internet messaging.

## API

All API requests require the `X-INCOG-Token` header.

- `GET /api/status` — device, network/AP, display and output status.
- `POST /api/output` — JSON `{ "channel": 1, "on": true }`.
- `POST /api/display` — JSON `{ "text": "Hello from INCOG" }`.

## Android installation

Deploy the `app/` directory to GitHub Pages using the included workflow. After the HTTPS site is published, open it in Chrome on Android and use the browser menu → Install app / Add to Home screen. The service worker caches the app shell for offline reopening.

Important: PWA installation and offline caching do not guarantee that every Android browser permits an HTTPS-hosted page to make HTTP requests to a local ESP32 access point. Test this on the target phone. If blocked, a native Android network bridge is the next step.

## Windows installer and GitHub Releases

Locally, with Node.js installed:

```powershell
npm install
npm start
npm run dist
```

The installer is created under `release/`. To publish automatically from GitHub, push the repository and create a version tag, for example:

```powershell
git tag v1.1.0
git push origin v1.1.0
```

The Windows workflow builds the `.exe` and attaches it to a GitHub Release. The workflow also stores an Actions artifact for manual runs.

## Remote internet messaging — next development phase

This release is deliberately local-only. For remote use (for example, a phone in Abuja communicating with an ESP32 at home), the next phase needs:

1. ESP32 station-mode Wi-Fi configuration to join the home's router while preserving a local setup/recovery path.
2. An MQTT broker or equivalent message relay reachable over the internet.
3. TLS certificate validation and per-device credentials; no shared hard-coded prototype token.
4. Phone-user authentication and device-to-account authorization.
5. Message topics/queues, delivery acknowledgements, reconnect logic and online/offline presence.

The phone and ESP32 would each make outbound connections to the broker. The home router does not need an inbound port opened, and the ESP32 does not need a public IP address. A broker/service must be selected and configured before remote messaging can actually work; this project does not claim that feature is already implemented.

## Safety and verification

GPIO25, GPIO32, GPIO33 and GPIO16 are logic-level outputs only. Use suitable low-voltage circuits and properly designed driver modules. Never connect household mains wiring or AC loads directly to ESP32 pins.

The source has been updated for the SSD1306 build, live status refresh, mobile PWA installation metadata and GitHub release automation. This environment has not compiled either PlatformIO environment, flashed hardware, tested Android browser networking, built the Electron installer, or deployed GitHub Pages. Verify each on the target hardware/account before treating it as tested.
