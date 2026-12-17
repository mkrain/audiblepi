const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// Stamp src/build-info.ts with the short git SHA of HEAD so the About
// screen shows exactly which build is running. Runs on every Metro
// start/bundle (dev server, gradle bundleRelease, Xcode bundle phase).
// Writes only when the value changes, to avoid reload loops. Failures
// (no git, not a repo) leave the committed fallback in place.
try {
  const sha = execSync('git rev-parse --short HEAD', {
    cwd: __dirname,
    encoding: 'utf8',
  }).trim();
  // Exclude build-info.ts itself: stamping it makes the tree dirty,
  // which would otherwise mark every build "-dirty" forever.
  const dirty = execSync(
    "git status --porcelain -- . ':(exclude)src/build-info.ts'",
    {
      cwd: __dirname,
      encoding: 'utf8',
    },
  ).trim();
  const buildSha = dirty ? `${sha}-dirty` : sha;
  const buildInfoPath = path.join(__dirname, 'src', 'build-info.ts');
  const current = fs.readFileSync(buildInfoPath, 'utf8');
  const next = current.replace(
    /export const BUILD_SHA = '[^']*';/,
    `export const BUILD_SHA = '${buildSha}';`,
  );
  if (next !== current) {
    fs.writeFileSync(buildInfoPath, next);
  }
} catch {
  // Keep the fallback value.
}

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const defaultConfig = getDefaultConfig(__dirname);

const config = {
  resolver: {
    // 'txt' is not a default Metro asset ext; needed for the bundled
    // pi-digit files loaded via expo-asset (see src/lib/pi-digits-store.ts).
    // 'wav' is already included by default.
    assetExts: [...defaultConfig.resolver.assetExts, 'txt'],
  },
};

module.exports = mergeConfig(defaultConfig, config);
