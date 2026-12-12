#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Google Flow / Veo 云端素材 → 2.5D 像素风游戏贴图 & Sprite Sheet 一键转换工具
用法示例（本机推荐通过 uv 离线缓存零安装运行）：
  1) 单张静态法阵/纹理转像素贴图：
     uv run --offline --with pillow --with numpy python tools/flow-to-spritesheet.py image ^
       --input raw_rune.png --output assets/vfx/rune_thunder.png --size 128 --key black --palette thunder --preview

  2) Veo 动态特效视频转透明像素序列帧图集（自动抽帧、去黑底/绿幕、统一包围盒防抖、输出 PNG + JSON）：
     uv run --offline --with pillow --with numpy python tools/flow-to-spritesheet.py video ^
       --input raw_thunder.mp4 --output assets/vfx/thunder_burst.png --size 96 --fps 12 --max-frames 16 ^
       --key black --palette thunder --preview
"""

import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

# 与 src/vfx-shaders.js 保持一致的修仙七系 4 阶标准色板（暗边 -> 主色 -> 高亮 -> 核心白）
PALETTES = {
    "sword":   [(39, 76, 143),  (88, 184, 255), (196, 242, 255), (255, 255, 255)],
    "thunder": [(61, 28, 140),  (142, 99, 255), (215, 200, 255), (255, 255, 255)],
    "fire":    [(143, 29, 20),  (238, 76, 27),  (255, 190, 59),  (255, 248, 214)],
    "wood":    [(25, 94, 58),   (62, 196, 124), (168, 247, 196), (242, 255, 246)],
    "gold":    [(138, 75, 8),   (232, 164, 40), (255, 228, 132), (255, 255, 255)],
    "ice":     [(29, 61, 120),  (85, 168, 245), (189, 234, 255), (255, 255, 255)],
    "abyss":   [(42, 15, 59),   (124, 36, 168), (216, 85, 255),  (255, 210, 246)],
    "gray":    [(68, 68, 68),   (140, 140, 140),(210, 210, 210), (255, 255, 255)],
}


def key_background(rgba: np.ndarray, key_mode: str, threshold: float = 0.14) -> np.ndarray:
    """去除黑底/绿幕/白底并反溢色，输出 float32 0..1 RGBA"""
    arr = rgba.astype(np.float32) / 255.0
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]

    if key_mode == "none":
        return arr

    if key_mode == "auto":
        # 采样四角像素均色，判断偏黑、偏绿还是偏白
        h, w = r.shape
        corners = np.stack([
            arr[0:max(2, h // 20), 0:max(2, w // 20), :3].reshape(-1, 3),
            arr[0:max(2, h // 20), -max(2, w // 20):, :3].reshape(-1, 3),
            arr[-max(2, h // 20):, 0:max(2, w // 20), :3].reshape(-1, 3),
            arr[-max(2, h // 20):, -max(2, w // 20):, :3].reshape(-1, 3),
        ], axis=0).reshape(-1, 3)
        mean_rgb = corners.mean(axis=0)
        if mean_rgb.max() < 0.22:
            key_mode = "black"
        elif mean_rgb[1] > max(mean_rgb[0], mean_rgb[2]) + 0.12:
            key_mode = "green"
        elif mean_rgb.min() > 0.80:
            key_mode = "white"
        else:
            key_mode = "black"

    if key_mode == "black":
        # 纯黑底发光特效（最适合 Flow/Veo）：用最大通道亮度作为 Alpha，保留原始 RGB 亮度层次供后续色阶精准分离
        lum = np.maximum(np.maximum(r, g), b)
        new_a = np.clip((lum - threshold) / max(1e-4, 1.0 - threshold), 0.0, 1.0)
        new_a = np.power(new_a, 0.85) * a
        arr[..., 3] = new_a
    elif key_mode == "green":
        # 绿幕色键 + 绿溢色抑制（Despill）
        rb_max = np.maximum(r, b)
        green_excess = g - rb_max
        alpha_mask = 1.0 - np.clip((green_excess - threshold * 0.5) / max(1e-4, 0.35), 0.0, 1.0)
        arr[..., 1] = np.minimum(g, rb_max + 0.05)  # 去绿边
        arr[..., 3] = alpha_mask * a
    elif key_mode == "white":
        # 白底反抠（适合水墨/暗色符纹）
        whiteness = np.minimum(np.minimum(r, g), b)
        new_a = np.clip((1.0 - threshold - whiteness) / max(1e-4, 1.0 - threshold), 0.0, 1.0) * a
        arr[..., 3] = new_a

    return arr


def pixelize_and_quantize(
    arr_f: np.ndarray,
    target_size: int,
    palette_name: str,
    alpha_cut: float = 0.20,
    grayscale: bool = False,
) -> Image.Image:
    """将前景图严格压入目标像素网格，并按修仙色板硬量化（拒绝糊边）"""
    u8 = np.clip(arr_f * 255.0, 0, 255).astype(np.uint8)
    pil = Image.fromarray(u8, mode="RGBA")

    # 用 BOX/LANCZOS 先做面积平均降采样（保住细雷电与八卦细纹不丢失），再硬截断 Alpha 恢复像素锐度
    small = pil.resize((target_size, target_size), Image.Resampling.BOX)
    s = np.asarray(small, dtype=np.float32) / 255.0
    rgb, alpha = s[..., :3], s[..., 3]

    # 硬边界 + 极轻量两档像素 Alpha 量化（半透明处靠游戏 Shader Bayer 消散处理，此处干脆利落）
    valid = alpha >= alpha_cut
    out = np.zeros((target_size, target_size, 4), dtype=np.uint8)

    if not np.any(valid):
        return Image.fromarray(out, mode="RGBA")

    # 使用感知亮度（而非 max 通道）分离彩色电晕与灼白核心：紫/蓝/红主色不会过早冲顶变白
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    max_c = np.maximum(np.maximum(rgb[..., 0], rgb[..., 1]), rgb[..., 2])
    energy_raw = 0.65 * lum + 0.35 * max_c
    norm_e = np.clip(energy_raw, 0.0, 1.0)

    if grayscale:
        # 静态灰度图（如法阵）保留高对比度满幅，便于 Shader 驱动清晰符文
        peak = float(np.percentile(max_c[valid], 96)) if np.any(valid) else 1.0
        n_gray = np.clip(max_c / max(peak, 0.25), 0.0, 1.0)
        q = np.floor(np.clip(n_gray * 3.999, 0, 3)) / 3.0
        g_u8 = np.clip(q * 255.0, 0, 255).astype(np.uint8)
        out[..., 0] = g_u8
        out[..., 1] = g_u8
        out[..., 2] = g_u8
    elif palette_name and palette_name != "keep":
        pal = np.array(PALETTES[palette_name], dtype=np.uint8)
        # 非线性 4 阶阈值：暗边(0..0.34) / 浓郁主色(0.34..0.64) / 亮紫副色(0.64..0.86) / 灼白电核(0.86..1.0)
        idx = np.where(norm_e < 0.34, 0, np.where(norm_e < 0.64, 1, np.where(norm_e < 0.86, 2, 3)))
        idx = np.clip(idx, 0, len(pal) - 1)
        out[..., :3] = pal[idx]
    else:
        # 保留原色但压成 6 阶像素色块，去 AI 油画平滑味
        q_rgb = np.round(rgb * 5.0) / 5.0
        out[..., :3] = np.clip(q_rgb * 255.0, 0, 255).astype(np.uint8)

    # 量化 Alpha：全透(0) / 边缘(170) / 实心(255)
    out_a = np.where(alpha >= min(0.55, alpha_cut + 0.22), 255, np.where(valid, 175, 0)).astype(np.uint8)
    out[..., 3] = out_a
    # 清理完全透明像素的脏 RGB
    out[out_a == 0, :3] = 0
    return Image.fromarray(out, mode="RGBA")


def compute_bbox(arr_f: np.ndarray, alpha_thresh: float = 0.18):
    mask = arr_f[..., 3] >= alpha_thresh
    if not np.any(mask):
        return None
    ys, xs = np.where(mask)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def crop_square_centered(arr_f: np.ndarray, bbox, pad_ratio: float = 0.08, anchor: str = "center") -> np.ndarray:
    """按统一包围盒裁成居中正方形，保证动画不漂移、法阵正圆不拉伸"""
    h, w = arr_f.shape[:2]
    if bbox is None:
        side = min(h, w)
        return np.zeros((side, side, 4), dtype=np.float32)

    x0, y0, x1, y1 = bbox
    bw, bh = x1 - x0, y1 - y0
    side = int(math.ceil(max(bw, bh) * (1.0 + pad_ratio * 2)))
    side = max(side, 8)
    canvas = np.zeros((side, side, 4), dtype=np.float32)

    cx = (x0 + x1) * 0.5
    if anchor == "bottom":
        cy_dst = side - int(side * pad_ratio) - bh * 0.5
    else:
        cy_dst = side * 0.5
    cy = (y0 + y1) * 0.5

    dx = int(round(side * 0.5 - cx))
    dy = int(round(cy_dst - cy))

    src_x0 = max(0, -dx)
    src_y0 = max(0, -dy)
    src_x1 = min(w, side - dx)
    src_y1 = min(h, side - dy)

    dst_x0 = src_x0 + dx
    dst_y0 = src_y0 + dy
    dst_x1 = dst_x0 + (src_x1 - src_x0)
    dst_y1 = dst_y0 + (src_y1 - src_y0)

    if src_x1 > src_x0 and src_y1 > src_y0:
        canvas[dst_y0:dst_y1, dst_x0:dst_x1] = arr_f[src_y0:src_y1, src_x0:src_x1]
    return canvas


def save_preview_4x(img: Image.Image, out_path: Path, cols: int = 1, rows: int = 1):
    """生成深色棋盘格底的 4 倍最近邻放大质检图，便于肉眼或 AI 逐像素巡检"""
    scale = max(2, min(6, 512 // max(img.width, img.height) + 1))
    if cols > 1 or rows > 1:
        scale = max(2, min(4, 1024 // max(img.width, img.height)))
    pw, ph = img.width * scale, img.height * scale
    bg = Image.new("RGBA", (pw, ph), (22, 24, 34, 255))
    draw = ImageDraw.Draw(bg)
    tile = 16
    for y in range(0, ph, tile):
        for x in range(0, pw, tile):
            if ((x // tile) + (y // tile)) % 2 == 0:
                draw.rectangle([x, y, x + tile - 1, y + tile - 1], fill=(32, 35, 48, 255))
    up = img.resize((pw, ph), Image.Resampling.NEAREST)
    bg.alpha_composite(up)
    if cols > 1 or rows > 1:
        cw, ch = pw / cols, ph / rows
        for c in range(1, cols):
            draw.line([(int(c * cw), 0), (int(c * cw), ph)], fill=(90, 220, 255, 140), width=1)
        for r in range(1, rows):
            draw.line([(0, int(r * ch)), (pw, int(r * ch))], fill=(90, 220, 255, 140), width=1)
    preview_path = out_path.with_name(out_path.stem + "_preview.png")
    bg.save(preview_path, "PNG")
    return preview_path


def cmd_image(args):
    src = Image.open(args.input).convert("RGBA")
    arr = key_background(np.asarray(src), args.key, args.threshold)
    bbox = None if args.no_crop else compute_bbox(arr, args.alpha_cut * 0.7)
    if bbox is not None:
        arr = crop_square_centered(arr, bbox, pad_ratio=args.pad, anchor=args.anchor)
    else:
        # 未裁切时补成居中正方形防变形
        h, w = arr.shape[:2]
        arr = crop_square_centered(arr, (0, 0, w, h), pad_ratio=0.0, anchor=args.anchor)

    out_img = pixelize_and_quantize(arr, args.size, args.palette, args.alpha_cut, args.grayscale)
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(out_path, "PNG", optimize=True)

    meta = {
        "type": "pixel_texture",
        "size": args.size,
        "key": args.key,
        "palette": "grayscale" if args.grayscale else args.palette,
        "source": Path(args.input).name,
        "bytes": out_path.stat().st_size,
    }
    if args.meta:
        out_path.with_suffix(".json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    prev = save_preview_4x(out_img, out_path) if args.preview else None
    print(f"OK image -> {out_path} ({args.size}x{args.size}, {meta['bytes']/1024:.1f} KB)" + (f" | preview: {prev}" if prev else ""))


def cmd_video(args):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        sys.exit("错误：未找到 ffmpeg，请确认已在 PATH 中。")

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="flow_vfx_") as tmp:
        tmp_dir = Path(tmp)
        ff_cmd = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error"]
        if args.start > 0:
            ff_cmd += ["-ss", str(args.start)]
        ff_cmd += ["-i", str(args.input)]
        if args.duration > 0:
            ff_cmd += ["-t", str(args.duration)]
        ff_cmd += ["-vf", f"fps={args.fps}", str(tmp_dir / "f_%04d.png")]
        subprocess.run(ff_cmd, check=True)

        raw_files = sorted(tmp_dir.glob("f_*.png"))
        if not raw_files:
            sys.exit("错误：ffmpeg 未能抽出任何帧，请检查视频路径与起止时间。")

        # 逐帧抠底并统计全序列联合包围盒（锁死中心防止特效抖动）
        keyed_frames = []
        union_bbox = None
        for fp in raw_files:
            im = Image.open(fp).convert("RGBA")
            arr = key_background(np.asarray(im), args.key, args.threshold)
            bb = compute_bbox(arr, args.alpha_cut * 0.75)
            keyed_frames.append((arr, bb))

        # 剔除首尾完全空白的帧
        valid_indices = [i for i, (_, bb) in enumerate(keyed_frames) if bb is not None]
        if not valid_indices:
            sys.exit("错误：去背后所有帧均为空，请调低 --threshold 或检查 --key 模式。")
        first_i, last_i = valid_indices[0], valid_indices[-1]
        trimmed = keyed_frames[first_i : last_i + 1]

        # 若帧数超过 max_frames，均匀抽样保留首尾关键形态
        if args.max_frames > 0 and len(trimmed) > args.max_frames:
            pick = np.linspace(0, len(trimmed) - 1, args.max_frames).round().astype(int)
            trimmed = [trimmed[i] for i in pick]

        for _, bb in trimmed:
            if bb is None:
                continue
            if union_bbox is None:
                union_bbox = list(bb)
            else:
                union_bbox[0] = min(union_bbox[0], bb[0])
                union_bbox[1] = min(union_bbox[1], bb[1])
                union_bbox[2] = max(union_bbox[2], bb[2])
                union_bbox[3] = max(union_bbox[3], bb[3])

        # 统一裁切并像素化每一帧
        pixel_frames = []
        for arr, _ in trimmed:
            sq = crop_square_centered(arr, tuple(union_bbox), pad_ratio=args.pad, anchor=args.anchor)
            pf = pixelize_and_quantize(sq, args.size, args.palette, args.alpha_cut, args.grayscale)
            pixel_frames.append(pf)

        n = len(pixel_frames)
        cols = args.cols if args.cols > 0 else math.ceil(math.sqrt(n))
        rows = math.ceil(n / cols)
        sheet = Image.new("RGBA", (cols * args.size, rows * args.size), (0, 0, 0, 0))
        for i, pf in enumerate(pixel_frames):
            c, r = i % cols, i // cols
            sheet.paste(pf, (c * args.size, r * args.size))

        sheet.save(out_path, "PNG", optimize=True)
        meta = {
            "type": "flipbook_spritesheet",
            "cols": cols,
            "rows": rows,
            "frames": n,
            "fps": args.fps,
            "frameSize": args.size,
            "sheetWidth": sheet.width,
            "sheetHeight": sheet.height,
            "palette": "grayscale" if args.grayscale else args.palette,
            "source": Path(args.input).name,
            "bytes": out_path.stat().st_size,
        }
        meta_path = out_path.with_suffix(".json")
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        prev = save_preview_4x(sheet, out_path, cols=cols, rows=rows) if args.preview else None
        print(
            f"OK video -> {out_path} ({cols}x{rows}, {n} frames @ {args.size}px, {meta['bytes']/1024:.1f} KB) "
            f"| meta: {meta_path}" + (f" | preview: {prev}" if prev else "")
        )


def build_parser():
    p = argparse.ArgumentParser(description="Google Flow/Veo 素材转 2.5D 像素游戏贴图/序列帧图集")
    sub = p.add_subparsers(dest="cmd", required=True)

    def add_common(sp):
        sp.add_argument("--input", "-i", required=True, help="输入图片或视频路径")
        sp.add_argument("--output", "-o", required=True, help="输出 PNG 路径")
        sp.add_argument("--size", type=int, default=96, help="单帧像素宽高（默认 96）")
        sp.add_argument("--key", choices=["black", "green", "white", "auto", "none"], default="black", help="去背模式")
        sp.add_argument("--threshold", type=float, default=0.14, help="去背阈值 0..1（默认 0.14）")
        sp.add_argument("--alpha-cut", type=float, default=0.20, help="像素化后硬裁透明阈值（默认 0.20）")
        sp.add_argument("--palette", choices=list(PALETTES.keys()) + ["keep"], default="keep", help="强制锁修仙色板或 keep 保留原色")
        sp.add_argument("--grayscale", action="store_true", help="输出 4 阶灰度图供引擎 Shader 一键五行换色")
        sp.add_argument("--pad", type=float, default=0.06, help="包围盒外留白比例（默认 0.06）")
        sp.add_argument("--anchor", choices=["center", "bottom"], default="center", help="居中或底边对齐")
        sp.add_argument("--preview", action="store_true", help="同步输出放大棋盘格质检图 *_preview.png")

    sp_img = sub.add_parser("image", help="静态图转像素贴图（法阵/纹理/刀光）")
    add_common(sp_img)
    sp_img.add_argument("--no-crop", action="store_true", help="不做前景裁边，保持原构图")
    sp_img.add_argument("--meta", action="store_true", help="输出同名 JSON 元数据")
    sp_img.set_defaults(func=cmd_image)

    sp_vid = sub.add_parser("video", help="动态视频抽帧转透明像素 Flipbook 图集")
    add_common(sp_vid)
    sp_vid.add_argument("--fps", type=float, default=12.0, help="抽帧率（像素风推荐 10~12 FPS）")
    sp_vid.add_argument("--start", type=float, default=0.0, help="截取起始秒数")
    sp_vid.add_argument("--duration", type=float, default=0.0, help="截取时长秒数（0 表示全程）")
    sp_vid.add_argument("--max-frames", type=int, default=16, help="最大帧数，超出自动均匀抽帧（默认 16）")
    sp_vid.add_argument("--cols", type=int, default=0, help="图集列数（0 表示自动近正方形排布）")
    sp_vid.set_defaults(func=cmd_video)
    return p


if __name__ == "__main__":
    args = build_parser().parse_args()
    args.func(args)
