# examples-On-game-src/CMakeLists.txt
# Reference snippet for integrating the Android JNI auth client into your
# app's native build. Adjust relative paths if you move this folder.

# 1. Path to your vendored/pre-built Android libcurl for the target ABI.
set(CURL_ANDROID_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../external/curl/curl-android-arm64-v8a")

# 2. Your native library target (replace with your actual .cpp sources that
#    #include "AuthXAnouar.h").
add_library(x77_auth_client SHARED
    # src/main/cpp/auth_wrapper.cpp
)

# 3. Include directories.
target_include_directories(x77_auth_client PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${CURL_ANDROID_DIR}/include
    # ${CMAKE_CURRENT_SOURCE_DIR}/../external/obfuscate   # wherever obfuscate.h lives
)

# 4. Link dependencies.
target_link_libraries(x77_auth_client PRIVATE
    ${CURL_ANDROID_DIR}/lib/libcurl.a   # or .so if using a shared build
    android
    log
)
