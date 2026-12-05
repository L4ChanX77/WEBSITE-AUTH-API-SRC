//You must develop the files according to your project and where you will place the files and how to access them. If you are a beginner, use artificial intelligence to help you integrate the system with your project. 

#ifndef AUTH_XANOUAR_H
#define AUTH_XANOUAR_H

#include <jni.h>
#include <string>
#include <cstring>
#include <cstdlib>
#include <cstdint>
#include <cstdio>
#include <mutex>
#include <ctime>
#include <time.h>
#include <type_traits>
#include <utility>

#include "x77-auth.h"
#include "side.h"
#include "obfuscate.h"
#include "external/curl/curl-android-arm64-v8a/include/curl/curl.h"

#ifndef OO
#define OO(e0r_) []() -> _o53::_3z<sizeof(e0r_)/sizeof(e0r_[0]), _dgo27>& { constexpr auto n = sizeof(e0r_)/sizeof(e0r_[0]); constexpr auto b9_ = _o53::j62_<n, _dgo27>(e0r_); static auto _3z = _o53::_3z<n, _dgo27>(b9_); return _3z; }()
#endif

extern std::string g_Token;
extern std::string g_Auth;
extern bool bValid;
extern std::string EXP;

inline std::string g_ExpTime = "";
inline std::string ERROR_MESSAGE = "";
inline int64_t g_expiry_timestamp = 0;
inline bool logged_in = false;
inline bool is_logging_in = false;
static std::mutex g_login_mutex;

namespace x77::auth_impl {

template <typename T>
inline std::string from_ox(T&& val) {
    using RawT = std::remove_cv_t<std::remove_reference_t<T>>;
    if constexpr (std::is_same_v<RawT, std::string>) {
        return std::forward<T>(val);
    } else if constexpr (std::is_convertible_v<T&&, std::string>) {
        return static_cast<std::string>(std::forward<T>(val));
    } else if constexpr (std::is_convertible_v<T&&, const char*>) {
        const char* p = static_cast<const char*>(std::forward<T>(val));
        return p ? std::string(p) : std::string();
    } else {
        auto& ref = const_cast<RawT&>(val);
        if constexpr (std::is_invocable_v<decltype(&RawT::str), RawT*>) {
            return ref.str();
        } else if constexpr (std::is_invocable_v<decltype(&RawT::chr), RawT*>) {
            char* p = ref.chr();
            return p ? std::string(p) : std::string();
        } else {
            return std::string();
        }
    }
}

inline std::string get_endpoint_url() {
    std::string decoded = x77::auth::decode_xor(
        x77::auth::ENC_ENDPOINT,
        x77::auth::ENC_ENDPOINT_LEN,
        x77::auth::XOR_KEY_A,
        x77::auth::XOR_KEY_B
    );
    if (!decoded.empty() && decoded.rfind("https://", 0) == 0) {
        return decoded;
    }
    x77::auth::secure_wipe(decoded);
    return from_ox(OO("https://test-project-v2-two.vercel.app/api/x77-auth"));
}

inline std::string escape_json(const std::string& input) {
    std::string out;
    out.reserve(input.size() + 8);
    for (char c : input) {
        switch (c) {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n";  break;
            case '\r': out += "\\r";  break;
            case '\t': out += "\\t";  break;
            default:   out += c;        break;
        }
    }
    return out;
}

inline std::string trim_ws(std::string s) {
    while (!s.empty() && (s.front() == ' ' || s.front() == '\n' || s.front() == '\r' || s.front() == '\t')) {
        s.erase(s.begin());
    }
    while (!s.empty() && (s.back() == ' ' || s.back() == '\n' || s.back() == '\r' || s.back() == '\t')) {
        s.pop_back();
    }
    return s;
}

struct X77MemoryStruct {
    char* memory;
    size_t size;
};

inline size_t X77WriteMemoryCallback(void* contents, size_t size, size_t nmemb, void* userp) {
    size_t realsize = size * nmemb;
    auto* mem = static_cast<X77MemoryStruct*>(userp);
    char* ptr = static_cast<char*>(std::realloc(mem->memory, mem->size + realsize + 1));
    if (!ptr) return 0;
    mem->memory = ptr;
    std::memcpy(&(mem->memory[mem->size]), contents, realsize);
    mem->size += realsize;
    mem->memory[mem->size] = 0;
    return realsize;
}

inline std::string X77GetAndroidID(JNIEnv* env, jobject context) {
    if (!env || !context) return "";
    std::string clsContext = from_ox(OO("android/content/Context"));
    jclass contextClass = env->FindClass(clsContext.c_str());
    x77::auth::secure_wipe(clsContext);
    if (!contextClass) return "";
    std::string mResolverName = from_ox(OO("getContentResolver"));
    std::string mResolverSig  = from_ox(OO("()Landroid/content/ContentResolver;"));
    jmethodID getContentResolverMethod = env->GetMethodID(contextClass, mResolverName.c_str(), mResolverSig.c_str());
    x77::auth::secure_wipe(mResolverName);
    x77::auth::secure_wipe(mResolverSig);
    if (!getContentResolverMethod) return "";
    std::string clsSecure = from_ox(OO("android/provider/Settings$Secure"));
    jclass settingSecureClass = env->FindClass(clsSecure.c_str());
    x77::auth::secure_wipe(clsSecure);
    if (!settingSecureClass) return "";
    std::string mGetStrName = from_ox(OO("getString"));
    std::string mGetStrSig  = from_ox(OO("(Landroid/content/ContentResolver;Ljava/lang/String;)Ljava/lang/String;"));
    jmethodID getStringMethod = env->GetStaticMethodID(settingSecureClass, mGetStrName.c_str(), mGetStrSig.c_str());
    x77::auth::secure_wipe(mGetStrName);
    x77::auth::secure_wipe(mGetStrSig);
    if (!getStringMethod) return "";
    jobject resolver = env->CallObjectMethod(context, getContentResolverMethod);
    if (!resolver) return "";
    std::string idKeyStr = from_ox(OO("android_id"));
    jstring keyStr = env->NewStringUTF(idKeyStr.c_str());
    x77::auth::secure_wipe(idKeyStr);
    if (!keyStr) return "";
    jstring valueStr = static_cast<jstring>(env->CallStaticObjectMethod(settingSecureClass, getStringMethod, resolver, keyStr));
    env->DeleteLocalRef(keyStr);
    if (!valueStr) return "";
    const char* chars = env->GetStringUTFChars(valueStr, nullptr);
    std::string result = chars ? chars : "";
    if (chars) env->ReleaseStringUTFChars(valueStr, chars);
    env->DeleteLocalRef(valueStr);
    return result;
}

inline std::string X77ExtractJsonString(const std::string& json, const std::string& key) {
    std::string searchKey = "\"" + key + "\"";
    size_t keyPos = json.find(searchKey);
    if (keyPos == std::string::npos) return "";
    size_t colonPos = json.find(':', keyPos + searchKey.length());
    if (colonPos == std::string::npos) return "";
    size_t valueStart = colonPos + 1;
    while (valueStart < json.length() &&
          (json[valueStart] == ' ' || json[valueStart] == '\t' ||
           json[valueStart] == '\n' || json[valueStart] == '\r')) {
        valueStart++;
    }
    if (valueStart >= json.length() || json[valueStart] != '"') return "";
    size_t quote1 = valueStart;
    size_t quote2 = json.find('"', quote1 + 1);
    if (quote2 == std::string::npos) return "";
    return json.substr(quote1 + 1, quote2 - quote1 - 1);
}

inline bool X77ExtractJsonBool(const std::string& json, const std::string& key) {
    std::string searchKey = "\"" + key + "\"";
    size_t keyPos = json.find(searchKey);
    if (keyPos == std::string::npos) return false;
    size_t colonPos = json.find(':', keyPos + searchKey.length());
    if (colonPos == std::string::npos) return false;
    size_t valueStart = colonPos + 1;
    while (valueStart < json.length() &&
          (json[valueStart] == ' ' || json[valueStart] == '\t' ||
           json[valueStart] == '\n' || json[valueStart] == '\r')) {
        valueStart++;
    }
    if (valueStart + 4 > json.length()) return false;
    std::string trueLiteral = from_ox(OO("true"));
    bool isTrue = (json.substr(valueStart, 4) == trueLiteral);
    x77::auth::secure_wipe(trueLiteral);
    return isTrue;
}

// Accepts either a full ISO-8601 timestamp ("2027-01-04T00:00:00.000Z", as
// returned by the API's `expiry` field) or a bare date ("2027-01-04").
// A bare date (or a timestamp with no time component) is treated as
// end-of-day (23:59:59) so a key stays valid through its entire last day.
// An empty string means "lifetime" (no expiry) and the caller already
// handles that before calling this function.
inline int64_t X77ParseDateToTimestamp(const std::string& dateStr) {
    if (dateStr.empty()) return 0;
    int y = 0, mo = 0, d = 0, h = 23, mi = 59, se = 59;

    std::string fmtDateTime = from_ox(OO("%d-%d-%dT%d:%d:%d"));
    int parsed = std::sscanf(dateStr.c_str(), fmtDateTime.c_str(), &y, &mo, &d, &h, &mi, &se);
    x77::auth::secure_wipe(fmtDateTime);

    if (parsed < 3) {
        h = 23; mi = 59; se = 59;
        std::string fmtDateOnly = from_ox(OO("%d-%d-%d"));
        parsed = std::sscanf(dateStr.c_str(), fmtDateOnly.c_str(), &y, &mo, &d);
        x77::auth::secure_wipe(fmtDateOnly);
    }

    if (parsed >= 3 && y > 1970 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 &&
        h >= 0 && h <= 23 && mi >= 0 && mi <= 59 && se >= 0 && se <= 59) {
        struct tm tmg{};
        tmg.tm_year = y - 1900;
        tmg.tm_mon  = mo - 1;
        tmg.tm_mday = d;
        tmg.tm_hour = h;
        tmg.tm_min  = mi;
        tmg.tm_sec  = se;
        time_t ts = timegm(&tmg);
        return (ts != static_cast<time_t>(-1)) ? static_cast<int64_t>(ts) : 0;
    }
    return 0;
}

inline std::string X77HttpPostJson(const std::string& url, const std::string& jsonData) {
    X77MemoryStruct chunk{};
    chunk.memory = static_cast<char*>(std::malloc(1));
    chunk.size = 0;
    if (!chunk.memory) {
        ERROR_MESSAGE = from_ox(OO("Failed to allocate memory"));
        return "";
    }
    chunk.memory[0] = 0;
    CURL* curl = curl_easy_init();
    if (!curl) {
        std::free(chunk.memory);
        ERROR_MESSAGE = from_ox(OO("Failed to initialize HTTP client"));
        return "";
    }
    struct curl_slist* headers = nullptr;
    std::string contentType = from_ox(OO("Content-Type: application/json"));
    headers = curl_slist_append(headers, contentType.c_str());
    curl_easy_setopt(curl, CURLOPT_URL, url.c_str());
    curl_easy_setopt(curl, CURLOPT_POST, 1L);
    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, jsonData.c_str());
    curl_easy_setopt(curl, CURLOPT_POSTFIELDSIZE, static_cast<long>(jsonData.size()));
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, X77WriteMemoryCallback);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, static_cast<void*>(&chunk));
    curl_easy_setopt(curl, CURLOPT_TIMEOUT, 15L);
    curl_easy_setopt(curl, CURLOPT_CONNECTTIMEOUT, 10L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYHOST, 2L);
    curl_easy_setopt(curl, CURLOPT_NOSIGNAL, 1L);
    CURLcode res = curl_easy_perform(curl);
    std::string response;
    if (res != CURLE_OK) {
        ERROR_MESSAGE = curl_easy_strerror(res);
    } else if (chunk.memory) {
        response.assign(chunk.memory, chunk.size);
    }
    x77::auth::secure_wipe(contentType);
    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    std::free(chunk.memory);
    return response;
}

inline int64_t X77RemainingSeconds() {
    if (g_expiry_timestamp <= 0) return -1;
    const int64_t now = static_cast<int64_t>(std::time(nullptr));
    const int64_t left = g_expiry_timestamp - now;
    return left > 0 ? left : 0;
}

inline bool X77LicenseAlive() {
    if (!bValid) return false;
    if (g_expiry_timestamp <= 0) return true;
    return static_cast<int64_t>(std::time(nullptr)) < g_expiry_timestamp;
}

} // namespace x77::auth_impl

inline bool Login(std::string androidID, std::string key) {
    using namespace x77::auth_impl;
    std::lock_guard<std::mutex> lock(g_login_mutex);

    is_logging_in = true;
    ERROR_MESSAGE = "";

    key = trim_ws(key);
    androidID = trim_ws(androidID);

    if (androidID.empty() || key.empty()) {
        ERROR_MESSAGE = from_ox(OO("Device ID or Key is empty"));
        x77::auth::secure_wipe(key);
        is_logging_in = false;
        return false;
    }

    std::string projKey = x77::side::project_key();
    std::string p1 = from_ox(OO("{\"key\":\""));
    std::string p2 = from_ox(OO("\",\"hwid\":\""));
    std::string p3 = from_ox(OO("\",\"projectKey\":\""));
    std::string p4 = from_ox(OO("\"}"));
    std::string postData = p1 + escape_json(key) + p2 + escape_json(androidID) + p3 + projKey + p4;
    x77::auth::secure_wipe(p1);
    x77::auth::secure_wipe(p2);
    x77::auth::secure_wipe(p3);
    x77::auth::secure_wipe(p4);
    x77::auth::secure_wipe(projKey);

    std::string apiUrl = get_endpoint_url();
    std::string response = X77HttpPostJson(apiUrl, postData);
    x77::auth::secure_wipe(postData);
    x77::auth::secure_wipe(apiUrl);

    if (response.empty()) {
        if (ERROR_MESSAGE.empty()) {
            ERROR_MESSAGE = from_ox(OO("No response from server"));
        }
        x77::auth::secure_wipe(key);
        is_logging_in = false;
        return false;
    }

    response = trim_ws(response);
    if (response.empty() || response[0] != '{') {
        ERROR_MESSAGE = from_ox(OO("Invalid server response"));
        x77::auth::secure_wipe(response);
        x77::auth::secure_wipe(key);
        is_logging_in = false;
        return false;
    }

    std::string kValid = from_ox(OO("valid"));
    bool valid = X77ExtractJsonBool(response, kValid);
    x77::auth::secure_wipe(kValid);

    if (!valid) {
        std::string kReason = from_ox(OO("reason"));
        std::string reason = X77ExtractJsonString(response, kReason);
        x77::auth::secure_wipe(kReason);

        std::string rExpired  = from_ox(OO("expired"));
        std::string rBanned   = from_ox(OO("banned"));
        std::string rRevoked  = from_ox(OO("revoked"));
        std::string rNotFound = from_ox(OO("not_found"));
        std::string rHwidMis  = from_ox(OO("hwid_mismatch"));
        std::string rRate     = from_ox(OO("rate_limited"));
        std::string rSrv      = from_ox(OO("server_error"));
        std::string rMiss     = from_ox(OO("missing_key"));

        if (reason == rExpired) {
            ERROR_MESSAGE = from_ox(OO("License key has expired"));
        } else if (reason == rBanned) {
            ERROR_MESSAGE = from_ox(OO("License key is banned"));
        } else if (reason == rRevoked) {
            ERROR_MESSAGE = from_ox(OO("Project disabled. Contact support."));
        } else if (reason == rNotFound) {
            ERROR_MESSAGE = from_ox(OO("Invalid license key"));
        } else if (reason == rHwidMis) {
            ERROR_MESSAGE = from_ox(OO("Key is bound to another device"));
        } else if (reason == rRate) {
            ERROR_MESSAGE = from_ox(OO("Too many attempts. Try again later."));
        } else if (reason == rSrv) {
            ERROR_MESSAGE = from_ox(OO("Server error. Contact support."));
        } else if (reason == rMiss) {
            ERROR_MESSAGE = from_ox(OO("Key or device ID missing"));
        } else {
            ERROR_MESSAGE = from_ox(OO("Authentication failed"));
        }

        x77::auth::secure_wipe(reason);
        x77::auth::secure_wipe(rExpired);
        x77::auth::secure_wipe(rBanned);
        x77::auth::secure_wipe(rRevoked);
        x77::auth::secure_wipe(rNotFound);
        x77::auth::secure_wipe(rHwidMis);
        x77::auth::secure_wipe(rRate);
        x77::auth::secure_wipe(rSrv);
        x77::auth::secure_wipe(rMiss);
        x77::auth::secure_wipe(response);
        x77::auth::secure_wipe(key);

        bValid = false;
        logged_in = false;
        is_logging_in = false;
        return false;
    }

    std::string kExpiry = from_ox(OO("expiry"));
    std::string expiry = X77ExtractJsonString(response, kExpiry);
    x77::auth::secure_wipe(kExpiry);
    x77::auth::secure_wipe(response);

    EXP = expiry;
    g_ExpTime = expiry;
    g_expiry_timestamp = X77ParseDateToTimestamp(expiry);

    // Cache the verified key/hwid/expiry in SessionState (x77-auth.h) so
    // callers can use x77::auth::is_key_verified_in_session() to skip a
    // redundant network round-trip for a key already verified this run.
    x77::auth::set_verified_session(key, androidID, expiry);

    g_Token = key;
    g_Auth = key;
    x77::auth::secure_wipe(key);

    logged_in = true;
    bValid = true;
    is_logging_in = false;

    x77::side::SideStart();
    return true;
}

inline void LicenseWatchdog() {
    if (!bValid) return;
    if (!x77::auth_impl::X77LicenseAlive() || x77::side::SideShouldTerminate()) {
        bValid = false;
        logged_in = false;
        g_Token.clear();
        g_Auth.clear();
        EXP.clear();
        x77::auth::clear_verified_session();
        x77::side::SideStop();
        std::_Exit(0);
    }
}

// JNI for LoginFragment
extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_fragments_LoginFragment_Check(JNIEnv *env, jclass clazz, jobject mContext, jstring mUserKey) {
    (void)clazz;
    using namespace x77::auth_impl;

    if (!env || !mUserKey) {
        std::string msg = from_ox(OO("Key is empty"));
        jstring out = env ? env->NewStringUTF(msg.c_str()) : nullptr;
        x77::auth::secure_wipe(msg);
        return out;
    }

    const char* rawKey = env->GetStringUTFChars(mUserKey, nullptr);
    std::string userKey = rawKey ? rawKey : "";
    if (rawKey) env->ReleaseStringUTFChars(mUserKey, rawKey);

    std::string hwid = X77GetAndroidID(env, mContext);
    bool ok = Login(hwid, userKey);
    x77::auth::secure_wipe(hwid);
    x77::auth::secure_wipe(userKey);

    if (ok) {
        std::string okStr = from_ox(OO("OK"));
        jstring out = env->NewStringUTF(okStr.c_str());
        x77::auth::secure_wipe(okStr);
        return out;
    }
    return env->NewStringUTF(ERROR_MESSAGE.c_str());
}

// JNI for LoginActivity
extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_LoginActivity_Check(JNIEnv *env, jclass clazz, jobject mContext, jstring mUserKey) {
    return Java_xyz_anwarxcheat_games_fragments_LoginFragment_Check(env, clazz, mContext, mUserKey);
}

// JNI for URL getters (no plaintext URLs in Java)
extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_fragments_LoginFragment_getKeyUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return x77::side::jni_getKeyUrl(env);
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_fragments_LoginFragment_telegramUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return x77::side::jni_getTelegramUrl(env);
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_fragments_LoginFragment_websiteUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return x77::side::jni_getWebsiteUrl(env);
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_LoginActivity_getKeyUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return x77::side::jni_getKeyUrl(env);
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_LoginActivity_telegramUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return x77::side::jni_getTelegramUrl(env);
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_LoginActivity_websiteUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return x77::side::jni_getWebsiteUrl(env);
}

// JNI for MainActivity (watchdog + side control)
extern "C" JNIEXPORT jlong JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_getRemainingSeconds(JNIEnv *env, jclass clazz) {
    (void)env; (void)clazz;
    return x77::auth_impl::X77RemainingSeconds();
}

extern "C" JNIEXPORT jboolean JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_isLicenseExpired(JNIEnv *env, jclass clazz) {
    (void)env; (void)clazz;
    return x77::auth_impl::X77LicenseAlive() ? JNI_FALSE : JNI_TRUE;
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_getServerMessage(JNIEnv *env, jclass clazz) {
    (void)clazz;
    if (!x77::auth_impl::X77LicenseAlive()) {
        return env->NewStringUTF(OBFUSCATE("Session ended. License expired."));
    }
    if (bValid && !EXP.empty()) {
        return env->NewStringUTF(EXP.c_str());
    }
    return env->NewStringUTF(OBFUSCATE("ENJOY"));
}

extern "C" JNIEXPORT jboolean JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_sideShouldTerminate(JNIEnv *env, jclass clazz) {
    (void)env; (void)clazz;
    return x77::side::SideShouldTerminate() ? JNI_TRUE : JNI_FALSE;
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_sideKillReason(JNIEnv *env, jclass clazz) {
    (void)clazz;
    std::string reason = x77::side::SideKillReason();
    jstring out = env->NewStringUTF(reason.c_str());
    x77::auth::secure_wipe(reason);
    return out;
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_sideAnnouncement(JNIEnv *env, jclass clazz) {
    (void)clazz;
    std::string msg = x77::side::SideAnnouncement();
    jstring out = env->NewStringUTF(msg.c_str());
    x77::auth::secure_wipe(msg);
    return out;
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_sideUpdateUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    std::string url = x77::side::SideUpdateUrl();
    jstring out = env->NewStringUTF(url.c_str());
    x77::auth::secure_wipe(url);
    return out;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_sideNeedsUpdate(JNIEnv *env, jclass clazz, jstring currentVersion) {
    (void)clazz;
    const char* cv = env->GetStringUTFChars(currentVersion, nullptr);
    std::string cur = cv ? cv : "";
    if (cv) env->ReleaseStringUTFChars(currentVersion, cv);
    return x77::side::SideNeedsUpdate(cur) ? JNI_TRUE : JNI_FALSE;
}
extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_telegramUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return env->NewStringUTF(OBFUSCATE("https://t.me/XitSahmX77"));
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_websiteUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return env->NewStringUTF(OBFUSCATE("https://anwarmods.dynv6.net"));
}

extern "C" JNIEXPORT jstring JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_getKeyUrl(JNIEnv *env, jclass clazz) {
    (void)clazz;
    return env->NewStringUTF(OBFUSCATE("https://anwarmods.dynv6.net"));
}

// Previously LicenseWatchdog() had no JNI export and so could never be
// invoked from Java. Expose it so the app can poll it from a timer
// (Handler/Runnable, WorkManager, etc.) instead of re-deriving the same
// kill logic from the individual isLicenseExpired()/sideShouldTerminate()
// getters above. Note this calls std::_Exit(0) directly in native code
// when the license is no longer valid -- it does not return control to
// Java in that case.
extern "C" JNIEXPORT void JNICALL
Java_xyz_anwarxcheat_games_activity_MainActivity_licenseWatchdog(JNIEnv *env, jclass clazz) {
    (void)env; (void)clazz;
    LicenseWatchdog();
}

#endif
