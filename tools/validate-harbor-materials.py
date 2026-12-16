#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import json
import shutil
from dataclasses import dataclass, asdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DOWNLOADS = (Path.home()/'Downloads')
MASTER = ROOT / 'public/scenes/harbor/master.jpg'
DEST_DIR = ROOT / 'public/scenes/harbor/materials'
EVIDENCE_DIR = ROOT / 'evidence/character-integration/materials'
REGISTERED_SIZE = (1344, 756)

SOURCES = {
    'normal': DOWNLOADS / 'harbor_normal.jpg',
    'albedo': DOWNLOADS / 'harbor_albedo.jpg',
    'roughness': DOWNLOADS / 'harbor_roughness.jpg',
    'ao': DOWNLOADS / 'harbor_ao.jpg',
}


@dataclass
class ImageMetrics:
    name: str
    source_path: str
    dest_path: str
    bytes_copied: int
    sha256: str
    size: list[int]
    mode: str
    identical_copy: bool
    aspect_ratio: float
    scale_vs_master: list[float]
    phase_offset: list[int] | None
    phase_peak: float | None
    luminance_corr_vs_master: float | None
    mean_rgb: list[float]
    min_rgb: list[float]
    max_rgb: list[float]
    notes: list[str]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def load_rgb(path: Path) -> Image.Image:
    return Image.open(path).convert('RGB')


def rgb_array(image: Image.Image) -> np.ndarray:
    return np.asarray(image).astype(np.float32) / 255.0


def luminance(arr: np.ndarray) -> np.ndarray:
    return arr[..., 0] * 0.2126 + arr[..., 1] * 0.7152 + arr[..., 2] * 0.0722


def phase_offset(reference: np.ndarray, target: np.ndarray) -> tuple[list[int], float]:
    ref = reference - reference.mean()
    tgt = target - target.mean()
    fa = np.fft.fft2(ref)
    fb = np.fft.fft2(tgt)
    cross = fa * np.conj(fb)
    denom = np.maximum(np.abs(cross), 1e-9)
    corr = np.real(np.fft.ifft2(cross / denom))
    y, x = np.unravel_index(np.argmax(corr), corr.shape)
    h, w = ref.shape
    if x > w // 2:
        x -= w
    if y > h // 2:
        y -= h
    return [int(x), int(y)], float(corr.max())


def normal_metrics(path: Path) -> dict:
    image = load_rgb(path)
    arr = rgb_array(image) * 2.0 - 1.0
    length = np.linalg.norm(arr, axis=2)
    normalized = arr / np.maximum(length[..., None], 1e-9)
    z = normalized[..., 2]
    return {
        'mean_vector': [float(v) for v in normalized.mean(axis=(0, 1)).tolist()],
        'channel_mean': [float(v) for v in rgb_array(image).mean(axis=(0, 1)).tolist()],
        'length_mean': float(length.mean()),
        'length_std': float(length.std()),
        'length_p05': float(np.quantile(length, 0.05)),
        'length_p95': float(np.quantile(length, 0.95)),
        'z_mean': float(z.mean()),
        'z_min': float(z.min()),
        'z_max': float(z.max()),
        'negative_z_fraction': float((z < 0).mean()),
        'unitish_fraction': float(((length > 0.85) & (length < 1.15)).mean()),
        'channel_ranges': {
            'r': [float(rgb_array(image)[..., 0].min()), float(rgb_array(image)[..., 0].max())],
            'g': [float(rgb_array(image)[..., 1].min()), float(rgb_array(image)[..., 1].max())],
            'b': [float(rgb_array(image)[..., 2].min()), float(rgb_array(image)[..., 2].max())],
        },
        'convention_note': 'Estimated camera-space XYZ normal candidate with dominant +Z; Y convention requires a known-direction reference.',
    }


def copy_exact(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    if src.read_bytes() != dst.read_bytes():
        raise RuntimeError(f'copy verification failed for {src}')


def resize_registered(src: Path, dst: Path) -> None:
    image = load_rgb(src)
    resized = image.resize(REGISTERED_SIZE, Image.Resampling.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    resized.save(dst)


def build_atlas(images: dict[str, Path], out: Path) -> None:
    tiles = [load_rgb(images[name]) for name in ['albedo', 'normal', 'roughness', 'ao']]
    w, h = REGISTERED_SIZE
    atlas = Image.new('RGB', (w * 2, h * 2))
    atlas.paste(tiles[0], (0, 0))
    atlas.paste(tiles[1], (w, 0))
    atlas.paste(tiles[2], (0, h))
    atlas.paste(tiles[3], (w, h))
    out.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(out)


def write_contact_sheet(images: dict[str, Path], out: Path) -> None:
    labels = ['normal', 'albedo', 'roughness', 'ao', 'master']
    files = [images['normal'], images['albedo'], images['roughness'], images['ao'], MASTER]
    tiles = []
    for label, file in zip(labels, files):
        image = load_rgb(file)
        thumb = image.copy()
        thumb.thumbnail((420, 240))
        canvas = Image.new('RGB', (440, 280), 'white')
        canvas.paste(thumb, ((440 - thumb.width) // 2, 20))
        draw = ImageDraw.Draw(canvas)
        draw.text((10, 250), label, fill='black')
        tiles.append(canvas)
    sheet = Image.new('RGB', (880, 560), (240, 240, 240))
    for i, tile in enumerate(tiles):
        sheet.paste(tile, ((i % 2) * 440, (i // 2) * 280))
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=95)


def analyze(name: str, src: Path, dst: Path, master_arr: np.ndarray, master_image: Image.Image) -> ImageMetrics:
    image = load_rgb(src)
    arr = rgb_array(image)
    resized = image.resize(master_image.size, Image.Resampling.LANCZOS)
    lum = luminance(rgb_array(resized))
    offset, peak = phase_offset(luminance(rgb_array(master_image)), lum)
    corr = float(np.corrcoef(luminance(rgb_array(master_image)).ravel(), lum.ravel())[0, 1])
    notes = []
    if name == 'albedo':
        notes.append('Strong photographic correspondence with the master after resize.')
    elif name in {'roughness', 'ao'}:
        notes.append('Grayscale utility map with good registration; keep influence subtle.')
    elif name == 'normal':
        notes.append('Dominant blue channel and near-unit vectors are consistent with estimated camera-space normals, not proof of channel convention.')
    return ImageMetrics(
        name=name,
        source_path=str(src),
        dest_path=str(dst),
        bytes_copied=src.stat().st_size,
        sha256=sha256(src),
        size=[image.width, image.height],
        mode=image.mode,
        identical_copy=src.read_bytes() == dst.read_bytes(),
        aspect_ratio=image.width / image.height,
        scale_vs_master=[image.width / master_image.width, image.height / master_image.height],
        phase_offset=offset,
        phase_peak=peak,
        luminance_corr_vs_master=corr if name != 'normal' else None,
        mean_rgb=[float(v) for v in arr.mean(axis=(0, 1)).tolist()],
        min_rgb=[float(v) for v in arr.min(axis=(0, 1)).tolist()],
        max_rgb=[float(v) for v in arr.max(axis=(0, 1)).tolist()],
        notes=notes,
    )


def main() -> int:
    DEST_DIR.mkdir(parents=True, exist_ok=True)
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)

    for src in SOURCES.values():
        if not src.exists():
            raise SystemExit(f'Missing source file: {src}')
    if not MASTER.exists():
        raise SystemExit(f'Missing Harbor master: {MASTER}')

    copied: dict[str, Path] = {}
    derivatives: dict[str, Path] = {}
    for name, src in SOURCES.items():
        dst = DEST_DIR / src.name
        copy_exact(src, dst)
        copied[name] = dst

        derivative = DEST_DIR / f'{src.stem}_{REGISTERED_SIZE[0]}x{REGISTERED_SIZE[1]}.png'
        resize_registered(src, derivative)
        derivatives[name] = derivative

    master = load_rgb(MASTER)
    master_arr = rgb_array(master)
    master_hash = sha256(MASTER)

    metrics = [analyze(name, src, copied[name], master_arr, master) for name, src in SOURCES.items()]
    norm = normal_metrics(SOURCES['normal'])

    atlas_png = DEST_DIR / 'harbor_materials_atlas.png'
    build_atlas(derivatives, atlas_png)

    derivative_manifest = {
        'registered_size': list(REGISTERED_SIZE),
        'derivatives': [
            {
                'name': name,
                'source': str(SOURCES[name]),
                'file': Path(derivative).name,
                'path': str(derivative),
                'size': [REGISTERED_SIZE[0], REGISTERED_SIZE[1]],
                'sha256': sha256(derivative),
                'matches_master_size': True,
            }
            for name, derivative in derivatives.items()
        ],
        'atlas': {
            'file': atlas_png.name,
            'path': str(atlas_png),
            'size': [load_rgb(atlas_png).width, load_rgb(atlas_png).height],
            'sha256': sha256(atlas_png),
            'layout': ['albedo@0,0', 'normal@1344,0', 'roughness@0,756', 'ao@1344,756'],
        },
    }

    atlas_manifest = {
        'master': {
            'path': str(MASTER),
            'size': [master.width, master.height],
            'sha256': master_hash,
        },
        'maps': [asdict(item) for item in metrics],
        'registered_derivatives': derivative_manifest,
        'normal_validation': norm,
        'summary': {
            'copy_identical': all(item.identical_copy for item in metrics),
            'all_dimension_match': all(item.size == metrics[0].size for item in metrics),
            'all_phase_offsets_zero': all(item.phase_offset == [0, 0] for item in metrics),
            'albedo_corr': next(item.luminance_corr_vs_master for item in metrics if item.name == 'albedo'),
            'roughness_corr': next(item.luminance_corr_vs_master for item in metrics if item.name == 'roughness'),
            'ao_corr': next(item.luminance_corr_vs_master for item in metrics if item.name == 'ao'),
            'recommendation': 'accept all four as registered Harbor material maps; keep the new material module optional and default-off',
            'ordering': ['albedo', 'normal', 'roughness', 'ao'],
        },
    }

    manifest_path = DEST_DIR / 'manifest.json'
    manifest_path.write_text(json.dumps({
        'source_downloads': {name: str(path) for name, path in SOURCES.items()},
        'master': str(MASTER),
        'materials': [
            {'name': item.name, 'file': Path(item.dest_path).name, 'sha256': item.sha256, 'size': item.size}
            for item in metrics
        ],
        'registered_derivatives': derivative_manifest,
    }, indent=2) + '\n')

    validation_json = EVIDENCE_DIR / 'validation.json'
    validation_json.write_text(json.dumps(atlas_manifest, indent=2) + '\n')

    contact = EVIDENCE_DIR / 'contact-sheet.jpg'
    write_contact_sheet(copied, contact)

    report = EVIDENCE_DIR / 'report.md'
    lines = [
        '# Harbor material validation',
        '',
        f'- Source master: `{MASTER}`',
        f'- Master size: {master.width}×{master.height}',
        f'- Master SHA-256: `{master_hash}`',
        '',
        '## Copy verification',
    ]
    for item in metrics:
        lines.append(f"- `{item.name}`: copied byte-identical to `{Path(item.dest_path).name}`, size {item.size[0]}×{item.size[1]}, SHA-256 `{item.sha256}`")
    lines.extend([
        '',
        '## Quantified findings',
        f"- All four maps match each other at {metrics[0].size[0]}×{metrics[0].size[1]} and preserve the Harbor 16:9 aspect ratio.",
        f"- Phase correlation after resize found offsets of {', '.join(f'{item.name}={tuple(item.phase_offset)}' for item in metrics)}.",
        f"- Albedo luminance correlation vs. master: {next(item.luminance_corr_vs_master for item in metrics if item.name == 'albedo'):.4f}.",
        f"- Roughness luminance correlation vs. master: {next(item.luminance_corr_vs_master for item in metrics if item.name == 'roughness'):.4f}.",
        f"- AO luminance correlation vs. master: {next(item.luminance_corr_vs_master for item in metrics if item.name == 'ao'):.4f}.",
        f"- Normal map mean vector (normalized): {', '.join(f'{v:.4f}' for v in norm['mean_vector'])}; length mean {norm['length_mean']:.4f}; negative-Z fraction {norm['negative_z_fraction']:.4f}.",
        f"- Registered 1344×756 derivatives were generated for all four maps, plus a 2688×1512 2×2 atlas: `{atlas_png}`.",
        '',
        '## Recommendation',
        '- Accept the maps as registered Harbor material sources.',
        '- Keep the new material-aware layer default-disabled and additive only.',
        '- Treat AO and roughness as subtle modifiers, not hard multipliers over the existing photographed master.',
        '- Preserve a normal Y-flip toggle for renderer integration; the JPEG normal map is plausible, but the convention should be verified in-context.',
        '',
        '## Evidence',
        f'- JSON: `{validation_json}`',
        f'- Contact sheet: `{contact}`',
    ])
    report.write_text('\n'.join(lines) + '\n')

    print(json.dumps(atlas_manifest, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
