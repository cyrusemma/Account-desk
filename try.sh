# Runs on the virtual phone: the tests, then their pictures as text in the log, between BEGIN and END.
adb shell dumpsys package com.google.android.webview | grep -m1 versionName
gradle -q installDebug installDebugAndroidTest || exit 1
adb logcat -c
adb shell am instrument -w -r desk.account.phone.test/androidx.test.runner.AndroidJUnitRunner | tee out.txt
adb logcat -d | grep -E "PAGE |AndroidRuntime|FATAL" | tail -60
for f in 0-start 1-claude 2-chatgpt 3-gemini 4-flow; do adb pull -q /sdcard/Android/data/desk.account.phone/files/$f.png $f.png >/dev/null && convert $f.png -resize 540x -quality 85 $f.jpg && echo "BEGIN $f" && base64 -w 3000 $f.jpg && echo "END $f"; done
grep -q "^OK (" out.txt
