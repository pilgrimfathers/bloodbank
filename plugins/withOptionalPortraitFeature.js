const { withAndroidManifest } = require('expo/config-plugins');

// "orientation": "portrait" makes Android imply the
// android.hardware.screen.portrait feature as required, which Play Console
// flags as hiding the app from tablets, desktops and XR devices. The app
// still locks to portrait; this only marks the feature as optional.
const FEATURE = 'android.hardware.screen.portrait';

module.exports = function withOptionalPortraitFeature(config) {
  return withAndroidManifest(config, mod => {
    const manifest = mod.modResults.manifest;
    const features = (manifest['uses-feature'] ??= []);
    const existing = features.find(f => f.$['android:name'] === FEATURE);
    if (existing) existing.$['android:required'] = 'false';
    else features.push({ $: { 'android:name': FEATURE, 'android:required': 'false' } });
    return mod;
  });
};
