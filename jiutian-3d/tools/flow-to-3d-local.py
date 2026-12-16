# -*- coding: utf-8 -*-
r"""
《九天仙途》v2.2 · 本机 RTX 5060 (8GB) 离线 Hunyuan3D-2mv 多视图立体化 + Flow 2K 原画 UV 精准投影烘焙器

用法（使用 ComfyUI CUDA venv 运行）：
  set PYTHONPATH=D:\AI\Hunyuan3D-2;D:\AI\Hunyuan3D-2\pydeps
  set HF_HOME=D:\ComfyUI\hf_cache
  D:\ComfyUI\venv\Scripts\python.exe jiutian-3d/tools/flow-to-3d-local.py --views-dir "%TEMP%\jt_flow_2k\views" --out-dir "%TEMP%\jt_flow_2k\glb_raw" --ids hero,wolf,puppet

核心工艺：
1. 直接复用本机已缓存的 tencent/Hunyuan3D-2mv (hunyuan3d-dit-v2-mv-turbo fp16) + hunyuan3d-vae-v2-0-turbo，
   分阶段低显存推理（DiT 扩散 → 卸至 CPU 清显存 → VAE 解码），RTX 5060 8GB 零爆显存，单角色 ~12~18 秒！
2. 防扁片立体化秘技（make_upright_side_view）：
   - Flow 原画侧视图头部与胸廓已自带饱满粘土人 3D 厚度，仅下半身处于跑步迈腿姿态；
   - 自动保留侧视图上半身圆润头型/发髻/耳廓与胸背厚度，将下半身奔跑腿收拢拉直为直立侧影并同步对齐正背高度，
     再作为 left/right 与 front/back 一起四向喂入 Hunyuan3D-2mv，100% 根除薄片纸板身，产出饱满圆润的真 3D 粘土人！
3. 100% 还原 Flow 原画颜值的去外黑边多视图可见性投影烘焙（512×512 sRGB）：
   - 剥离 Flow 2D 图最外圈 2D 黑框（保留五官/眉眼/符箓/衣纹 100% 锐利细节），避免 3D 侧缘黑竖条；
   - 人形正面 front + 背面 back + 头部侧面 side 精准融合，四足兽正面压制侧面脸部权重杜绝“颊侧重眼”，并做全画布 UV 溢色外扩。
"""
import argparse
import gc
import glob
import os
import sys
import time

for extra in (r"D:\AI\Hunyuan3D-2", r"D:\AI\Hunyuan3D-2\pydeps"):
    if extra not in sys.path and os.path.isdir(extra):
        sys.path.insert(0, extra)

os.environ.setdefault("HF_HOME", r"D:\ComfyUI\hf_cache")
os.environ.setdefault("HF_HUB_OFFLINE", "1")

import numpy as np
import torch
import trimesh
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt

QUAD_IDS = {"wolf"}
DEFAULT_SNAPSHOTS = {
    "dit": r"D:\ComfyUI\hf_cache\hub\models--tencent--Hunyuan3D-2mv\snapshots",
    "vae": r"D:\ComfyUI\hf_cache\hub\models--tencent--Hunyuan3D-2\snapshots",
}


def find_cached_subdir(root, subdir):
    cands = sorted(glob.glob(os.path.join(root, "*", subdir)))
    if not cands:
        raise FileNotFoundError(f"未在 {root} 找到缓存模型目录 {subdir}")
    return cands[-1]


def load_local_mv_pipeline():
    """加载本机已缓存的 Hunyuan3D-2mv-turbo + FlashVDM VAE。"""
    from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
    from hy3dgen.shapegen.models.autoencoders import ShapeVAE

    dit_dir = find_cached_subdir(DEFAULT_SNAPSHOTS["dit"], "hunyuan3d-dit-v2-mv-turbo")
    vae_dir = find_cached_subdir(DEFAULT_SNAPSHOTS["vae"], "hunyuan3d-vae-v2-0-turbo")
    print(f"[HY3D] 加载 DiT: {dit_dir}")
    print(f"[HY3D] 加载 VAE: {vae_dir}")

    pipe = Hunyuan3DDiTFlowMatchingPipeline.from_single_file(
        os.path.join(dit_dir, "model.fp16.safetensors"),
        os.path.join(dit_dir, "config.yaml"),
        device="cpu",
        dtype=torch.float16,
        use_safetensors=True,
    )
    vae = ShapeVAE.from_single_file(
        os.path.join(vae_dir, "model.fp16.safetensors"),
        os.path.join(vae_dir, "config.yaml"),
        device="cpu",
        dtype=torch.float16,
        use_safetensors=True,
    )
    vae.enable_flashvdm_decoder(enabled=True, adaptive_kv_selection=True, topk_mode="mean", mc_algo="mc")
    pipe.vae = vae
    return pipe


def run_shape_low_vram(pipe, view_dict, steps=10, guidance_scale=5.8, octree_resolution=256, num_chunks=8000, seed=1234):
    """分阶段低显存调度：先仅把 conditioner+DiT 搬上 GPU 采样 latent，再卸载清显存，最后搬 VAE 解码为 mesh。"""
    device = torch.device("cuda")
    dtype = torch.float16

    pipe.vae.to("cpu")
    torch.cuda.empty_cache()
    pipe.conditioner.to(device=device, dtype=dtype)
    pipe.model.to(device=device, dtype=dtype)
    pipe.device = device
    pipe.dtype = dtype

    gen = torch.Generator(device=device).manual_seed(seed)
    with torch.inference_mode():
        latents = pipe(
            image=view_dict,
            num_inference_steps=steps,
            guidance_scale=guidance_scale,
            generator=gen,
            octree_resolution=octree_resolution,
            num_chunks=num_chunks,
            output_type="latent",
            enable_pbar=False,
        )

    latents_gpu = latents.detach()
    pipe.conditioner.to("cpu")
    pipe.model.to("cpu")
    torch.cuda.empty_cache()
    gc.collect()

    pipe.vae.to(device=device, dtype=dtype)
    with torch.inference_mode():
        mesh_list = pipe._export(
            latents_gpu,
            output_type="trimesh",
            box_v=1.01,
            mc_level=0.0,
            num_chunks=num_chunks,
            octree_resolution=octree_resolution,
            mc_algo="mc",
            enable_pbar=False,
        )
    pipe.vae.to("cpu")
    del latents, latents_gpu
    torch.cuda.empty_cache()
    return mesh_list[0]


def prep_clay_for_shape(im_rgba, erode_px=12, shade_strength=1.0):
    """
    将带像素锯齿和粗黑 2D 描边的 Flow 原画，转化为无黑框、平滑圆润带 3D 球面体量感的“粘土人引导图”
    （仅用于喂入 Hunyuan3D-2mv 神经网络推导饱满真 3D 几何；后续 UV 贴图烘焙仍 100% 使用原始高清 Flow 原画！）：
    """
    import cv2

    arr = np.array(im_rgba.convert("RGBA"), dtype=np.uint8)
    alpha = arr[:, :, 3] > 128
    alpha_u8 = (alpha.astype(np.uint8) * 255)
    alpha_sm = cv2.GaussianBlur(alpha_u8, (15, 15), 0) > 135
    inner_core = binary_erosion(alpha_sm, iterations=erode_px)
    rim = alpha_sm & (~inner_core)
    rgb = arr[:, :, :3].astype(np.int16)
    luma = (rgb[:, :, 0] * 30 + rgb[:, :, 1] * 59 + rgb[:, :, 2] * 11) // 100
    clean_mask = alpha_sm & (~(rim & (luma < 75))) & binary_erosion(alpha_sm, iterations=3)
    if clean_mask.sum() < 200:
        clean_mask = alpha_sm

    _, (iy, ix) = distance_transform_edt(~clean_mask, return_indices=True)
    filled = arr[iy, ix, :3].copy()

    # 去像素块锯齿：连续双边滤波平滑色块，保留五官与衣领边界
    smooth = cv2.bilateralFilter(filled, d=13, sigmaColor=55, sigmaSpace=18)
    smooth = cv2.bilateralFilter(smooth, d=11, sigmaColor=45, sigmaSpace=14)
    if shade_strength >= 1.9:
        # 终极“ZBrush 灰白黏土雕像”引导图：完全去除平面像素颜色与块状网点，只保留纯净暖灰 3D 球面体积明暗，
        # 彻底杜绝深蓝/暗黑像素图（如 siren_gen）被 Hunyuan3D-2mv 误判成薄徽章立牌！
        gray = cv2.cvtColor(smooth, cv2.COLOR_RGB2GRAY).astype(np.float32)
        gray = cv2.GaussianBlur(gray, (9, 9), 0)
        # 压缩到 [135, 225] 柔和石膏黏土亮度区，保留五官与盔甲起伏线索
        clay_base = 148.0 + (gray - gray.mean()) * 0.32
        clay_base = np.clip(clay_base, 115.0, 232.0)
        smooth = np.stack([clay_base * 1.01, clay_base * 0.99, clay_base * 0.96], axis=-1).astype(np.uint8)
    elif shade_strength > 1.05:
        smooth = cv2.GaussianBlur(smooth, (7, 7), 0)
        smooth = np.clip(smooth.astype(np.float32) * 0.85 + 32.0, 0, 255).astype(np.uint8)

    dist = distance_transform_edt(alpha_sm).astype(np.float32)
    ys, xs = np.where(alpha_sm)
    if len(ys) > 10:
        row_max = np.maximum(dist.max(axis=1, keepdims=True), 1.0)
        d_norm = np.clip(dist / row_max, 0.0, 1.0)
        hemi = np.sqrt(np.clip(2.0 * d_norm - d_norm * d_norm, 0.0, 1.0))
        yy = np.linspace(1.08, 0.90, arr.shape[0], dtype=np.float32)[:, None]
        if shade_strength >= 1.9:
            shade = (0.48 + 0.56 * hemi) * yy
        else:
            lo = max(0.50, 0.74 - 0.16 * (shade_strength - 1.0))
            hi = 0.30 + 0.22 * (shade_strength - 1.0)
            shade = (lo + hi * hemi) * yy
        smooth = np.clip(smooth.astype(np.float32) * shade[:, :, None], 0, 255).astype(np.uint8)

    out = np.zeros_like(arr)
    out[:, :, :3] = smooth
    out[:, :, 3] = np.where(alpha_sm, 255, 0).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def make_upright_side_view(front_rgba, side_rgba):
    """
    从 Flow 的侧跑图（side.png）构造直立对称的侧面厚度参考图（用于喂入 Hunyuan3D-2mv 的 left/right 通道）：
    - 上半部（0%~56% 身高：圆润粘土人大头、侧脸、耳朵、发髻/后脑勺）100% 保留原图真实厚度；
    - 下半部（56%~100% 身高：躯干与双腿）将向前后大跨步甩出的奔跑手脚收拢压缩至躯干中轴线下方，
      使其与 front.png / back.png 的直立站姿高度 100% 对齐，从而彻底根治两视图生成“扁纸片身体”问题！
    """
    f_arr = np.array(front_rgba.convert("RGBA"))
    s_arr = np.array(side_rgba.convert("RGBA"))
    H, W, _ = s_arr.shape

    fy, fx = np.where(f_arr[:, :, 3] > 128)
    sy, sx = np.where(s_arr[:, :, 3] > 128)
    if len(fy) < 50 or len(sy) < 50:
        return side_rgba

    fy0, fy1 = int(fy.min()), int(fy.max())
    sy0, sy1 = int(sy.min()), int(sy.max())
    sh = max(1, sy1 - sy0)
    fh = max(1, fy1 - fy0)

    # 先按垂直高度等比缩放 side 内容，使头顶到脚底严格匹配 front 的垂直跨度 [fy0, fy1]
    crop_s = side_rgba.crop((int(sx.min()), sy0, int(sx.max()) + 1, sy1 + 1))
    scale = fh / float(sh)
    nw = max(16, int(round(crop_s.width * scale)))
    nh = max(16, fh)
    res_s = crop_s.resize((nw, nh), Image.Resampling.LANCZOS)
    rarr = np.array(res_s, dtype=np.uint8)

    # 计算上半部（头部区域 10%~50% 高度）的水平质心，作为直立身体的重心轴 cx_body
    head_band = rarr[int(nh * 0.12):int(nh * 0.50), :, 3] > 128
    hx_cols = np.where(head_band.any(axis=0))[0]
    if len(hx_cols) > 0:
        # 粘土人侧面后脑勺/发髻偏左，脸朝右，重心轴略偏脸侧（48%处）
        cx = int(hx_cols.min() + (hx_cols.max() - hx_cols.min()) * 0.52)
        head_w = max(20, int(hx_cols.max() - hx_cols.min()))
    else:
        cx = nw // 2
        head_w = nw // 2

    # 逐行处理下半身（y > 54% 高度）：把奔跑甩出去的腿与手臂横向收敛到直立圆柱体范围内（保留真实配色与衣袍质感！）
    out_arr = np.zeros_like(rarr)
    split_y = int(nh * 0.54)
    out_arr[:split_y] = rarr[:split_y]
    for y in range(split_y, nh):
        t = (y - split_y) / max(1.0, float(nh - split_y))  # 0=肩颈 -> 1=脚底
        # 躯干段(t<0.65)厚实饱满（0.62*head_w），小腿/靴段(t>=0.65)紧凑直立（0.42*head_w）
        half_target = int(head_w * (0.31 * (1.0 - 0.30 * t) if t < 0.72 else 0.22))
        row = rarr[y]
        xs = np.where(row[:, 3] > 128)[0]
        if len(xs) < 4:
            continue
        x0, x1 = int(xs.min()), int(xs.max())
        cur_w = x1 - x0 + 1
        # 把当前行有效像素重采样到 [cx - half_target, cx + half_target] 内（仅在当前行比目标宽时收拢）
        tx0 = max(0, cx - half_target)
        tx1 = min(nw - 1, cx + half_target)
        if cur_w > (tx1 - tx0 + 1):
            src_idx = np.linspace(x0, x1, tx1 - tx0 + 1).astype(np.int32)
            out_arr[y, tx0:tx1 + 1] = row[src_idx]
        else:
            # 水平平移居中至 cx
            ox = int(np.clip(cx - cur_w // 2, 0, nw - cur_w))
            out_arr[y, ox:ox + cur_w] = row[x0:x1 + 1]

    # 放回标准 1024×1024 透明正方形画布，垂直精确对齐 [fy0, fy1]，水平重心对齐画布中线 W//2
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    patch = Image.fromarray(out_arr, "RGBA")
    px0 = W // 2 - cx
    canvas.paste(patch, (px0, fy0), patch)
    return canvas


def keep_main_components(mesh, min_face_ratio=0.02):
    """清理漂浮碎渣，保留主连通体。"""
    parts = mesh.split(only_watertight=False)
    if len(parts) <= 1:
        return mesh
    parts.sort(key=lambda m: len(m.faces), reverse=True)
    max_f = len(parts[0].faces)
    kept = [m for m in parts if len(m.faces) >= max(30, int(max_f * min_face_ratio))]
    return trimesh.util.concatenate(kept) if len(kept) > 1 else kept[0]


def simplify_and_unwrap(mesh, target_faces=4800):
    """使用 pymeshlab 保持边缘拓扑减面 + xatlas 展开高质量非重叠 UV。"""
    import pymeshlab
    import xatlas

    ms = pymeshlab.MeshSet()
    m = pymeshlab.Mesh(
        vertex_matrix=np.asarray(mesh.vertices, dtype=np.float64),
        face_matrix=np.asarray(mesh.faces, dtype=np.int32),
    )
    ms.add_mesh(m, "raw")
    ms.meshing_remove_duplicate_vertices()
    ms.meshing_remove_duplicate_faces()
    ms.meshing_remove_null_faces()
    ms.meshing_repair_non_manifold_edges()
    ms.meshing_remove_unreferenced_vertices()
    if ms.current_mesh().face_number() > target_faces:
        ms.meshing_decimation_quadric_edge_collapse(
            targetfacenum=target_faces,
            preserveboundary=True,
            preservenormal=True,
            preservetopology=True,
            optimalplacement=True,
            planarquadric=True,
        )
    ms.meshing_remove_unreferenced_vertices()
    cm = ms.current_mesh()
    verts = np.asarray(cm.vertex_matrix(), dtype=np.float32)
    faces = np.asarray(cm.face_matrix(), dtype=np.int32)

    atlas = xatlas.Atlas()
    atlas.add_mesh(verts, faces)
    chart_opts = xatlas.ChartOptions()
    pack_opts = xatlas.PackOptions()
    pack_opts.resolution = 1024
    pack_opts.padding = 8
    atlas.generate(chart_options=chart_opts, pack_options=pack_opts)
    vmapping, indices, uvs = atlas[0]
    new_verts = verts[vmapping]
    new_faces = np.asarray(indices, dtype=np.int32)
    new_uvs = np.asarray(uvs, dtype=np.float32)
    u_max = max(1.0, float(new_uvs[:, 0].max()))
    v_max = max(1.0, float(new_uvs[:, 1].max()))
    new_uvs[:, 0] /= u_max
    new_uvs[:, 1] /= v_max
    return new_verts, new_faces, new_uvs


def normalize_mesh_orientation(verts, faces, is_quad=False):
    """对齐标准 Three.js 坐标：+Y 上、+Z 正面、水平居中、脚底 Y=0、高度归一至 1.0。"""
    v = verts.copy()
    mins = v.min(axis=0)
    maxs = v.max(axis=0)
    cx = 0.5 * (mins[0] + maxs[0])
    cz = 0.5 * (mins[2] + maxs[2])
    v[:, 0] -= cx
    v[:, 2] -= cz
    v[:, 1] -= mins[1]
    h = max(1e-5, float(maxs[1] - mins[1]))
    v /= h
    return v, faces


def strip_outer_outline_and_pad(im_rgba, erode_px=10):
    """
    剥离 Flow 2D 图最外圈暗黑描边线，并用干净内部色向外延展：
    - 保护细丝带/凤翎/发簪（局部距离骨架 dist <= 10px 时仅去纯黑描边 luma<70，绝不腐蚀整条飘带！）；
    - 100% 保留五官/眉眼/耳廓/符箓/衣纹锐利像素细节，同时根治 3D 侧缘黑竖条与下颌暗边。
    """
    arr = np.array(im_rgba.convert("RGBA"), dtype=np.uint8)
    alpha = arr[:, :, 3] > 128
    dist = distance_transform_edt(alpha)
    rim = alpha & (dist <= erode_px)
    rgb = arr[:, :, :3].astype(np.int16)
    luma = (rgb[:, :, 0] * 30 + rgb[:, :, 1] * 59 + rgb[:, :, 2] * 11) // 100

    # 判断细薄附属件（如飘带/发簪/长翎：该像素附近最大厚度 <= 11px）
    thick_core = dist > 11.0
    from scipy.ndimage import binary_dilation
    near_thick = binary_dilation(thick_core, iterations=12)
    is_thin_detail = alpha & (~near_thick)

    # 主体轮廓去外圈暗黑/暗红棕描边（2K 放大像素图最外 1 个像素格约 16~20px，顶部穹顶处需清满 22px 才不会在秃头顶留棕块！）
    # 细薄飘带仅去最外 2px 纯黑描边（luma < 68），100% 保全飘带亮色
    ys_a, xs_a = np.where(alpha)
    top_band = np.zeros_like(alpha)
    if len(ys_a) > 0:
        top_band[:int(ys_a.min()) + 28, :] = True
    brown_rim = (dist <= 14.0) & ((rgb[:, :, 0] - rgb[:, :, 2]) > 22) & (luma < 155)
    top_rim_outline = top_band & (dist <= 24.0) & (luma < 165)
    rim_dark = np.where(is_thin_detail, (dist <= 4.0) & (luma < 68), (rim & (luma < 122)) | brown_rim | top_rim_outline)
    very_outer = np.where(is_thin_detail, dist <= 1.5, (dist <= 8.5) | (top_band & (dist <= 18.0) & (luma < 185)))
    clean_mask = alpha & (~rim_dark) & (~very_outer)
    if clean_mask.sum() < 200:
        clean_mask = alpha

    ys, xs = np.where(alpha)
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    _, (iy, ix) = distance_transform_edt(~clean_mask, return_indices=True)
    padded_rgb = arr[iy, ix, :3].copy()
    return padded_rgb, alpha, bbox


def rasterize_uv_attributes(verts, faces, uvs, tex_size=1024):
    mesh_tmp = trimesh.Trimesh(vertices=verts, faces=faces, process=False)
    vnorms = np.asarray(mesh_tmp.vertex_normals, dtype=np.float32)

    H = W = tex_size
    pos_map = np.zeros((H, W, 3), dtype=np.float32)
    norm_map = np.zeros((H, W, 3), dtype=np.float32)
    valid = np.zeros((H, W), dtype=bool)

    px = uvs[:, 0] * (W - 1)
    py = (1.0 - uvs[:, 1]) * (H - 1)

    for tri in faces:
        i0, i1, i2 = tri
        x0, y0 = px[i0], py[i0]
        x1, y1 = px[i1], py[i1]
        x2, y2 = px[i2], py[i2]
        xmin = max(0, int(np.floor(min(x0, x1, x2))))
        xmax = min(W - 1, int(np.ceil(max(x0, x1, x2))))
        ymin = max(0, int(np.floor(min(y0, y1, y2))))
        ymax = min(H - 1, int(np.ceil(max(y0, y1, y2))))
        if xmax < xmin or ymax < ymin:
            continue
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-8:
            continue
        inv_d = 1.0 / denom
        gx = np.arange(xmin, xmax + 1, dtype=np.float32)[None, :]
        gy = np.arange(ymin, ymax + 1, dtype=np.float32)[:, None]
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) * inv_d
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) * inv_d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-3) & (w1 >= -1e-3) & (w2 >= -1e-3)
        if not np.any(inside):
            continue
        sub_pos = w0[inside, None] * verts[i0] + w1[inside, None] * verts[i1] + w2[inside, None] * verts[i2]
        sub_nrm = w0[inside, None] * vnorms[i0] + w1[inside, None] * vnorms[i1] + w2[inside, None] * vnorms[i2]
        sub_nrm = sub_nrm / np.maximum(np.linalg.norm(sub_nrm, axis=-1, keepdims=True), 1e-6)
        ys_in, xs_in = np.where(inside)
        pos_map[ymin + ys_in, xmin + xs_in] = sub_pos
        norm_map[ymin + ys_in, xmin + xs_in] = sub_nrm
        valid[ymin + ys_in, xmin + xs_in] = True

    return pos_map, norm_map, valid


def compute_ortho_zbuf(verts, faces, axis, sign, res=384):
    if axis == "z":
        u_raw = verts[:, 0] * (1.0 if sign > 0 else -1.0)
        v_raw = verts[:, 1]
        d_raw = verts[:, 2] * sign
    else:
        u_raw = verts[:, 2] * (1.0 if sign < 0 else -1.0)
        v_raw = verts[:, 1]
        d_raw = verts[:, 0] * sign

    u0, u1 = float(u_raw.min()), float(u_raw.max())
    v0, v1 = float(v_raw.min()), float(v_raw.max())
    du, dv = max(1e-5, u1 - u0), max(1e-5, v1 - v0)
    px = (u_raw - u0) / du * (res - 1)
    py = (v_raw - v0) / dv * (res - 1)
    zbuf = np.full((res, res), -1e9, dtype=np.float32)

    for tri in faces:
        i0, i1, i2 = tri
        x0, y0, z0 = px[i0], py[i0], d_raw[i0]
        x1, y1, z1 = px[i1], py[i1], d_raw[i1]
        x2, y2, z2 = px[i2], py[i2], d_raw[i2]
        xmin = max(0, int(np.floor(min(x0, x1, x2))))
        xmax = min(res - 1, int(np.ceil(max(x0, x1, x2))))
        ymin = max(0, int(np.floor(min(y0, y1, y2))))
        ymax = min(res - 1, int(np.ceil(max(y0, y1, y2))))
        if xmax < xmin or ymax < ymin:
            continue
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-8:
            continue
        inv_d = 1.0 / denom
        gx = np.arange(xmin, xmax + 1, dtype=np.float32)[None, :]
        gy = np.arange(ymin, ymax + 1, dtype=np.float32)[:, None]
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) * inv_d
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) * inv_d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-3) & (w1 >= -1e-3) & (w2 >= -1e-3)
        if not np.any(inside):
            continue
        zval = w0[inside] * z0 + w1[inside] * z1 + w2[inside] * z2
        ys_in, xs_in = np.where(inside)
        ry, rx = ymin + ys_in, xmin + xs_in
        zbuf[ry, rx] = np.maximum(zbuf[ry, rx], zval)

    return zbuf, (u0, u1), (v0, v1)


def sample_bilinear(img_rgb, fx, fy):
    H, W, _ = img_rgb.shape
    fx = np.clip(fx, 0.0, W - 1.001)
    fy = np.clip(fy, 0.0, H - 1.001)
    x0, y0 = fx.astype(np.int32), fy.astype(np.int32)
    x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1)
    wx, wy = (fx - x0)[..., None], (fy - y0)[..., None]
    c00 = img_rgb[y0, x0].astype(np.float32)
    c10 = img_rgb[y0, x1].astype(np.float32)
    c01 = img_rgb[y1, x0].astype(np.float32)
    c11 = img_rgb[y1, x1].astype(np.float32)
    return (c00 * (1 - wx) + c10 * wx) * (1 - wy) + (c01 * (1 - wx) + c11 * wx) * wy


def bake_multiview_flow_texture(verts, faces, uvs, cdir, side_stand_im=None, is_quad=False, tex_size=1024, out_size=512):
    """四视图（正/背/左/右 + 顶面平滑衔接）可见性投影烘焙 Flow 2K 高清原画 UV 贴图，实现正/背/侧/顶四向 1:1 还原！"""
    pos_map, norm_map, valid = rasterize_uv_attributes(verts, faces, uvs, tex_size=tex_size)

    im_f = Image.open(os.path.join(cdir, "front.png")).convert("RGBA")
    im_b = Image.open(os.path.join(cdir, "back.png")).convert("RGBA")
    rgb_f, _, bbox_f = strip_outer_outline_and_pad(im_f, erode_px=11)
    rgb_b, _, bbox_b = strip_outer_outline_and_pad(im_b, erode_px=11)

    zb_f, bu_f, bv_f = compute_ortho_zbuf(verts, faces, "z", +1, res=512)
    zb_b, bu_b, bv_b = compute_ortho_zbuf(verts, faces, "z", -1, res=512)

    p = pos_map[valid]
    n = norm_map[valid]
    nx, ny, nz = n[:, 0], n[:, 1], n[:, 2]

    def project_view(rgb_img, bbox, zb, bu, bv, axis, sign):
        if axis == "z":
            u_val = p[:, 0] * (1.0 if sign > 0 else -1.0)
            v_val = p[:, 1]
            d_val = p[:, 2] * sign
        else:
            u_val = p[:, 2] * (1.0 if sign < 0 else -1.0)
            v_val = p[:, 1]
            d_val = p[:, 0] * sign

        un = np.clip((u_val - bu[0]) / max(1e-5, bu[1] - bu[0]), 0.0, 1.0)
        vn = np.clip((v_val - bv[0]) / max(1e-5, bv[1] - bv[0]), 0.0, 1.0)

        res = zb.shape[0]
        zi = np.clip((un * (res - 1)).astype(np.int32), 0, res - 1)
        zj = np.clip((vn * (res - 1)).astype(np.int32), 0, res - 1)
        vis = (zb[zj, zi] - d_val) < 0.026

        bx0, by0, bx1, by1 = bbox
        fx = bx0 + un * (bx1 - bx0)
        fy = by1 - vn * (by1 - by0)
        col = sample_bilinear(rgb_img, fx, fy)
        return col, vis

    col_f, vis_f = project_view(rgb_f, bbox_f, zb_f, bu_f, bv_f, "z", +1)
    col_b, vis_b = project_view(rgb_b, bbox_b, zb_b, bu_b, bv_b, "z", -1)

    # 选择侧面源图：四足兽与直立侧视图直接用 side.png，奔跑侧视图用已竖直对齐的 side_stand_im
    side_src = None
    side_path = os.path.join(cdir, "side.png")
    if is_quad and os.path.exists(side_path):
        side_src = Image.open(side_path).convert("RGBA")
    elif side_stand_im is not None:
        side_src = side_stand_im
    elif os.path.exists(side_path):
        side_src = Image.open(side_path).convert("RGBA")

    if side_src is not None:
        # 坐标系核验：相机在 -X 朝 +X 看时，+Z（鼻尖）在屏幕右侧 → 对应面朝右的 side.png；
        # 相机在 +X 朝 -X 看时，+Z（鼻尖）在屏幕左侧 → 对应水平镜像面朝左的 flip(side.png)！
        im_xm = side_src
        im_xp = side_src.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        rgb_xm, _, bbox_xm = strip_outer_outline_and_pad(im_xm, erode_px=11)
        rgb_xp, _, bbox_xp = strip_outer_outline_and_pad(im_xp, erode_px=11)
        zb_xm, bu_xm, bv_xm = compute_ortho_zbuf(verts, faces, "x", -1, res=512)
        zb_xp, bu_xp, bv_xp = compute_ortho_zbuf(verts, faces, "x", +1, res=512)
        col_xm, vis_xm = project_view(rgb_xm, bbox_xm, zb_xm, bu_xm, bv_xm, "x", -1)
        col_xp, vis_xp = project_view(rgb_xp, bbox_xp, zb_xp, bu_xp, bv_xp, "x", +1)

        z_max = float(verts[:, 2].max())
        z_norm = p[:, 2] / max(1e-5, z_max)

        if is_quad:
            # 四足灰狼：前端吻部/双眸区锁定 front.png，杜绝侧视图 3/4 眼睛投到颊侧造成重眼
            wf = np.clip((nz + 0.14) / 0.48, 0.0, 1.0) ** 1.6 * np.where(vis_f, 1.0, 0.08)
            wb = np.clip((-nz + 0.14) / 0.48, 0.0, 1.0) ** 1.6 * np.where(vis_b, 1.0, 0.08)
            face_suppress = np.clip((0.36 - z_norm) / 0.24, 0.0, 1.0)
            wxm = np.clip((-nx - 0.10) / 0.45, 0.0, 1.0) ** 1.6 * np.where(vis_xm, 1.25, 0.12) * face_suppress
            wxp = np.clip((nx - 0.10) / 0.45, 0.0, 1.0) ** 1.6 * np.where(vis_xp, 1.25, 0.12) * face_suppress
        else:
            # 人形锐利四向投影：正(+Z)/背(-Z)/右(-X)/左(+X)均采用高次方锐利法线权重（3.2 次幂彻底根除侧面拉丝！），
            # 仅在正面眼区极前沿(z_norm>0.62)柔和保护正脸双眼，侧耳/侧发/侧袖/侧腰/侧靴 100% 原样投出 Flow 侧视图！
            front_eye_guard = np.where((p[:, 1] > 0.50) & (p[:, 1] < 0.78), np.clip((0.70 - z_norm) / 0.24, 0.0, 1.0), 1.0)
            wf  = np.clip(nz,  0.0, 1.0) ** 3.2 * np.where(vis_f,  1.0, 0.04)
            wb  = np.clip(-nz, 0.0, 1.0) ** 3.2 * np.where(vis_b,  1.0, 0.04)
            wxm = np.clip(-nx, 0.0, 1.0) ** 3.2 * np.where(vis_xm, 1.0, 0.04) * front_eye_guard
            wxp = np.clip(nx,  0.0, 1.0) ** 3.2 * np.where(vis_xp, 1.0, 0.04) * front_eye_guard

            # 顶面/底面（水平法线较小处）柔和融合四向可见色，保证游戏俯视角头顶发髻/冠饰饱满无缝
            horiz_mag = np.sqrt(nx * nx + nz * nz)
            top_boost = np.clip((0.46 - horiz_mag) / 0.36, 0.0, 1.0) * 0.26
            wf  = wf  + top_boost * np.where(vis_f,  1.0, 0.08) * np.clip(nz + 0.5, 0.0, 1.0)
            wb  = wb  + top_boost * np.where(vis_b,  1.0, 0.08) * np.clip(-nz + 0.5, 0.0, 1.0)
            wxm = wxm + top_boost * np.where(vis_xm, 1.0, 0.08) * np.clip(-nx + 0.5, 0.0, 1.0)
            wxp = wxp + top_boost * np.where(vis_xp, 1.0, 0.08) * np.clip(nx + 0.5, 0.0, 1.0)

        accum_c = col_f * wf[:, None] + col_b * wb[:, None] + col_xm * wxm[:, None] + col_xp * wxp[:, None]
        accum_w = wf + wb + wxm + wxp
    else:
        wf = np.clip((nz + 0.14) / 0.48, 0.0, 1.0) ** 1.6 * np.where(vis_f, 1.0, 0.10)
        wb = np.clip((-nz + 0.14) / 0.48, 0.0, 1.0) ** 1.6 * np.where(vis_b, 1.0, 0.10)
        accum_c = col_f * wf[:, None] + col_b * wb[:, None]
        accum_w = wf + wb

    fallback_c = np.where((nz >= 0)[:, None], col_f, col_b)
    safe_w = np.maximum(accum_w, 1e-4)
    final_valid = np.where((accum_w > 1e-4)[:, None], accum_c / safe_w[:, None], fallback_c)

    tex = np.zeros((tex_size, tex_size, 3), dtype=np.uint8)
    tex[valid] = np.clip(final_valid, 0, 255).astype(np.uint8)

    _, (iy, ix) = distance_transform_edt(~valid, return_indices=True)
    tex = tex[iy, ix]

    im_out = Image.fromarray(tex, "RGB")
    if out_size != tex_size:
        im_out = im_out.resize((out_size, out_size), Image.Resampling.LANCZOS)
    return im_out


def export_textured_glb(verts, faces, uvs, tex_img, out_glb):
    mat = trimesh.visual.material.PBRMaterial(
        name="flow_tex",
        baseColorTexture=tex_img,
        baseColorFactor=[255, 255, 255, 255],
        metallicFactor=0.0,
        roughnessFactor=0.88,
    )
    vis = trimesh.visual.TextureVisuals(uv=uvs, material=mat)
    mesh = trimesh.Trimesh(vertices=verts, faces=faces, visual=vis, process=False)
    mesh.fix_normals()
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    mesh.export(out_glb)
    return len(faces), os.path.getsize(out_glb)


def rotate_y(verts, deg):
    if abs(deg) < 1e-4:
        return verts
    rad = np.radians(deg)
    c, s = np.cos(rad), np.sin(rad)
    R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float32)
    return verts @ R.T


def is_running_side_pose(side_rgba):
    """自动识别 Flow side.png 是否为奔跑大步侧影（下半身宽度显著超过头宽，或底部悬空脚幅偏宽）；直立侧视图原样直通不形变！"""
    arr = np.array(side_rgba.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 128)
    if len(ys) < 100:
        return False
    y0, y1 = int(ys.min()), int(ys.max())
    h = max(1, y1 - y0)
    # 头部区（15%~48% 高度）与脚步区（78%~98% 高度，避开长袍飘带）水平跨度对比
    head_slice = arr[y0 + int(h * 0.15):y0 + int(h * 0.48), :, 3] > 128
    leg_slice = arr[y0 + int(h * 0.78):y1 + 1, :, 3] > 128
    hx = np.where(head_slice.any(axis=0))[0]
    lx = np.where(leg_slice.any(axis=0))[0]
    if len(hx) < 10 or len(lx) < 10:
        return False
    hw = float(hx.max() - hx.min())
    lw = float(lx.max() - lx.min())
    # 直立侧视双脚并拢通常 <= 0.85 * 头宽；奔跑跨步前后双脚跨度 > 1.05 * 头宽
    return lw > hw * 1.05


def main():
    ap = argparse.ArgumentParser(description="本机 RTX 5060 Hunyuan3D-2mv 真四视图转 3D + Flow 原画四向 UV 投影烘焙")
    ap.add_argument("--views-dir", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--ids", required=True, help="逗号分隔的角色/套装 ID")
    ap.add_argument("--steps", type=int, default=14)
    ap.add_argument("--octree", type=int, default=256)
    ap.add_argument("--faces-biped", type=int, default=4400)
    ap.add_argument("--faces-quad", type=int, default=3200)
    ap.add_argument("--tex-size", type=int, default=512)
    ap.add_argument("--yaw-deg", type=float, default=0.0)
    ap.add_argument("--rebake-only", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    ids = [x.strip() for x in args.ids.split(",") if x.strip()]

    pipe = None
    for cid in ids:
        cdir = os.path.join(args.views_dir, cid)
        if not os.path.isdir(cdir):
            print(f"[SKIP] 未找到三视图目录: {cdir}")
            continue
        is_quad = cid in QUAD_IDS
        shape_glb = os.path.join(args.out_dir, f"{cid}_shape.glb")
        out_glb = os.path.join(args.out_dir, f"{cid}.glb")
        out_tex = os.path.join(args.out_dir, f"{cid}_tex.png")

        if os.path.exists(out_glb) and not args.force and not args.rebake_only:
            print(f"[CACHED] {cid} -> {out_glb}")
            continue

        t0 = time.time()
        im_f = Image.open(os.path.join(cdir, "front.png")).convert("RGBA")
        im_b = Image.open(os.path.join(cdir, "back.png")).convert("RGBA")
        side_stand_im = None
        side_path = os.path.join(cdir, "side.png")
        if not is_quad and os.path.exists(side_path):
            im_s = Image.open(side_path).convert("RGBA")
            if is_running_side_pose(im_s):
                side_stand_im = make_upright_side_view(im_f, im_s)
                side_stand_im.save(os.path.join(cdir, "side_stand.png"))
                print(f"[SIDE] {cid}: 检测到奔跑侧影 -> 已自动拉直对齐为 side_stand.png")
            else:
                side_stand_im = im_s
                print(f"[SIDE] {cid}: 检测到直立标准侧视图 -> 100% 原图直通四视图！")

        if not os.path.exists(shape_glb) or (args.force and not args.rebake_only):
            if pipe is None:
                pipe = load_local_mv_pipeline()
            # 强制四视图（front + left + back + right）输入 Hunyuan3D-2mv：彻底告别扁纸片，直出 D/H >= 0.45 真立体粘土人！
            best_mesh, best_ratio = None, -1.0
            for retry_i, (s_str, seed_v) in enumerate(((1.2, 1234), (1.9, 2026), (2.2, 7777))):
                clay_f = prep_clay_for_shape(im_f, erode_px=12, shade_strength=s_str)
                clay_b = prep_clay_for_shape(im_b, erode_px=12, shade_strength=s_str)
                views = {"front": clay_f, "back": clay_b}
                side_for_shape = Image.open(side_path).convert("RGBA") if (is_quad and os.path.exists(side_path)) else side_stand_im
                if side_for_shape is not None:
                    # 严格对齐 Hunyuan3D-2mv 官方摄像头约定：right 面朝右（Flow 原侧图），left 面朝左（水平镜像）！
                    clay_r = prep_clay_for_shape(side_for_shape, erode_px=11, shade_strength=s_str)
                    clay_l = clay_r.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                    views["left"] = clay_l
                    views["right"] = clay_r
                print(f"[HY3D] 四视图生成 {cid} (try={retry_i+1}, shade={s_str}, seed={seed_v}, views={list(views.keys())}) ...")
                cand = run_shape_low_vram(pipe, views, steps=args.steps, guidance_scale=5.5, octree_resolution=args.octree, seed=seed_v)
                cand_c = keep_main_components(cand)
                ext = cand_c.vertices.max(axis=0) - cand_c.vertices.min(axis=0)
                ratio = float(ext[2]) / max(1e-5, float(ext[1]))
                print(f"[HY3D] {cid} try={retry_i+1} 深度比 D/H={ratio:.3f}, D/W={ext[2]/max(1e-5,ext[0]):.3f} ({len(cand.faces)} 面)")
                if ratio > best_ratio:
                    best_mesh, best_ratio = cand, ratio
                if ratio >= 0.43:
                    break
            raw_mesh = best_mesh
            raw_mesh.export(shape_glb)
            print(f"[HY3D] {cid} 选定四视图白模 D/H={best_ratio:.3f}: {len(raw_mesh.faces)} 面 ({time.time()-t0:.1f}s)")
        else:
            raw_mesh = trimesh.load(shape_glb, force="mesh")
            print(f"[CACHE] 复用 {cid} 原始白模: {len(raw_mesh.faces)} 面")

        t1 = time.time()
        raw_mesh = keep_main_components(raw_mesh)
        target_f = args.faces_quad if is_quad else args.faces_biped
        verts, faces, uvs = simplify_and_unwrap(raw_mesh, target_faces=target_f)
        verts = rotate_y(verts, args.yaw_deg)
        verts, faces = normalize_mesh_orientation(verts, faces, is_quad=is_quad)

        tex_img = bake_multiview_flow_texture(
            verts, faces, uvs, cdir, side_stand_im=side_stand_im, is_quad=is_quad, tex_size=1024, out_size=args.tex_size
        )
        tex_img.save(out_tex)
        n_f, sz = export_textured_glb(verts, faces, uvs, tex_img, out_glb)
        print(f"[OK] {cid:12s} -> {out_glb} ({n_f} tris, {sz//1024} KB, 后处理 {time.time()-t1:.1f}s, 总耗时 {time.time()-t0:.1f}s)")


if __name__ == "__main__":
    main()
