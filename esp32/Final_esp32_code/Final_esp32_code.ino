#include <WiFi.h>
#include <WiFiClient.h>
#include <WiFiManager.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include "esp_task_wdt.h"

// ================= BACKEND CONFIG =================
const char* BACKEND_BASE_URL = "http://10.214.220.148:5001";
const unsigned long TELEMETRY_INTERVAL = 15000;
const unsigned long COMMAND_POLL_INTERVAL = 120000;

// ================= GLOBALS =================
Preferences prefs;
String deviceToken;
String claimToken;

unsigned long lastTelemetry = 0;
unsigned long lastCommandPoll = 0;

// ================= PINS =================
#define SENSOR_PIN 33
#define RELAY_PIN 4

// ================= CALIBRATION =================
const int AIR_VALUE = 1600;
const int WATER_VALUE = 200;

// ================= SYSTEM STATE =================
bool autoMode = true;
bool motorOn = false;
unsigned long lastMoistureUpdate = 0;
const unsigned long moistureCheckInterval = 2000;

// ================= HELPERS =================
int getMoisturePercent(int &raw) {
  raw = analogRead(SENSOR_PIN);
  int moisture = map(raw, AIR_VALUE, WATER_VALUE, 0, 100);
  return constrain(moisture, 0, 100);
}

void setMotorState(bool on) {
  motorOn = on;
  digitalWrite(RELAY_PIN, motorOn ? HIGH : LOW);
}

// ================= TOKEN STORAGE =================
void loadDeviceToken() {
  prefs.begin("smartpot", true);
  deviceToken = prefs.getString("device_token", "");
  prefs.end();

  if (deviceToken.length() > 0)
    Serial.println("[NVS] Device token found");
  else
    Serial.println("[NVS] No device token");
}

void saveDeviceToken(const String& token) {
  prefs.begin("smartpot", false);
  prefs.putString("device_token", token);
  prefs.end();
  deviceToken = token;
  Serial.println("[NVS] Device token saved");
}

// ================= ONBOARDING =================
bool startCaptivePortal() {
  WiFiManager wm;
  WiFiManagerParameter tokenField("claim", "Device Claim Token", "", 256);
  wm.addParameter(&tokenField);

  Serial.println("[WIFI] FORCING captive portal: SmartPot_Setup");

  // Disable Task Watchdog for blocking provisioning
  esp_task_wdt_deinit();

  wm.setConfigPortalBlocking(true);
  wm.startConfigPortal("SmartPot_Setup");

  // Re-enable watchdog (ESP-IDF v5 compatible)
  esp_task_wdt_config_t wdt_config = {
    .timeout_ms = 5000,
    .idle_core_mask = 0,
    .trigger_panic = true
  };
  esp_task_wdt_init(&wdt_config);
  esp_task_wdt_add(NULL);

  claimToken = tokenField.getValue();
  claimToken.trim();

  if (claimToken.length() == 0) {
    Serial.println("[WIFI] Claim token missing");
    return false;
  }

  Serial.println("[WIFI] Claim token received");
  return true;
}

bool registerDevice() {
  HTTPClient http;
  WiFiClient client;

  String url = String(BACKEND_BASE_URL) + "/api/devices/register";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> payload;
  payload["esp_id"] = WiFi.macAddress();
  payload["claim_token"] = claimToken;

  String body;
  serializeJson(payload, body);

  Serial.println("[HTTP] Registering device");
  int code = http.POST(body);

  if (code == 200 || code == 201) {
    StaticJsonDocument<256> res;
    deserializeJson(res, http.getString());
    saveDeviceToken(res["device_token"].as<String>());
    http.end();
    return true;
  }

  Serial.println("[HTTP] Registration failed");
  http.end();
  return false;
}

bool ensureRegistered() {
  loadDeviceToken();
  if (!deviceToken.isEmpty()) return true;

  if (!startCaptivePortal()) return false;
  return registerDevice();
}

// ================= TELEMETRY =================
void sendTelemetry(int moisture) {
  if (deviceToken.isEmpty()) return;

  HTTPClient http;
  WiFiClient client;

  String url = String(BACKEND_BASE_URL) + "/api/data/update";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-token", deviceToken);

  StaticJsonDocument<256> payload;
  payload["esp_id"] = WiFi.macAddress();
  payload["soil_moisture"] = moisture;
  payload["temperature"] = 0;
  payload["humidity"] = 0;

  String body;
  serializeJson(payload, body);
  http.POST(body);
  http.end();
}

// ================= COMMAND POLLING =================
void pollCommands() {
  if (deviceToken.isEmpty()) return;

  HTTPClient http;
  WiFiClient client;

  String url = String(BACKEND_BASE_URL) +
               "/api/devices/" + WiFi.macAddress() + "/action";

  http.begin(client, url);
  http.addHeader("x-device-token", deviceToken);

  int code = http.GET();
  if (code == 200) {
    StaticJsonDocument<128> doc;
    deserializeJson(doc, http.getString());
    String cmd = doc["command"].as<String>();

    if (cmd == "WATER_ON") setMotorState(true);
    if (cmd == "WATER_OFF") setMotorState(false);
  }
  http.end();
}

// ================= SETUP =================
void setup() {
  Serial.begin(115200);
  delay(2000);

  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH); // motor OFF

  // Clear saved WiFi creds once (safe for onboarding)
  WiFi.disconnect(true, true);
  delay(1000);

  WiFi.mode(WIFI_STA);

  if (!ensureRegistered()) {
    Serial.println("[FATAL] Device not registered. Halting.");
    while (true) delay(1000);
  }

  Serial.println("[MODE] Normal operation");
}

// ================= LOOP =================
void loop() {
  unsigned long now = millis();

  if (now - lastMoistureUpdate >= moistureCheckInterval) {
    lastMoistureUpdate = now;

    int raw;
    int moisture = getMoisturePercent(raw);
    Serial.printf("Moisture: %d%%\n", moisture);

    if (autoMode) {
      if (moisture < 30 && !motorOn) setMotorState(true);
      if (moisture >= 80 && motorOn) setMotorState(false);
    }

    if (now - lastTelemetry >= TELEMETRY_INTERVAL) {
      lastTelemetry = now;
      sendTelemetry(moisture);
    }
  }

  if (now - lastCommandPoll >= COMMAND_POLL_INTERVAL) {
    lastCommandPoll = now;
    pollCommands();
  }
}
