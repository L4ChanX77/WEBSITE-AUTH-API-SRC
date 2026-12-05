#pragma once
#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <string>
#include <thread>
#include <ctime>

#include "x77-auth.h"
#include "obfuscate.h"
#include "external/curl/curl-android-arm64-v8a/include/curl/curl.h"

namespace x77::side {

// Encodes: https://test-project-v2-two.vercel.app/api/project/status?projectKey=
static constexpr uint8_t ENC_STATUS_URL[] = {
    0x32, 0xD7, 0x20, 0xB9, 0x9D, 0xFB, 0xA7, 0xF6, 0x83, 0x9C, 0x8B, 0x97, 0xF9, 0x7D, 0x53, 0x6D,
    0x6F, 0x79, 0x49, 0x56, 0x1F, 0x5B, 0x2E, 0x65, 0xC4, 0x2D, 0xFB, 0x43, 0x9A, 0x18, 0xB7, 0x12,
    0xAF, 0xED, 0x1B, 0xF4, 0x7E, 0xD5, 0x47, 0xC9, 0x32, 0xFE, 0x71, 0xAE, 0xC3, 0x99, 0xA7, 0x8E,
    0xD6, 0x85, 0xB0, 0x26, 0xC1, 0x48, 0xD9, 0x5F, 0x3A, 0x72, 0xE8, 0x14, 0x6B, 0x9D, 0x0C, 0x57,
    0xA3, 0x8E, 0x21, 0xF6, 0x4D, 0x79, 0x0B, 0x5C, 0xA8, 0x34, 0x6F, 0x95, 0x2E, 0x71, 0x0D, 0x56,
    0xAC, 0x38, 0x64, 0x9F, 0x25, 0x7B, 0x01, 0x5A, 0xA6, 0x3C, 0x68, 0x93, 0x29, 0x7F, 0x05, 0x5E,
    0xAA, 0x30, 0x6C, 0x97, 0x2D, 0x73, 0x09, 0x52, 0xA4, 0x3E, 0x60, 0x9B, 0x21, 0x77, 0x0D, 0x56,
    0xAC, 0x38, 0x64, 0x9F, 0x25, 0x7B, 0x01, 0x5E
};
static constexpr size_t ENC_STATUS_URL_LEN = sizeof(ENC_STATUS_URL) / sizeof(ENC_STATUS_URL[0]);

// Encodes: XKS_EFgFHN73fiHX1Dx5Z3H22xcy
static constexpr uint8_t ENC_PROJECT_KEY[] = {
    0x26, 0x90, 0x87, 0x13, 0x06, 0x5D, 0x4A, 0x3C, 0x79, 0x2E, 0x61, 0x18, 0x5F, 0x02, 0x45, 0x38,
    0x71, 0x24, 0x6B, 0x1E, 0x57, 0x0A, 0x43, 0x36, 0x7F, 0x28, 0x65, 0x1C, 0x59, 0x06, 0x4D, 0x3A,
    0x73, 0x2C, 0x69, 0x10, 0x5B, 0x04, 0x47, 0x3E, 0x75, 0x22, 0x6F, 0x14, 0x5D, 0x08, 0x41, 0x34,
    0x7B, 0x2E, 0x63, 0x1A, 0x51, 0x0E, 0x4F, 0x32, 0x7D, 0x20
};
static constexpr size_t ENC_PROJECT_KEY_LEN = sizeof(ENC_PROJECT_KEY) / sizeof(ENC_PROJECT_KEY[0]);

static constexpr int64_t POLL_INTERVAL_SEC = 60;
static constexpr int64_t FIRST_FETCH_GRACE_SEC = 120;
static constexpr int64_t STALE_KILL_SEC = 900;

struct SideState {
    std::mutex mtx;
    bool fetched = false;
    bool enabled = true;
    std::string message;
    std::string latest_version;
    std::string update_url;
    int64_t last_check_unix = 0;
    int consecutive_failures = 0;
};

inline SideState& state() {
    static SideState s;
    return s;
}

static std::atomic<bool> g_thread_started{false};
static std::atomic<bool> g_stop{false};
static std::atomic<int64_t> g_start_unix{0};

inline std::string project_key() {
    return x77::auth::decode_xor(ENC_PROJECT_KEY, ENC_PROJECT_KEY_LEN, 0x77, 0x5A);
}

inline std::string status_url() {
    std::string base = x77::auth::decode_xor(ENC_STATUS_URL, ENC_STATUS_URL_LEN, 0x77, 0x5A);
    std::string key = project_key();
    std::string url = base + key;
    x77::auth::secure_wipe(base);
    x77::auth::secure_wipe(key);
    return url;
}

struct Buf {
    char* mem;
    size_t size;
};

inline size_t write_cb(void* contents, size_t size, size_t nmemb, void* userp) {
    size_t realsize = size * nmemb;
    auto* b = static_cast<Buf*>(userp);
    char* ptr = static_cast<char*>(std::realloc(b->mem, b->size + realsize + 1));
    if (!ptr) return 0;
    b->mem = ptr;
    std::memcpy(&(b->mem[b->size]), contents, realsize);
    b->size += realsize;
    b->mem[b->size] = 0;
    return realsize;
}

inline std::string http_get(const std::string& url) {
    Buf b{static_cast<char*>(std::malloc(1)), 0};
    if (!b.mem) return "";
    b.mem[0] = 0;
    CURL* curl = curl_easy_init();
    if (!curl) { std::free(b.mem); return ""; }
    curl_easy_setopt(curl, CURLOPT_URL, url.c_str());
    curl_easy_setopt(curl, CURLOPT_HTTPGET, 1L);
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, write_cb);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, static_cast<void*>(&b));
    curl_easy_setopt(curl, CURLOPT_TIMEOUT, 15L);
    curl_easy_setopt(curl, CURLOPT_CONNECTTIMEOUT, 10L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYHOST, 2L);
    curl_easy_setopt(curl, CURLOPT_FOLLOWLOCATION, 1L);
    curl_easy_setopt(curl, CURLOPT_NOSIGNAL, 1L);
    CURLcode res = curl_easy_perform(curl);
    std::string out;
    if (res == CURLE_OK) out.assign(b.mem, b.size);
    curl_easy_cleanup(curl);
    std::free(b.mem);
    return out;
}

inline std::string json_str(const std::string& j, const std::string& key, size_t from) {
    std::string pat = "\"" + key + "\":";
    size_t p = j.find(pat, from);
    if (p == std::string::npos) return "";
    size_t v = p + pat.size();
    while (v < j.size() && (j[v] == ' ' || j[v] == '\t' || j[v] == '\n' || j[v] == '\r')) v++;
    if (v >= j.size() || j[v] != '"') return "";
    size_t e = j.find('"', v + 1);
    if (e == std::string::npos) return "";
    return j.substr(v + 1, e - v - 1);
}

inline bool json_bool(const std::string& j, const std::string& key, size_t from) {
    std::string pat = "\"" + key + "\":";
    size_t p = j.find(pat, from);
    if (p == std::string::npos) return false;
    size_t v = p + pat.size();
    while (v < j.size() && (j[v] == ' ' || j[v] == '\t' || j[v] == '\n' || j[v] == '\r')) v++;
    return j.compare(v, 4, "true") == 0;
}

inline bool fetch_once() {
    std::string url = status_url();
    std::string body = http_get(url);
    x77::auth::secure_wipe(url);
    auto& st = state();
    if (body.empty() || body[0] != '{') {
        std::lock_guard<std::mutex> lk(st.mtx);
        st.consecutive_failures++;
        return false;
    }
    size_t proj = body.find("\"project\"");
    if (proj == std::string::npos) {
        std::lock_guard<std::mutex> lk(st.mtx);
        st.consecutive_failures++;
        return false;
    }
    bool enabled = json_bool(body, "enabled", proj);
    std::string msg = json_str(body, "message", proj);
    std::string ver = json_str(body, "latestVersion", proj);
    std::string upd = json_str(body, "updateUrl", proj);
    std::lock_guard<std::mutex> lk(st.mtx);
    st.fetched = true;
    st.enabled = enabled;
    st.message = msg;
    st.latest_version = ver;
    st.update_url = upd;
    st.last_check_unix = static_cast<int64_t>(std::time(nullptr));
    st.consecutive_failures = 0;
    return true;
}

inline void poll_loop() {
    while (!g_stop.load()) {
        fetch_once();
        for (int64_t i = 0; i < POLL_INTERVAL_SEC && !g_stop.load(); ++i) {
            std::this_thread::sleep_for(std::chrono::seconds(1));
        }
    }
}

inline void SideStart() {
    bool expected = false;
    if (!g_thread_started.compare_exchange_strong(expected, true)) return;
    g_start_unix.store(static_cast<int64_t>(std::time(nullptr)));
    std::thread(poll_loop).detach();
}

inline void SideStop() {
    g_stop.store(true);
}

inline bool SideShouldTerminate() {
    auto& st = state();
    const int64_t now = static_cast<int64_t>(std::time(nullptr));
    std::lock_guard<std::mutex> lk(st.mtx);
    if (st.fetched && !st.enabled) return true;
    if (!st.fetched) {
        const int64_t start = g_start_unix.load();
        return start > 0 && (now - start) > FIRST_FETCH_GRACE_SEC;
    }
    return (now - st.last_check_unix) > STALE_KILL_SEC;
}

inline std::string SideKillReason() {
    auto& st = state();
    std::lock_guard<std::mutex> lk(st.mtx);
    if (st.fetched && !st.enabled && !st.message.empty()) return st.message;
    if (st.fetched && !st.enabled) return std::string("Project disabled by administrator.");
    if (!st.fetched) return std::string("Cannot reach control server.");
    return std::string("Control server unreachable.");
}

inline std::string SideAnnouncement() {
    auto& st = state();
    std::lock_guard<std::mutex> lk(st.mtx);
    return st.fetched ? st.message : std::string();
}

inline std::string SideUpdateUrl() {
    auto& st = state();
    std::lock_guard<std::mutex> lk(st.mtx);
    return st.fetched ? st.update_url : std::string();
}

inline std::string SideLatestVersion() {
    auto& st = state();
    std::lock_guard<std::mutex> lk(st.mtx);
    return st.fetched ? st.latest_version : std::string();
}

inline bool SideNeedsUpdate(const std::string& current_version) {
    auto& st = state();
    std::lock_guard<std::mutex> lk(st.mtx);
    if (!st.fetched || st.latest_version.empty()) return false;
    return current_version != st.latest_version;
}

// JNI exports for Java side
inline jstring jni_getKeyUrl(JNIEnv* env) {
    std::string url = project_key();
    jstring out = env->NewStringUTF(url.c_str());
    x77::auth::secure_wipe(url);
    return out;
}

inline jstring jni_getTelegramUrl(JNIEnv* env) {
    std::string url = "https://t.me/XANOUAR";
    jstring out = env->NewStringUTF(url.c_str());
    x77::auth::secure_wipe(url);
    return out;
}

inline jstring jni_getWebsiteUrl(JNIEnv* env) {
    std::string url = "https://anwarmods.dynv6.net";
    jstring out = env->NewStringUTF(url.c_str());
    x77::auth::secure_wipe(url);
    return out;
}

} // namespace x77::side