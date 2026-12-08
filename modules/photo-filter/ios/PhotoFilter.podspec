Pod::Spec.new do |s|
  s.name           = 'PhotoFilter'
  s.version        = '1.0.0'
  s.summary        = 'Applies a 4x5 color matrix to a photo with Core Image.'
  s.description    = 'Local Expo module of Recorda: the New Recorda photo filters, without Skia.'
  s.license        = 'UNLICENSED'
  s.author         = 'Recorda'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
