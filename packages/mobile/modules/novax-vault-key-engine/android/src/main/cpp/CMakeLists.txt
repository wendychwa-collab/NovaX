cmake_minimum_required(VERSION 3.22.1)
project(novax_vault_jni LANGUAGES C CXX)

add_library(novax_crypto_core SHARED IMPORTED)
set_target_properties(novax_crypto_core PROPERTIES
  IMPORTED_LOCATION "${CMAKE_CURRENT_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}/libnovax_crypto_core.so"
)

add_library(novax_vault_jni SHARED NativeVaultRustJni.cpp)
target_include_directories(novax_vault_jni PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/include")
target_compile_features(novax_vault_jni PRIVATE cxx_std_17)
find_library(android-log log REQUIRED)
target_link_libraries(novax_vault_jni PRIVATE novax_crypto_core ${android-log})
