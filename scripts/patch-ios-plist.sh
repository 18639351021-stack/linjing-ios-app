#!/usr/bin/env bash
set -euo pipefail

node <<'NODE'
const fs = require('fs');

const decode = value => JSON.parse(`"${value}"`);
const appName = '智慧钻井 · 邻井助手';
const locationText = '用于地图定位和添加坐标点。';
const documentsText = decode('\\u7528\\u4e8e\\u9009\\u62e9\\u548c\\u5bfc\\u5165\\u5907\\u4efd\\u6587\\u4ef6\\u6216\\u5173\\u8054\\u6587\\u6863\\u3002');

// GitHub Actions generates a new Xcode project for every build.
const project = 'ios/App/App.xcodeproj/project.pbxproj';
const { version } = require('./package.json');
const pbx = fs.readFileSync(project, 'utf8')
  .replace(/MARKETING_VERSION = [^;]+;/g, 'MARKETING_VERSION = ' + version + ';')
  .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, 'CURRENT_PROJECT_VERSION = 7;');
fs.writeFileSync(project, pbx);

// Add to the existing build target even when CI creates a fresh Capacitor project.
const storyboard = 'ios/App/App/Base.lproj/Main.storyboard';
const xml = fs.readFileSync(storyboard,'utf8').replace('customClass="CAPBridgeViewController" customModule="Capacitor"', 'customClass="MeterController" customModule="App" customModuleProvider="target"');
if (!xml.includes('customClass="MeterController"')) throw Error('Missing meter controller');
fs.writeFileSync(storyboard,xml);
const delegate = 'ios/App/App/AppDelegate.swift';
const base = fs.readFileSync(delegate,'utf8').split('// WALK SENSOR')[0].trimEnd();
fs.writeFileSync(delegate, base + '\n\n// WALK SENSOR\n' + fs.readFileSync('scripts/WalkSensor.swift','utf8'));
const plistPath = 'ios/App/App/Info.plist';
if (!fs.existsSync(plistPath)) {
  console.error(`Info.plist not found: ${plistPath}`);
  process.exit(1);
}

let plist = fs.readFileSync(plistPath, 'utf8');
plist = plist.replace(
  /<key>CFBundleDisplayName<\/key>\s*<string>[\s\S]*?<\/string>/,
  `<key>CFBundleDisplayName</key>\n\t<string>${appName}</string>`
);

const entries = [
  ['NSCameraUsageDescription', '通过后置相机跟踪手机移动距离，不保存照片或视频。'],
  ['NSMotionUsageDescription', '通过运动传感器估算步行距离。'],
  ['NSLocationWhenInUseUsageDescription', locationText],
  ['NSLocationAlwaysAndWhenInUseUsageDescription', locationText],
  ['NSDocumentsFolderUsageDescription', documentsText]
];

for (const [key, value] of entries) {
  const re = new RegExp(`\\s*<key>${key}<\\/key>\\s*<string>[\\s\\S]*?<\\/string>`, 'g');
  plist = plist.replace(re, '');
  plist = plist.replace('</dict>', `\t<key>${key}</key>\n\t<string>${value}</string>\n</dict>`);
}

fs.writeFileSync(plistPath, plist, 'utf8');

const capacitorConfigPath = 'ios/App/App/capacitor.config.json';
if (fs.existsSync(capacitorConfigPath)) {
  const config = JSON.parse(fs.readFileSync(capacitorConfigPath, 'utf8'));
  config.appName = appName;
  fs.writeFileSync(capacitorConfigPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}
NODE

echo "Patched iOS display name and permission descriptions."

