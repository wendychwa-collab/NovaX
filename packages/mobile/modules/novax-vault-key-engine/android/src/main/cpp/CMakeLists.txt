cmake_minimum_required(VERSION 3.22.1)
project(novax_vault_jni LANGUAGES C CXX)

option(NOVAX_BUILD_LEGACY_VAULT_JNI "Build the separate legacy NXMS V2 JNI adapter" ON)

find_library(android-log log REQUIRED)

if(NOVAX_BUILD_LEGACY_VAULT_JNI)
  add_library(novax_crypto_core SHARED IMPORTED)
  set_target_properties(novax_crypto_core PROPERTIES
    IMPORTED_LOCATION "${CMAKE_CURRENT_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}/libnovax_crypto_core.so"
  )

  add_library(novax_vault_jni SHARED NativeVaultRustJni.cpp)
  target_include_directories(novax_vault_jni PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/include")
  target_compile_features(novax_vault_jni PRIVATE cxx_std_17)
  target_link_libraries(novax_vault_jni PRIVATE novax_crypto_core ${android-log})
endif()

add_library(slipcore_ffi SHARED IMPORTED)
set_target_properties(slipcore_ffi PROPERTIES
  IMPORTED_LOCATION "${CMAKE_CURRENT_SOURCE_DIR}/../jniLibs/${ANDROID_ABI}/libslipcore_ffi.so"
)

add_library(novax_slipcore_jni SHARED NativeSlipcoreJni.cpp)
target_include_directories(novax_slipcore_jni PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/include")
target_compile_features(novax_slipcore_jni PRIVATE cxx_std_17)
target_link_libraries(novax_slipcore_jni PRIVATE slipcore_ffi ${android-log})
