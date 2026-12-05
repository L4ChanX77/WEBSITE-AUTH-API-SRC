#pragma once
#include <jni.h>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>
#include <mutex>

namespace x77::auth {

// Encodes: https://test-project-v2-two.vercel.app/api/x77-auth
static constexpr uint8_t ENC_ENDPOINT[] = {
    0x32, 0xD7, 0x20, 0xB9, 0x9D, 0xFB, 0xA7, 0xF6, 0x83, 0x9C, 0x8B, 0x97, 0xF9, 0x7D, 0x53, 0x6D,
    0x6F, 0x79, 0x49, 0x56, 0x1F, 0x5B, 0x2E, 0x65, 0xC4, 0x2D, 0xFB, 0x43, 0x9A, 0x18, 0xB7, 0x12,
    0xAF, 0xED, 0x1B, 0xF4, 0x7E, 0xD5, 0x47, 0xC9, 0x32, 0xFE, 0x71, 0xAE, 0xC3, 0x99, 0xA7, 0x8E,
    0xD6, 0x85, 0xB0
};
static constexpr size_t ENC_ENDPOINT_LEN = sizeof(ENC_ENDPOINT) / sizeof(ENC_ENDPOINT[0]);
static constexpr uint8_t XOR_KEY_A = 0x77;
static constexpr uint8_t XOR_KEY_B = 0x5A;

inline std::string decode_xor(const uint8_t* enc, size_t len, uint8_t k1, uint8_t k2) {
    std::string out;
    out.resize(len);
    for (size_t i = 0; i < len; ++i) {
        uint8_t key_byte = (i % 2 == 0)
            ? static_cast<uint8_t>(k1 ^ static_cast<uint8_t>(i * 13 + 0x5A))
            : static_cast<uint8_t>(k2 ^ static_cast<uint8_t>(i * 7 + 0xA5));
        out[i] = static_cast<char>(enc[i] ^ key_byte);
    }
    return out;
}

inline void secure_wipe(std::string& s) {
    if (!s.empty()) {
        volatile char* p = &s[0];
        for (size_t i = 0; i < s.size(); ++i) {
            p[i] = 0;
        }
        s.clear();
    }
}

struct VerifyResponse {
    bool db_verified = false;
    bool server_replied = false;
    std::string expiry;
    std::string reason;
    std::string proof_hash;
};

struct SessionState {
    std::mutex mtx;
    std::string key;
    std::string hwid;
    std::string expiry;
    bool verified = false;
};

inline SessionState& session_state() {
    static SessionState state;
    return state;
}

inline std::string get_active_endpoint() {
    std::string decoded = decode_xor(ENC_ENDPOINT, ENC_ENDPOINT_LEN, XOR_KEY_A, XOR_KEY_B);
    if (!decoded.empty() && decoded.rfind("https://", 0) == 0 && decoded.find("/api/x77-auth") != std::string::npos) {
        return decoded;
    }
    secure_wipe(decoded);
    return std::string("https://test-project-v2-two.vercel.app/api/x77-auth");
}

inline void set_verified_session(const std::string& license_key, const std::string& hwid, const std::string& expiry) {
    auto& st = session_state();
    std::lock_guard<std::mutex> lock(st.mtx);
    st.key = license_key;
    st.hwid = hwid;
    st.expiry = expiry;
    st.verified = true;
}

inline bool is_key_verified_in_session(const std::string& license_key, const std::string& hwid) {
    auto& st = session_state();
    std::lock_guard<std::mutex> lock(st.mtx);
    return st.verified && !st.key.empty() && st.key == license_key && st.hwid == hwid;
}

inline std::string get_verified_expiry() {
    auto& st = session_state();
    std::lock_guard<std::mutex> lock(st.mtx);
    return st.verified ? st.expiry : std::string();
}

inline void clear_verified_session() {
    auto& st = session_state();
    std::lock_guard<std::mutex> lock(st.mtx);
    secure_wipe(st.key);
    secure_wipe(st.hwid);
    secure_wipe(st.expiry);
    st.verified = false;
}

} // namespace x77::auth