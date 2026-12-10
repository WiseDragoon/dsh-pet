#!/usr/bin/env python3
"""Cut small WebP frame sequences for the Claude Code band out of the pet's own animation clips.

The band draws a picture inside an SVG and swaps it by redrawing, so each clip becomes a numbered sequence
of frames. Every clip is kept whole: the work states come from the clip the pet plays for that state
(animations.events.workStatus in dsh-pet/assets/config.jsonc), `idle` from its idle breathing clip, and
`poke-N` from its click responses (animations.clicks). All clips share one crop box so the pet does not
jump when the clip changes. manifest.json says how many frames each clip has.

Needs: ffmpeg built with libvpx-vp9 (the default VP9 decoder drops the alpha channel) and Pillow with WebP.
Run from the repository root:  python3 claude-code/band/tools/extract-frames.py
Writes claude-code/band/frames/<clip>/NN.webp and claude-code/band/frames/manifest.json.
"""

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
CLIPS = ROOT / 'dsh-pet' / 'assets' / 'webm'
OUT = ROOT / 'claude-code' / 'band' / 'frames'

# Clip name -> the pet's clip. The first seven are the band's states; which of them loop is up to the band.
CLIPS_BY_NAME = {
    'idle': 'idle-breathing',
    'thinking': 'work-thinking-bubbles',
    'working': 'work-busy-tapping',
    'result': 'work-sorting-and-filing',
    'waiting': 'work-pacing-and-peeking',
    'success': 'work-happy-dance',
    'error': 'work-sighing-and-sweating',
    'poke-0': 'click-happy-hop',
    'poke-1': 'click-shy-surprise',
    'poke-2': 'click-tsundere-pout',
    'poke-3': 'click-ticklish-giggle',
    'poke-4': 'click-cheerful-wave',
}
FPS = 8  # the band redraws a frame per tick; the clips are 24 fps
SECONDS = 12  # longer than any clip
HEIGHT = 224  # px of the cropped frame; the band shows it at half that, for sharp 2x screens
QUALITY = 60  # lossy WebP quality of the colour channels
ALPHA_QUALITY = 70  # and of the transparency
ALPHA_MIN = 16  # alpha above this counts as pet when measuring the crop box


def dump(name: str, clip: str, into: Path) -> list[Path]:
    """Decode the clip at FPS to RGBA PNGs (libvpx-vp9 keeps the alpha)."""
    source = CLIPS / f'{clip}.webm'
    if not source.exists():
        sys.exit(f'missing clip: {source}')
    folder = into / name
    folder.mkdir()
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-c:v', 'libvpx-vp9', '-i', str(source), '-t', str(SECONDS),
         '-vf', f'fps={FPS}', str(folder / '%02d.png')],
        check=True,
    )
    return sorted(folder.glob('*.png'))


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        dumped = {name: dump(name, clip, Path(tmp)) for name, clip in CLIPS_BY_NAME.items()}

        # One box for every frame of every state.
        box = None
        for paths in dumped.values():
            for path in paths:
                alpha = Image.open(path).convert('RGBA').getchannel('A').point(lambda a: 255 if a > ALPHA_MIN else 0)
                found = alpha.getbbox()
                if found:
                    box = found if box is None else (min(box[0], found[0]), min(box[1], found[1]),
                                                     max(box[2], found[2]), max(box[3], found[3]))
        if box is None:
            sys.exit('no visible pixels in any clip')
        box = (max(0, box[0] - 4), max(0, box[1] - 4), box[2] + 4, box[3] + 4)
        width = round((box[2] - box[0]) * HEIGHT / (box[3] - box[1]))

        if OUT.exists():
            shutil.rmtree(OUT)
        clips = {}
        for name, paths in dumped.items():
            (OUT / name).mkdir(parents=True)
            for index, path in enumerate(paths):
                frame = Image.open(path).convert('RGBA').crop(box).resize((width, HEIGHT), Image.LANCZOS)
                frame.save(OUT / name / f'{index:02d}.webp', 'WEBP', quality=QUALITY, alpha_quality=ALPHA_QUALITY, method=6)
            clips[name] = len(paths)
            print(f'{name}: {len(paths)} frames')

    manifest = {'fps': FPS, 'width': width, 'height': HEIGHT, 'frames': clips}
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    sizes = [p.stat().st_size for p in OUT.rglob('*.webp')]
    print(f'{len(sizes)} frames, {width}x{HEIGHT}, {sum(sizes) / 1024 / 1024:.1f} MiB total, largest {max(sizes) / 1024:.1f} KiB, crop box {box}')


if __name__ == '__main__':
    main()
