"""One sheet from Blender's pictures of the platform: without the new parts on the left, with them on the right."""
import glob
import os
import sys

from PIL import Image, ImageDraw

src, target = sys.argv[1], sys.argv[2]
names = sorted({os.path.basename(p).split('__')[0] for p in glob.glob(os.path.join(src, '*__after.png'))})
if not names:
    raise SystemExit('no previews')
W, H = 640, 400
sheet = Image.new('RGB', (2 * W, H * len(names)))
draw = ImageDraw.Draw(sheet)
for i, name in enumerate(names):
    for j, label in enumerate(('before', 'after')):
        sheet.paste(Image.open(os.path.join(src, f'{name}__{label}.png')).convert('RGB').resize((W, H)), (j * W, i * H))
        draw.text((j * W + 8, i * H + 8), f'{name} - {label} (Blender)', fill=(255, 255, 255))
os.makedirs(os.path.dirname(target), exist_ok=True)
sheet.save(target, quality=88)
