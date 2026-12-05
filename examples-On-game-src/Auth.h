#pragma once

// XANOUAR KEYAUTH SQL client example (C++17).
// Dependencies: libcurl and nlohmann/json. This is a client-side integration sample,
// not an obfuscation or anti-tamper system. Replace the public placeholders below.
#include <curl/curl.h>
#include <nlohmann/json.hpp>

#include <string>
#include <string_view>

namespace xanouar::keyauth {

// Replace with your deployed HTTPS origin, without a trailing slash.
inline constexpr std::string_view kApiBaseUrl = "https://YOUR-VERCEL-DOMAIN";
// Copy the generated XKS_... identifier from the project's admin card.
// This identifier is PUBLIC and can be extracted from a client binary; it is not a secret.
inline constexpr std::string_view kProjectKey = "XKS_REPLACE_WITH_PROJECT_KEY";

struct HttpResult {
  long status = 0;
  std::string body;
  std::string error;
  bool ok() const { return error.empty() && status >= 200 && status < 300; }
};

struct VerificationResult {
  bool valid = false;
  std::string reason;
  std::string message;
  std::string expiry;
  std::string error;
};

struct ProjectStatus {
  bool available = false;
  bool enabled = false;
  std::string message;
  std::string latestVersion;
  std::string updateUrl;
  std::string error;
};

namespace detail {
inline size_t receiveBody(char* data, size_t size, size_t count, void* userData) {
  const size_t bytes = size * count;
  static_cast<std::string*>(userData)->append(data, bytes);
  return bytes;
}

inline HttpResult request(const std::string& url, const std::string* jsonBody = nullptr) {
  HttpResult result;
  const std::string base(kApiBaseUrl);
  if (base.rfind("https://", 0) != 0 || base.find("YOUR-VERCEL-DOMAIN") != std::string::npos) {
    result.error = "Configure kApiBaseUrl with your deployed HTTPS origin.";
    return result;
  }
  static const CURLcode curlInit = curl_global_init(CURL_GLOBAL_DEFAULT);
  if (curlInit != CURLE_OK) {
    result.error = "libcurl global initialization failed.";
    return result;
  }

  CURL* handle = curl_easy_init();
  if (!handle) {
    result.error = "Could not create a libcurl request.";
    return result;
  }
  curl_slist* headers = nullptr;
  if (jsonBody) headers = curl_slist_append(headers, "Content-Type: application/json");

  curl_easy_setopt(handle, CURLOPT_URL, url.c_str());
  curl_easy_setopt(handle, CURLOPT_WRITEFUNCTION, receiveBody);
  curl_easy_setopt(handle, CURLOPT_WRITEDATA, &result.body);
  curl_easy_setopt(handle, CURLOPT_CONNECTTIMEOUT_MS, 5000L);
  curl_easy_setopt(handle, CURLOPT_TIMEOUT_MS, 10000L);
  curl_easy_setopt(handle, CURLOPT_FOLLOWLOCATION, 0L);
  curl_easy_setopt(handle, CURLOPT_SSL_VERIFYPEER, 1L);
  curl_easy_setopt(handle, CURLOPT_SSL_VERIFYHOST, 2L);
  if (jsonBody) {
    curl_easy_setopt(handle, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(handle, CURLOPT_POST, 1L);
    curl_easy_setopt(handle, CURLOPT_POSTFIELDS, jsonBody->c_str());
    curl_easy_setopt(handle, CURLOPT_POSTFIELDSIZE, static_cast<long>(jsonBody->size()));
  }

  const CURLcode code = curl_easy_perform(handle);
  if (code != CURLE_OK) result.error = curl_easy_strerror(code);
  curl_easy_getinfo(handle, CURLINFO_RESPONSE_CODE, &result.status);
  curl_slist_free_all(headers);
  curl_easy_cleanup(handle);
  return result;
}

inline nlohmann::json parseJson(const HttpResult& response) {
  if (response.body.empty()) return nlohmann::json::object();
  try { return nlohmann::json::parse(response.body); }
  catch (...) { return nlohmann::json::object(); }
}
}  // namespace detail

// Call before activating gated features. Provide an application-specific stable HWID.
inline VerificationResult VerifyLicense(std::string_view licenseKey, std::string_view hwid) {
  VerificationResult result;
  if (licenseKey.empty() || hwid.empty()) {
    result.reason = "MISSING_KEY_OR_HWID";
    result.message = "A license key and device identifier are required.";
    return result;
  }
  const nlohmann::json payload = {
      {"projectKey", kProjectKey},
      {"key", std::string(licenseKey)},
      {"hwid", std::string(hwid)},
  };
  const std::string body = payload.dump();
  const std::string url = std::string(kApiBaseUrl) + "/api/YourAuth";
  const HttpResult response = detail::request(url, &body);
  if (!response.error.empty()) {
    result.error = response.error;
    return result;
  }
  const nlohmann::json data = detail::parseJson(response);
  result.valid = data.value("valid", false);
  result.reason = data.value("reason", std::string("SERVER_ERROR"));
  result.message = data.value("message", std::string{});
  if (data.contains("expiry") && data["expiry"].is_string()) result.expiry = data["expiry"].get<std::string>();
  if (!response.ok() && result.message.empty()) result.message = "License verification failed.";
  return result;
}

// Returns only server-managed status/announcement/version/update metadata.
// It deliberately does not download, install, or execute an update.
inline ProjectStatus GetProjectStatus() {
  ProjectStatus status;
  if (kProjectKey == "XKS_REPLACE_WITH_PROJECT_KEY") {
    status.error = "Configure kProjectKey with the public project identifier.";
    return status;
  }
  const std::string url = std::string(kApiBaseUrl) + "/api/project/status?projectKey=" + std::string(kProjectKey);
  const HttpResult response = detail::request(url);
  if (!response.error.empty()) {
    status.error = response.error;
    return status;
  }
  const nlohmann::json data = detail::parseJson(response);
  if (!response.ok() || !data.value("ok", false) || !data.contains("project")) {
    status.error = data.value("error", std::string("Project status request failed."));
    return status;
  }
  const auto& project = data["project"];
  status.available = true;
  status.enabled = project.value("enabled", false);
  status.message = project.value("message", std::string{});
  status.latestVersion = project.value("latestVersion", std::string{});
  status.updateUrl = project.value("updateUrl", std::string{});
  return status;
}

}  // namespace xanouar::keyauth
