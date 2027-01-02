Pod::Spec.new do |s|
  s.name           = 'NovaXVaultKeyEngine'
  s.version        = '0.1.0'
  s.summary        = 'Fail-closed native module boundary for NovaX Vault'
  s.description    = 'Native module scaffold. Cryptographic operations remain unavailable until independently reviewed.'
  s.license        = { :type => 'MIT' }
  s.author         = 'NovaX'
  s.homepage       = 'https://github.com/wendychwa-collab/NovaX'
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => 'https://github.com/wendychwa-collab/NovaX.git', :tag => s.version.to_s }
  s.static_framework = true
  s.frameworks = 'Security'
  s.vendored_frameworks = ['ios/NovaXCryptoCore.xcframework', 'ios/NovaXSlipcoreFFI.xcframework']
  s.pod_target_xcconfig = { 'SWIFT_OBJC_BRIDGING_HEADER' => '${PODS_TARGET_SRCROOT}/ios/NovaXVaultKeyEngine-Bridging-Header.h' }
  s.dependency 'ExpoModulesCore'
  s.source_files = 'ios/**/*.{h,m,mm,swift}'
end
