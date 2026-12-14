# INCOG IoT — local-first ESP32 controller

This project contains a standalone HTML dashboard, a PlatformIO firmware project for the classic ESP32 DevKit + ST7735 TFT, and an Electron Windows desktop wrapper.

## Quick HTML test (no server, no internet)
Open `app/index.html` directly in a browser. It starts in **Simulation** mode. Test the four controls and Display Studio without hardware.

## Real ESP32 connection
1. Build and flash `firmware/` using PlatformIO.
2. Connect your laptop to Wi-Fi `INCOG-SETUP` (password `incogsetup`).
3. In the dashboard, open Device & connection. Use `http://192.168.4.1` and token `incog-local-01`, then Connect.
4. For a direct HTML file test, browser security may block the local request. Use the Electron desktop app for the more reliable desktop path.

## Windows desktop build
Requires Node.js and internet once to obtain the Electron packages:
- `npm install`
- `npm start` for development
- `npm run dist` to create the Windows installer in `release/`

A GitHub Actions Windows workflow can be added to build the installer remotely; this source archive does not itself contain a signed executable.

## Android
`app/` is a PWA-ready responsive web app with a service worker. Serve it from HTTPS (e.g. GitHub Pages) once, install it, then its interface can reopen offline after caching. **Important:** Android browser restrictions may block HTTPS-to-local-HTTP ESP32 requests. The PWA offline shell does not remove that restriction. A native Android bridge would be required if the chosen browser/device blocks it.

## Firmware hardware map
- TFT ST7735: VCC 3.3V, GND, SCK 18, MOSI 23, CS 13, DC 27, RST 26, rotation 3, `INITR_BLACKTAB`.
- Outputs: GPIO25, GPIO32, GPIO33, GPIO16, active HIGH.
- AP: `INCOG-SETUP`, password `incogsetup`, IP `192.168.4.1`.
- API token: `incog-local-01`.

**Safety:** GPIOs are low-voltage logic signals only. Never connect household mains or AC bulbs directly to ESP32 pins. Use only suitable low-voltage circuits and properly rated, isolated driver modules designed by a qualified person.

## API
- `GET /api/status` — device state
- `POST /api/output` — JSON `{ "channel": 1, "on": true }`
- `POST /api/display` — JSON `{ "text": "Hello" }`
- Header: `X-INCOG-Token: incog-local-01`

## Verification status
Source files and archive structure are generated. The firmware has not been compiled or flashed on physical hardware here; Electron dependencies have not been installed and the Windows installer has not been built. Test with your actual ESP32 and display before treating hardware operation as verified.
