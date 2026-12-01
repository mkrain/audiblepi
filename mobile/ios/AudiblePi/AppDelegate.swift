public import Expo
import React
import ReactAppDependencyProvider
import RNBootSplash

// React Native 0.86.3 + Expo SDK 57 (the officially supported pairing).
// The `expo` package's AppDelegate Swift is written against 0.86's APIs.

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  // The JS module name registered in index.js (app.json `name`). The scene
  // delegate starts React Native with this name; the protocol default is
  // "main", which is not registered here.
  var reactNativeFactoryModuleName: String {
    "AudiblePi"
  }

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    // The window is created and React Native is started by the scene delegate
    // under the scene-based life cycle (required by the iOS 27 SDK / Xcode 27).

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
