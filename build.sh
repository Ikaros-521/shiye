#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
base="${1:-拾页.app}"
contents="$base/Contents"
resources="$contents/Resources"
mkdir -p "$contents/MacOS" "$resources"
cp -R src/ui src/vendor src/*.mjs "$resources/"
python3 build_extension.py
cp Shiye-Gemini.zip "$resources/ui/"
if [ ! -f "$resources/node" ]; then
  cp "$(command -v node)" "$resources/node"
  cp "$(dirname "$(command -v node)")/../LICENSE" "$resources/Node-LICENSE"
fi
if [ -f src/AppIcon.icns ]; then cp src/AppIcon.icns "$resources/"; fi
# The system-localised name and permission prompt follow macOS; the app itself defaults to English.
mkdir -p "$resources/en.lproj" "$resources/zh-Hans.lproj"
printf '%s\n' '"CFBundleDisplayName" = "Shiye";' '"NSAppleEventsUsageDescription" = "When you click \"Continue in terminal\", Shiye needs to open Terminal to resume the new session in the chosen project.";' > "$resources/en.lproj/InfoPlist.strings"
printf '%s\n' '"CFBundleDisplayName" = "拾页";' '"NSAppleEventsUsageDescription" = "点击「在终端继续」时，拾页需要打开终端，在所选项目中恢复新建的会话。";' > "$resources/zh-Hans.lproj/InfoPlist.strings"
cat > "$contents/Info.plist" <<'END'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Shiye</string>
<key>CFBundleName</key><string>Shiye</string>
<key>CFBundleDisplayName</key><string>Shiye</string>
<key>CFBundleDevelopmentRegion</key><string>en</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundleIdentifier</key><string>local.shiye.archive</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.10.0</string>
<key>CFBundleVersion</key><string>13</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppleEventsUsageDescription</key><string>When you click “Continue in terminal”, Shiye needs to open Terminal to resume the new session in the chosen project.</string>
<key>LSUIElement</key><true/>
<key>NSPrincipalClass</key><string>NSApplication</string>
</dict></plist>
END
swiftc -swift-version 5 -module-cache-path /private/tmp/shiye-module-cache -target arm64-apple-macos14.0 -framework Cocoa -O src/App.swift -o "$contents/MacOS/Shiye"
codesign --force --sign - "$base"
