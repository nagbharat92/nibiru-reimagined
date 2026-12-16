#!/usr/bin/env python3
"""Run bounded GeoCalib camera calibration for the Harbor master image.

This script intentionally stays inside the approved NiBiRu root and uses the
reviewed GeoCalib checkout under ``references/geocalib`` together with the local
weights archive. It emits evidence only under ``evidence/spatial``.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import platform
import resource
import subprocess
import sys
import time
from pathlib import Path

import torch
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SCENE = ROOT / "public" / "scenes" / "harbor"
EVIDENCE = ROOT / "evidence" / "spatial"
GEO_REPO = ROOT / "references" / "geocalib"
WEIGHTS = GEO_REPO / "weights" / "geocalib-pinhole.tar"
IMAGE = SCENE / "master.jpg"

sys.path.insert(0, str(GEO_REPO))

from geocalib.geocalib import GeoCalib as GeoCalibModel  # noqa: E402
from geocalib.utils import ImagePreprocessor, load_image  # noqa: E402


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def git_meta(repo: Path) -> dict[str, str]:
    def git(*args: str) -> str:
        return subprocess.check_output(["git", "-C", str(repo), *args], text=True).strip()

    return {
        "commit": git("rev-parse", "HEAD"),
        "tag": git("describe", "--tags", "--always", "--exact-match") if git("rev-parse", "HEAD") == git("rev-parse", "v1.0^{commit}") else None,
    }


def as_float(value) -> float:
    if isinstance(value, torch.Tensor):
        return float(value.detach().cpu().reshape(-1)[0].item())
    return float(value)


def tensor_list(value) -> list[float]:
    if isinstance(value, torch.Tensor):
        return [float(x) for x in value.detach().cpu().reshape(-1).tolist()]
    return [float(x) for x in value]


def horizon_line_px(camera, gravity) -> tuple[float, float]:
    """Compute left/right horizon intersections in pixels.

    GeoCalib's helper is written for batched tensors; here we use the same
    contract directly on the unbatched camera/gravity instances.
    """

    K = camera.K.squeeze(0)
    R = gravity.R.squeeze(0)
    midpoint = K @ R @ camera.new_tensor([0.0, 0.0, 1.0])
    midpoint = midpoint[:2] / midpoint[2]
    width = float(camera.size[0, 0].detach().cpu().item())
    left_offset = midpoint[0] * torch.tan(gravity.roll.squeeze(0))
    right_offset = (width - midpoint[0]) * torch.tan(gravity.roll.squeeze(0))
    left = midpoint[1] + left_offset
    right = midpoint[1] - right_offset
    return float(left.detach().cpu().item()), float(right.detach().cpu().item())


def rss_mib() -> tuple[float, float]:
    """Return resident set size in MiB and the raw rusage value.

    macOS reports ru_maxrss in bytes, while Linux reports kibibytes.
    """

    raw = float(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    if platform.system() == "Darwin":
        return raw / (1024.0 * 1024.0), raw
    return raw / 1024.0, raw


def run_calibration(device: str, image_path: Path):
    model = GeoCalibModel()
    state = torch.load(WEIGHTS, map_location="cpu", weights_only=True)
    model.flexible_load(state["model"])
    model.eval()
    model.to(device)

    image_processor = ImagePreprocessor({"resize": 320, "edge_divisible_by": 32})
    img = load_image(image_path).to(device)
    img_data = image_processor(img[None])

    model.optimizer.set_camera_model("pinhole")
    model.optimizer.shared_intrinsics = False

    out = model(img_data | {"camera_R_rig": None})
    camera, gravity = out["camera"], out["gravity"]

    camera = camera.undo_scale_crop(img_data)

    h = int(round(float(camera.size[0, 1].detach().cpu().item())))
    w = int(round(float(camera.size[0, 0].detach().cpu().item())))
    for key in ["latitude_field", "up_field"]:
        out[key] = torch.nn.functional.interpolate(out[key], size=(h, w), mode="bilinear")
    for key in ["up_confidence", "latitude_confidence"]:
        out[key] = torch.nn.functional.interpolate(out[key][:, None], size=(h, w), mode="bilinear")[:, 0]

    inverse_scales = 1.0 / img_data["scales"]
    zero = camera.new_zeros(camera.f.shape[0])
    out["focal_uncertainty"] = out.get("focal_uncertainty", zero) * inverse_scales[1]

    if device == "mps":
        torch.mps.synchronize()

    return camera, gravity, out


def draw_overlay(image: Path, output: Path, horizon_px: tuple[float, float], calibration: dict) -> None:
    img = Image.open(image).convert("RGBA")
    draw = ImageDraw.Draw(img, "RGBA")
    w, h = img.size
    y_left, y_right = horizon_px
    draw.line([(0, y_left), (w - 1, y_right)], fill=(255, 70, 70), width=4)
    draw.ellipse([(w * 0.5 - 6, h * 0.5 - 6), (w * 0.5 + 6, h * 0.5 + 6)], outline=(255, 255, 255), width=2)
    text = [
        f"GeoCalib pinhole | fx={calibration['camera']['fx_px']:.1f} fy={calibration['camera']['fy_px']:.1f}",
        f"hfov={calibration['camera']['hfov_deg']:.2f}° vfov={calibration['camera']['vfov_deg']:.2f}°",
        f"roll={calibration['gravity']['roll_deg']:.3f}° pitch={calibration['gravity']['pitch_deg']:.3f}°",
        f"horizon y={calibration['horizon']['left_px']:.1f}px → {calibration['horizon']['right_px']:.1f}px",
        f"confidence={calibration['confidence']['combined_mean']:.3f}",
    ]
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 18)
    except Exception:
        font = ImageFont.load_default()
    pad = 10
    line_h = 22
    box_h = pad * 2 + line_h * len(text)
    box_w = max(draw.textbbox((0, 0), line, font=font)[2] for line in text) + pad * 2
    draw.rounded_rectangle((12, 12, 12 + box_w, 12 + box_h), radius=10, fill=(0, 0, 0, 160))
    y = 12 + pad
    for line in text:
        draw.text((12 + pad, y), line, fill=(255, 255, 255), font=font)
        y += line_h
    img.save(output)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", type=Path, default=IMAGE)
    parser.add_argument("--weights", type=Path, default=WEIGHTS)
    parser.add_argument("--outdir", type=Path, default=EVIDENCE)
    args = parser.parse_args()

    args.outdir.mkdir(parents=True, exist_ok=True)

    repo_meta = git_meta(GEO_REPO)
    if repo_meta['commit'] != '1dedb29f94fc11b896c5f572005978aeebccd67f':
        raise RuntimeError('GeoCalib checkout differs from the reviewed pinned revision.')
    if sha256(WEIGHTS) != '86d6aeacd8bbd974c59ce39f61854e00d36911c732ad89be471476fd708722ac':
        raise RuntimeError('GeoCalib checkpoint hash differs from the reviewed CC BY 4.0 weights.')
    start = time.perf_counter()
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    fallback = None
    try:
        cal_start = time.perf_counter()
        camera, gravity, out = run_calibration(device, args.image)
        cal_elapsed = time.perf_counter() - cal_start
    except Exception as exc:
        if device != "cpu":
            fallback = f"{device}: {exc!r}"
            device = "cpu"
            cal_start = time.perf_counter()
            camera, gravity, out = run_calibration(device, args.image)
            cal_elapsed = time.perf_counter() - cal_start
        else:
            raise
    elapsed = time.perf_counter() - start

    if device == "mps":
        torch.mps.synchronize()

    camera_cpu = camera.cpu()
    gravity_cpu = gravity.cpu()
    horizon = horizon_line_px(camera_cpu, gravity_cpu)
    horizon_rel = (horizon[0] / float(camera_cpu.size[0, 1].item()), horizon[1] / float(camera_cpu.size[0, 1].item()))

    up_conf = out["up_confidence"].detach().cpu()
    lat_conf = out["latitude_confidence"].detach().cpu()
    combined_conf = torch.minimum(up_conf, lat_conf)
    rss_value_mib, rss_value_raw = rss_mib()

    calibration = {
        "scene": "NiBiRu Harbor 06A",
        "image": str(args.image.relative_to(ROOT)),
        "repo": {
            "name": "cvg/GeoCalib",
            "revision": repo_meta["commit"],
            "tag": repo_meta["tag"],
            "license": "Apache-2.0",
        },
        "weights": {
            "path": str(args.weights.relative_to(ROOT)),
            "sha256": sha256(args.weights),
            "license": "CC BY 4.0",
            "source": "https://github.com/cvg/GeoCalib/releases/download/v1.0/geocalib-pinhole.tar",
        },
        "runtime": {
            "device": device,
            "fallback": fallback,
            "elapsed_seconds": elapsed,
            "calibration_seconds": cal_elapsed,
            "rss_mib": rss_value_mib,
            "rss_raw": rss_value_raw,
        },
        "camera": {
            "model": "pinhole",
            "size_px": [int(round(float(camera_cpu.size[0, 0].item()))), int(round(float(camera_cpu.size[0, 1].item())))],
            "principal_point_px": [
                int(round(float(camera_cpu.size[0, 0].item() / 2.0))),
                int(round(float(camera_cpu.size[0, 1].item() / 2.0))),
            ],
            "fx_px": as_float(camera_cpu.f[0, 0]),
            "fy_px": as_float(camera_cpu.f[0, 1]),
            "hfov_rad": as_float(camera_cpu.hfov),
            "hfov_deg": math.degrees(as_float(camera_cpu.hfov)),
            "vfov_rad": as_float(camera_cpu.vfov),
            "vfov_deg": math.degrees(as_float(camera_cpu.vfov)),
        },
        "gravity": {
            "roll_rad": as_float(gravity_cpu.roll),
            "roll_deg": math.degrees(as_float(gravity_cpu.roll)),
            "pitch_rad": as_float(gravity_cpu.pitch),
            "pitch_deg": math.degrees(as_float(gravity_cpu.pitch)),
            "vec3": tensor_list(gravity_cpu.vec3d[0]),
        },
        "horizon": {
            "left_px": as_float(horizon[0]),
            "right_px": as_float(horizon[1]),
            "mean_px": float((horizon[0] + horizon[1]) / 2.0),
            "left_rel": as_float(horizon_rel[0]),
            "right_rel": as_float(horizon_rel[1]),
            "mean_rel": float((horizon_rel[0] + horizon_rel[1]) / 2.0),
        },
        "uncertainty": {
            "roll_rad": as_float(out["roll_uncertainty"]),
            "pitch_rad": as_float(out["pitch_uncertainty"]),
            "gravity_rad": as_float(out["gravity_uncertainty"]),
            "focal_px": as_float(out["focal_uncertainty"]),
            "vfov_rad": as_float(out["vfov_uncertainty"]),
        },
        "confidence": {
            "up_mean": float(up_conf.mean().item()),
            "latitude_mean": float(lat_conf.mean().item()),
            "combined_mean": float(combined_conf.mean().item()),
            "up_min": float(up_conf.min().item()),
            "latitude_min": float(lat_conf.min().item()),
        },
    }

    json_path = args.outdir / "camera-calibration.json"
    json_path.write_text(json.dumps(calibration, indent=2, sort_keys=True) + "\n")

    overlay_path = args.outdir / "camera-calibration-overlay.png"
    draw_overlay(args.image, overlay_path, (calibration["horizon"]["left_px"], calibration["horizon"]["right_px"]), calibration)

    summary = [
        f"revision={calibration['repo']['tag']}@{calibration['repo']['revision']}",
        f"weights_sha256={calibration['weights']['sha256']}",
        f"device={device}",
        f"fx={calibration['camera']['fx_px']:.3f}px fy={calibration['camera']['fy_px']:.3f}px",
        f"hfov={calibration['camera']['hfov_deg']:.3f}deg vfov={calibration['camera']['vfov_deg']:.3f}deg",
        f"roll={calibration['gravity']['roll_deg']:.4f}deg pitch={calibration['gravity']['pitch_deg']:.4f}deg",
        f"horizon_y={calibration['horizon']['left_px']:.2f}px..{calibration['horizon']['right_px']:.2f}px",
        f"confidence={calibration['confidence']['combined_mean']:.4f}",
        f"elapsed={calibration['runtime']['elapsed_seconds']:.3f}s",
        f"rss={calibration['runtime']['rss_mib']:.1f}MiB (raw {calibration['runtime']['rss_raw']:.0f})",
    ]
    (args.outdir / "camera-calibration.log").write_text("\n".join(summary) + "\n")

    print(json.dumps(calibration, indent=2, sort_keys=True))
    print(f"Wrote {json_path.relative_to(ROOT)}")
    print(f"Wrote {overlay_path.relative_to(ROOT)}")
    print(f"Wrote {(args.outdir / 'camera-calibration.log').relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
