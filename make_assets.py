from PIL import Image, ImageDraw, ImageFont
import json, os, glob
R = '/var/minis/workspace/thirteen-ios/App/Assets.xcassets'
os.makedirs(R + '/AppIcon.appiconset', exist_ok=True)
os.makedirs(R + '/LaunchBg.colorset', exist_ok=True)
json.dump({"info": {"version": 1, "author": "xcode"}}, open(R + '/Contents.json', 'w'))

# 图标: 牌桌绿底 + 白色"十三"
S = 1024
im = Image.new('RGB', (S, S), (0, 87, 62))
d = ImageDraw.Draw(im)
d.rounded_rectangle([90, 90, S - 90, S - 90], radius=120, outline=(255, 205, 80), width=28)
fonts = glob.glob('/usr/share/fonts/**/NotoSansCJK*Bold*', recursive=True) + glob.glob('/usr/share/fonts/**/NotoSansCJK*', recursive=True)
f = ImageFont.truetype(fonts[0], 400) if fonts else ImageFont.load_default()
txt = '十三'
b = d.textbbox((0, 0), txt, font=f)
d.text(((S - (b[2] - b[0])) / 2 - b[0], (S - (b[3] - b[1])) / 2 - b[1] - 20), txt, font=f, fill=(255, 255, 255))
f2 = ImageFont.truetype(fonts[0], 130) if fonts else f
t2 = '♠ ♥ ♣ ♦'
try:
    b2 = d.textbbox((0, 0), t2, font=f2)
    d.text(((S - (b2[2] - b2[0])) / 2, 760), t2, font=f2, fill=(255, 205, 80))
except Exception:
    pass
im.save(R + '/AppIcon.appiconset/icon-1024.png')
json.dump({"images": [{"filename": "icon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
           "info": {"version": 1, "author": "xcode"}}, open(R + '/AppIcon.appiconset/Contents.json', 'w'))
json.dump({"colors": [{"idiom": "universal", "color": {"color-space": "srgb", "components": {"red": "0x1E", "green": "0x26", "blue": "0x2E", "alpha": "1.000"}}}],
           "info": {"version": 1, "author": "xcode"}}, open(R + '/LaunchBg.colorset/Contents.json', 'w'))
print('fonts:', fonts[:1])
