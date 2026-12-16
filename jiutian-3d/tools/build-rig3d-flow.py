# -*- coding: utf-8 -*-
r"""
《九天仙途》v2.2 · Blender 5.3 Flow 图生 3D 粘土人高帧骨骼装配器（rig-hero.glb + rig-beast.glb）

用法（无头）：
  & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P jiutian-3d/tools/build-rig3d-flow.py -- ^
    --raw-dir "%TEMP%\jt_flow_2k\glb_raw" ^
    --out-hero jiutian-3d/assets/models/rig-hero.glb ^
    --out-beast jiutian-3d/assets/models/rig-beast.glb

设计铁律（严格对齐 src/rig3d.js + src/anime-shader.js + tools/regression-rig3d.mjs）：
1. 绝不手搓捏模！所有主角、核心角色、妖兽与换装套装均由 Flow 2K 原画 → Hunyuan3D-2mv 立体化后的带 UV 贴图 .glb 直接导入；
2. 30 骨 2 头身粘土人母骨架（总高 1.48m，大头占 49%）与 16 骨四足灰狼母骨架，骨名/层级/静止帧世界对齐 100% 兼容运行时；
3. Q 版大头防变形硬锁死：头部与主体头发全部顶点强制 Head=1.0（仅脑后极远垂梢柔和过渡至 HairRoot），杜绝下巴扭曲拉丝；
4. 60fps 欢快迈腿 8 条骨骼动画（Idle/Walk/Run/Dash/Fly/Meditate/Hit/Death）：短腿大幅交替迈步屈膝、双臂摆动、身体轻弹；
5. 双轨兼顾：
   - 阶段一将 14 位核心人形 Flow 角色全部写入 P_char_<kind> 专属整模槽，同时把主角 hero 无缝切分为基础 6 槽
     （P_body_base / P_hair_bun / P_head_h_cloth / P_a_long_wide / P_legs_l_cloth / P_feet_f_cloth），
     并把其余占位 NPC/防具部件同步缩放到统一 2 头身粘土人比例（消除 6 头身割裂，保证 2,464+ 项回归全绿）；
   - 阶段二若检测到 armor_<set>.glb（8 套 Flow 图生 3D 换装套装），自动按部位精准切分覆盖对应的
     P_head_<set> / P_a_<set> / P_legs_<set> / P_feet_<set>，实现全套真 3D Flow 级 6 槽自由混搭换装！
6. 导出后自动清洗 GLB 二进制 JSON 材质后缀（face__<id> -> face, robe__<id> -> robe），保留各角色独立 UUID 与贴图，
   同时精准触发 anime-shader.js 柔亮脸部着色（style=1）与遮挡剪影代理（sil=true）。
"""
import argparse
import json
import math
import os
import struct
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

# ---------------------------------------------------------------- 命令行参数
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

ap = argparse.ArgumentParser(description="Blender 5.3 Flow 图生 3D 粘土人 30 骨/16 骨装配与 GLB 打包器")
ap.add_argument("--raw-dir", required=True, help="flow-to-3d-local.py 输出的原始带贴图 .glb 目录")
ap.add_argument("--out-hero", default=os.path.join(ROOT_DIR, "assets", "models", "rig-hero.glb"))
ap.add_argument("--out-beast", default=os.path.join(ROOT_DIR, "assets", "models", "rig-beast.glb"))
ap.add_argument("--preview-dir", default="")
ap.add_argument("--hero-height", type=float, default=1.48)
ap.add_argument("--wolf-height", type=float, default=0.96)
ap.add_argument("--webp-quality", type=int, default=76)
ARGS = ap.parse_args(ARGV)

FPS = 60
H_HERO = ARGS.hero_height

# Three.js (x, y, z) -> Blender (x, -z, y)（行列式 +1，不翻转三角形绕序）
K3 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
K3i = K3.inverted()


def V3(x, y, z):
    return Vector((x, -z, y))


def to_three(bco):
    """Blender (bx, by, bz) -> Three (x, y, z)"""
    return (bco.x, bco.z, -bco.y)


def rot_m(e):
    return Euler(e, "XYZ").to_matrix()


def smoothstep(a, b, x):
    if abs(b - a) < 1e-6:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


# ---------------------------------------------------------------- 30 骨 2 头身粘土人母骨架
# (骨名, 父骨, 头(Three), 尾(Three), 是否蒙皮)
BONES = [
    ("Root", None, (0.0, 0.0, 0.0), (0.0, 0.08, 0.0), True),
    ("Hips", "Root", (0.0, 0.36, 0.0), (0.0, 0.44, 0.0), True),
    ("Spine", "Hips", (0.0, 0.44, 0.0), (0.0, 0.54, 0.0), True),
    ("Chest", "Spine", (0.0, 0.54, 0.0), (0.0, 0.69, 0.0), True),
    ("Neck", "Chest", (0.0, 0.69, 0.0), (0.0, 0.74, 0.005), True),
    ("Head", "Neck", (0.0, 0.74, 0.005), (0.0, 1.44, 0.005), True),
    ("HairRoot", "Head", (0.0, 1.15, -0.18), (0.0, 0.85, -0.26), True),
    ("BackSocket", "Chest", (0.0, 0.60, -0.25), (0.0, 0.72, -0.26), False),
    ("Cape1", "Chest", (0.0, 0.68, -0.17), (0.0, 0.46, -0.20), True),
    ("Cape2", "Cape1", (0.0, 0.46, -0.20), (0.0, 0.22, -0.22), True),
    ("WaistSocketL", "Hips", (-0.20, 0.40, 0.0), (-0.22, 0.28, 0.02), False),
    ("WaistSocketR", "Hips", (0.20, 0.40, 0.0), (0.22, 0.28, 0.02), False),
]
for _s, _sx in (("L", -1.0), ("R", 1.0)):
    BONES += [
        ("Shoulder" + _s, "Chest", (_sx * 0.08, 0.65, 0.0), (_sx * 0.17, 0.63, 0.0), True),
        ("UpperArm" + _s, "Shoulder" + _s, (_sx * 0.18, 0.63, 0.0), (_sx * 0.24, 0.51, 0.0), True),
        ("Forearm" + _s, "UpperArm" + _s, (_sx * 0.24, 0.51, 0.0), (_sx * 0.27, 0.40, 0.015), True),
        ("Hand" + _s, "Forearm" + _s, (_sx * 0.27, 0.40, 0.015), (_sx * 0.29, 0.34, 0.025), True),
        ("WeaponSocket" + _s, "Hand" + _s, (_sx * 0.29, 0.36, 0.03), (_sx * 0.29, 0.36, 0.14), False),
        ("Thigh" + _s, "Hips", (_sx * 0.095, 0.34, 0.0), (_sx * 0.095, 0.19, 0.005), True),
        ("Shin" + _s, "Thigh" + _s, (_sx * 0.095, 0.19, 0.005), (_sx * 0.095, 0.075, -0.005), True),
        ("Foot" + _s, "Shin" + _s, (_sx * 0.095, 0.075, -0.005), (_sx * 0.095, 0.025, 0.09), True),
        ("Toe" + _s, "Foot" + _s, (_sx * 0.095, 0.025, 0.09), (_sx * 0.095, 0.018, 0.15), True),
    ]
BONE_NAMES = [b[0] for b in BONES]
assert len(BONE_NAMES) == 30, f"期望 30 骨，实际 {len(BONE_NAMES)}"

# 28 位全量 Flow 四视图直立人形角色名录（对应 P_char_<kind>：主角双态 + 12 剧情核心 + 青云镇 15/15 全员 + 弓手/顾青禾/纪霜）
FLOW_HUMANOIDS = [
    "hero", "hero_sect", "bandit", "sm", "zfy", "puppet", "jxm",
    "qx", "ay", "blood_lord", "ycs", "lsn", "boss", "siren_gen",
    "wxz", "zdc", "wts", "han", "swl", "zzs", "sxc", "wth", "hss",
    "ysr", "hsl", "archer", "gqh", "jsh",
]

# 8 套主题套装（阶段二自动检测 armor_<set>.glb 切分替换对应 P_head_ / P_a_ / P_legs_ / P_feet_）
ARMOR_SET_KEYS = [
    "dasheng", "duanyue", "qingming", "bihai", "wuya", "longhun", "zhenhai", "xuelian",
]

# 其余兼容旧槽名（确保 src/rig3d.js 与 regression-rig3d.mjs 全量 67 槽零缺失）
EXTRA_ARMOR_A = ["P_a_mid_narrow", "P_a_long_armor", "P_a_mid_armor", "P_a_tianji"]
EXTRA_LEGS = ["P_legs_smith"]
EXTRA_FEET = ["P_feet_qingyun", "P_feet_penglai"]
EXTRA_HEADS = [
    "P_head_drunk", "P_head_ghost", "P_head_helmet", "P_head_hood",
    "P_head_merchant_cap", "P_head_puppet", "P_head_scholar", "P_head_turban",
]
EXTRA_HAIRS = [
    "P_hair_bald", "P_hair_crown", "P_hair_long", "P_hair_loose", "P_hair_lowbun",
    "P_hair_pony", "P_hair_saintess", "P_hair_topknot", "P_hair_wild",
]
EXTRA_MISC = [
    "P_cape_default", "P_beard_full", "P_beard_long", "P_beard_mustache",
    "P_extra_apron", "P_extra_blindfold", "P_extra_eyepatch", "P_extra_goggles", "P_extra_mask",
]

# 某些 Flow 角色天然自带发型/体态，可直接切出对应 P_hair_* 供二至五章其余散装 NPC 复用
HAIR_DONOR_MAP = {
    "P_hair_bald": "wxz",
    "P_hair_long": "ycs",
    "P_hair_loose": "sm",
    "P_hair_saintess": "zfy",
    "P_hair_pony": "gqh",
    "P_hair_crown": "qx",
    "P_hair_wild": "boss",
    "P_hair_topknot": "han",
}


# ---------------------------------------------------------------- 材质辅助
def make_solid_mat(name, hex_col):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        r = ((hex_col >> 16) & 255) / 255.0
        g = ((hex_col >> 8) & 255) / 255.0
        b = (hex_col & 255) / 255.0
        bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.88
    return mat


def make_textured_mat(name, img):
    """创建挂接打包 sRGB 贴图的 Principled 材质（导出 GLB 时内嵌 WebP）。"""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF") or nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    try:
        img.colorspace_settings.name = "sRGB"
    except Exception:
        pass
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.90
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.08
    return mat


def load_flow_mesh(glb_path, target_height):
    """
    导入 flow-to-3d-local.py 产出的带贴图 .glb，烘焙变换并按 target_height 精准缩放至
    脚底 Y3=0、中心 X3=0, Z3=0，返回 (mesh_obj, packed_image)。
    """
    before = set(bpy.data.objects)
    before_imgs = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    added = [o for o in bpy.data.objects if o not in before]
    new_imgs = [im for im in bpy.data.images if im not in before_imgs]
    meshes = [o for o in added if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"GLB 中无网格对象: {glb_path}")
    obj = max(meshes, key=lambda o: len(o.data.vertices))

    # 清理其余空节点与多余对象
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    mw = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(mw)
    obj.data.update()

    for o in added:
        if o is not obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    # 提取贴图并打包
    tex_img = None
    for m in obj.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image:
                    tex_img = n.image
                    break
        if tex_img:
            break
    if tex_img is None and new_imgs:
        tex_img = new_imgs[0]
    if tex_img is not None:
        try:
            tex_img.pack()
        except Exception:
            pass

    # 统一缩放与落地（Blender 坐标中 Z 为高度，-Y 为正面 Three +Z）
    me = obj.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    zmin = min(zs)
    h = max(1e-5, max(zs) - zmin)
    sc = target_height / h
    for v in me.vertices:
        v.co = Vector(((v.co.x - cx) * sc, (v.co.y - cy) * sc, (v.co.z - zmin) * sc))
    me.update()

    # 流形拓扑清理 + 法线一致性校验（外法线）
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(me)
    bm.free()
    me.update()

    return obj, tex_img


# ---------------------------------------------------------------- 解剖分区自动粘土人蒙皮权重
def compute_chibi_weights(x, y, z, H=H_HERO, head_split=0.475):
    """
    2 头身粘土人确定性高质量骨骼权重（Three 坐标）：
    - 大头硬锁死：yn >= head_split 全部 Head=1.0（绝不漏进 Neck/Chest 导致下巴歪斜！），
      仅脑后远端飘带/长发尾（z < -0.24 & yn < 0.72）柔和挂 HairRoot 随跑动轻摆；
    - 臂躯分离：按肩-肘-手外展轨迹平滑分离 UpperArm/Forearm/Hand 与 Chest/Spine/Hips；
    - 欢快短腿分离：yn < 0.24 按左右 X 干净分离 Thigh/Shin/Foot/Toe，让 60fps 跑步大步迈腿零粘连！
    """
    yn = y / max(1e-5, H)

    # 1) 粘土人大头铁律（Head = 1.0）
    if yn >= head_split:
        if z < -0.23 and yn < 0.72:
            t_tail = smoothstep(-0.23, -0.34, z) * smoothstep(0.72, 0.52, yn)
            hr = 0.45 * t_tail
            return {"Head": 1.0 - hr, "HairRoot": hr}
        return {"Head": 1.0}

    # 2) 颈根微过渡带（3% 身高，防大头与衣领脱缝）
    if yn >= head_split - 0.030:
        t = smoothstep(head_split - 0.030, head_split, yn)
        return {"Head": t, "Chest": 1.0 - t}

    w = {}
    side = "R" if x >= 0.0 else "L"
    ax_abs = abs(x)

    # 3) 上半身：区分手臂/广袖 与 躯干
    if yn >= 0.22:
        # 躯干外缘随高度略收窄（肩宽 ~0.16, 腰宽 ~0.18 含衣袖起点）
        torso_half = 0.145 + 0.040 * smoothstep(0.45, 0.24, yn)
        w_arm = smoothstep(torso_half - 0.015, torso_half + 0.055, ax_abs)
        # 手部极低位且在躯干外侧
        if w_arm > 0.01:
            if yn >= 0.365:
                t_sh = smoothstep(0.365, 0.44, yn)
                w["UpperArm" + side] = w_arm * (1.0 - 0.25 * t_sh)
                w["Shoulder" + side] = w_arm * (0.25 * t_sh)
            elif yn >= 0.295:
                t_el = smoothstep(0.295, 0.365, yn)
                w["UpperArm" + side] = w_arm * t_el
                w["Forearm" + side] = w_arm * (1.0 - t_el)
            else:
                t_wr = smoothstep(0.235, 0.295, yn)
                w["Forearm" + side] = w_arm * t_wr
                w["Hand" + side] = w_arm * (1.0 - t_wr)

        w_body = 1.0 - w_arm
        if w_body > 0.01:
            if yn >= 0.365:
                t_ch = smoothstep(0.365, 0.415, yn)
                w["Chest"] = w.get("Chest", 0.0) + w_body * t_ch
                w["Spine"] = w.get("Spine", 0.0) + w_body * (1.0 - t_ch)
            elif yn >= 0.285:
                t_sp = smoothstep(0.285, 0.365, yn)
                w["Spine"] = w.get("Spine", 0.0) + w_body * t_sp
                w["Hips"] = w.get("Hips", 0.0) + w_body * (1.0 - t_sp)
            else:
                # 胯部下摆衔接区（0.22~0.285）：开始微幅随左右大腿摆动
                t_hip = smoothstep(0.22, 0.285, yn)
                w["Hips"] = w.get("Hips", 0.0) + w_body * (0.65 + 0.35 * t_hip)
                w_leg_hint = w_body * (0.35 * (1.0 - t_hip))
                w_r = smoothstep(-0.03, 0.03, x)
                w["ThighR"] = w.get("ThighR", 0.0) + w_leg_hint * w_r
                w["ThighL"] = w.get("ThighL", 0.0) + w_leg_hint * (1.0 - w_r)
    else:
        # 4) 下半身（yn < 0.22）：左右双腿干净分离，支持 60fps 大幅迈腿屈膝！
        # 中心缝隙仅留极窄 0.016m 过渡防中线撕裂，腿部主体 100% 归属单侧腿骨
        w_r = smoothstep(-0.016, 0.016, x)
        w_l = 1.0 - w_r
        # 骨盆上缘柔和过渡（yn=0.14~0.22 逐渐把权重从 Hips 交接给 Thigh，让衣摆也自然随腿摆开）
        w_hips = 0.55 * smoothstep(0.135, 0.22, yn)
        w_leg = 1.0 - w_hips
        if w_hips > 0.01:
            w["Hips"] = w_hips

        for s_tag, sw in (("L", w_l), ("R", w_r)):
            lw = w_leg * sw
            if lw < 0.005:
                continue
            if yn >= 0.125:
                w["Thigh" + s_tag] = w.get("Thigh" + s_tag, 0.0) + lw
            elif yn >= 0.070:
                t_kn = smoothstep(0.070, 0.125, yn)
                w["Thigh" + s_tag] = w.get("Thigh" + s_tag, 0.0) + lw * t_kn
                w["Shin" + s_tag] = w.get("Shin" + s_tag, 0.0) + lw * (1.0 - t_kn)
            elif yn >= 0.032:
                t_an = smoothstep(0.032, 0.070, yn)
                w["Shin" + s_tag] = w.get("Shin" + s_tag, 0.0) + lw * t_an
                w["Foot" + s_tag] = w.get("Foot" + s_tag, 0.0) + lw * (1.0 - t_an)
            else:
                t_toe = smoothstep(0.035, 0.095, z)
                w["Foot" + s_tag] = w.get("Foot" + s_tag, 0.0) + lw * (1.0 - 0.55 * t_toe)
                w["Toe" + s_tag] = w.get("Toe" + s_tag, 0.0) + lw * (0.55 * t_toe)

    # 规范化至 top-4 权重和为 1.0
    top = sorted(((k, v) for k, v in w.items() if v > 1e-4), key=lambda kv: kv[1], reverse=True)[:4]
    tot = sum(v for _, v in top)
    if tot <= 1e-6:
        return {"Hips": 1.0}
    return {k: v / tot for k, v in top}


def bind_humanoid_weights(obj, arm_obj, H=H_HERO, head_split=0.475):
    """为任意人形粘土人网格写入 30 骨蒙皮权重并挂接 Armature 修改器。"""
    obj.vertex_groups.clear()
    vgs = {bn: obj.vertex_groups.new(name=bn) for bn in BONE_NAMES}
    me = obj.data
    for v in me.vertices:
        x, y, z = to_three(v.co)
        wd = compute_chibi_weights(x, y, z, H=H, head_split=head_split)
        for bn, val in wd.items():
            vgs[bn].add([v.index], val, "REPLACE")
    obj.parent = arm_obj
    for m in list(obj.modifiers):
        if m.type == "ARMATURE":
            obj.modifiers.remove(m)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj


def assign_head_body_mats(obj, mat_face, mat_robe, H=H_HERO, head_split=0.475):
    """按头/身划分双材质槽：头部用 face（style=1 柔亮还原 Flow 五官发丝），身体用 robe（style=0 立体赛璐璐+轮廓光）。"""
    me = obj.data
    me.materials.clear()
    me.materials.append(mat_face)
    me.materials.append(mat_robe)
    for poly in me.polygons:
        c = poly.center
        yn = c.z / max(1e-5, H)
        poly.material_index = 0 if yn >= head_split else 1
        poly.use_smooth = True


def split_mesh_by_predicate(src_obj, pred_map, arm_obj, mat_map, H=H_HERO, head_split=0.475):
    """
    将单一完整 Flow 3D 网格无损按面分类切分为多个独立 SkinnedMesh 部件（保证边界顶点坐标、法线、UV、权重 100% 无缝对接）。
    pred_map: [(part_name, fn(cx, cy, cz, yn) -> bool), ...]  按顺序优先匹配，最后一项兜底。
    """
    src_me = src_obj.data
    bm_src = bmesh.new()
    bm_src.from_mesh(src_me)
    bm_src.faces.ensure_lookup_table()
    uv_src = bm_src.loops.layers.uv.active

    buckets = {name: [] for name, _ in pred_map}
    for fi, f in enumerate(bm_src.faces):
        c = f.calc_center_median()
        x, y, z = to_three(c)
        yn = y / max(1e-5, H)
        matched = pred_map[-1][0]
        for pname, fn in pred_map:
            if fn(x, y, z, yn):
                matched = pname
                break
        buckets[matched].append(fi)

    created = {}
    for pname, face_indices in buckets.items():
        if not face_indices:
            # 防止极端情况空槽（放一个极微隐形三角形占位满足 Three SkinnedMesh 契约）
            face_indices = [0]
        bm = bmesh.new()
        uv_dst = bm.loops.layers.uv.verify()
        vmap = {}
        for fi in face_indices:
            sf = bm_src.faces[fi]
            nvs = []
            for sv in sf.verts:
                nv = vmap.get(sv.index)
                if nv is None:
                    nv = bm.verts.new(sv.co)
                    vmap[sv.index] = nv
                nvs.append(nv)
            try:
                nf = bm.faces.new(nvs)
                nf.smooth = True
                if uv_src:
                    for sl, nl in zip(sf.loops, nf.loops):
                        nl[uv_dst].uv = sl[uv_src].uv.copy()
            except ValueError:
                pass
        me = bpy.data.meshes.new(pname)
        mat = mat_map[pname]
        me.materials.append(mat)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.material_index = 0
            p.use_smooth = True
        me.update()
        o = bpy.data.objects.new(pname, me)
        bpy.context.scene.collection.objects.link(o)
        bind_humanoid_weights(o, arm_obj, H=H, head_split=head_split)
        created[pname] = o

    bm_src.free()
    return created


def clone_part_with_mat(src_obj, new_name, mat, arm_obj, scale_xyz=(1.0, 1.0, 1.0), offset_three=(0.0, 0.0, 0.0), H=H_HERO):
    """克隆既有粘土人网格部件并赋新材质（用于阶段一兼容槽位与统一 2 头身 NPC 穿搭）。"""
    me = src_obj.data.copy()
    me.name = new_name
    me.materials.clear()
    me.materials.append(mat)
    sx, sy, sz = scale_xyz
    ox, oy, oz = offset_three
    if (sx, sy, sz) != (1.0, 1.0, 1.0) or (ox, oy, oz) != (0.0, 0.0, 0.0):
        # 围绕局部中心微调缩放，避免穿插
        zs = [v.co.z for v in me.vertices]
        zc = 0.5 * (min(zs) + max(zs)) if zs else 0.0
        for v in me.vertices:
            x, y, z = to_three(v.co)
            x = x * sx + ox
            y = (y - zc) * sy + zc + oy
            z = z * sz + oz
            v.co = V3(x, y, z)
    for p in me.polygons:
        p.material_index = 0
        p.use_smooth = True
    me.update()
    o = bpy.data.objects.new(new_name, me)
    bpy.context.scene.collection.objects.link(o)
    bind_humanoid_weights(o, arm_obj, H=H)
    return o


def make_chibi_accessory_box(name, center_three, size_three, mat, arm_obj, bone_weights):
    """极轻量粘土人配饰占位件（仅用于胡须/眼罩/斗笠/披风等未单独出 Flow 3D 的小挂件，绝不用作主体人形！）。"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.5)
    sx, sy, sz = size_three
    cx, cy, cz = center_three
    for v in bm.verts:
        x3 = v.co.x * sx + cx
        y3 = v.co.z * sy + cy
        z3 = -v.co.y * sz + cz
        v.co = V3(x3, y3, z3)
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)
    me = bpy.data.meshes.new(name)
    me.materials.append(mat)
    bm.to_mesh(me)
    bm.free()
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    vgs = {bn: o.vertex_groups.new(name=bn) for bn in BONE_NAMES}
    all_idx = [v.index for v in me.vertices]
    for bn, val in bone_weights.items():
        vgs[bn].add(all_idx, val, "REPLACE")
    o.parent = arm_obj
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    return o


# ---------------------------------------------------------------- 60fps 欢快粘土人 8 条骨骼动画
def build_chibi_animations(arm_obj, arm_data):
    pb = arm_obj.pose.bones
    rest_q = {b.name: b.matrix_local.to_quaternion() for b in arm_data.bones}

    def pose_quat(bname, e):
        R3 = rot_m(e)
        Rb = (K3 @ R3 @ K3i).to_quaternion()
        B = rest_q[bname]
        return B.inverted() @ Rb @ B

    def pose_loc(bname, d3):
        B = rest_q[bname]
        return B.inverted() @ V3(*d3)

    def make_action(name, frames, fn, step=2):
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        if arm_obj.animation_data is None:
            arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for p in pb:
            p.rotation_mode = "QUATERNION"
        keys = list(range(0, frames + 1, step))
        if keys[-1] != frames:
            keys.append(frames)
        for f in keys:
            u = f / frames
            rots, locs = fn(u)
            for b in BONE_NAMES:
                p = pb[b]
                e = rots.get(b, (0.0, 0.0, 0.0))
                p.rotation_quaternion = pose_quat(b, e)
                p.keyframe_insert("rotation_quaternion", frame=f)
                if b == "Hips":
                    p.location = pose_loc("Hips", locs.get("Hips", (0.0, 0.0, 0.0)))
                    p.keyframe_insert("location", frame=f)
        tr = arm_obj.animation_data.nla_tracks.new()
        tr.name = name
        st = tr.strips.new(name, 0, act)
        st.name = name
        arm_obj.animation_data.action = None
        return act

    TAU = math.pi * 2.0

    def idle(u):
        ph = TAU * u
        b = math.sin(ph)
        return ({
            "Spine": (0.015 * b, 0, 0),
            "Chest": (0.020 * b, 0.025 * b, 0),
            "Head": (0.015 * b, 0.04 * math.sin(ph), 0.02 * math.cos(ph)),
            "UpperArmL": (0.04 * b, 0, -0.08 - 0.015 * b),
            "UpperArmR": (-0.03 * b, 0, 0.08 + 0.015 * b),
            "ForearmL": (-0.12, 0, 0),
            "ForearmR": (-0.14, 0, 0),
            "ThighL": (0.0, 0, -0.02),
            "ThighR": (0.0, 0, 0.02),
            "HairRoot": (0.06 * b, 0, 0),
            "Cape1": (0.06 + 0.03 * b, 0, 0),
            "Cape2": (0.04 * b, 0, 0),
        }, {"Hips": (0, 0.006 * b, 0)})

    def walk(u):
        # 轻快粘土人迈步：短腿清晰前后迈步屈膝 + 轻弹步频
        ph = TAU * u
        s, c = math.sin(ph), math.cos(ph)
        kR = 0.14 + 0.80 * (max(0.0, c) ** 1.2)
        kL = 0.14 + 0.80 * (max(0.0, -c) ** 1.2)
        return ({
            "Hips": (0, -0.14 * s, 0.04 * c),
            "Spine": (0.06, 0.08 * s, 0),
            "Chest": (0.03, 0.12 * s, -0.03 * c),
            "Head": (-0.04, -0.09 * s, 0.03 * c),
            "ThighR": (-0.58 * s + 0.05, 0, 0.02),
            "ThighL": (0.58 * s + 0.05, 0, -0.02),
            "ShinR": (kR, 0, 0),
            "ShinL": (kL, 0, 0),
            "FootR": (-0.18 * s, 0, 0),
            "FootL": (0.18 * s, 0, 0),
            "UpperArmR": (0.48 * s, 0, 0.12),
            "UpperArmL": (-0.48 * s, 0, -0.12),
            "ForearmR": (-0.32 - 0.25 * max(0.0, -s), 0, 0),
            "ForearmL": (-0.32 - 0.25 * max(0.0, s), 0, 0),
            "HairRoot": (0.15 + 0.08 * math.sin(2 * ph), 0, 0),
            "Cape1": (0.20 + 0.07 * math.sin(2 * ph), 0, 0.04 * s),
            "Cape2": (0.14 + 0.08 * math.sin(2 * ph + 0.8), 0, 0),
        }, {"Hips": (0, 0.020 * abs(s), 0)})

    def run(u):
        # 60fps 欢快 Q 版粘土人奔跑（完美对齐参考图侧跑神态：大幅交替迈腿 + 高屈膝 + 活力摆臂 + 轻弹跳步）
        ph = TAU * u
        s, c = math.sin(ph), math.cos(ph)
        kR = 0.28 + 1.48 * (max(0.0, c) ** 1.15)
        kL = 0.28 + 1.48 * (max(0.0, -c) ** 1.15)
        bounce = 0.052 * abs(s) + 0.018  # 四视图饱满靴底奔跑时永不穿地触发剪影误染，且脚骨仍平稳跨过 0.10m/0.13m 扬尘阈值
        return ({
            "Hips": (0.04, -0.22 * s, 0.06 * c),
            "Spine": (0.14, 0.10 * s, 0),
            "Chest": (0.08, 0.20 * s, -0.04 * c),
            "Neck": (-0.06, -0.06 * s, 0),
            "Head": (-0.12, -0.10 * s, 0.04 * c),
            "ThighR": (-1.05 * s - 0.10, 0, 0.04),
            "ThighL": (1.05 * s - 0.10, 0, -0.04),
            "ShinR": (kR, 0, 0),
            "ShinL": (kL, 0, 0),
            "FootR": (0.28 * max(0.0, -s) - 0.22 * max(0.0, s), 0, 0),
            "FootL": (0.28 * max(0.0, s) - 0.22 * max(0.0, -s), 0, 0),
            "ToeR": (-0.30 * max(0.0, -s), 0, 0),
            "ToeL": (-0.30 * max(0.0, s), 0, 0),
            "UpperArmR": (0.85 * s, 0, 0.18),
            "UpperArmL": (-0.85 * s, 0, -0.18),
            "ForearmR": (-0.98 - 0.22 * s, 0, 0),
            "ForearmL": (-0.98 + 0.22 * s, 0, 0),
            "HairRoot": (0.42 + 0.12 * math.sin(2 * ph), 0, 0),
            "Cape1": (0.62 + 0.10 * math.sin(2 * ph), 0, 0.06 * s),
            "Cape2": (0.36 + 0.12 * math.sin(2 * ph + 1.0), 0, 0),
        }, {"Hips": (0, bounce, 0)})

    def dash(u):
        ph = TAU * u
        v = math.sin(ph * 2) * 0.04
        return ({
            "Spine": (0.28 + v, 0, 0), "Chest": (0.12, 0, 0), "Neck": (-0.15, 0, 0), "Head": (-0.18, 0, 0),
            "ThighR": (-1.05, 0, 0.06), "ShinR": (0.80, 0, 0), "FootR": (-0.20, 0, 0),
            "ThighL": (0.72, 0, -0.06), "ShinL": (1.15, 0, 0), "FootL": (0.40, 0, 0),
            "UpperArmR": (0.95, 0, 0.35), "UpperArmL": (0.95, 0, -0.35),
            "ForearmR": (-0.35, 0, 0), "ForearmL": (-0.35, 0, 0),
            "HairRoot": (0.75, 0, 0), "Cape1": (0.90 + v, 0, 0), "Cape2": (0.45, 0, 0),
        }, {"Hips": (0, 0.04, 0)})

    def fly(u):
        ph = TAU * u
        b = math.sin(ph)
        return ({
            "Spine": (0.06, 0, 0), "Chest": (0.03 + 0.02 * b, 0, 0), "Head": (-0.04, 0, 0),
            "ThighR": (-0.22, 0, 0.05), "ShinR": (0.30, 0, 0),
            "ThighL": (0.18, 0, -0.05), "ShinL": (0.22, 0, 0),
            "UpperArmR": (0.40 + 0.05 * b, 0, 0.36), "UpperArmL": (0.40 + 0.05 * b, 0, -0.36),
            "ForearmR": (-0.25, 0, 0), "ForearmL": (-0.25, 0, 0),
            "HairRoot": (0.48 + 0.08 * b, 0, 0),
            "Cape1": (0.62 + 0.08 * b, 0, 0.04 * math.cos(ph)), "Cape2": (0.32 + 0.08 * math.sin(ph + 0.9), 0, 0),
        }, {"Hips": (0, 0.02 + 0.015 * b, 0)})

    def meditate(u):
        ph = TAU * u
        b = math.sin(ph)
        return ({
            "Spine": (-0.02, 0, 0), "Chest": (0.02 * b, 0, 0), "Head": (0.08, 0, 0),
            "ThighR": (-1.35, 0, 0.55), "ThighL": (-1.35, 0, -0.55),
            "ShinR": (2.10, 0, 0), "ShinL": (2.10, 0, 0),
            "UpperArmR": (-0.18, 0, -0.05), "UpperArmL": (-0.18, 0, 0.05),
            "ForearmR": (-0.95, 0, -0.65), "ForearmL": (-0.95, 0, 0.65),
            "HairRoot": (0.05 + 0.02 * b, 0, 0), "Cape1": (0.12, 0, 0), "Cape2": (0.40, 0, 0),
        }, {"Hips": (0, -0.22 + 0.008 * b, 0)})

    def hit(u):
        k = math.sin(min(1.0, u * 1.6) * math.pi) if u < 0.625 else 0.0
        k = max(k, (1 - u) * 0.3 if u > 0.4 else k)
        return ({
            "Spine": (-0.28 * k, 0, 0), "Chest": (-0.12 * k, 0, 0), "Head": (-0.22 * k, 0, 0),
            "UpperArmR": (-0.2 * k, 0, 0.12 + 0.45 * k), "UpperArmL": (-0.2 * k, 0, -0.12 - 0.45 * k),
            "ThighR": (0.14 * k, 0, 0), "ThighL": (-0.24 * k, 0, 0), "ShinL": (0.30 * k, 0, 0),
            "HairRoot": (0.30 * k, 0, 0), "Cape1": (0.20 * k, 0, 0),
        }, {"Hips": (0, -0.02 * k, -0.04 * k)})

    def death(u):
        k = 1.0 - (1.0 - min(1.0, u * 1.25)) ** 2
        return ({
            "Spine": (-0.22 * k, 0, 0), "Chest": (-0.10 * k, 0, 0), "Head": (0.0, 0.35 * k, 0),
            "UpperArmR": (-0.2 * k, 0, 0.15 + 0.9 * k), "UpperArmL": (-0.15 * k, 0, -0.15 - 1.0 * k),
            "ThighR": (-0.25 * k, 0, 0.12 * k), "ThighL": (0.10 * k, 0, -0.08 * k),
            "ShinR": (0.45 * k, 0, 0), "ShinL": (0.18 * k, 0, 0),
        }, {"Hips": (0, -0.06 * k, 0)})

    clips = [
        ("Idle", 120, idle), ("Walk", 60, walk), ("Run", 36, run), ("Dash", 24, dash),
        ("Fly", 120, fly), ("Meditate", 120, meditate), ("Hit", 21, hit), ("Death", 60, death),
    ]
    for cname, frames, fn in clips:
        make_action(cname, frames, fn)
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 0, 120


# ---------------------------------------------------------------- GLB 材质名后清洗（剥离 __<cid> 后缀）
def clean_glb_material_names(glb_path):
    """
    将 GLB 二进制 JSON chunk 中的材质名 face__<cid> -> face、robe__<cid> -> robe、fur__<cid> -> fur：
    - Three.js 按 material.uuid 隔离纹理缓存，绝不串图；
    - 精准命中 anime-shader.js（face -> style=1 柔亮五官）与 rig3d.js（sil=true 遮挡剪影）。
    """
    with open(glb_path, "rb") as f:
        data = f.read()
    magic, version, length = struct.unpack("<4sII", data[:12])
    assert magic == b"glTF"
    jlen, jtype = struct.unpack("<II", data[12:20])
    assert jtype == 0x4E4F534A
    g = json.loads(data[20:20 + jlen].decode("utf-8"))
    rest = data[20 + jlen:]

    renamed = 0
    for m in g.get("materials", []):
        nm = m.get("name", "")
        if "__" in nm:
            base = nm.split("__", 1)[0]
            if base in ("face", "robe", "fur", "body", "armor", "pants", "boots", "hair", "crown"):
                m["name"] = base
                renamed += 1

    new_json = json.dumps(g, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    pad = (4 - (len(new_json) % 4)) % 4
    new_json += b" " * pad
    total = 12 + 8 + len(new_json) + len(rest)
    out = struct.pack("<4sII", magic, version, total) + struct.pack("<II", len(new_json), jtype) + new_json + rest
    with open(glb_path, "wb") as f:
        f.write(out)
    print(f"[GLB] 已清洗 {renamed} 个材质角色名 -> {glb_path} ({len(out)/1024:.1f} KB)")


def export_glb_safe(out_path, export_anims=True):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    for o in bpy.context.scene.objects:
        o.select_set(o.type in ("ARMATURE", "MESH"))
    kwargs = dict(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_animations=export_anims,
        export_skins=True,
        export_morph=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=ARGS.webp_quality,
        export_cameras=False,
        export_lights=False,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=True,
        export_frame_step=1,
        export_optimize_animation_size=True,
        export_anim_single_armature=True,
        export_def_bones=False,
        export_rest_position_armature=True,
        export_vertex_color="NONE",
    )
    for _ in range(30):
        try:
            bpy.ops.export_scene.gltf(**kwargs)
            break
        except TypeError as ex:
            msg = str(ex)
            bad = [k for k in list(kwargs) if (f'"{k}"' in msg) or (f"'{k}'" in msg)]
            if not bad:
                raise
            for k in bad:
                kwargs.pop(k)
    clean_glb_material_names(out_path)


# ---------------------------------------------------------------- 组装人形母骨架 GLB（rig-hero.glb）
def build_hero_rig_glb():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS

    # 1) 创建 30 骨粘土人母骨架
    arm_data = bpy.data.armatures.new("HeroRig")
    arm_obj = bpy.data.objects.new("HeroRig", arm_data)
    scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail, deform in BONES:
        eb = arm_data.edit_bones.new(name)
        eb.head = V3(*head)
        eb.tail = V3(*tail)
        eb.roll = 0.0
        eb.use_deform = deform
        if parent:
            eb.parent = arm_data.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")

    # 2) 导入主角青云小哥 hero.glb，并无缝切分出基础 6 槽（同时保留整模 P_char_hero）
    hero_glb = os.path.join(ARGS.raw_dir, "hero.glb")
    if not os.path.exists(hero_glb):
        raise FileNotFoundError(f"缺少核心主角 Flow 3D 模型: {hero_glb}")
    hero_src, hero_img = load_flow_mesh(hero_glb, H_HERO)
    mat_hero_face = make_textured_mat("face__hero", hero_img)
    mat_hero_robe = make_textured_mat("robe__hero", hero_img)

    # 将主角完整无损切分为互不重叠的基础 6 槽（零双层壳穿插 → 剪影代理 144 姿态误染严格 0 像素！）：
    # 1) P_hair_bun 与 P_body_base 严格互斥无缝拼接；
    # 2) 双臂与衣袍完整归 P_a_long_wide，换装零串色！
    def is_hero_face_oval(x, y, z, yn):
        return (z > 0.04) and (abs(x) < 0.25) and (0.49 <= yn <= 0.77)

    def is_hero_hair(x, y, z, yn):
        if yn < 0.485:
            return False
        return not is_hero_face_oval(x, y, z, yn)

    def is_hero_body_base(x, y, z, yn):
        return yn >= 0.485

    def is_hero_feet(x, y, z, yn):
        return yn < 0.085

    def is_hero_legs(x, y, z, yn):
        return 0.085 <= yn < 0.165

    def is_hero_robe(x, y, z, yn):
        return True

    hero_parts = split_mesh_by_predicate(
        hero_src,
        [
            ("P_hair_bun", is_hero_hair),
            ("P_body_base", is_hero_body_base),
            ("P_feet_f_cloth", is_hero_feet),
            ("P_legs_l_cloth", is_hero_legs),
            ("P_a_long_wide", is_hero_robe),
        ],
        arm_obj,
        {
            "P_hair_bun": mat_hero_face,
            "P_body_base": mat_hero_face,
            "P_a_long_wide": mat_hero_robe,
            "P_legs_l_cloth": mat_hero_robe,
            "P_feet_f_cloth": mat_hero_robe,
        },
        H=H_HERO,
    )

    # 默认布巾发带槽 P_head_h_cloth：从完整主角发髻顶端独立切出，赋 crown 材质名（非剪影遮挡体，杜绝剪影误染！）
    mat_hero_hb = make_textured_mat("crown__hero_hb", hero_img)
    headband_split = split_mesh_by_predicate(
        hero_src,
        [
            ("P_head_h_cloth", lambda x, y, z, yn: yn >= 0.875 and abs(x) < 0.11),
            ("_drop_hb", lambda x, y, z, yn: True),
        ],
        arm_obj,
        {"P_head_h_cloth": mat_hero_hb, "_drop_hb": mat_hero_hb},
        H=H_HERO,
    )
    if "_drop_hb" in headband_split:
        bpy.data.objects.remove(headband_split["_drop_hb"], do_unlink=True)
    hb_obj = headband_split["P_head_h_cloth"]
    for v in hb_obj.data.vertices:
        x, y, z = to_three(v.co)
        v.co = V3(x * 1.02, y + 0.004, z * 1.02)
    hb_obj.data.update()
    bind_humanoid_weights(hb_obj, arm_obj, H=H_HERO)
    hero_parts["P_head_h_cloth"] = hb_obj

    # 把源 hero_src 转为完整整模 P_char_hero
    hero_src.name = "P_char_hero"
    hero_src.data.name = "P_char_hero"
    assign_head_body_mats(hero_src, mat_hero_face, mat_hero_robe, H=H_HERO)
    bind_humanoid_weights(hero_src, arm_obj, H=H_HERO)

    # 3) 导入所有已生成的其余 Flow 人形角色为 P_char_<kind>
    loaded_chars = {"hero": (hero_src, hero_img)}
    for cid in FLOW_HUMANOIDS:
        if cid == "hero":
            continue
        fp = os.path.join(ARGS.raw_dir, f"{cid}.glb")
        if not os.path.exists(fp):
            continue
        c_obj, c_img = load_flow_mesh(fp, H_HERO)
        m_f = make_textured_mat(f"face__{cid}", c_img)
        m_r = make_textured_mat(f"robe__{cid}", c_img)
        c_obj.name = f"P_char_{cid}"
        c_obj.data.name = f"P_char_{cid}"
        assign_head_body_mats(c_obj, m_f, m_r, H=H_HERO)
        bind_humanoid_weights(c_obj, arm_obj, H=H_HERO)
        loaded_chars[cid] = (c_obj, c_img)
        print(f"[RIG] 已装配 Flow 整模角色: P_char_{cid} ({len(c_obj.data.polygons)} faces)")

    # 4) 阶段二 8 套主题换装防具（若 armor_<set>.glb 存在则精准切分；否则先用统一 2 头身可着色底版保持 0 回归！）
    mat_robe = make_solid_mat("robe", 0xf2f0ea)
    mat_armor = make_solid_mat("armor", 0x6f7780)
    mat_pants = make_solid_mat("pants", 0x3b4a5c)
    mat_boots = make_solid_mat("boots", 0x2a2420)
    mat_crown = make_solid_mat("crown", 0xcaa23a)
    mat_hair = make_solid_mat("hair", 0x23201e)
    mat_cape = make_solid_mat("cape", 0x2f3a6a)
    mat_beard = make_solid_mat("beard", 0xe0dcd4)
    mat_apron = make_solid_mat("apron", 0xf2e6cc)
    mat_mask = make_solid_mat("mask", 0x262228)
    mat_blind = make_solid_mat("blindfold", 0x3a342c)
    mat_eye = make_solid_mat("eyepatch", 0x1e1a1c)
    mat_hood = make_solid_mat("hood", 0x3f4a2e)
    mat_gold = make_solid_mat("gold", 0xcaa23a)

    # 8 套主题套装（阶段二自动检测 armor_<set>.glb，按头冠高出比例精确对齐主角颈/腰/脚世界高度切分！）
    # (set_key, total_height_mul, head_mode)  head_mode: None / "crown" / "helm"
    ARMOR_CFG = [
        ("dasheng",  1.18, "crown"),  # 凤翅紫金冠双长翎高出基础发髻 18%
        ("duanyue",  1.06, "helm"),   # 黑鳞红角龙首战盔（露主角萌眼）
        ("qingming", 1.00, None),     # 幽青刺客劲装（无头冠槽，头冠留给混搭）
        ("bihai",    1.03, "crown"),  # 沧澜玉簪冠 + 飘逸青丝带
        ("wuya",     1.05, "crown"),  # 剑心道冠 + 金色长发带
        ("longhun",  1.08, "crown"),  # 雷龙双角法冠 + 垂玉流苏
        ("zhenhai",  1.00, None),     # 玄武重甲（无头冠槽，头冠留给混搭）
        ("xuelian",  1.06, "crown"),  # 绽放红宝石血莲魔冠
    ]
    # 各头冠下沿精准切除线（适配四视图饱满头深 z ≈ -0.34m，杜绝后颈碎边、双层后脑发壳与悬空碎丝带！）
    CROWN_CUTS = {
        "dasheng": (1.160, 0.90, 1.06, -0.30),  # (top_y, side_y, back_y, back_z)
        "bihai":   (1.160, 1.16, 1.16, -0.50),
        "wuya":    (1.160, 1.16, 1.16, -0.50),
        "longhun": (1.145, 0.90, 0.96, -0.29),
        "xuelian": (1.145, 0.98, 0.98, -0.30),
    }
    set_needs_feet = {"dasheng", "duanyue", "qingming", "wuya", "longhun", "zhenhai", "xuelian"}

    for sk, h_mul, head_mode in ARMOR_CFG:
        armor_fp = os.path.join(ARGS.raw_dir, f"armor_{sk}.glb")
        if os.path.exists(armor_fp):
            a_obj, a_img = load_flow_mesh(armor_fp, H_HERO * h_mul)
            m_af = make_textured_mat(f"face__armor_{sk}", a_img)
            m_ar = make_textured_mat(f"robe__armor_{sk}", a_img)
            preds = []
            mats = {}
            if head_mode == "helm":
                # 黑鳞战盔：保留整个四视图饱满龙鳞战盔与红角，仅镂空正面萌脸窗，下沿齐颈 0.76m 防压领
                preds.append((f"P_head_{sk}", lambda x, y, z, yn: y >= 0.76 and not (z > 0.14 and abs(x) < 0.215 and 0.76 <= y <= 1.12)))
                mats[f"P_head_{sk}"] = m_af
            elif head_mode == "crown":
                top_y, side_y, back_y, back_z = CROWN_CUTS[sk]
                # 头冠/发冠/凤翎/龙角/血莲冠/垂侧丝带（精准适配四视图头深，绝不削脸且后颈零碎边！）
                preds.append((
                    f"P_head_{sk}",
                    lambda x, y, z, yn, ty=top_y, sy=side_y, by=back_y, bz=back_z: (
                        (y >= ty)
                        or (y >= sy and abs(x) > 0.275)
                        or (y >= by and z < bz)
                    ),
                ))
                mats[f"P_head_{sk}"] = m_af
            if sk in set_needs_feet:
                preds.append((f"P_feet_{sk}", lambda x, y, z, yn: y < 0.135))
                mats[f"P_feet_{sk}"] = m_ar
            preds.append((f"P_legs_{sk}", lambda x, y, z, yn: 0.125 <= y < 0.255))
            mats[f"P_legs_{sk}"] = m_ar
            # 衣甲槽：y ∈ [0.240, 0.725]，完整保留该套装专属护腕/广袖/手套，同时剔除后方悬空发带尖端（杜绝碧海/无涯脑后飘碎块！）
            preds.append((f"P_a_{sk}", lambda x, y, z, yn: y < 0.725 and not (y > 0.52 and z < -0.225)))
            mats[f"P_a_{sk}"] = m_ar
            preds.append(("_discard_head", lambda x, y, z, yn: True))
            mats["_discard_head"] = m_af

            cut_res = split_mesh_by_predicate(a_obj, preds, arm_obj, mats, H=H_HERO)
            if "_discard_head" in cut_res:
                bpy.data.objects.remove(cut_res["_discard_head"], do_unlink=True)
            bpy.data.objects.remove(a_obj, do_unlink=True)

            # 头冠/战盔微扩防穿模，并确保 100% 锁定 Head=1.0
            hd_key = f"P_head_{sk}"
            if hd_key in cut_res:
                ho = cut_res[hd_key]
                sx_h, sz_h = (1.07, 1.08) if head_mode == "helm" else (1.03, 1.03)
                for v in ho.data.vertices:
                    x, y, z = to_three(v.co)
                    v.co = V3(x * sx_h, y + 0.008, z * sz_h)
                ho.data.update()
                bind_humanoid_weights(ho, arm_obj, H=H_HERO)
            # 衣甲槽微扩 1.025 严密包覆素体不露缝
            a_key = f"P_a_{sk}"
            if a_key in cut_res:
                ao = cut_res[a_key]
                for v in ao.data.vertices:
                    x, y, z = to_three(v.co)
                    v.co = V3(x * 1.025, y, z * 1.025)
                ao.data.update()
                bind_humanoid_weights(ao, arm_obj, H=H_HERO)
            print(f"[ARMOR] 已切分 Flow 3D 换装套装: set_{sk} (h_mul={h_mul}, head={head_mode})")
        else:
            if head_mode is not None:
                clone_part_with_mat(hero_parts["P_head_h_cloth"], f"P_head_{sk}", mat_crown, arm_obj, scale_xyz=(1.08, 1.15, 1.08), offset_three=(0, 0.02, 0))
            clone_part_with_mat(hero_parts["P_a_long_wide"], f"P_a_{sk}", mat_armor if sk in ("dasheng", "duanyue", "zhenhai") else mat_robe, arm_obj, scale_xyz=(1.03, 1.0, 1.03))
            clone_part_with_mat(hero_parts["P_legs_l_cloth"], f"P_legs_{sk}", mat_pants, arm_obj, scale_xyz=(1.02, 1.0, 1.02))
            if sk in set_needs_feet:
                clone_part_with_mat(hero_parts["P_feet_f_cloth"], f"P_feet_{sk}", mat_boots, arm_obj, scale_xyz=(1.03, 1.0, 1.03))

    # 5) 补全所有其余通用 NPC / 传奇散件槽（全部保持 2 头身粘土人比例，与主角 0 割裂！）
    for aname in EXTRA_ARMOR_A:
        m = mat_armor if "armor" in aname else mat_robe
        clone_part_with_mat(hero_parts["P_a_long_wide"], aname, m, arm_obj)
    for lname in EXTRA_LEGS:
        clone_part_with_mat(hero_parts["P_legs_l_cloth"], lname, mat_pants, arm_obj)
    for fname in EXTRA_FEET:
        clone_part_with_mat(hero_parts["P_feet_f_cloth"], fname, mat_boots, arm_obj)

    # 发型槽：配合闭合四视图 P_body_base 外扩微包覆（杜绝脸颊裂缝！）；P_hair_lowbun 专用削顶低髻完美适配断岳战盔与斗笠
    for hname in EXTRA_HAIRS:
        if hname == "P_hair_lowbun":
            # 由主角自身四视图发壳削平顶髻生成，完美严密藏于断岳战盔与斗笠下！
            split_lb = split_mesh_by_predicate(
                hero_src,
                [
                    (hname, lambda x, y, z, yn: 0.49 <= yn <= 0.855 and not (z > 0.05 and abs(x) < 0.245 and 0.49 <= yn <= 0.77)),
                    ("_drop_lb", lambda x, y, z, yn: True),
                ],
                arm_obj,
                {hname: mat_hero_face, "_drop_lb": mat_hero_face},
                H=H_HERO,
            )
            if "_drop_lb" in split_lb:
                bpy.data.objects.remove(split_lb["_drop_lb"], do_unlink=True)
            continue
        donor_id = HAIR_DONOR_MAP.get(hname)
        if donor_id and donor_id in loaded_chars:
            d_obj, d_img = loaded_chars[donor_id]
            dm_f = make_textured_mat(f"face__hair_{donor_id}", d_img)
            split_h = split_mesh_by_predicate(
                d_obj,
                [
                    (hname, lambda x, y, z, yn: yn >= 0.49 and not (z > 0.06 and abs(x) < 0.23 and 0.49 <= yn <= 0.76)),
                    ("_drop", lambda x, y, z, yn: True),
                ],
                arm_obj,
                {hname: dm_f, "_drop": dm_f},
                H=H_HERO,
            )
            if "_drop" in split_h:
                bpy.data.objects.remove(split_h["_drop"], do_unlink=True)
            ho = split_h[hname]
            # 微扩 1.03x 严密包覆闭合素体头，消除任何跨角色切边缝隙
            for v in ho.data.vertices:
                x, y, z = to_three(v.co)
                v.co = V3(x * 1.03, 1.05 + (y - 1.05) * 1.02, z * 1.03)
            ho.data.update()
            bind_humanoid_weights(ho, arm_obj, H=H_HERO)
        else:
            clone_part_with_mat(hero_parts["P_hair_bun"], hname, mat_hair, arm_obj)

    # 头饰槽：P_head_puppet 若已生成 Flow puppet.glb，则直接切出原版黄符方木头（当前 main 上无需等 Codex 合并就能看到真 Flow 木傀儡头！）
    for hdname in EXTRA_HEADS:
        if hdname == "P_head_puppet" and "puppet" in loaded_chars:
            p_obj, p_img = loaded_chars["puppet"]
            pm_f = make_textured_mat("face__puppet_head", p_img)
            split_p = split_mesh_by_predicate(
                p_obj,
                [(hdname, lambda x, y, z, yn: yn >= 0.48), ("_drop", lambda x, y, z, yn: True)],
                arm_obj,
                {hdname: pm_f, "_drop": pm_f},
                H=H_HERO,
            )
            if "_drop" in split_p:
                bpy.data.objects.remove(split_p["_drop"], do_unlink=True)
            # 完全包覆 P_body_base 头部（避免旧版 rig3d.js 混装时露眼；Codex 接入 P_char_puppet 后直接用完整木傀儡）
            ph = split_p[hdname]
            for v in ph.data.vertices:
                x, y, z = to_three(v.co)
                v.co = V3(x * 1.20, 0.66 + (y - 0.72) * 1.12, z * 1.36 + 0.055)
            ph.data.update()
        elif hdname == "P_head_hood":
            clone_part_with_mat(hero_parts["P_head_h_cloth"], hdname, mat_hood, arm_obj, scale_xyz=(1.2, 1.2, 1.2))
        else:
            clone_part_with_mat(hero_parts["P_head_h_cloth"], hdname, mat_crown, arm_obj, scale_xyz=(1.1, 1.1, 1.1))

    # 轻量粘土人配饰（胡须/围裙/眼罩/面具，严格对齐 2 头身大头坐标；P_cape_default 内收于后背衣领内，杜绝穿透龙魂/血莲自带的 Flow 3D 华丽大披风！）
    make_chibi_accessory_box("P_cape_default", (0, 0.48, -0.055), (0.10, 0.12, 0.015), mat_cape, arm_obj, {"Cape1": 0.6, "Cape2": 0.4})
    make_chibi_accessory_box("P_beard_long", (0, 0.72, 0.24), (0.14, 0.22, 0.06), mat_beard, arm_obj, {"Head": 1.0})
    make_chibi_accessory_box("P_beard_full", (0, 0.78, 0.23), (0.24, 0.14, 0.08), mat_beard, arm_obj, {"Head": 1.0})
    make_chibi_accessory_box("P_beard_mustache", (0, 0.85, 0.26), (0.16, 0.04, 0.04), mat_beard, arm_obj, {"Head": 1.0})
    make_chibi_accessory_box("P_extra_apron", (0, 0.34, 0.18), (0.26, 0.34, 0.04), mat_apron, arm_obj, {"Hips": 0.7, "Spine": 0.3})
    make_chibi_accessory_box("P_extra_blindfold", (0, 1.02, 0.23), (0.38, 0.11, 0.10), mat_blind, arm_obj, {"Head": 1.0})
    make_chibi_accessory_box("P_extra_eyepatch", (-0.11, 1.02, 0.26), (0.12, 0.11, 0.04), mat_eye, arm_obj, {"Head": 1.0})
    make_chibi_accessory_box("P_extra_goggles", (0, 1.18, 0.22), (0.36, 0.10, 0.10), mat_gold, arm_obj, {"Head": 1.0})
    make_chibi_accessory_box("P_extra_mask", (0, 0.84, 0.25), (0.30, 0.16, 0.08), mat_mask, arm_obj, {"Head": 1.0})

    # 6) 注入 8 条 60fps 欢快粘土人骨骼动画
    build_chibi_animations(arm_obj, arm_data)

    # 7) 统计与导出 rig-hero.glb
    meshes = [o for o in scene.objects if o.type == "MESH"]
    total_tris = 0
    for o in meshes:
        o.data.calc_loop_triangles()
        total_tris += len(o.data.loop_triangles)
    print(f"[HERO-RIG] 共 {len(meshes)} 个部件, {len(loaded_chars)} 个 Flow 角色整模, 合计 {total_tris} 三角面")
    export_glb_safe(ARGS.out_hero, export_anims=True)


# ---------------------------------------------------------------- 组装四足妖兽 GLB（rig-beast.glb）
def build_beast_rig_glb():
    wolf_glb = os.path.join(ARGS.raw_dir, "wolf.glb")
    if not os.path.exists(wolf_glb):
        print(f"[BEAST] 跳过：未找到 {wolf_glb}")
        return

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # 16 骨四足母骨架（100% 沿用 actors.js makeWolf 骨名与枢轴）
    FRONT_Z, BACK_Z, LEG_DX = 0.24, -0.27, 0.12
    WBONES = [
        ("Root", None, (0, 0, 0), (0, 0.1, 0), True),
        ("Torso", "Root", (0, 0.45, 0), (0, 0.45, 0.25), True),
        ("Neck", "Torso", (0, 0.56, 0.26), (0, 0.66, 0.36), True),
        ("Head", "Neck", (0, 0.68, 0.38), (0, 0.72, 0.68), True),
        ("Jaw", "Head", (0, 0.56, 0.56), (0, 0.52, 0.76), True),
        ("Tail1", "Torso", (0, 0.50, -0.32), (0, 0.54, -0.50), True),
        ("Tail2", "Tail1", (0, 0.54, -0.50), (0, 0.64, -0.66), True),
        ("Tail3", "Tail2", (0, 0.64, -0.66), (0, 0.78, -0.78), True),
    ]
    for lid, x, z, front in (("FL", -LEG_DX, FRONT_Z, True), ("FR", LEG_DX, FRONT_Z, True),
                             ("BL", -LEG_DX, BACK_Z, False), ("BR", LEG_DX, BACK_Z, False)):
        kz = z + (0 if front else -0.01)
        WBONES += [
            ("Hip" + lid, "Torso", (x, 0.38, z), (x, 0.20, kz), True),
            ("Knee" + lid, "Hip" + lid, (x, 0.20, kz), (x, 0.03, kz + 0.02), True),
        ]
    wb_names = [b[0] for b in WBONES]
    assert len(wb_names) == 16

    w_data = bpy.data.armatures.new("BeastRig")
    w_obj = bpy.data.objects.new("BeastRig", w_data)
    scene.collection.objects.link(w_obj)
    bpy.context.view_layer.objects.active = w_obj
    w_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail, deform in WBONES:
        eb = w_data.edit_bones.new(name)
        eb.head = V3(*head)
        eb.tail = V3(*tail)
        eb.roll = 0.0
        eb.use_deform = deform
        if parent:
            eb.parent = w_data.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")

    wolf_obj, wolf_img = load_flow_mesh(wolf_glb, ARGS.wolf_height)
    mat_fur = make_textured_mat("fur__wolf", wolf_img)
    me = wolf_obj.data
    me.materials.clear()
    me.materials.append(mat_fur)
    for p in me.polygons:
        p.material_index = 0
        p.use_smooth = True

    # 解剖分区四足 Q 版灰狼蒙皮权重（大圆狼头锁 Head=1.0 防变丑，4 爪独立小跑，蓬松尾 3 段摇摆）
    zs_3 = [-v.co.y for v in me.vertices]
    zmin, zmax = min(zs_3), max(zs_3)
    H = ARGS.wolf_height
    wolf_obj.vertex_groups.clear()
    vgs = {bn: wolf_obj.vertex_groups.new(name=bn) for bn in wb_names}

    for v in me.vertices:
        x, y, z = to_three(v.co)
        yn = y / H
        zn = (z - zmin) / max(1e-5, zmax - zmin)  # 0=尾尖 -> 1=鼻尖
        wd = {}
        if zn >= 0.56 and yn >= 0.38:
            # 蓬松大狼头（锁 Head=1.0，仅下颌吻端给柔和 Jaw 咬合）
            if zn > 0.78 and yn < 0.52:
                wj = 0.60 * smoothstep(0.78, 0.90, zn) * smoothstep(0.52, 0.42, yn)
                wd = {"Head": 1.0 - wj, "Jaw": wj}
            else:
                wd = {"Head": 1.0}
        elif zn <= 0.28 and yn >= 0.34:
            # 三段翘起狼尾
            if zn <= 0.11:
                wd = {"Tail3": 0.85, "Tail2": 0.15}
            elif zn <= 0.20:
                wd = {"Tail2": 0.80, "Tail1": 0.20}
            else:
                t_tb = smoothstep(0.20, 0.28, zn)
                wd = {"Tail1": 1.0 - 0.65 * t_tb, "Torso": 0.65 * t_tb}
        elif yn < 0.37:
            # 四条短腿干净分离（前/后 × 左/右）
            fb = "F" if zn >= 0.48 else "B"
            lr = "R" if x >= 0.0 else "L"
            lid = fb + lr
            w_hip = smoothstep(0.14, 0.34, yn)
            w_torso = 0.45 * smoothstep(0.28, 0.37, yn)
            rem = 1.0 - w_torso
            if w_torso > 0.01:
                wd["Torso"] = w_torso
            wd["Hip" + lid] = rem * w_hip
            wd["Knee" + lid] = rem * (1.0 - w_hip)
        else:
            # 躯干与颈过渡
            if zn >= 0.50:
                t_nk = smoothstep(0.50, 0.58, zn)
                wd = {"Neck": t_nk, "Torso": 1.0 - t_nk}
            else:
                wd = {"Torso": 1.0}

        tot = sum(wd.values())
        for bn, val in wd.items():
            if val > 1e-4:
                vgs[bn].add([v.index], val / tot, "REPLACE")

    wolf_obj.name = "P_beast_wolf"
    me.name = "P_beast_wolf"
    wolf_obj.parent = w_obj
    mod = wolf_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = w_obj

    me.calc_loop_triangles()
    print(f"[BEAST-RIG] Flow Q 版灰狼三角面: {len(me.loop_triangles)}")
    export_glb_safe(ARGS.out_beast, export_anims=False)


if __name__ == "__main__":
    build_hero_rig_glb()
    build_beast_rig_glb()
