# -*- coding: utf-8 -*-
"""
将 4 张 1024x1024 2x2 国风仙侠半身立绘原图精准切分、洪泛去品红背景、消除 JPG 边缘紫溢色、
对齐 (256x256, y:[10..255], 适配 ui.js (32,6,192,192) 头像框)、赋予干净锐利的 #1c1816 深墨像素轮廓，
批量输出 15 张透明 PNG 至 assets/portraits/*.png，并导出质检总览图。
"""
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

ARTIFACT_DIR = r"C:\Users\tcbhls\.gemini\antigravity\brain\fa2aba91-b2d7-45a8-be7b-e09e0efdd615"
OUT_DIR = r"d:\antigravity work\xiuxian\jiutian-3d\assets\portraits"
QA_OUT = os.path.join(ARTIFACT_DIR, "scratch", "portraits_15_qa.png")

SHEETS = [
    (
        os.path.join(ARTIFACT_DIR, "sheet1_portraits_2x2_1797059829573.jpg"),
        [("ay", 0, 0), ("sxc", 1, 0), ("wxz", 0, 1), ("han", 1, 1)],
    ),
    (
        os.path.join(ARTIFACT_DIR, "sheet2_1797059827718.jpg"),
        [("zdc", 0, 0), ("swl", 1, 0), ("hsl", 0, 1), ("sy", 1, 1)],
    ),
    (
        os.path.join(ARTIFACT_DIR, "xianxia_npc_portraits_sheet_1_1797059884069.jpg"),
        [("wsx", 0, 0), ("msz", 1, 0), ("wts", 0, 1), ("zzs", 1, 1)],
    ),
    (
        os.path.join(ARTIFACT_DIR, "npc_portraits_sheet_2_1797059924141.jpg"),
        [("gl", 0, 0), ("lxc", 1, 0), ("boss", 0, 1)],
    ),
]


def is_magenta_bg(arr):
    """判定高饱和亮品红背景像素（容忍 JPG 块压缩伪影，同时绝不误伤暗红甲胄或肤色）"""
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    # 品红核心特征：R 与 B 均高、G 显著偏低，且 R 与 B 接近
    mag_excess = np.minimum(r, b) - g
    rb_diff = np.abs(r - b)
    return (r > 130) & (b > 125) & (g < 125) & (mag_excess > 58) & (rb_diff < 85)


def flood_exterior_bg(bg_cand):
    """仅从四条边界向内洪泛连通背景，100% 杜绝角色内部误镂空"""
    h, w = bg_cand.shape
    ext = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if bg_cand[0, x]:
            ext[0, x] = True
            q.append((0, x))
        if bg_cand[h - 1, x]:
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


def erode_mask(fg, iters=1):
    res = fg.copy()
    for _ in range(iters):
        p = np.pad(res, 1, mode="constant", constant_values=False)
        res = (
            p[1:-1, 1:-1]
            & p[:-2, 1:-1]
            & p[2:, 1:-1]
            & p[1:-1, :-2]
            & p[1:-1, 2:]
        )
    return res


def dilate_mask(fg):
    p = np.pad(fg, 1, mode="constant", constant_values=False)
    return (
        p[1:-1, 1:-1]
        | p[:-2, 1:-1]
        | p[2:, 1:-1]
        | p[1:-1, :-2]
        | p[1:-1, 2:]
    )


def keep_main_components(fg, min_pixels=80):
    """去除边缘孤立噪点，保留人物主体与紧邻的发光草叶星点"""
    h, w = fg.shape
    vis = np.zeros((h, w), dtype=bool)
    out = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if fg[y, x] and not vis[y, x]:
                comp = []
                q = deque([(y, x)])
                vis[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not vis[ny, nx]:
                            vis[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) >= min_pixels:
                    for cy, cx in comp:
                        out[cy, cx] = True
    return out


def despill_magenta_border(rgb, fg):
    """对紧贴背景 3px 内的像素彻底消除 JPG 品红串色，将其还原为深墨轮廓色"""
    out = rgb.copy().astype(np.int16)
    inner = erode_mask(fg, iters=3)
    border = fg & (~inner)
    r = out[:, :, 0]
    g = out[:, :, 1]
    b = out[:, :, 2]
    # 边界上凡带品红偏色（R、B 明显高于 G）的像素一律压回深墨褐 #1c1816
    tainted = border & ((np.minimum(r, b) - g) > 16)
    out[tainted, 0] = np.minimum(out[tainted, 0], g[tainted] + 12)
    out[tainted, 2] = np.minimum(out[tainted, 2], g[tainted] + 8)
    # 最外 1px 轮廓若偏亮紫直接收束为深墨色
    outer1 = fg & (~erode_mask(fg, iters=1))
    purple_edge = outer1 & ((r + b - 2 * g) > 24)
    out[purple_edge] = [28, 24, 22]
    return np.clip(out, 0, 255).astype(np.uint8)


def process_quadrant(quad_img, char_id):
    arr = np.array(quad_img.convert("RGB"))
    bg_cand = is_magenta_bg(arr)
    ext_bg = flood_exterior_bg(bg_cand)
    # 也清除被封闭在发丝/草叶/手臂镂空夹角里的品红空洞（任何自然服饰/肤色均不可能满足 min(R,B)-G > 68）
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    inner_holes = (r > 125) & (b > 125) & (g < 118) & ((np.minimum(r, b) - g) > 68)
    fg = (~ext_bg) & (~inner_holes)

    # 剥离最外层 2px 被 JPG 压缩混入品红的模糊过渡层
    fg = erode_mask(fg, iters=2)
    fg = keep_main_components(fg, min_pixels=45)
    clean_rgb = despill_magenta_border(arr, fg)

    ys, xs = np.where(fg)
    x0, x1 = xs.min(), xs.max()
    y0, y1 = ys.min(), ys.max()

    rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = clean_rgb
    rgba[:, :, 3] = np.where(fg, 255, 0).astype(np.uint8)
    crop = Image.fromarray(rgba[y0:y1 + 1, x0:x1 + 1], "RGBA")

    # 缩放对齐到 256x256（参考现有 hero.png / gqh.png：顶留 ~10px，底落在 ~252px，宽不超过 234px）
    cw, ch = crop.size
    # 留出外扩 1px 深墨轮廓的余量
    scale = min(232.0 / cw, 241.0 / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    # 预乘 alpha 缩放避免透明边界插值串色
    np_crop = np.array(crop).astype(np.float32)
    a_norm = np_crop[:, :, 3:4] / 255.0
    premul = np.concatenate([np_crop[:, :, :3] * a_norm, np_crop[:, :, 3:4]], axis=2).astype(np.uint8)
    resized_pre = np.array(Image.fromarray(premul, "RGBA").resize((nw, nh), Image.Resampling.LANCZOS)).astype(np.float32)
    ra = resized_pre[:, :, 3]
    fg_256 = ra >= 122.0
    safe_a = np.maximum(ra[:, :, None] / 255.0, 1e-4)
    unpremul_rgb = np.clip(resized_pre[:, :, :3] / safe_a, 0, 255).astype(np.uint8)

    canvas_rgb = np.zeros((256, 256, 3), dtype=np.uint8)
    canvas_fg = np.zeros((256, 256), dtype=bool)
    px = (256 - nw) // 2
    # 优先贴底 y_end = 253（若人物偏矮则居中偏上保证头部完美落入 (32,6,192,192) 裁切框）
    py = max(10, min(253 - nh, 16))
    if py + nh < 238:
        py = 246 - nh
    canvas_rgb[py:py + nh, px:px + nw] = unpremul_rgb
    canvas_fg[py:py + nh, px:px + nw] = fg_256

    # 添加 1px 纯正国风深墨外轮廓 (#1c1816 = RGB(28, 24, 22))，彻底消除任何残余锯齿杂边
    dilated = dilate_mask(canvas_fg)
    outline = dilated & (~canvas_fg)
    final_rgba = np.zeros((256, 256, 4), dtype=np.uint8)
    final_rgba[canvas_fg, :3] = canvas_rgb[canvas_fg]
    final_rgba[canvas_fg, 3] = 255
    final_rgba[outline] = [28, 24, 22, 255]

    out_im = Image.fromarray(final_rgba, "RGBA")
    ys2, xs2 = np.where(final_rgba[:, :, 3] > 0)
    print(f"[Portrait] {char_id:5s} -> 256x256 | bbox x:[{xs2.min():3d},{xs2.max():3d}] y:[{ys2.min():2d},{ys2.max():3d}]")
    return out_im


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(QA_OUT), exist_ok=True)
    results = []

    for sheet_path, items in SHEETS:
        sheet = Image.open(sheet_path).convert("RGB")
        sw, sh = sheet.size
        hw, hh = sw // 2, sh // 2
        for cid, gx, gy in items:
            quad = sheet.crop((gx * hw, gy * hh, (gx + 1) * hw, (gy + 1) * hh))
            im = process_quadrant(quad, cid)
            out_path = os.path.join(OUT_DIR, f"{cid}.png")
            im.save(out_path, optimize=True)
            results.append((cid, im))

    # 生成 5x3 质检总览图（左半浅底、右半仙侠对话框深褐底，叠加金色 (32,6,192,192) 小头像裁切框检查构图与零紫边）
    cols, rows = 5, 3
    cell = 272
    qa = Image.new("RGBA", (cols * cell, rows * cell), (28, 24, 22, 255))
    draw = ImageDraw.Draw(qa)
    for idx, (cid, im) in enumerate(results):
        cx = (idx % cols) * cell
        cy = (idx // cols) * cell
        # 左半亮米色底（检视无紫边）、右半深墨底（检视无白边）
        draw.rectangle([cx + 8, cy + 8, cx + 136, cy + 264], fill=(238, 230, 214, 255))
        draw.rectangle([cx + 136, cy + 8, cx + 264, cy + 264], fill=(32, 27, 24, 255))
        qa.alpha_composite(im, (cx + 8, cy + 8))
        # 绘制 ui.js 小头像裁切框 (32, 6, 192, 192)
        draw.rectangle([cx + 8 + 32, cy + 8 + 6, cx + 8 + 32 + 192, cy + 8 + 6 + 192], outline=(224, 179, 74, 200), width=2)
        draw.text((cx + 14, cy + 246), cid, fill=(224, 179, 74, 255))
    qa.save(QA_OUT)
    print(f"[QA Sheet] {QA_OUT} ({len(results)} portraits)")


if __name__ == "__main__":
    main()
