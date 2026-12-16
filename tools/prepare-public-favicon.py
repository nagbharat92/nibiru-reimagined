"""Crop the approved walkable cursor, without redrawing or changing its colors."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root / 'public/cursors/runtime/cursor_walkable.png'
if not source.is_file():
    raise SystemExit('Approved walkable compass cursor is unavailable: ' + str(source))
image = Image.open(source).convert('RGBA')
bounds = image.getchannel('A').getbbox()
if not bounds:
    raise SystemExit('Approved walkable compass cursor has no visible artwork')
art = image.crop(bounds)
side = max(art.size)
padding = max(1, round(side * .06))
canvas = Image.new('RGBA', (side + padding * 2, side + padding * 2))
canvas.alpha_composite(art, ((canvas.width - art.width) // 2, (canvas.height - art.height) // 2))
out = root / 'public/favicon'
out.mkdir(parents=True, exist_ok=True)
for size in (16, 32, 48):
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(out / f'favicon-{size}.png')
canvas.resize((48, 48), Image.Resampling.LANCZOS).save(out / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('Prepared transparent compass favicons: 16, 32, 48 px and multi-size ICO')
