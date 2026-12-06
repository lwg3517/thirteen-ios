#!/bin/sh
set -e
cd /var/minis/workspace/thirteen-ios
for f in index.html app.css app.js logo.png favicon.ico rules13.js rules13_tables.json socket.io.min.js; do
  cp /var/minis/workspace/thirteen/thirteen/web/$f web/
done
mkdir -p web/snd
cp /var/minis/workspace/thirteen/thirteen/web/snd/*.mp3 web/snd/
rm -rf web/game.js web/overlay.js web/bin-debug web/libs web/libsrc web/promise web/resource web/manifest.json
rm -f make_assets.py
mkdir -p Assets.xcassets/AppIcon.appiconset
cp /var/minis/workspace/flashdot-ui/logo.png Assets.xcassets/AppIcon.appiconset/icon.png
cat > Assets.xcassets/AppIcon.appiconset/Contents.json <<'EOF'
{
  "images" : [ { "idiom" : "universal", "filename" : "icon.png" } ],
  "info" : { "author" : "xcode", "version" : 1 }
}
EOF
sed -i 's/com.flashdot.thirteen/com.flashdot.fun/' App/Info.plist
sed -i 's/<string>十三张<\/string>/<string>闪点娱乐<\/string>/' App/Info.plist
echo ==== && ls web | tr '\n' ' ' && echo && grep -n "闪点娱乐\|com.flashdot.fun" App/Info.plist project.yml | head -6
