#!/usr/bin/env bash
# Sur l'émulateur : 1) la version publiée (release, R8) démarre et reste en vie ;
# 2) parcours instrumenté complet (debug, mode rapide). Captures dans natif/captures/.
set -euo pipefail
PKG=dev.kevin.kevarcane.natif
OUT=captures
mkdir -p "$OUT"
adb logcat -c || true

echo "== Version publiée (release)"
adb install -r apk/kevarcane-natif.apk
adb shell am start -W -n "$PKG/dev.kevin.kevarcane.android.MainActivity"
sleep 12
adb exec-out screencap -p > "$OUT/release-titre.png"
if ! adb shell pidof "$PKG" >/dev/null; then
  echo "::error::La version release s'est arrêtée au démarrage"
  adb logcat -d > "$OUT/logcat.txt"; exit 1
fi
if adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $PKG" > "$OUT/crash.txt"; then
  echo "::error::Plantage de la version release"; cat "$OUT/crash.txt"; adb logcat -d > "$OUT/logcat.txt"; exit 1
fi
adb uninstall "$PKG"

echo "== Parcours instrumenté (debug)"
adb install -r apk/kevarcane-natif-debug.apk
adb install -r apk/kevarcane-natif-tests.apk
set +e
# Un parcours dure deux minutes : au-delà de quinze, il est bloqué (journal et capture pour comprendre).
timeout 900 adb shell am instrument -w -r "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee "$OUT/instrumentation.txt"
if [ "${PIPESTATUS[0]}" = 124 ]; then
  echo "::error::Parcours instrumenté bloqué depuis 15 minutes"
  adb exec-out screencap -p > "$OUT/bloque.png" || true
  adb logcat -d | grep -E "Parcours|AndroidRuntime|FATAL" | tail -60 || true
fi
set -e
adb pull "/sdcard/Android/data/$PKG/files/captures" "$OUT/parcours" || true
adb logcat -d > "$OUT/logcat.txt" || true
if grep -q "FAILURES!!!\|INSTRUMENTATION_FAILED\|Process crashed" "$OUT/instrumentation.txt" || ! grep -q "^OK (" "$OUT/instrumentation.txt"; then
  echo "::error::Le parcours instrumenté a échoué"; exit 1
fi
echo "Parcours Android natif réussi."
