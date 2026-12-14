#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include <SPI.h>
#include <Wire.h>
#include <Adafruit_GFX.h>

// INCOG IoT firmware for classic ESP32 DevKit.
// Select the display using the PlatformIO environment:
//   esp32dev_tft  -> ST7735 SPI TFT
//   esp32dev_oled -> SSD1306 I2C OLED (128x64, default address 0x3C)
// GPIO outputs are logic-level only. Never connect household mains.

#if defined(INCOG_OLED)
  #include <Adafruit_SSD1306.h>
  static constexpr int OLED_WIDTH = 128;
  static constexpr int OLED_HEIGHT = 64;
  static constexpr uint8_t OLED_ADDRESS = 0x3C;
  Adafruit_SSD1306 display(OLED_WIDTH, OLED_HEIGHT, &Wire, -1);
#else
  #include <Adafruit_ST7735.h>
  static const int TFT_CS = 13, TFT_DC = 27, TFT_RST = 26;
  Adafruit_ST7735 display(TFT_CS, TFT_DC, TFT_RST);
#endif

static const char* AP_SSID = "INCOG-SETUP";
static const char* AP_PASSWORD = "incogsetup"; // Change before sharing the device.
static const char* API_TOKEN = "incog-local-01"; // Prototype token; replace for deployment.
static const uint8_t OUTPUT_PINS[4] = {25, 32, 33, 16};
static bool outputState[4] = {false, false, false, false};

WebServer server(80);

void sendCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, X-INCOG-Token");
  server.sendHeader("Access-Control-Allow-Private-Network", "true");
  server.sendHeader("Cache-Control", "no-store");
}

bool authorized() {
  if (server.header("X-INCOG-Token") != String(API_TOKEN)) {
    sendCors();
    server.send(401, "application/json", "{\"ok\":false,\"error\":\"unauthorized\"}");
    return false;
  }
  return true;
}

void sendJson(int code, const String& body) {
  sendCors();
  server.send(code, "application/json", body);
}

void drawMessage(const String& message) {
#if defined(INCOG_OLED)
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println(F("INCOG NODE"));
  display.drawLine(0, 10, 127, 10, SSD1306_WHITE);
  display.setCursor(0, 16);
  display.setTextWrap(true);
  display.println(message.substring(0, 160));
  display.display();
#else
  display.fillScreen(ST77XX_BLACK);
  display.setTextColor(ST77XX_CYAN);
  display.setTextSize(1);
  display.setCursor(4, 5);
  display.println("INCOG NODE");
  display.drawFastHLine(4, 17, 150, 0x7BEF);
  display.setTextColor(ST77XX_WHITE);
  display.setCursor(4, 28);
  display.setTextWrap(true);
  display.println(message.substring(0, 160));
  display.setTextColor(ST77XX_GREEN);
  display.setCursor(4, 116);
  display.print("LOCAL CONTROL");
#endif
}

void handleStatus() {
  if (!authorized()) return;
  JsonDocument doc;
  doc["ok"] = true;
  doc["device"] = "INCOG-ESP32";
  doc["firmware"] = "1.1.0";
  doc["network_mode"] = "access_point";
  doc["ap_ssid"] = AP_SSID;
  doc["ip"] = WiFi.softAPIP().toString();
  doc["wifi_connected"] = false; // STA/internet mode is a future, separately configured feature.
  doc["internet_connected"] = false;
  doc["connected_clients"] = WiFi.softAPgetStationNum();
#if defined(INCOG_OLED)
  doc["display"] = "SSD1306";
#else
  doc["display"] = "ST7735";
#endif
  JsonArray arr = doc["outputs"].to<JsonArray>();
  for (int i = 0; i < 4; i++) {
    JsonObject item = arr.add<JsonObject>();
    item["channel"] = i + 1;
    item["gpio"] = OUTPUT_PINS[i];
    item["on"] = outputState[i];
  }
  String out;
  serializeJson(doc, out);
  sendJson(200, out);
}

void handleOutput() {
  if (!authorized()) return;
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, server.arg("plain"));
  if (err || !doc["channel"].is<int>() || !doc["on"].is<bool>()) {
    sendJson(400, "{\"ok\":false,\"error\":\"expected channel and on\"}");
    return;
  }
  int channel = doc["channel"].as<int>();
  if (channel < 1 || channel > 4) {
    sendJson(400, "{\"ok\":false,\"error\":\"channel must be 1..4\"}");
    return;
  }
  bool state = doc["on"].as<bool>();
  int index = channel - 1;
  outputState[index] = state;
  digitalWrite(OUTPUT_PINS[index], state ? HIGH : LOW);
  JsonDocument reply;
  reply["ok"] = true;
  reply["channel"] = channel;
  reply["on"] = state;
  String out;
  serializeJson(reply, out);
  sendJson(200, out);
}

void handleDisplay() {
  if (!authorized()) return;
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, server.arg("plain"));
  if (err || !doc["text"].is<const char*>()) {
    sendJson(400, "{\"ok\":false,\"error\":\"expected text\"}");
    return;
  }
  String message = doc["text"].as<String>();
  if (message.length() > 160) message = message.substring(0, 160);
  drawMessage(message);
  sendJson(200, "{\"ok\":true,\"displayed\":true}");
}

void handleOptions() {
  sendCors();
  server.send(204);
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) {
    pinMode(OUTPUT_PINS[i], OUTPUT);
    digitalWrite(OUTPUT_PINS[i], LOW);
  }

#if defined(INCOG_OLED)
  Wire.begin(21, 22); // SDA=GPIO21, SCL=GPIO22 on the classic ESP32 DevKit.
  if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDRESS)) {
    Serial.println(F("SSD1306 initialization failed. Check power, SDA/SCL and address 0x3C."));
  } else {
    display.clearDisplay();
    drawMessage("INCOG READY\nConnect to INCOG-SETUP");
  }
#else
  display.initR(INITR_BLACKTAB);
  display.setRotation(3); // Landscape, logical 160 x 128.
  drawMessage("INCOG READY\nConnect to INCOG-SETUP");
#endif

  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASSWORD);
  Serial.print("INCOG AP IP: ");
  Serial.println(WiFi.softAPIP());

  const char* headers[] = {"X-INCOG-Token"};
  server.collectHeaders(headers, 1);
  server.on("/", HTTP_GET, []() {
    sendCors();
    server.send(200, "text/plain", "INCOG IoT firmware is running. Use the INCOG dashboard.");
  });
  server.on("/api/status", HTTP_GET, handleStatus);
  server.on("/api/output", HTTP_POST, handleOutput);
  server.on("/api/display", HTTP_POST, handleDisplay);
  server.onNotFound([]() {
    if (server.method() == HTTP_OPTIONS) handleOptions();
    else sendJson(404, "{\"ok\":false,\"error\":\"not found\"}");
  });
  server.begin();
  Serial.println("INCOG local API ready.");
}

void loop() {
  server.handleClient();
}
