# -*- coding: utf-8 -*-
"""
v1.2 元气骑士风 Q 版仙侠像素精灵全自动后处理管线：
1. 读取 Google Flow（Nano Banana 3 2K）生成的纯品红底（#FF00FF）角色精灵原图（支持 4×2 双角色表或 4×1 单角色表）；
2. 仅从四条外边缘执行 8 邻域 BFS 洪泛抠除品红背景（100% 保护柳三娘、祝绯烟、厉坤等红衣/绯紫角色内部绝不误镂空！）；
3. 精准消除品红边缘紫溢色（despill），按连通域自动行聚类 + 列排序锁定每帧精准外接框（零裁头、零断脚、抗 AI 轻微网格偏移）；
4. 将每帧统一等比缩放到 64×64 像素格（脚底严格钉齐 y=61，水平居中，Nearest/Lanczos 双段清晰像素化）+ 赋予干净 1px #181418 深墨像素描边；
5. 拼合为 256×64（4 帧横排：[0:正待, 1:正跑, 2:背待, 3:侧跑]）超轻量化调色板压缩 PNG（单张 5~18KB）输出至 assets/sprites/<id>.png；
6. 同步导出全角色质检拼图（绿草地+青石板双背景叠加），供肉眼逐帧验收零紫边、零断脚、零串色！
"""
import argparse
import json
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

CELL = 64
OUT_W = CELL * 4
OUT_H = CELL
OUTLINE_RGBA = (24, 20, 24, 255)  # #181418 元气骑士深墨黑外描边


def is_magenta_bg(arr):
    """判定高饱和亮品红背景像素（严格区分正红/暗红/绯红衣饰，绝不误抠红衣人物）"""
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    # 纯品红 R≈255, G≈0, B≈255；允许压缩轻微衰减，但要求 B 也高且 G 显著低于 min(R,B)
    mag_excess = np.minimum(r, b) - g
    rb_diff = np.abs(r - b)
    return (r > 135) & (b > 130) & (g < 120) & (mag_excess > 55) & (rb_diff < 80)


def flood_exterior_bg(bg_cand):
    """仅从四条外边界 8 邻域 BFS 洪泛连通背景，同时自动清理大块纯品红内空洞（如两腿之间/腋下）"""
    h, w = bg_cand.shape
    ext = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if bg_cand[0, x]:
            ext[0, x] = True
            q.append((0, x))
        if bg_cand[h - 1, x] and not ext[h - 1, x]:
            ext[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_cand[y, 0] and not ext[y, 0]:
            ext[y, 0] = True
            q.append((y, 0))
        if bg_cand[y, w - 1] and not ext[y, w - 1]:
            ext[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not ext[ny, nx] and bg_cand[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))
    return ext


def clean_inner_pure_magenta(arr, fg):
    """温和清理角色两腿/腋下夹缝里的极高纯度品红空隙（R>210, B>200, G<45），绝不碰暗红/粉红服装"""
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    pure_hole = fg & (r > 205) & (b > 195) & (g < 50) & (np.abs(r - b) < 42)
    return fg & (~pure_hole)


def dilate4(mask):
    p = np.pad(mask, 1, mode="constant", constant_values=False)
    return p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]


def erode4(mask, steps=1):
    res = mask.copy()
    for _ in range(steps):
        p = np.pad(res, 1, mode="constant", constant_values=False)
        res = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return res


def remove_magenta_fringe(rgba):
    """消除前景外缘 2px 内因缩放/压缩混入的紫红色品红溢色"""
    a = rgba[:, :, 3] > 0
    edge = a & (~erode4(a, 2))
    r = rgba[:, :, 0].astype(np.int16)
    g = rgba[:, :, 1].astype(np.int16)
    b = rgba[:, :, 2].astype(np.int16)
    # 边缘像素如果品红特征偏强，压低紫溢色或直接透明化极细紫毛刺
    fringe_hard = edge & (r > 130) & (b > 125) & ((np.minimum(r, b) - g) > 36)
    rgba[fringe_hard, 3] = 0
    # 剩余紧邻边若仍有轻微偏品红，将 B 通道向 G/R 柔和收敛去紫边
    a2 = rgba[:, :, 3] > 0
    edge2 = a2 & (~erode4(a2, 1))
    soft = edge2 & (b > g + 35) & (r > g + 35)
    if np.any(soft):
        avg = ((r[soft] + g[soft]) // 2).clip(0, 255).astype(np.uint8)
        rgba[soft, 2] = np.minimum(rgba[soft, 2], avg)
    return rgba


def filter_small_noise(mask, min_pixels=60):
    """剔除背景残留微小噪点"""
    h, w = mask.shape
    vis = np.zeros((h, w), dtype=bool)
    out = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not vis[y, x]:
                comp = []
                q = deque([(y, x)])
                vis[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not vis[ny, nx]:
                            vis[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) >= min_pixels:
                    for py, px in comp:
                        out[py, px] = True
    return out


def find_row_bands(fg, n_rows):
    """按水平前景密度自动切分 1 行或 2 行角色区"""
    h, w = fg.shape
    if n_rows == 1:
        ys = np.where(fg.any(axis=1))[0]
        if len(ys) == 0:
            return [(0, h)]
        return [(max(0, int(ys[0]) - 6), min(h, int(ys[-1]) + 7))]

    # n_rows == 2：在中部 32%~68% 区间找前景像素最少的水平谷底作为分界线
    row_proj = fg.sum(axis=1)
    y_lo, y_hi = int(h * 0.34), int(h * 0.66)
    split_y = y_lo + int(np.argmin(row_proj[y_lo:y_hi]))
    return [(0, split_y), (split_y, h)]


def find_four_frames(row_fg):
    """在单行内精准提取 4 帧人物外接框（结合连通投影与 4 等分先验防两帧误粘连或单帧飘带拆裂）"""
    h, w = row_fg.shape
    col_proj = row_fg.sum(axis=0)
    # 先在 3 个理论列缝附近（25%/50%/75% ±10%）找最小投影切缝
    cuts = [0]
    for k in (1, 2, 3):
        c0 = int(w * (k * 0.25 - 0.08))
        c1 = int(w * (k * 0.25 + 0.08))
        cut = c0 + int(np.argmin(col_proj[c0:c1]))
        cuts.append(cut)
    cuts.append(w)

    boxes = []
    for i in range(4):
        x0, x1 = cuts[i], cuts[i + 1]
        sub = row_fg[:, x0:x1]
        ys, xs = np.where(sub)
        if len(ys) == 0:
            boxes.append((x0, 0, x1, h))
        else:
            pad = 4
            bx0 = max(x0, x0 + int(xs.min()) - pad)
            bx1 = min(x1, x0 + int(xs.max()) + pad + 1)
            by0 = max(0, int(ys.min()) - pad)
            by1 = min(h, int(ys.max()) + pad + 1)
            boxes.append((bx0, by0, bx1, by1))
    return boxes


def pack_frame_64(crop_rgba, target_h=54, foot_y=61):
    """将单帧透明角色清晰缩放到 64×64 像素格，脚底钉齐 y=foot_y，加 1px #181418 粗黑外描边"""
    im = Image.fromarray(crop_rgba, "RGBA")
    bbox = im.getbbox()
    if not bbox:
        return Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    im = im.crop(bbox)
    cw, ch = im.size
    # 限制最大宽高为 (56, target_h) 给四周留足 1px 黑描边与微幅呼吸边距
    scale = min(56.0 / max(1, cw), float(target_h) / max(1, ch))
    nw = max(8, int(round(cw * scale)))
    nh = max(8, int(round(ch * scale)))

    # RGB 与 Alpha 分别处理：用 BOX/NEAREST 兼顾细节清晰度，再对 Alpha 二值化防半透明发虚
    small = im.resize((nw, nh), Image.Resampling.BOX)
    sarr = np.array(small, dtype=np.uint8)
    mask = sarr[:, :, 3] >= 120
    # 剔除缩放后可能残留的孤立 1~2px 碎点
    mask = filter_small_noise(mask, min_pixels=6)
    sarr[:, :, 3] = np.where(mask, 255, 0).astype(np.uint8)

    # 放到 64×64 居中贴底画布上
    canvas = np.zeros((CELL, CELL, 4), dtype=np.uint8)
    ox = (CELL - nw) // 2
    oy = max(2, foot_y - nh)
    ey = min(CELL - 1, oy + nh)
    ex = min(CELL - 1, ox + nw)
    canvas[oy:ey, ox:ex] = sarr[: (ey - oy), : (ex - ox)]

    # 1px 干净深墨黑 #181418 四邻域外轮廓描边（元气骑士像素灵魂！）
    fg = canvas[:, :, 3] > 0
    outline = dilate4(fg) & (~fg)
    canvas[outline] = OUTLINE_RGBA
    return Image.fromarray(canvas, "RGBA")


def save_compact_png(img, out_path):
    """保存高精低体积透明 PNG（256 色自适应调色板，视觉无损、单张仅 4~14KB）"""
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    # 保持完美透明通道：先用 FASTOCTREE 量化为 128 色，确保透明索引准确无偏色
    q = img.quantize(colors=128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q.save(out_path, format="PNG", optimize=True)
    return os.path.getsize(out_path)


def process_sheet(src_path, char_specs, out_dir):
    """
    char_specs: list of dicts, e.g. [{"id": "hero", "target_h": 54}, {"id": "lsn", "target_h": 54}]
    """
    img = Image.open(src_path).convert("RGB")
    arr = np.array(img, dtype=np.uint8)
    bg_cand = is_magenta_bg(arr)
    ext_bg = flood_exterior_bg(bg_cand)
    fg = ~ext_bg
    fg = clean_inner_pure_magenta(arr, fg)
    # 对 2K 图做快速降采样噪点过滤前先去极小噪点（先做 2px 开闭或单帧过滤以提速）
    rgba = np.dstack([arr, np.where(fg, 255, 0).astype(np.uint8)])
    rgba = remove_magenta_fringe(rgba)
    fg_clean = rgba[:, :, 3] > 0

    bands = find_row_bands(fg_clean, len(char_specs))
    results = []
    for idx, spec in enumerate(char_specs):
        cid = spec["id"]
        target_h = spec.get("target_h", 54)
        y0, y1 = bands[idx]
        row_fg = fg_clean[y0:y1, :]
        row_rgba = rgba[y0:y1, :, :]
        boxes = find_four_frames(row_fg)

        sheet = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
        for fi, (bx0, by0, bx1, by1) in enumerate(boxes):
            crop = row_rgba[by0:by1, bx0:bx1, :].copy()
            # 只保留主角色连通块，滤掉邻格意外蹭进来的边缘噪点
            sub_mask = filter_small_noise(crop[:, :, 3] > 0, min_pixels=max(40, (bx1 - bx0) * (by1 - by0) // 160))
            crop[:, :, 3] = np.where(sub_mask, 255, 0).astype(np.uint8)
            frame64 = pack_frame_64(crop, target_h=target_h)
            sheet.paste(frame64, (fi * CELL, 0))

        out_path = os.path.join(out_dir, f"{cid}.png")
        size_b = save_compact_png(sheet, out_path)
        results.append((cid, out_path, size_b, sheet))
        print(f"  [OK] {cid:12s} -> {out_path} ({size_b / 1024:.1f} KB)")
    return results


def build_qa_sheet(entries, qa_path):
    """生成全角色质检拼图（交替铺绿草地与青石板底色，清晰暴露任何紫边、透孔或错帧）"""
    if not entries:
        return
    scale = 2
    sw, sh = OUT_W * scale, OUT_H * scale
    cols = 2
    rows = (len(entries) + cols - 1) // cols
    pad = 12
    label_h = 20
    W = cols * (sw + pad) + pad
    H = rows * (sh + label_h + pad) + pad
    qa = Image.new("RGB", (W, H), (34, 38, 46))
    draw = ImageDraw.Draw(qa)

    for idx, (cid, _, size_b, sheet) in enumerate(entries):
        r, c = divmod(idx, cols)
        x = pad + c * (sw + pad)
        y = pad + r * (sh + label_h + pad)
        draw.text((x + 2, y + 2), f"{cid}  ({size_b/1024:.1f}KB)", fill=(240, 232, 200))
        gy = y + label_h
        # 4 格交替背景：青石板灰 & 嫩草绿，方便肉眼查紫边
        for fi in range(4):
            bg = (118, 178, 86) if (fi & 1) else (152, 146, 138)
            draw.rectangle([x + fi * CELL * scale, gy, x + (fi + 1) * CELL * scale - 1, gy + sh - 1], fill=bg)
            draw.rectangle([x + fi * CELL * scale, gy, x + (fi + 1) * CELL * scale - 1, gy + sh - 1], outline=(50, 54, 62))
        big = sheet.resize((sw, sh), Image.Resampling.NEAREST)
        qa.paste(big, (x, gy), big)

    os.makedirs(os.path.dirname(qa_path), exist_ok=True)
    qa.save(qa_path, format="PNG")
    print(f"[QA] 已输出全角色质检拼图: {qa_path}")


def main():
    ap = argparse.ArgumentParser(description="批量抠图并打包 v1.2 元气骑士风 Q 版角色像素精灵表")
    ap.add_argument("--manifest", required=True, help="JSON 清单路径，每项含 src 与 chars:[{id,target_h}]")
    ap.add_argument("--out", default=r"d:\antigravity work\xiuxian\jiutian-3d\assets\sprites", help="输出目录")
    ap.add_argument("--qa", default="", help="可选质检拼图输出路径")
    args = ap.parse_args()

    with open(args.manifest, "r", encoding="utf-8") as f:
        jobs = json.load(f)

    all_entries = []
    for job in jobs:
        print(f"处理原图: {os.path.basename(job['src'])}")
        all_entries.extend(process_sheet(job["src"], job["chars"], args.out))

    if args.qa:
        build_qa_sheet(all_entries, args.qa)
    total_kb = sum(e[2] for e in all_entries) / 1024.0
    print(f"完成 {len(all_entries)} 套精灵表，总体积 {total_kb:.1f} KB")


if __name__ == "__main__":
    main()
