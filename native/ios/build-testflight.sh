#!/bin/bash
# Bygger e-Playbook för TestFlight/App Store: webb -> cap sync -> arkiv -> signerad .ipa i native/ios/build/.
# Användning:  bash native/ios/build-testflight.sh [upload]
#   utan argument: bara .ipa lokalt.  "upload": skickar till App Store Connect (kräver appen skapad där).
#
# Varför osignerat arkiv + ad hoc-stämpel: teamet har ingen registrerad iPhone, så Xcode kan inte göra
# en utvecklarprofil för arkivet. Exporten signerar om med App Store-profilen (ingen enhet behövs) och
# behåller rättigheterna (push, associated domains) som stämplas in här.
# Kom ihåg att höja CURRENT_PROJECT_VERSION (bygge) inför varje ny uppladdning.
set -euo pipefail
IOS="$(cd "$(dirname "$0")" && pwd)"
OUT="$IOS/build"
ARCHIVE="$OUT/ePlaybook.xcarchive"
APP="$ARCHIVE/Products/Applications/App.app"

cd "$IOS/.." && bash prepare-web.sh && npx cap sync ios

rm -rf "$ARCHIVE" "$OUT/export" && mkdir -p "$OUT"
xcodebuild -project "$IOS/App/App.xcodeproj" -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" CODE_SIGNING_ALLOWED=NO archive

codesign -f -s - --entitlements "$IOS/App/App/App.entitlements" "$APP"
ARCH_ENT="$(codesign -d --entitlements :- "$APP" 2>/dev/null)"
echo "$ARCH_ENT" | grep -q aps-environment && echo "$ARCH_ENT" | grep -q associated-domains \
  || { echo "FEL: rättigheterna kom inte in i arkivet"; exit 1; }

OPTS="$IOS/ExportOptions.plist"
if [ "${1:-}" = "upload" ]; then
  OPTS="$OUT/ExportOptions-upload.plist"
  cp "$IOS/ExportOptions.plist" "$OPTS"
  /usr/libexec/PlistBuddy -c "Set :destination upload" "$OPTS"
fi
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath "$OUT/export" \
  -exportOptionsPlist "$OPTS" -allowProvisioningUpdates

# Kontroll: rättigheterna måste finnas i den signerade appen.
if [ -f "$OUT/export/App.ipa" ]; then
  T="$(mktemp -d)"; unzip -q "$OUT/export/App.ipa" -d "$T"
  ENT="$(codesign -d --entitlements :- "$T/Payload/App.app" 2>/dev/null)"; rm -rf "$T"
  echo "$ENT" | grep -q aps-environment || { echo "FEL: push-rättighet saknas"; exit 1; }
  echo "$ENT" | grep -q associated-domains || { echo "FEL: associated-domains saknas"; exit 1; }
  echo "IPA_OK: $OUT/export/App.ipa"
fi
