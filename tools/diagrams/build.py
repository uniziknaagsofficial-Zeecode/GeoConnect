"""Redraws the study diagrams into client/src/assets/diagrams.

For each diagram this writes:
  name.svg      shown in the full-screen viewer (sharp at any zoom)
  name.png      2400 x 1800 download, for printing
  name-800.webp card thumbnail

Needs Python 3 with Pillow, and Microsoft Edge (used headless to turn SVG into PNG).
Run from anywhere:  python tools/diagrams/build.py
"""
import pathlib
import subprocess
import sys
import tempfile

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
DEST = HERE.parent.parent / 'client' / 'src' / 'assets' / 'diagrams'
EDGE = pathlib.Path(r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
SCALE = 1.5  # 1600 x 1200 drawings -> 2400 x 1800 PNGs


def render(svg: pathlib.Path, png: pathlib.Path) -> None:
    subprocess.run(
        [
            str(EDGE), '--headless=new', '--disable-gpu', '--hide-scrollbars',
            f'--force-device-scale-factor={SCALE}', '--window-size=1600,1200',
            '--default-background-color=ffffffff', f'--screenshot={png}', svg.as_uri(),
        ],
        check=True, capture_output=True,
    )


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for script in ('diag_seismic.py', 'diag_fields.py', 'diag_earth.py'):
        subprocess.run([sys.executable, str(HERE / script), str(DEST)], check=True, cwd=HERE)

    with tempfile.TemporaryDirectory() as tmp:
        for svg in sorted(DEST.glob('*.svg')):
            shot = pathlib.Path(tmp) / f'{svg.stem}.png'
            render(svg, shot)
            image = Image.open(shot).convert('RGB')
            # Flat colours, so 128 colours keep the PNG small with no visible loss.
            image.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
                DEST / f'{svg.stem}.png', optimize=True
            )
            thumb = image.copy()
            thumb.thumbnail((800, 800), Image.LANCZOS)
            thumb.save(DEST / f'{svg.stem}-800.webp', 'WEBP', quality=82, method=6)
            print(f'{svg.stem}: svg, png and thumbnail written')


if __name__ == '__main__':
    main()
