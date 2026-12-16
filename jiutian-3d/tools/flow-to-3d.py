# -*- coding: utf-8 -*-
r"""
《九天仙途》v2.2 · Google Flow 2K 原画三视图切分 + 云端多视图图生 3D（Hunyuan3D-2mv / 2.1 / TRELLIS）流水线

用法：
  1) 切分 Flow 2K 原图为高清透明三视图（front/back/side）：
     uv run --with pillow --with numpy python jiutian-3d/tools/flow-to-3d.py cut --sheets-dir "%TEMP%\jt_flow_2k\sheets" --out-dir "%TEMP%\jt_flow_2k\views"

  2) 调用图生 3D 引擎批量转带原画 UV 贴图的 .glb：
     uv run --with gradio_client --with pillow --with numpy python jiutian-3d/tools/flow-to-3d.py gen3d --views-dir "%TEMP%\jt_flow_2k\views" --out-dir "%TEMP%\jt_flow_2k\glb_raw" --ids hero,wolf,puppet --engine hunyuan2mv

设计要点：
- 严格保留 Flow 2K 原图原始高分辨率（单帧 ~620×680，填充至 1024×1024 居中透明画布），严禁缩成 64px 糊图！
- 沿用 8 邻域外边缘 BFS 抠纯品红底（#FF00FF）+ 内部高纯品红缝隙清理 + 2px 紫溢色消除，100% 保护红衣/绯袍/血煞角。
- 人形角色默认向多视图引擎喂入直立对称的 front + back（避免侧跑屈腿动作与直立正背冲突）；四足妖兽（wolf）额外喂入 side 侧面图完整重建躯干纵深与蓬松尾巴。
"""
import argparse
import json
import os
import shutil
import sys
import time
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

# 首批 15 位核心角色在 Flow 媒体库 16 张 2K 原图中的最优映射（已人工核对画质与正背一致性）
# (id, sheet_index, row_index, total_rows, is_quadruped, cn_name)
ROSTER_15 = [
    ("hero",       0,  0, 2, False, "青云主角"),
    ("bandit",     0,  1, 2, False, "红巾黑鳞匪"),
    ("sm",         2,  0, 2, False, "黑鳞沈墨"),
    ("wolf",       3,  1, 2, True,  "Q版灰狼"),
    ("zfy",        4,  0, 2, False, "半面具朱绯鸢"),
    ("puppet",     4,  1, 2, False, "黄符木头傀儡"),
    ("jxm",        6,  0, 2, False, "季小满"),
    ("qx",         6,  1, 2, False, "清虚真人"),
    ("ay",         9,  0, 2, False, "阿萤"),
    ("blood_lord", 8,  1, 2, False, "血煞尊主"),
    ("ycs",        10, 0, 2, False, "云裳"),
    ("boss",       10, 1, 2, False, "厉坤"),
    ("hero_sect",  12, 0, 2, False, "外门主角"),
    ("lsn",        12, 1, 2, False, "柳三娘"),
    ("siren_gen",  15, 0, 1, False, "海妖统领"),
]


def is_magenta_bg(arr):
    """判定纯品红背景像素，避开正红/暗红/紫黑服装。"""
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    mag_excess = np.minimum(r, b) - g
    rb_diff = np.abs(r - b)
    return (r > 135) & (b > 130) & (g < 120) & (mag_excess > 55) & (rb_diff < 82)


def flood_exterior_bg(bg_cand):
    """从四条外边缘执行 8 邻域 BFS/连通域洪泛抠除品红背景（优先 scipy C 加速）。"""
    try:
        from scipy.ndimage import label
        labeled, _ = label(bg_cand, structure=np.ones((3, 3), dtype=np.int8))
        border_ids = set(np.unique(labeled[0, :])) | set(np.unique(labeled[-1, :])) | \
                     set(np.unique(labeled[:, 0])) | set(np.unique(labeled[:, -1]))
        border_ids.discard(0)
        return np.isin(labeled, list(border_ids))
    except ImportError:
        pass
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
    """清理两腿/腋下/发丝封闭缝隙中的极高纯度品红空洞，不伤红衣。"""
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    pure_hole = fg & (r > 195) & (b > 185) & (g < 65) & (np.abs(r - b) < 48)
    return fg & (~pure_hole)


def erode4(mask, steps=1):
    res = mask.copy()
    for _ in range(steps):
        p = np.pad(res, 1, mode="constant", constant_values=False)
        res = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return res


def remove_magenta_fringe(rgba):
    """消除 2K JPG 压缩导致的前景外缘 2~3px 品红紫边溢色。"""
    a = rgba[:, :, 3] > 0
    edge = a & (~erode4(a, 3))
    r = rgba[:, :, 0].astype(np.int16)
    g = rgba[:, :, 1].astype(np.int16)
    b = rgba[:, :, 2].astype(np.int16)
    fringe_hard = edge & (r > 120) & (b > 115) & ((np.minimum(r, b) - g) > 32)
    rgba[fringe_hard, 3] = 0
    a2 = rgba[:, :, 3] > 0
    edge2 = a2 & (~erode4(a2, 2))
    soft = edge2 & (b > g + 28) & (r > g + 28)
    if np.any(soft):
        avg = ((r[soft] + g[soft]) // 2).clip(0, 255).astype(np.uint8)
        rgba[soft, 2] = np.minimum(rgba[soft, 2], avg)
    return rgba


def filter_largest_components(mask, min_ratio=0.008):
    """过滤背景碎点，只保留主角色连通分量（优先 scipy C 加速）。"""
    try:
        from scipy.ndimage import label
        labeled, n = label(mask)
        if n == 0:
            return mask
        counts = np.bincount(labeled.ravel())
        counts[0] = 0
        max_sz = int(counts.max())
        thresh = max(80, int(max_sz * min_ratio))
        keep = np.where(counts >= thresh)[0]
        return np.isin(labeled, keep)
    except ImportError:
        pass
    h, w = mask.shape
    vis = np.zeros((h, w), dtype=bool)
    comps = []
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
                comps.append(comp)
    if not comps:
        return mask
    max_sz = max(len(c) for c in comps)
    thresh = max(80, int(max_sz * min_ratio))
    out = np.zeros((h, w), dtype=bool)
    for c in comps:
        if len(c) >= thresh:
            for py, px in c:
                out[py, px] = True
    return out


def find_row_bands(fg, n_rows):
    h, _ = fg.shape
    if n_rows == 1:
        ys = np.where(fg.any(axis=1))[0]
        if len(ys) == 0:
            return [(0, h)]
        return [(max(0, int(ys[0]) - 10), min(h, int(ys[-1]) + 11))]
    row_proj = fg.sum(axis=1)
    y_lo, y_hi = int(h * 0.36), int(h * 0.64)
    split_y = y_lo + int(np.argmin(row_proj[y_lo:y_hi]))
    return [(0, split_y), (split_y, h)]


def find_four_frames(row_fg):
    h, w = row_fg.shape
    col_proj = row_fg.sum(axis=0)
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
            pad = 8
            bx0 = max(x0, x0 + int(xs.min()) - pad)
            bx1 = min(x1, x0 + int(xs.max()) + pad + 1)
            by0 = max(0, int(ys.min()) - pad)
            by1 = min(h, int(ys.max()) + pad + 1)
            boxes.append((bx0, by0, bx1, by1))
    return boxes


def pad_to_square_rgba(crop_rgba, canvas_size=1024, fill_ratio=0.80):
    """将抠净的高清角色帧等比居中置入 1024×1024 透明正方形画布（图生 3D 最优标准输入比例）。"""
    im = Image.fromarray(crop_rgba, "RGBA")
    bbox = im.getbbox()
    if not bbox:
        return Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    im = im.crop(bbox)
    cw, ch = im.size
    target = int(canvas_size * fill_ratio)
    scale = min(target / max(1, cw), target / max(1, ch))
    nw, nh = max(16, int(round(cw * scale))), max(16, int(round(ch * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    ox = (canvas_size - nw) // 2
    oy = (canvas_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def rgba_on_white(im_rgba):
    """合成纯白底 RGB 副本（供部分需要白底的图生 3D 模型使用）。"""
    bg = Image.new("RGB", im_rgba.size, (255, 255, 255))
    bg.paste(im_rgba, mask=im_rgba.split()[3])
    return bg


def find_sheet_file(sheets_dir, idx):
    for ext in ("png", "jpg", "jpeg", "webp"):
        p = os.path.join(sheets_dir, f"sheet_{idx:02d}.{ext}")
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"未找到 sheet_{idx:02d} 原图于 {sheets_dir}")


def cmd_cut(args):
    """切分 15 位核心角色（或自定义单张表）的高清透明三视图。"""
    os.makedirs(args.out_dir, exist_ok=True)
    sheet_cache = {}

    if args.custom_sheet:
        # 阶段二自定义单张换装三视图表（1 行 3 帧或 4 帧）
        cid = args.custom_id
        img = Image.open(args.custom_sheet).convert("RGB")
        arr = np.array(img, dtype=np.uint8)
        fg = clean_inner_pure_magenta(arr, ~flood_exterior_bg(is_magenta_bg(arr)))
        rgba = remove_magenta_fringe(np.dstack([arr, np.where(fg, 255, 0).astype(np.uint8)]))
        fg_clean = rgba[:, :, 3] > 0
        # 自动按列数切分（支持 3 列 front/back/side 或 4 列 front/run/back/side）
        ncols = args.cols
        h, w = fg_clean.shape
        col_proj = fg_clean.sum(axis=0)
        cuts = [0]
        for k in range(1, ncols):
            c0 = int(w * (k / ncols - 0.08))
            c1 = int(w * (k / ncols + 0.08))
            cuts.append(c0 + int(np.argmin(col_proj[c0:c1])))
        cuts.append(w)
        names = ["front", "back", "side"] if ncols == 3 else ["front", "front_run", "back", "side"]
        cdir = os.path.join(args.out_dir, cid)
        os.makedirs(cdir, exist_ok=True)
        for i, vname in enumerate(names):
            x0, x1 = cuts[i], cuts[i + 1]
            sub = fg_clean[:, x0:x1]
            ys, xs = np.where(sub)
            if len(ys) == 0:
                continue
            crop = rgba[max(0, int(ys.min()) - 8):min(h, int(ys.max()) + 9),
                        max(x0, x0 + int(xs.min()) - 8):min(x1, x0 + int(xs.max()) + 9), :].copy()
            sub_mask = filter_largest_components(crop[:, :, 3] > 0)
            crop[:, :, 3] = np.where(sub_mask, crop[:, :, 3], 0).astype(np.uint8)
            sq = pad_to_square_rgba(crop, 1024, 0.80)
            sq.save(os.path.join(cdir, f"{vname}.png"))
            rgba_on_white(sq).save(os.path.join(cdir, f"{vname}_white.png"))
        print(f"[CUT] 自定义套装 {cid} 已切分至 {cdir}")
        return

    wanted = set(args.ids.split(",")) if args.ids else None
    qa_rows = []
    for cid, sidx, ridx, nrows, is_quad, cn_name in ROSTER_15:
        if wanted and cid not in wanted:
            continue
        if sidx not in sheet_cache:
            sp = find_sheet_file(args.sheets_dir, sidx)
            arr = np.array(Image.open(sp).convert("RGB"), dtype=np.uint8)
            fg = clean_inner_pure_magenta(arr, ~flood_exterior_bg(is_magenta_bg(arr)))
            rgba = remove_magenta_fringe(np.dstack([arr, np.where(fg, 255, 0).astype(np.uint8)]))
            sheet_cache[sidx] = (rgba, rgba[:, :, 3] > 0)
        rgba, fg_clean = sheet_cache[sidx]
        bands = find_row_bands(fg_clean, nrows)
        y0, y1 = bands[ridx]
        row_fg = fg_clean[y0:y1, :]
        row_rgba = rgba[y0:y1, :, :]
        boxes = find_four_frames(row_fg)

        cdir = os.path.join(args.out_dir, cid)
        os.makedirs(cdir, exist_ok=True)
        # 4 列语义：[0:正立 front, 1:正跑 front_run, 2:背立 back, 3:侧视/侧跑 side]
        col_names = ["front", "front_run", "back", "side"]
        saved_ims = {}
        for fi, vname in enumerate(col_names):
            bx0, by0, bx1, by1 = boxes[fi]
            crop = row_rgba[by0:by1, bx0:bx1, :].copy()
            sub_mask = filter_largest_components(crop[:, :, 3] > 0)
            crop[:, :, 3] = np.where(sub_mask, crop[:, :, 3], 0).astype(np.uint8)
            sq = pad_to_square_rgba(crop, 1024, 0.80)
            sq.save(os.path.join(cdir, f"{vname}.png"))
            rgba_on_white(sq).save(os.path.join(cdir, f"{vname}_white.png"))
            saved_ims[vname] = sq
        # 额外生成左右翻转的 side_left 供多视图测试
        saved_ims["side"].transpose(Image.Transpose.FLIP_LEFT_RIGHT).save(os.path.join(cdir, "side_flip.png"))
        qa_rows.append((cid, cn_name, is_quad, saved_ims["front"], saved_ims["back"], saved_ims["side"]))
        print(f"[CUT] {cid:12s} ({cn_name}) -> {cdir} (1024x1024 front/back/side RGBA)")

    # 输出三视图抠图质检拼图（绿/灰棋盘底，肉眼核查零紫边、零缺角）
    if qa_rows:
        tw = 192
        pad, lh = 8, 22
        cols = 3
        W = cols * (tw + pad) + pad + 140
        H = len(qa_rows) * (tw + lh + pad) + pad
        board = Image.new("RGB", (W, H), (36, 42, 52))
        draw = ImageDraw.Draw(board)
        for ri, (cid, cn_name, is_quad, im_f, im_b, im_s) in enumerate(qa_rows):
            y = pad + ri * (tw + lh + pad)
            draw.text((10, y + tw // 2), f"{cid}\n{'quad' if is_quad else 'biped'}", fill=(255, 236, 170))
            for ci, (lbl, im) in enumerate([("front", im_f), ("back", im_b), ("side", im_s)]):
                x = 140 + pad + ci * (tw + pad)
                bg = (112, 168, 92) if (ci % 2 == 0) else (138, 142, 152)
                draw.rectangle([x, y + lh, x + tw - 1, y + lh + tw - 1], fill=bg)
                draw.text((x + 4, y + 4), lbl, fill=(220, 226, 236))
                sm = im.resize((tw, tw), Image.Resampling.LANCZOS)
                board.paste(sm, (x, y + lh), sm)
        qa_p = os.path.join(os.path.dirname(args.out_dir), "qa", "cut_views_qa.png")
        os.makedirs(os.path.dirname(qa_p), exist_ok=True)
        board.save(qa_p)
        print(f"[QA] 已保存三视图抠图质检板: {qa_p}")


def call_hunyuan_2mv(client, cdir, is_quad, use_side=False, steps=15, octree=256, seed=1234):
    """调用 tencent/Hunyuan3D-2mv 多视图生成带 UV 贴图的 .glb。"""
    from gradio_client import handle_file
    f_front = handle_file(os.path.join(cdir, "front.png"))
    f_back = handle_file(os.path.join(cdir, "back.png"))
    f_right = handle_file(os.path.join(cdir, "side.png")) if (use_side or is_quad) else None
    f_left = None
    # /generation_all -> (white_mesh_file, textured_mesh_file, html, stats, seed)
    res = client.predict(
        caption=None,
        image=None,
        mv_image_front=f_front,
        mv_image_back=f_back,
        mv_image_left=f_left,
        mv_image_right=f_right,
        steps=steps,
        guidance_scale=5.5,
        seed=seed,
        octree_resolution=octree,
        check_box_rembg=False,
        num_chunks=8000,
        randomize_seed=False,
        api_name="/generation_all",
    )
    # 返回 (file_white, file_textured, html, stats, seed)
    tex_file = res[1] if len(res) > 1 and res[1] else res[0]
    if isinstance(tex_file, dict):
        tex_file = tex_file.get("value") or tex_file.get("path")
    return tex_file, res[3] if len(res) > 3 else {}


def call_hunyuan_21(client, cdir, is_quad, use_side=False, steps=30, octree=256, seed=1234):
    """调用 tencent/Hunyuan3D-2.1 生成高精 PBR 带贴图 .glb（单视图或正面为主）。"""
    from gradio_client import handle_file
    # 2.1 的 /generation_all 参数：image, mv_image_front, mv_image_back, mv_image_left, mv_image_right, steps, ...
    f_front = handle_file(os.path.join(cdir, "front.png"))
    res = client.predict(
        image=f_front,
        mv_image_front=None,
        mv_image_back=None,
        mv_image_left=None,
        mv_image_right=None,
        steps=steps,
        guidance_scale=5.0,
        seed=seed,
        octree_resolution=octree,
        check_box_rembg=False,
        num_chunks=8000,
        randomize_seed=False,
        api_name="/generation_all",
    )
    tex_file = res[1] if len(res) > 1 and res[1] else res[0]
    if isinstance(tex_file, dict):
        tex_file = tex_file.get("value") or tex_file.get("path")
    return tex_file, res[3] if len(res) > 3 else {}


def call_trellis(client, cdir, is_quad, use_side=False, seed=1234):
    """调用 trellis-community/TRELLIS 多视图生成带高清 1024 UV 贴图 .glb。"""
    from gradio_client import handle_file
    front_p = os.path.join(cdir, "front.png")
    back_p = os.path.join(cdir, "back.png")
    side_p = os.path.join(cdir, "side.png")
    imgs = [
        {"image": handle_file(front_p), "caption": None},
        {"image": handle_file(back_p), "caption": None},
    ]
    if is_quad or use_side:
        imgs.append({"image": handle_file(side_p), "caption": None})
    client.predict(api_name="/start_session")
    res = client.predict(
        image=handle_file(front_p),
        multiimages=imgs,
        seed=seed,
        ss_guidance_strength=7.5,
        ss_sampling_steps=12,
        slat_guidance_strength=3.0,
        slat_sampling_steps=12,
        multiimage_algo="multidiffusion",
        mesh_simplify=0.92,
        texture_size=1024,
        api_name="/generate_and_extract_glb",
    )
    # 返回 (video, litmodel3d, download_glb)
    glb_path = res[2] if len(res) > 2 and res[2] else res[1]
    if isinstance(glb_path, dict):
        glb_path = glb_path.get("value") or glb_path.get("path")
    return glb_path, {}


def cmd_gen3d(args):
    """批量将切分好的 Flow 透明三视图送入云端图生 3D 引擎输出带贴图 .glb。"""
    os.environ["HF_ENDPOINT"] = "https://huggingface.co"
    if args.proxy:
        os.environ["HTTP_PROXY"] = args.proxy
        os.environ["HTTPS_PROXY"] = args.proxy
    from gradio_client import Client

    os.makedirs(args.out_dir, exist_ok=True)
    quad_set = {r[0] for r in ROSTER_15 if r[4]}
    ids = [x.strip() for x in args.ids.split(",") if x.strip()]

    space_map = {
        "hunyuan2mv": "tencent/Hunyuan3D-2mv",
        "hunyuan21":  "tencent/Hunyuan3D-2.1",
        "trellis":    "trellis-community/TRELLIS",
    }
    space_id = space_map[args.engine]
    print(f"[GEN3D] 连接云端 Space: {space_id} ...")
    hf_token = os.environ.get("HF_TOKEN") or None
    client = Client(space_id, token=hf_token)

    summary = []
    for cid in ids:
        cdir = os.path.join(args.views_dir, cid)
        if not os.path.isdir(cdir):
            print(f"[SKIP] 缺少三视图目录: {cdir}")
            continue
        suffix = f"_{args.tag}" if args.tag else ""
        out_glb = os.path.join(args.out_dir, f"{cid}{suffix}.glb")
        if os.path.exists(out_glb) and not args.force:
            print(f"[CACHED] {out_glb} ({os.path.getsize(out_glb)//1024} KB)")
            summary.append((cid, out_glb, os.path.getsize(out_glb)))
            continue

        is_quad = cid in quad_set
        t0 = time.time()
        print(f"[RUN] {cid} (engine={args.engine}, quad={is_quad}, side={args.use_side}) ...")
        last_err = None
        for attempt in range(1, args.retries + 1):
            try:
                if args.engine == "hunyuan2mv":
                    src_glb, stats = call_hunyuan_2mv(
                        client, cdir, is_quad, use_side=args.use_side,
                        steps=args.steps, octree=args.octree, seed=args.seed
                    )
                elif args.engine == "hunyuan21":
                    src_glb, stats = call_hunyuan_21(
                        client, cdir, is_quad, use_side=args.use_side,
                        steps=args.steps, octree=args.octree, seed=args.seed
                    )
                else:
                    src_glb, stats = call_trellis(
                        client, cdir, is_quad, use_side=args.use_side, seed=args.seed
                    )
                if not src_glb or not os.path.exists(src_glb):
                    raise RuntimeError(f"云端返回空模型路径: {src_glb}")
                shutil.copy2(src_glb, out_glb)
                sz = os.path.getsize(out_glb)
                dt = time.time() - t0
                print(f"[OK] {cid} -> {out_glb} ({sz//1024} KB, {dt:.1f}s) stats={stats}")
                summary.append((cid, out_glb, sz))
                last_err = None
                break
            except Exception as ex:
                last_err = ex
                print(f"[WARN] {cid} 第 {attempt}/{args.retries} 次失败: {ex}")
                if attempt < args.retries:
                    time.sleep(5)
        if last_err:
            print(f"[FAIL] {cid}: {last_err}", file=sys.stderr)
            if args.fail_fast:
                sys.exit(2)

    print(f"[DONE] 成功生成 {len(summary)}/{len(ids)} 个 3D 原型")


def main():
    ap = argparse.ArgumentParser(description="Flow 2K 原画切分 + 云端多视图图生 3D 自动化管线")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_cut = sub.add_parser("cut", help="抠纯品红底并切出高清 1024×1024 透明三视图")
    p_cut.add_argument("--sheets-dir", required=False, default="")
    p_cut.add_argument("--out-dir", required=True)
    p_cut.add_argument("--ids", default="", help="逗号分隔的角色 ID，空则处理全部 15 位")
    p_cut.add_argument("--custom-sheet", default="", help="自定义单张套装三视图原图路径")
    p_cut.add_argument("--custom-id", default="", help="自定义套装 ID")
    p_cut.add_argument("--cols", type=int, default=4, help="自定义图列数（3 或 4）")

    p_gen = sub.add_parser("gen3d", help="调用云端图生 3D Space 批量转换 .glb")
    p_gen.add_argument("--views-dir", required=True)
    p_gen.add_argument("--out-dir", required=True)
    p_gen.add_argument("--ids", required=True, help="逗号分隔的角色/套装 ID")
    p_gen.add_argument("--engine", choices=["hunyuan2mv", "hunyuan21", "trellis"], default="hunyuan2mv")
    p_gen.add_argument("--tag", default="", help="输出文件名后缀（用于横向对比不同引擎）")
    p_gen.add_argument("--use-side", action="store_true", help="人形也强制喂入侧视图")
    p_gen.add_argument("--steps", type=int, default=15)
    p_gen.add_argument("--octree", type=int, default=256)
    p_gen.add_argument("--seed", type=int, default=1234)
    p_gen.add_argument("--retries", type=int, default=2)
    p_gen.add_argument("--force", action="store_true")
    p_gen.add_argument("--fail-fast", action="store_true")
    p_gen.add_argument("--proxy", default="http://127.0.0.1:7890")

    args = ap.parse_args()
    if args.cmd == "cut":
        cmd_cut(args)
    else:
        cmd_gen3d(args)


if __name__ == "__main__":
    main()
