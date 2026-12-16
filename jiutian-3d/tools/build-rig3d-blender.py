# -*- coding: utf-8 -*-
r"""
《九天仙途》v2.0 · Blender 5.3 无头真 3D 母骨架 + 模块化蒙皮换装部件 + 60fps 骨骼动画库导出器

用法（无头）：
  & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P jiutian-3d/tools/build-rig3d-blender.py -- jiutian-3d/assets/models/rig-hero.glb [预览PNG目录]

设计约定（必须与 src/rig3d.js 完全一致）：
- 建模全部在 Three.js 坐标系（Y 朝上、角色面朝 +Z、"R" 侧 = +X，与 actors.js 程序化骨架 armR=+X 一致）中书写，
  最后统一经 K:(x,y,z)->(x,-z,y) 旋转写入 Blender（行列式 +1，不翻转绕序），glTF 导出器再转回 Y-up。
- 静止姿态（Rest Pose）= 程序化骨架全零姿态：双臂自然垂直、双腿并立，便于运行时把 actor-motions.js 的
  69 式武打关键帧按「世界对齐帧」无损重定向到骨骼（local = inv(C_parent)·R·C_bone）。
- 动画曲线同样用程序化语义书写（Three 欧拉 XYZ = Rx·Ry·Rz）：大腿 x<0 前迈、膝 x>0 屈膝、上臂 x<0 前摆、
  肘 x<0 屈肘、脊柱 x>0 前倾、R 臂 z>0 外展、R 髋 y<0 送右胯。
- 部件命名 P_<槽位>_<部件ID>，材质按配色角色命名（skin/hair/robe/robe2/sash/pants/boots/...），
  运行时按 LOOKS 配色实时重着色，换装 = 切换同骨架 SkinnedMesh 可见性/重绑定。
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

# v2.1 引入开源专业 VRM 动漫底模重塑与火影赛璐璐 UV 贴图工具库
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vrm_retarget_lib as vrmlib

# ---------------------------------------------------------------- 参数
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.abspath(ARGV[0]) if ARGV else os.path.join(ROOT_DIR, "assets", "models", "rig-hero.glb")
PREVIEW_DIR = os.path.abspath(ARGV[1]) if len(ARGV) > 1 else ""
FPS = 60

# 三维坐标换算：Three(x,y,z) -> Blender(x,-z,y)
K3 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
K3i = K3.inverted()


def V3(x, y, z):
    return Vector((x, -z, y))


# ---------------------------------------------------------------- 母骨架（30 骨）
# (骨名, 父骨, 头, 尾, 是否蒙皮)  —— 全部 Three 坐标
SH_X, SH_Y, EL_Y, WR_Y, HD_Y = 0.168, 1.300, 1.035, 0.800, 0.712
LEG_X, HIP_Y, KNEE_Y, ANK_Y = 0.088, 0.840, 0.460, 0.085
BONES = [
    ("Root", None, (0, 0, 0), (0, 0.12, 0), True),
    ("Hips", "Root", (0, 0.92, 0), (0, 1.0, 0), True),
    ("Spine", "Hips", (0, 1.0, 0), (0, 1.12, 0), True),
    ("Chest", "Spine", (0, 1.12, 0), (0, 1.30, 0), True),
    ("Neck", "Chest", (0, 1.31, 0), (0, 1.375, 0.004), True),
    ("Head", "Neck", (0, 1.375, 0.004), (0, 1.64, 0.004), True),
    ("HairRoot", "Head", (0, 1.56, -0.08), (0, 1.40, -0.15), True),
    ("BackSocket", "Chest", (0, 1.20, -0.12), (0, 1.32, -0.13), False),
    ("Cape1", "Chest", (0, 1.31, -0.105), (0, 1.06, -0.14), True),
    ("Cape2", "Cape1", (0, 1.06, -0.14), (0, 0.70, -0.17), True),
    ("WaistSocketL", "Hips", (-0.15, 0.97, 0.0), (-0.16, 0.85, 0.02), False),
    ("WaistSocketR", "Hips", (0.15, 0.97, 0.0), (0.16, 0.85, 0.02), False),
]
for s, sx in (("L", -1), ("R", 1)):
    BONES += [
        ("Shoulder" + s, "Chest", (sx * 0.035, 1.285, 0), (sx * 0.150, 1.297, 0), True),
        ("UpperArm" + s, "Shoulder" + s, (sx * SH_X, SH_Y, 0), (sx * (SH_X + 0.006), EL_Y, 0), True),
        ("Forearm" + s, "UpperArm" + s, (sx * (SH_X + 0.006), EL_Y, 0), (sx * (SH_X + 0.010), WR_Y, 0.012), True),
        ("Hand" + s, "Forearm" + s, (sx * (SH_X + 0.010), WR_Y, 0.012), (sx * (SH_X + 0.012), HD_Y, 0.020), True),
        ("WeaponSocket" + s, "Hand" + s, (sx * (SH_X + 0.012), 0.752, 0.024), (sx * (SH_X + 0.012), 0.752, 0.12), False),
        ("Thigh" + s, "Hips", (sx * LEG_X, HIP_Y, 0), (sx * (LEG_X + 0.004), KNEE_Y, 0.004), True),
        ("Shin" + s, "Thigh" + s, (sx * (LEG_X + 0.004), KNEE_Y, 0.004), (sx * (LEG_X + 0.006), ANK_Y, -0.012), True),
        ("Foot" + s, "Shin" + s, (sx * (LEG_X + 0.006), ANK_Y, -0.012), (sx * (LEG_X + 0.008), 0.03, 0.095), True),
        ("Toe" + s, "Foot" + s, (sx * (LEG_X + 0.008), 0.03, 0.095), (sx * (LEG_X + 0.008), 0.022, 0.165), True),
    ]
BONE_NAMES = [b[0] for b in BONES]
BI = {n: i for i, n in enumerate(BONE_NAMES)}
assert 26 <= len(BONES) <= 30, len(BONES)

MATS = ["skin", "face", "iris", "lash", "hair", "robe", "robe2", "sash", "pants", "boots", "inner", "eye", "white", "gold", "blush",
        "mouth", "ribbon", "armor", "trim", "cape", "pants_hi", "sole", "crown", "beard", "apron",
        "hood", "mask", "blindfold", "eyepatch",
        "tex_dasheng_armor", "tex_duanyue_armor", "tex_qingming_cloth", "tex_bihai_robe",
        "tex_wuya_robe", "tex_brocade", "tex_longhun_robe", "tex_zhenhai_armor",
        "tex_xuelian_robe", "tex_tianji_robe"]
class _MatIndex(dict):
    """材质槽索引：未登记的 fix_RRGGBB 固定色材质按需自动创建（运行时不随 LOOKS 重着色）。"""

    def __missing__(self, key):
        if not key.startswith("fix_"):
            raise KeyError(key)
        MATS.append(key)
        MAT_PREVIEW[key] = int(key[4:], 16)
        MATERIALS[key] = make_mat(key)
        self[key] = len(MATS) - 1
        return self[key]


MI = _MatIndex({n: i for i, n in enumerate(MATS)})
MAT_PREVIEW = {
    "skin": 0xf3cfa8, "face": 0xf3cfa8, "iris": 0x3b6e88, "lash": 0x1a1418,
    "hair": 0x23201e, "robe": 0xf2f0ea, "robe2": 0x4a7fb5, "sash": 0x2f5f8f, "pants": 0x3b4a5c,
    "boots": 0x2a2420, "inner": 0xfbf7ee, "eye": 0x1c1816, "white": 0xffffff, "gold": 0xcaa23a, "blush": 0xf2a08e,
    "mouth": 0xb4504a, "ribbon": 0x4a7fb5, "armor": 0x6f7780, "trim": 0xcaa23a, "cape": 0x2f3a6a,
    "pants_hi": 0x3b4a5c, "sole": 0xf2ede0, "crown": 0xcaa23a, "beard": 0xe0dcd4, "apron": 0xf2e6cc,
    "hood": 0x3f4a2e, "mask": 0x262228, "blindfold": 0x3a342c, "eyepatch": 0x1e1a1c,
    "tex_dasheng_armor": 0xf2c249, "tex_duanyue_armor": 0x343440, "tex_qingming_cloth": 0x16383a,
    "tex_bihai_robe": 0xeaf6ff, "tex_wuya_robe": 0xeef4fa, "tex_brocade": 0x2f5888,
    "tex_longhun_robe": 0x2a2a5a, "tex_zhenhai_armor": 0x1e5a6a, "tex_xuelian_robe": 0x6a1828,
    "tex_tianji_robe": 0x2a2236,
}


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def W(**kw):
    s = sum(kw.values())
    return {k: v / s for k, v in kw.items() if v > 1e-4}


# ---------------------------------------------------------------- 部件雕刻器
class Part:
    """一个可换装部件（单个 SkinnedMesh 对象，多材质槽）。所有坐标为 Three 坐标。"""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.dl = self.bm.verts.layers.deform.verify()

    def weight(self, v, w):
        for bn, val in w.items():
            v[self.dl][BI[bn]] = val

    def _faces_of(self, verts):
        fs = set()
        for v in verts:
            fs.update(v.link_faces)
        return fs

    def _finish_prim(self, verts, mat, w, wfn=None):
        for v in verts:
            self.weight(v, wfn(v.co, w) if wfn else w)
        for f in self._faces_of(verts):
            f.material_index = MI[mat]
            f.smooth = True

    # 椭球（极轴沿 Three Y），deform(co)->co 可做下巴收尖等塑形
    def ellipsoid(self, c, r, mat, w, seg=12, rings=8, deform=None, rot=None, wfn=None):
        ret = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0)
        verts = ret["verts"]
        R = rot_m(rot) if rot else None
        for v in verts:
            co = Vector((v.co.x * r[0], v.co.z * r[1], -v.co.y * r[2]))
            if deform:
                co = deform(co)
            if R:
                co = R @ co
            v.co = co + Vector(c)
        self._finish_prim(verts, mat, w, wfn)
        return verts

    def box(self, c, size, mat, w, rot=None, wfn=None):
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret["verts"]
        R = rot_m(rot) if rot else None
        for v in verts:
            co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            if R:
                co = R @ co
            v.co = co + Vector(c)
        self._finish_prim(verts, mat, w, wfn)
        return verts

    # 锥/柱：沿局部 +Y 从底(r1)到顶(r2)
    def cone(self, c, r1, r2, h, mat, w, seg=8, rot=None, wfn=None):
        ret = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=True, segments=seg,
                                    radius1=max(0.002, r1), radius2=max(0.002, r2), depth=h)
        verts = ret["verts"]
        R = rot_m(rot) if rot else None
        for v in verts:
            co = Vector((v.co.x, v.co.z, -v.co.y))
            if R:
                co = R @ co
            v.co = co + Vector(c)
        self._finish_prim(verts, mat, w, wfn)
        return verts

    def torus(self, c, R0, r0, mat, w, seg=14, sseg=5, rot=None):
        verts, grid = [], []
        Rm = rot_m(rot) if rot else None
        for i in range(seg):
            a = 2 * math.pi * i / seg
            row = []
            for j in range(sseg):
                b = 2 * math.pi * j / sseg
                co = Vector(((R0 + r0 * math.cos(b)) * math.cos(a), r0 * math.sin(b), (R0 + r0 * math.cos(b)) * math.sin(a)))
                if Rm:
                    co = Rm @ co
                v = self.bm.verts.new(co + Vector(c))
                row.append(v)
                verts.append(v)
            grid.append(row)
        for i in range(seg):
            for j in range(sseg):
                a, b = grid[i][j], grid[(i + 1) % seg][j]
                cc, d = grid[(i + 1) % seg][(j + 1) % sseg], grid[i][(j + 1) % sseg]
                self.bm.faces.new((a, d, cc, b))
        self._finish_prim(verts, mat, w)
        return verts

    def loft(self, rings, mat, n=10, axis="y", cap0=True, cap1=True, wfn=None, phase=0.0, shape=None):
        """rings: [(cx,cy,cz, r1, r2, weights)]；axis='y' 时截面在 XZ 平面（竖直肢体/躯干/裙摆），'z' 时在 XY（脚掌）。
        shape(j_angle, ring_index) -> 半径乘子，可做非椭圆截面（如胸廓前凸/后背平）。"""
        vr = []
        for ri, (cx, cy, cz, r1, r2, w) in enumerate(rings):
            ring = []
            for j in range(n):
                a = phase + 2 * math.pi * j / n
                k = shape(a, ri) if shape else 1.0
                ca, sa = math.cos(a) * r1 * k, math.sin(a) * r2 * k
                if axis == "y":
                    co = Vector((cx + ca, cy, cz + sa))
                elif axis == "z":
                    co = Vector((cx + ca, cy + sa, cz))
                else:
                    co = Vector((cx, cy + ca, cz + sa))
                v = self.bm.verts.new(co)
                self.weight(v, wfn(co, w) if wfn else w)
                ring.append(v)
            vr.append(ring)
        faces = []
        for i in range(len(vr) - 1):
            for j in range(n):
                f = self.bm.faces.new((vr[i][j], vr[i][(j + 1) % n], vr[i + 1][(j + 1) % n], vr[i + 1][j]))
                faces.append(f)
        for idx, on in ((0, cap0), (len(vr) - 1, cap1)):
            if not on:
                continue
            cx, cy, cz, _, _, w = rings[idx]
            cv = self.bm.verts.new(Vector((cx, cy, cz)))
            self.weight(cv, wfn(cv.co, w) if wfn else w)
            ring = vr[idx]
            for j in range(n):
                faces.append(self.bm.faces.new((ring[j], ring[(j + 1) % n], cv) if idx == 0 else (ring[(j + 1) % n], ring[j], cv)))
        for f in faces:
            f.material_index = MI[mat]
            f.smooth = True
        return vr

    def finalize(self, arm_obj):
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        fix_island_orientation(bm)
        # v2.1 自动生成平滑柱面/平面无缝 UV（在 Three.js Y-up 空间展开后再转换坐标），彻底告别无 UV 单色塑料
        uv_layer = bm.loops.layers.uv.verify()
        for f in bm.faces:
            n = f.normal
            # 朝上/下接近水平的顶底面走 XZ 平面投影，其余侧面走平滑柱面展开（无拉伸、衣褶竖直自然）
            flat = abs(n.y) > 0.78
            ang_list = [math.atan2(lp.vert.co.z, lp.vert.co.x) for lp in f.loops]
            # 修正跨 ±π 接缝的 UV 回绕拉伸
            wrap = (max(ang_list) - min(ang_list)) > math.pi
            for lp, ang in zip(f.loops, ang_list):
                co = lp.vert.co
                if flat:
                    lp[uv_layer].uv = (co.x * 2.2 + 0.5, co.z * 2.2 + 0.5)
                else:
                    if wrap and ang < 0:
                        ang += math.tau
                    u = (ang / math.tau) + 0.5
                    v = co.y * 1.45
                    lp[uv_layer].uv = (u, v)
        # Three -> Blender 坐标
        for v in bm.verts:
            v.co = K3 @ v.co
        me = bpy.data.meshes.new(self.name)
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        for bn in BONE_NAMES:
            obj.vertex_groups.new(name=bn)
        for mname in MATS:
            me.materials.append(MATERIALS[mname])
        bm.to_mesh(me)
        bm.free()
        me.update()
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        return obj


def rot_m(rot):
    rx, ry, rz = rot
    return Matrix.Rotation(rx, 3, "X") @ Matrix.Rotation(ry, 3, "Y") @ Matrix.Rotation(rz, 3, "Z")


def fix_island_orientation(bm):
    """连通网格岛散度定理有向体积校验：闭合岛 Σ(c_f·n_f)A_f < 0 时整体翻转法线（根绝背面穿洞）。"""
    bm.faces.ensure_lookup_table()
    seen = set()
    flipped = 0
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        island, stack = [], [f0]
        seen.add(f0.index)
        while stack:
            f = stack.pop()
            island.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        bmesh.ops.recalc_face_normals(bm, faces=island)
        closed = all(len(e.link_faces) == 2 for f in island for e in f.edges)
        if not closed:
            continue
        vol = 0.0
        for f in island:
            f.normal_update()
            vol += f.calc_center_median().dot(f.normal) * f.calc_area()
        if vol < 0:
            bmesh.ops.reverse_faces(bm, faces=island)
            flipped += 1
    return flipped


# ---------------------------------------------------------------- 场景初始化
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


def hex_rgba(h):
    def lin(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255), 1.0)


MATERIALS = {}

# v2.1 与 anime-shader.js 严格对齐的贴图绑定表：
# - 通用可换色材质（hair/robe/robe2/sash/pants/boots/armor/cape/skin 等）不挂强制覆色贴图，
#   使全 5 章 50+ 角色各自精准展现 LOOKS 配色 + 享受 batchRigMeshes 合批 + 实时 3D 发丝天使环 + 蒙皮墨黑描边！
# - 面部（face/iris/lash）与各大传世专属套装（tex_*）挂载全彩手绘火影赛璐璐高清 UV 贴图，直出电影级质感！
MAT_TEXTURES = {
    "face": "face_skin_naruto.jpg",
    "iris": "anime_iris.jpg",
    "lash": "lash_ink.jpg",
    "tex_dasheng_armor": "armor_dasheng_gold.jpg",
    "tex_duanyue_armor": "armor_duanyue_obsidian.jpg",
    "tex_qingming_cloth": "cloth_qingming_stealth.jpg",
    "tex_bihai_robe": "cloth_bihai_silk.jpg",
    "tex_wuya_robe": "cloth_robe_cloud.jpg",
    "tex_brocade": "cloth_brocade_trim.jpg",
    "tex_longhun_robe": "cloth_longhun_thunder.jpg",
    "tex_zhenhai_armor": "armor_zhenhai_turtle.jpg",
    "tex_xuelian_robe": "cloth_xuelian_crimson.jpg",
    "tex_tianji_robe": "cloth_tianji_star.jpg",
}


def make_mat(mname):
    m = bpy.data.materials.new(mname)
    m.use_nodes = True
    col = hex_rgba(MAT_PREVIEW[mname])
    m.diffuse_color = col
    try:
        bsdf = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
        if bsdf:
            bsdf.inputs["Base Color"].default_value = col
            bsdf.inputs["Roughness"].default_value = 0.85
            if "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.15
    except Exception:
        pass
    tex_fn = MAT_TEXTURES.get(mname)
    if tex_fn:
        # anime-shader.js 对有 map 的材质强制 color=0xffffff，故直接连原彩手绘贴图
        vrmlib.attach_texture_to_material(m, tex_fn, tint_rgba=None)
    return m


for mname in MATS:
    MATERIALS[mname] = make_mat(mname)

arm_data = bpy.data.armatures.new("MasterRig")
arm_obj = bpy.data.objects.new("MasterRig", arm_data)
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

# ---------------------------------------------------------------- 素体：头 / 颈 / 手（皮肤与五官）
HEAD_C = Vector((0, 1.500, 0.006))
HEAD_R = (0.112, 0.134, 0.122)


def head_deform(co):
    t = co.y / HEAD_R[1]
    if t < 0:
        k = (-t) ** 1.6
        co.x *= 1.0 - 0.36 * k          # 瓜子脸下巴收尖
        co.z *= 1.0 - 0.18 * k
        if co.z > 0:
            co.z += 0.012 * k           # 下巴微前送
    if co.z < 0:
        co.z *= 0.94                    # 后脑略收
    return co


def head_surface_z(x, y):
    """近似求五官贴面深度（与 head_deform 一致）。"""
    t = (y - HEAD_C.y) / HEAD_R[1]
    sx = 1.0 - (0.36 * ((-t) ** 1.6) if t < 0 else 0.0)
    sz = 1.0 - (0.18 * ((-t) ** 1.6) if t < 0 else 0.0)
    rx, rz = HEAD_R[0] * sx, HEAD_R[2] * sz
    q = 1.0 - t * t - (x / rx) ** 2
    z = rz * math.sqrt(max(0.0, q))
    if t < 0:
        z += 0.012 * ((-t) ** 1.6)
    return HEAD_C.z + z


def build_body():
    P = Part("P_body_base")
    WH = W(Head=1)
    P.ellipsoid(HEAD_C, HEAD_R, "skin", WH, seg=14, rings=10, deform=head_deform)
    for sx in (-1, 1):
        P.ellipsoid((sx * 0.110, 1.488, -0.004), (0.016, 0.032, 0.021), "skin", WH, seg=6, rings=4)
    # 颈
    P.loft([(0, 1.29, 0.0, 0.050, 0.046, W(Chest=1)),
            (0, 1.335, 0.002, 0.044, 0.042, W(Neck=0.7, Chest=0.3)),
            (0, 1.40, 0.004, 0.041, 0.040, W(Neck=0.5, Head=0.5))], "skin", n=10)
    # 五官：凤眼（墨瞳 + 双高光）、剑眉、鼻尖、薄唇、腮红
    for sx in (-1, 1):
        ex, ey = sx * 0.044, 1.493
        ez = head_surface_z(ex, ey) - 0.004
        P.ellipsoid((ex, ey, ez), (0.021, 0.027, 0.008), "eye", WH, seg=8, rings=5, rot=(0, 0, -sx * 0.12))
        P.ellipsoid((ex, ey - 0.008, ez + 0.0035), (0.013, 0.012, 0.004), "trim", WH, seg=6, rings=4)
        P.ellipsoid((ex + sx * 0.008, ey + 0.010, ez + 0.006), (0.0065, 0.0065, 0.003), "white", WH, seg=6, rings=4)
        bx, by = sx * 0.046, 1.531
        P.box((bx, by, head_surface_z(bx, by) + 0.001), (0.040, 0.0075, 0.007), "hair", WH, rot=(0, -sx * 0.25, -sx * 0.20))
        P.ellipsoid((sx * 0.066, 1.462, head_surface_z(sx * 0.066, 1.462) - 0.002), (0.016, 0.008, 0.004), "blush", WH, seg=6, rings=3)
    P.ellipsoid((0, 1.468, head_surface_z(0, 1.468) + 0.002), (0.008, 0.010, 0.008), "skin", WH, seg=6, rings=4)
    P.box((0, 1.432, head_surface_z(0, 1.432) - 0.001), (0.026, 0.0055, 0.006), "mouth", WH)
    # 手：掌 + 四指合并块 + 拇指（握拳时由运行时姿态驱动整体）
    for s, sx in (("L", -1), ("R", 1)):
        hb = "Hand" + s
        hx = sx * (SH_X + 0.011)
        P.ellipsoid((hx, 0.765, 0.016), (0.026, 0.040, 0.034), "skin", W(**{hb: 1}), seg=8, rings=5)
        P.ellipsoid((hx, 0.730, 0.022), (0.023, 0.026, 0.030), "skin", W(**{hb: 1}), seg=6, rings=4)
        P.ellipsoid((hx - sx * 0.006, 0.762, 0.050), (0.012, 0.024, 0.012), "skin", W(**{hb: 1}), seg=6, rings=4, rot=(0.5, 0, 0))
        P.loft([(hx, 0.835, 0.012, 0.025, 0.027, W(**{"Forearm" + s: 0.8, hb: 0.2})),
                (hx, 0.790, 0.014, 0.024, 0.026, W(**{hb: 0.7, "Forearm" + s: 0.3}))], "skin", n=8)
    return P


# ---------------------------------------------------------------- 发型：高束发髻 + 刘海 + 鬓角长发
def build_hair_bun():
    P = Part("P_hair_bun")
    WH = W(Head=1)

    def cap_deform(co):
        return head_deform(Vector((co.x, co.y, co.z)))

    verts = P.ellipsoid(HEAD_C + Vector((0, 0.010, -0.004)), (HEAD_R[0] + 0.010, HEAD_R[1] + 0.008, HEAD_R[2] + 0.010),
                        "hair", WH, seg=14, rings=10, deform=cap_deform)
    # 挖出脸部（前额以下、两鬓以内）
    kill = [f for f in P._faces_of(verts)
            if (lambda c: (c.z > HEAD_C.z + 0.02 and c.y < HEAD_C.y + 0.040 and abs(c.x) < 0.098) or c.y < HEAD_C.y - 0.085)(f.calc_center_median())]
    bmesh.ops.delete(P.bm, geom=kill, context="FACES")
    # 刘海（三缕斜分）与鬓角长发
    for (x, y, rz, l) in ((-0.062, 1.572, 0.42, 0.060), (-0.020, 1.582, 0.20, 0.052), (0.034, 1.578, -0.30, 0.062), (0.078, 1.562, -0.55, 0.058)):
        z = head_surface_z(x, y) + 0.006
        P.cone((x, y - l / 2, z), 0.020, 0.004, l, "hair", WH, seg=5, rot=(0.25, 0, rz + math.pi))
    for sx in (-1, 1):
        P.cone((sx * 0.104, 1.432, 0.040), 0.016, 0.004, 0.16, "hair", WH, seg=6, rot=(0.12, 0, math.pi + sx * 0.06))
    # 高束发髻 + 金冠束环 + 玉簪（髻在头顶偏后，随头部）
    P.ellipsoid((0, 1.668, -0.030), (0.050, 0.046, 0.050), "hair", WH, seg=10, rings=6)
    P.ellipsoid((0, 1.712, -0.034), (0.030, 0.026, 0.030), "hair", WH, seg=8, rings=5)
    P.torus((0, 1.644, -0.030), 0.046, 0.009, "gold", WH, seg=12, sseg=4)
    P.cone((0, 1.676, -0.030), 0.006, 0.006, 0.17, "white", WH, seg=6, rot=(0, 0, math.pi / 2 - 0.12))
    # 脑后垂发（马尾，HairRoot 驱动飘动）
    P.cone((0, 1.47, -0.135), 0.040, 0.010, 0.22, "hair", W(HairRoot=0.8, Head=0.2), seg=7, rot=(math.pi - 0.18, 0, 0))
    return P


# ---------------------------------------------------------------- 头冠槽 head：v2.1 紧贴额际修仙青云抹额（告别悬浮呼啦圈！）
def build_head_cloth():
    P = Part("P_head_h_cloth")
    WH = W(Head=1)
    # 贴合 VRM 颅骨椭圆周长的精致抹额带（不再悬空！）
    P.loft([(0, 1.500, -0.006, 0.095, 0.102, WH),
            (0, 1.522, -0.008, 0.097, 0.104, WH)], "ribbon", n=18, cap0=False, cap1=False)
    # 额心鎏金青云云纹额饰
    P.box((0, 1.512, 0.100), (0.032, 0.024, 0.010), "gold", WH, rot=(-0.10, 0, math.pi / 4))
    P.ellipsoid((0, 1.512, 0.106), (0.009, 0.009, 0.006), "trim", WH, seg=8, rings=5)
    # 脑后结扣 + 飘逸青色丝带双尾
    P.box((0, 1.510, -0.112), (0.034, 0.024, 0.014), "ribbon", WH, rot=(0.25, 0, 0))
    for sx in (-1, 1):
        pts = []
        for k in range(5):
            t = k / 4.0
            pts.append((sx * (0.018 + 0.024 * t), 1.505 - 0.25 * t, -0.116 - 0.055 * (t ** 1.2),
                        0.014 * (1 - 0.2 * t), 0.0035, W(HairRoot=0.85 * t + 0.1, Head=max(0.05, 0.9 - 0.85 * t))))
        P.loft(pts, "ribbon", n=6, cap0=True, cap1=True)
    return P


# ---------------------------------------------------------------- 上衣槽 a：v2.1 立体收腰修仙剑客长袍/中袍（彻底告别圆锥纸扎桶！）
def chest_shape(a, ri):
    # 修长侠客胸背解剖曲线：前胸挺拔饱满、后背肩胛利落、腰腹自然收束
    s = math.sin(a)
    c = math.cos(a)
    fold = 0.018 * math.cos(4 * a) if ri <= 1 else 0.0
    return 1.0 + (0.08 * s if s > 0 else 0.02 * s) + 0.02 * (c * c) + fold


def skirt_wfn_factory(top_hips):
    def wfn(co, w):
        # 左右分权：x>0 跟随右腿、x<0 跟随左腿，中缝两腿均分（分片衣摆随奔跑迈腿自然翻飞不穿腿）
        hips = w.get("Hips", 0)
        legs = 1 - hips
        wr = smooth(-0.042, 0.042, co.x)
        out = {"Hips": hips} if hips > 0 else {}
        if legs > 0:
            if wr > 1e-3:
                out["ThighR"] = legs * wr
            if wr < 1 - 1e-3:
                out["ThighL"] = legs * (1 - wr)
        return W(**out)
    return wfn


def build_torso(P, armor=False):
    c = "robe"
    # 收腰宽肩修仙少年体型（腰围收紧 0.106，肩胸挺括 0.150，告别臃肿纸筒）
    P.loft([(0, 0.905, 0.0, 0.118, 0.086, W(Hips=1)),
            (0, 0.995, 0.0, 0.106, 0.078, W(Hips=0.5, Spine=0.5)),
            (0, 1.095, 0.004, 0.124, 0.088, W(Spine=0.55, Chest=0.45)),
            (0, 1.195, 0.006, 0.146, 0.098, W(Chest=1)),
            (0, 1.275, 0.004, 0.152, 0.094, W(Chest=1)),
            (0, 1.325, 0.002, 0.092, 0.070, W(Chest=0.8, Neck=0.2))], c, n=18, cap0=False, shape=chest_shape)
    # 立体高领中衣领口 + 宽大交领右衽双层领缘（汉服修仙剑客灵魂轮廓）
    P.loft([(0, 1.305, 0.002, 0.076, 0.064, W(Chest=0.8, Neck=0.2)),
            (0, 1.352, 0.002, 0.056, 0.052, W(Neck=0.8, Head=0.2))], "inner", n=14, cap0=False, cap1=False)
    # 右衽斜襟主领条（稳浮于胸廓前表面无 Z-fighting 穿插，利落汉服剑客交领）
    P.box((0.010, 1.182, 0.109), (0.040, 0.275, 0.012), "robe2", W(Chest=0.75, Spine=0.25), rot=(-0.10, 0, 0.44))
    P.box((0.005, 1.180, 0.115), (0.009, 0.268, 0.007), "gold", W(Chest=0.75, Spine=0.25), rot=(-0.10, 0, 0.44))
    P.box((0.030, 1.268, 0.101), (0.034, 0.108, 0.012), "robe2", W(Chest=1), rot=(-0.22, 0, -0.58))
    P.box((-0.028, 1.268, 0.100), (0.032, 0.102, 0.010), "inner", W(Chest=1), rot=(-0.22, 0, 0.56))
    # 顺滑溜肩贴合过渡（俯视角自然飘逸修仙窄肩，彻底消除“圆包子肩垫”感！）
    for s, sx in (("L", -1), ("R", 1)):
        shw = W(**{"Shoulder" + s: 0.45, "UpperArm" + s: 0.55})
        P.ellipsoid((sx * 0.146, 1.272, 0.0), (0.048, 0.028, 0.046), c, shw, seg=14, rings=8)
    # 精工雕花束腰玉带（严格椭圆截面贴合腰围，彻底消灭悬空正圆金环！）
    P.loft([(0, 0.955, 0, 0.119, 0.089, W(Hips=0.65, Spine=0.35)),
            (0, 1.005, 0, 0.115, 0.086, W(Hips=0.45, Spine=0.55)),
            (0, 1.055, 0, 0.119, 0.089, W(Hips=0.25, Spine=0.75))], "sash", n=18, cap0=False, cap1=False)
    P.loft([(0, 1.046, 0, 0.122, 0.092, W(Hips=0.3, Spine=0.7)),
            (0, 1.058, 0, 0.122, 0.092, W(Hips=0.25, Spine=0.75))], "gold", n=18, cap0=False, cap1=False)
    P.loft([(0, 0.952, 0, 0.122, 0.092, W(Hips=0.7, Spine=0.3)),
            (0, 0.964, 0, 0.122, 0.092, W(Hips=0.65, Spine=0.35))], "gold", n=18, cap0=False, cap1=False)
    P.box((0, 1.005, 0.092), (0.052, 0.060, 0.020), "gold", W(Hips=0.5, Spine=0.5))
    P.ellipsoid((0, 1.005, 0.103), (0.017, 0.019, 0.009), "trim", W(Hips=0.5, Spine=0.5), seg=10, rings=6)
    # 飘逸宽丝绦垂带（自然弯弧下垂，仅随 Hips 微摆绝不拉丝）
    for dx, l, ang, mat in ((0.036, 0.28, 0.08, "sash"), (0.068, 0.23, -0.07, "ribbon")):
        pts = []
        for k in range(5):
            t = k / 4.0
            pts.append((dx + math.sin(ang) * t * 0.10, 0.96 - l * t, 0.094 + 0.028 * t + 0.010 * math.sin(t * math.pi),
                        0.015 * (1 - 0.15 * t), 0.005, W(Hips=max(0.55, 1.0 - 0.45 * t), ThighR=min(0.45, 0.45 * t))))
        P.loft(pts, mat, n=8, cap0=True, cap1=True)
    # 左侧温润白玉佩 + 金流苏
    P.ellipsoid((-0.072, 0.915, 0.096), (0.020, 0.028, 0.010), "trim", W(Hips=0.85, ThighL=0.15), seg=10, rings=6)
    P.cone((-0.074, 0.852, 0.100), 0.005, 0.013, 0.080, "gold", W(Hips=0.75, ThighL=0.25), seg=6)
    if armor:
        P.loft([(0, 1.055, 0.004, 0.132, 0.096, W(Spine=0.5, Chest=0.5)),
                (0, 1.155, 0.008, 0.152, 0.108, W(Chest=1)),
                (0, 1.258, 0.006, 0.158, 0.104, W(Chest=1))], "armor", n=16, cap0=False, cap1=False, shape=chest_shape)
        P.ellipsoid((0, 1.168, 0.114), (0.042, 0.042, 0.012), "gold", W(Chest=1), seg=12, rings=6)
        P.ellipsoid((0, 1.168, 0.122), (0.022, 0.022, 0.008), "trim", W(Chest=1), seg=10, rings=5)
        for s, sx in (("L", -1), ("R", 1)):
            P.ellipsoid((sx * 0.172, 1.292, 0), (0.076, 0.046, 0.074), "armor", W(**{"UpperArm" + s: 0.75, "Shoulder" + s: 0.25}), seg=12, rings=7)
            P.torus((sx * 0.172, 1.264, 0), 0.068, 0.008, "gold", W(**{"UpperArm" + s: 1}), seg=14, sseg=5)


def build_sleeves(P, wide):
    """一体无缝连续多环衣袖（肩→大臂→3环平滑肘部→小臂垂坠广袖/束腕战袖），彻底根绝木偶断节！"""
    for s, sx in (("L", -1), ("R", 1)):
        x0, x1, x2 = sx * SH_X, sx * (SH_X + 0.006), sx * (SH_X + 0.010)
        U, F, H = "UpperArm" + s, "Forearm" + s, "Hand" + s
        if wide:
            # 同一条连续 loft 从肩一直过渡到广袖口：肘部 3 环柔和权重过渡，屈臂零折角零断缝！
            def wide_sleeve_shape(a, ri):
                # 前 4 环（大臂到肘）修身圆润；后 4 环（小臂到袖口）向后下方(-Z)优雅垂展成仙侠剑袖
                if ri < 4:
                    return 1.0
                k = ri - 3
                back_drop = max(0.0, -math.sin(a))
                fold = 0.04 * math.cos(5 * a) if ri >= 5 else 0.0
                return 1.0 + back_drop * (0.14 * k) + fold

            P.loft([
                (x0 - sx * 0.024, 1.314, 0.0, 0.034, 0.036, W(**{"Shoulder" + s: 0.75, "Chest": 0.25})),
                (x0 - sx * 0.006, 1.292, 0.0, 0.048, 0.048, W(**{U: 0.55, "Shoulder" + s: 0.45})),
                (x0, 1.225, 0.0,    0.045, 0.047, W(**{U: 1.0})),
                (x1, 1.125, 0.0,    0.043, 0.045, W(**{U: 0.92, F: 0.08})),
                (x1, 1.065, 0.001,  0.044, 0.046, W(**{U: 0.72, F: 0.28})),
                (x1, EL_Y,  0.002,  0.046, 0.049, W(**{U: 0.50, F: 0.50})),
                (x1, 1.000, 0.000,  0.050, 0.056, W(**{U: 0.25, F: 0.75})),
                (x2, 0.940, -0.010, 0.056, 0.070, W(**{F: 1.0})),
                (x2, 0.880, -0.022, 0.064, 0.088, W(**{F: 0.94, H: 0.06})),
                (x2, 0.842, -0.028, 0.068, 0.098, W(**{F: 0.88, H: 0.12})),
            ], "robe", n=14, cap0=False, cap1=False, shape=lambda a, ri: wide_sleeve_shape(a, max(0, ri - 1)))
            P.loft([
                (x2, 0.848, -0.027, 0.070, 0.100, W(**{F: 0.90, H: 0.10})),
                (x2, 0.828, -0.031, 0.072, 0.104, W(**{F: 0.85, H: 0.15})),
            ], "robe2", n=14, cap0=False, cap1=False, shape=lambda a, ri: wide_sleeve_shape(a, 8))
            # 内层贴腕白色中衣袖口（在 z=0.81 处利落收口，完美露出下方 VRM 真实五指双手！）
            P.loft([(x2, 0.895, 0.008, 0.031, 0.033, W(**{F: 1})),
                    (x2, 0.822, 0.013, 0.026, 0.028, W(**{F: 0.75, H: 0.25}))], "inner", n=10, cap0=False, cap1=False)
            P.loft([(x2, 0.832, 0.013, 0.028, 0.030, W(**{F: 0.80, H: 0.20})),
                    (x2, 0.820, 0.014, 0.028, 0.030, W(**{F: 0.72, H: 0.28}))], "gold", n=10, cap0=False, cap1=False)
        else:
            P.loft([
                (x0 - sx * 0.024, 1.314, 0.0, 0.034, 0.036, W(**{"Shoulder" + s: 0.75, "Chest": 0.25})),
                (x0 - sx * 0.006, 1.292, 0.0, 0.048, 0.048, W(**{U: 0.55, "Shoulder" + s: 0.45})),
                (x0, 1.225, 0.0,   0.045, 0.047, W(**{U: 1.0})),
                (x1, 1.125, 0.0,   0.042, 0.044, W(**{U: 0.92, F: 0.08})),
                (x1, 1.065, 0.001, 0.041, 0.043, W(**{U: 0.72, F: 0.28})),
                (x1, EL_Y,  0.002, 0.040, 0.042, W(**{U: 0.50, F: 0.50})),
                (x1, 1.000, 0.004, 0.039, 0.041, W(**{U: 0.25, F: 0.75})),
                (x2, 0.920, 0.008, 0.035, 0.037, W(**{F: 1.0})),
                (x2, 0.828, 0.013, 0.029, 0.031, W(**{F: 0.82, H: 0.18})),
            ], "robe", n=12, cap0=False, cap1=False)
            P.loft([(x2, 0.892, 0.010, 0.037, 0.039, W(**{F: 1})),
                    (x2, 0.824, 0.013, 0.032, 0.034, W(**{F: 0.80, H: 0.20}))], "robe2", n=12, cap0=False, cap1=False)
            P.loft([(x2, 0.895, 0.010, 0.039, 0.041, W(**{F: 1})),
                    (x2, 0.882, 0.010, 0.039, 0.041, W(**{F: 1}))], "gold", n=12, cap0=False, cap1=False)


def _add_draped_panel(P, ang0, ang1, rows, mat_body, mat_trim, wfn, cols=9, fold_amp=0.012, fold_freq=3.0, trim_band=True):
    """构建一片带真实垂直波浪布褶、弧角下摆与滚边装饰的立体分层开叉衣摆（彻底消灭圆锥纸扎桶！）。"""
    grid = []
    for ri, (y, rx, rz, z_off, w) in enumerate(rows):
        t_row = ri / max(1, len(rows) - 1)
        row = []
        for ci in range(cols):
            u = ci / (cols - 1)
            a = ang0 + (ang1 - ang0) * u
            edge_curve = math.sin(u * math.pi)
            fold = fold_amp * (0.25 + 0.75 * t_row) * math.sin(u * math.pi * fold_freq) * edge_curve
            y_cur = y + (0.042 * (1.0 - edge_curve) if ri == len(rows) - 1 else 0.0)
            r_x = rx + fold
            r_z = rz + fold
            co = Vector((math.cos(a) * r_x, y_cur, math.sin(a) * r_z + z_off))
            v = P.bm.verts.new(co)
            P.weight(v, wfn(co, w) if wfn else w)
            row.append(v)
        grid.append(row)
    for ri in range(len(grid) - 1):
        is_hem = trim_band and (ri == len(grid) - 2)
        mi = MI[mat_trim if is_hem else mat_body]
        for ci in range(cols - 1):
            is_side_trim = trim_band and (ci == 0 or ci == cols - 2)
            f = P.bm.faces.new((grid[ri][ci], grid[ri + 1][ci], grid[ri + 1][ci + 1], grid[ri][ci + 1]))
            f.material_index = MI[mat_trim] if (is_hem or is_side_trim) else mi
            f.smooth = True


def _panel_wfn_single(side_bone):
    """单侧分片衣摆专属权重：整片只跟 Hips 与同侧大腿骨（绝不跨腿撕扯成大三角蜘蛛网！）。"""
    def wfn(co, w):
        hips = w.get("Hips", 0.5)
        leg = 1.0 - hips
        if side_bone is None or leg <= 1e-4:
            return W(Hips=1.0)
        return W(**{"Hips": hips, side_bone: leg})
    return wfn


def build_skirt(P, long):
    """五片立体开叉起伏仙侠衣摆（前压襟 + 左右对开燕尾后摆 + 左右侧摆）：奔跑大跨步绝零拉丝蜘蛛网、潇洒翻飞！"""
    # 前压襟居中，仅柔和随 Hips + 双腿均分微动（不向两边扯裂！）
    wfn_front = lambda co, w: W(Hips=max(0.65, w.get("Hips", 0.7)), ThighL=(1 - max(0.65, w.get("Hips", 0.7))) * 0.5, ThighR=(1 - max(0.65, w.get("Hips", 0.7))) * 0.5)
    wfn_L = _panel_wfn_single("ThighL")
    wfn_R = _panel_wfn_single("ThighR")
    if long:
        # 1) 前压襟片（面朝 +Z，优雅窄前襟）
        front_rows = [
            (0.985, 0.118, 0.090, 0.002, W(Hips=1.0)),
            (0.840, 0.142, 0.116, 0.010, W(Hips=0.88)),
            (0.620, 0.162, 0.136, 0.020, W(Hips=0.76)),
            (0.400, 0.175, 0.148, 0.026, W(Hips=0.70)),
            (0.250, 0.184, 0.155, 0.030, W(Hips=0.66)),
            (0.205, 0.188, 0.158, 0.032, W(Hips=0.65)),
        ]
        _add_draped_panel(P, math.radians(60), math.radians(120), front_rows, "robe", "robe2", wfn_front, cols=7, fold_amp=0.009, fold_freq=3.0)
        # 2) 后幅中开燕尾双摆（左后片仅随 ThighL，右后片仅随 ThighR，奔跑时左右后摆自然分叉飘扬、零拉丝！）
        back_rows = [
            (0.985, 0.120, 0.092, -0.004, W(Hips=1.0)),
            (0.830, 0.148, 0.122, -0.012, W(Hips=0.78)),
            (0.600, 0.174, 0.150, -0.024, W(Hips=0.50)),
            (0.370, 0.194, 0.172, -0.036, W(Hips=0.35)),
            (0.215, 0.206, 0.184, -0.044, W(Hips=0.28)),
            (0.168, 0.210, 0.188, -0.048, W(Hips=0.25)),
        ]
        _add_draped_panel(P, math.radians(212), math.radians(268), back_rows, "robe", "robe2", wfn_L, cols=6, fold_amp=0.012, fold_freq=3.0)
        _add_draped_panel(P, math.radians(272), math.radians(328), back_rows, "robe", "robe2", wfn_R, cols=6, fold_amp=0.012, fold_freq=3.0)
        # 3) 左右双侧开叉护摆（各跟同侧大腿）
        side_rows = [
            (0.985, 0.122, 0.094, 0.0, W(Hips=1.0)),
            (0.840, 0.146, 0.116, 0.0, W(Hips=0.75)),
            (0.620, 0.170, 0.136, 0.0, W(Hips=0.45)),
            (0.420, 0.186, 0.148, 0.0, W(Hips=0.32)),
            (0.300, 0.194, 0.154, 0.0, W(Hips=0.26)),
            (0.260, 0.198, 0.158, 0.0, W(Hips=0.24)),
        ]
        _add_draped_panel(P, math.radians(-36), math.radians(48), side_rows, "robe", "robe2", wfn_R, cols=6, fold_amp=0.009, fold_freq=2.0)
        _add_draped_panel(P, math.radians(132), math.radians(216), side_rows, "robe", "robe2", wfn_L, cols=6, fold_amp=0.009, fold_freq=2.0)
    else:
        f_mid = [
            (0.985, 0.118, 0.090, 0.002, W(Hips=1.0)),
            (0.840, 0.140, 0.114, 0.008, W(Hips=0.86)),
            (0.675, 0.160, 0.132, 0.014, W(Hips=0.74)),
            (0.575, 0.168, 0.138, 0.016, W(Hips=0.70)),
            (0.535, 0.172, 0.142, 0.018, W(Hips=0.68)),
        ]
        _add_draped_panel(P, math.radians(56), math.radians(124), f_mid, "robe", "robe2", wfn_front, cols=6, fold_amp=0.008, fold_freq=2.0)
        b_mid = [
            (0.985, 0.120, 0.092, -0.004, W(Hips=1.0)),
            (0.835, 0.146, 0.120, -0.010, W(Hips=0.78)),
            (0.660, 0.168, 0.142, -0.018, W(Hips=0.52)),
            (0.555, 0.178, 0.150, -0.022, W(Hips=0.40)),
            (0.515, 0.182, 0.154, -0.024, W(Hips=0.35)),
        ]
        _add_draped_panel(P, math.radians(214), math.radians(268), b_mid, "robe", "robe2", wfn_L, cols=5, fold_amp=0.009, fold_freq=2.0)
        _add_draped_panel(P, math.radians(272), math.radians(326), b_mid, "robe", "robe2", wfn_R, cols=5, fold_amp=0.009, fold_freq=2.0)
        s_mid = [
            (0.985, 0.122, 0.094, 0.0, W(Hips=1.0)),
            (0.845, 0.144, 0.116, 0.0, W(Hips=0.76)),
            (0.685, 0.166, 0.134, 0.0, W(Hips=0.48)),
            (0.590, 0.174, 0.140, 0.0, W(Hips=0.38)),
            (0.555, 0.178, 0.144, 0.0, W(Hips=0.34)),
        ]
        _add_draped_panel(P, math.radians(-36), math.radians(46), s_mid, "robe", "robe2", wfn_R, cols=5, fold_amp=0.007, fold_freq=2.0)
        _add_draped_panel(P, math.radians(134), math.radians(216), s_mid, "robe", "robe2", wfn_L, cols=5, fold_amp=0.007, fold_freq=2.0)


def build_a(name, long, wide, armor=False):
    P = Part(name)
    build_torso(P, armor)
    build_sleeves(P, wide)
    build_skirt(P, long)
    return P


def build_cape():
    P = Part("P_cape_default")
    rows = [(1.315, 0.15, -0.115, W(Cape1=0.6, Chest=0.4)), (1.10, 0.19, -0.150, W(Cape1=1)),
            (0.86, 0.22, -0.170, W(Cape1=0.4, Cape2=0.6)), (0.55, 0.24, -0.190, W(Cape2=1))]
    grid = []
    cols = 7
    for (y, hw, z, w) in rows:
        row = []
        for i in range(cols):
            u = i / (cols - 1) * 2 - 1
            v = P.bm.verts.new(Vector((u * hw, y, z - 0.03 * (1 - u * u))))
            P.weight(v, w)
            row.append(v)
        grid.append(row)
    for r in range(len(grid) - 1):
        for i in range(cols - 1):
            f = P.bm.faces.new((grid[r][i], grid[r + 1][i], grid[r + 1][i + 1], grid[r][i + 1]))
            f.material_index = MI["cape"]
            f.smooth = True
    for sx in (-1, 1):
        P.ellipsoid((sx * 0.13, 1.30, 0.03), (0.020, 0.020, 0.010), "gold", W(Chest=1), seg=8, rings=5)
    return P


# ---------------------------------------------------------------- 裤槽 legs：v2.1 修身束脚仙侠长裤（绝不穿出腰袍两侧）
def build_legs(name="P_legs_l_cloth"):
    P = Part(name)
    for s, sx in (("L", -1), ("R", 1)):
        T, S, Fo = "Thigh" + s, "Shin" + s, "Foot" + s
        x = sx * LEG_X
        P.loft([(x * 0.72, 0.895, 0.0, 0.066, 0.066, W(Hips=0.8, **{T: 0.2})),
                (x * 0.92, 0.810, 0.0, 0.062, 0.064, W(Hips=0.3, **{T: 0.7})),
                (x, 0.680, 0.002, 0.058, 0.060, W(**{T: 1})),
                (x, KNEE_Y, 0.006, 0.048, 0.050, W(**{T: 0.5, S: 0.5})),
                (x, 0.330, 0.002, 0.046, 0.048, W(**{S: 1})),
                (x, 0.170, -0.008, 0.038, 0.040, W(**{S: 1}))], "pants", n=12, cap0=False, cap1=True)
    # 仅隐藏髋顶/骨盆（y>0.78），保留完整大腿：五片开叉仙侠长袍大步奔跑时腿部完整连贯绝不显断截！
    for f in P.bm.faces:
        if f.material_index == MI["pants"] and f.calc_center_median().y > 0.78:
            f.material_index = MI["pants_hi"]
    P.ellipsoid((0, 0.86, 0.0), (0.090, 0.056, 0.068), "pants_hi", W(Hips=1), seg=10, rings=5)
    return P


# ---------------------------------------------------------------- 鞋槽 feet：v2.1 精致国风贴合薄底翘头剑靴（告别白色大平板鞋底！）
def build_feet(name="P_feet_f_cloth"):
    P = Part(name)
    for s, sx in (("L", -1), ("R", 1)):
        S, Fo, To = "Shin" + s, "Foot" + s, "Toe" + s
        x = sx * (LEG_X + 0.004)
        P.loft([(x, 0.220, -0.010, 0.044, 0.046, W(**{S: 1})),
                (x, 0.120, -0.012, 0.042, 0.044, W(**{S: 0.7, Fo: 0.3})),
                (x, 0.065, -0.010, 0.043, 0.046, W(**{Fo: 1}))], "boots", n=12, cap0=False, cap1=False)
        P.loft([(x, 0.224, -0.010, 0.048, 0.050, W(**{S: 1})),
                (x, 0.198, -0.010, 0.048, 0.050, W(**{S: 1}))], "trim", n=12, cap0=False, cap1=False)
        # 流线型修仙剑靴鞋面（微翘云头）
        P.loft([(x, 0.046, -0.048, 0.038, 0.038, W(**{Fo: 1})),
                (x, 0.044, 0.012, 0.042, 0.038, W(**{Fo: 1})),
                (x, 0.038, 0.088, 0.039, 0.031, W(**{Fo: 0.5, To: 0.5})),
                (x, 0.036, 0.148, 0.026, 0.020, W(**{To: 1}))], "boots", n=12, axis="z", cap0=True, cap1=True,
               phase=math.pi / 12)
        # 紧贴鞋掌轮廓的微弧薄千层底（绝不向四周突兀伸出）
        P.loft([(x, 0.010, -0.042, 0.035, 0.010, W(**{Fo: 1})),
                (x, 0.010, 0.015, 0.039, 0.010, W(**{Fo: 0.8, To: 0.2})),
                (x, 0.010, 0.090, 0.036, 0.010, W(**{Fo: 0.4, To: 0.6})),
                (x, 0.013, 0.142, 0.024, 0.009, W(**{To: 1}))], "sole", n=10, axis="z", cap0=True, cap1=True)
    return P


# ---------------------------------------------------------------- 组装导出（v2.1：核心素体/脸型/核心发型全部改用开源专业 VRM 人类雕刻底模！）
# 预注册五官专用固定色眼线材质
_ = MI["fix_181316"]

vrm_objs = []
# 1) P_body_base：开源专业人类雕刻 VRM 瓜子动漫脸 + 球面法线防脏影 + 零废边火影剑眉星瞳 + 微握五指双手
body_vrm_obj, _body_meta = vrmlib.build_vrm_body_and_face(arm_obj, BONE_NAMES, MATERIALS, MI, "HairSample_Male.glb")
vrm_objs.append(body_vrm_obj)

# 2) 主角默认发型 P_hair_bun：开源专业人类雕刻少年碎发刘海 + 立体古风高束发髻/鎏金冠/白玉簪/脑后飘逸马尾
vrm_objs.append(vrmlib.build_vrm_hair_part(
    "P_hair_bun", "HairSample_Male.glb", arm_obj, BONE_NAMES, MATERIALS,
    keep_slots={0}, decimate_ratio=0.34, add_topknot=True, add_back_strands=True
))

# 3) 核心道侣/女修/仙侠 NPC 高颜值专业分层发型（覆盖 rig3d_npc_parts.py 中的锥体假发）
VRM_HAIR_OVERRIDES = {
    "P_hair_long": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_long", "AvatarSample_B.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0, 1}, decimate_ratio=0.26, strip_mode="strip_side_bows", scale_adjust=1.03, z_offset=-0.004
    ),
    "P_hair_saintess": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_saintess", "AvatarSample_B.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0, 1}, decimate_ratio=0.24, strip_mode="strip_side_bows", add_hairpins=True, scale_adjust=1.03, z_offset=-0.004
    ),
    "P_hair_pony": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_pony", "HairSample_Female.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0}, decimate_ratio=0.25, strip_mode="strip_catears", add_ponytail=True, scale_adjust=1.01
    ),
    "P_hair_loose": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_loose", "AvatarSample_A.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0, 1, 2, 3}, decimate_ratio=0.30, scale_adjust=1.03, z_offset=-0.003
    ),
    "P_hair_topknot": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_topknot", "HairSample_Male.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0}, decimate_ratio=0.30, add_topknot=True, add_crown="crown"
    ),
    "P_hair_crown": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_crown", "HairSample_Male.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0}, decimate_ratio=0.28, add_crown="tall"
    ),
    "P_hair_wild": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_wild", "HairSample_Male.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0}, decimate_ratio=0.30, wild_spikes=True, add_back_strands=True
    ),
    "P_hair_lowbun": lambda: vrmlib.build_vrm_hair_part(
        "P_hair_lowbun", "AvatarSample_A.glb", arm_obj, BONE_NAMES, MATERIALS,
        keep_slots={0, 1, 2, 3}, decimate_ratio=0.26, low_bun=True, scale_adjust=1.01, z_offset=-0.002
    ),
}
for _hname, _hfn in VRM_HAIR_OVERRIDES.items():
    vrm_objs.append(_hfn())

parts = [build_head_cloth(),
         build_a("P_a_long_wide", True, True), build_a("P_a_mid_narrow", False, False),
         build_a("P_a_long_armor", True, False, armor=True), build_a("P_a_mid_armor", False, False, armor=True),
         build_cape(), build_legs(), build_feet()]
objs_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rig3d_armor_parts.py")
exec(compile(open(objs_src, encoding="utf-8").read(), objs_src, "exec"), globals())
parts += [fn() for fn in ARMOR_PARTS]
npc_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rig3d_npc_parts.py")
exec(compile(open(npc_src, encoding="utf-8").read(), npc_src, "exec"), globals())
for fn in NPC_PARTS:
    p = fn()
    if p.name in VRM_HAIR_OVERRIDES:
        p.bm.free()
        continue
    parts.append(p)
objs = vrm_objs + [p.finalize(arm_obj) for p in parts]
tri_total = {}
for o in objs:
    me = o.data
    me.calc_loop_triangles()
    tri_total[o.name] = len(me.loop_triangles)
print("[rig3d] 三角面统计:", tri_total)

# ---------------------------------------------------------------- 60fps 骨骼动画（程序化语义 → 骨骼局部四元数）
pb = arm_obj.pose.bones
REST_Q = {b.name: b.matrix_local.to_quaternion() for b in arm_data.bones}


def pose_quat(bname, e):
    R3 = rot_m(e)
    Rb = (K3 @ R3 @ K3i).to_quaternion()
    B = REST_Q[bname]
    return B.inverted() @ Rb @ B


def pose_loc(bname, d3):
    B = REST_Q[bname]
    return B.inverted() @ V3(*d3)


def make_action(name, frames, fn, loop=True, step=2):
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
    # 可选：NLA 轨道登记，保证导出器逐条输出
    tr = arm_obj.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, act)
    st.name = name
    arm_obj.animation_data.action = None
    return act


TAU = math.pi * 2


def idle(u):
    ph = TAU * u
    b = math.sin(ph)
    return ({
        "Spine": (0.012 * b, 0, 0), "Chest": (0.018 * b, 0.02 * math.sin(ph * 0.5 * 2), 0),
        "Neck": (-0.01 * b, 0, 0), "Head": (0.0, 0.05 * math.sin(ph), 0.0),
        "UpperArmL": (0.03 * b, 0, -0.10 - 0.012 * b), "UpperArmR": (-0.02 * b, 0, 0.10 + 0.012 * b),
        "ForearmL": (-0.14, 0, 0.0), "ForearmR": (-0.16, 0, 0.0), "HandL": (0, 0, 0.05), "HandR": (0, 0, -0.05),
        "ThighL": (0.0, 0, -0.035), "ThighR": (-0.02, 0, 0.02), "ShinL": (0.05, 0, 0), "ShinR": (0.02, 0, 0),
        "FootL": (-0.05, 0, 0), "FootR": (-0.0, 0, 0), "Cape1": (0.06 + 0.02 * b, 0, 0), "Cape2": (0.03 * b, 0, 0),
        "HairRoot": (0.04 * b, 0, 0),
    }, {"Hips": (0, -0.004 + 0.004 * b, 0)})


def walk(u):
    ph = TAU * u
    s, c = math.sin(ph), math.cos(ph)
    kR = 0.10 + 0.62 * max(0.0, c) ** 1.3
    kL = 0.10 + 0.62 * max(0.0, -c) ** 1.3
    return ({
        "Hips": (0, -0.10 * s, 0.03 * c), "Spine": (0.04, 0.05 * s, 0), "Chest": (0.02, 0.10 * s, -0.02 * c),
        "Head": (0.0, -0.08 * s, 0.0), "Neck": (0, -0.04 * s, 0),
        "ThighR": (-0.44 * s + 0.04, 0, 0.0), "ThighL": (0.44 * s + 0.04, 0, 0.0),
        "ShinR": (kR, 0, 0), "ShinL": (kL, 0, 0),
        "FootR": (0.06 - 0.14 * s if s < 0 else -0.14 * s, 0, 0), "FootL": (0.06 + 0.14 * s if s > 0 else 0.14 * s, 0, 0),
        "ToeR": (-0.25 * max(0.0, -s), 0, 0), "ToeL": (-0.25 * max(0.0, s), 0, 0),
        "UpperArmR": (0.34 * s, 0, 0.10), "UpperArmL": (-0.34 * s, 0, -0.10),
        "ForearmR": (-0.22 - 0.22 * max(0.0, -s), 0, 0), "ForearmL": (-0.22 - 0.22 * max(0.0, s), 0, 0),
        "Cape1": (0.16 + 0.05 * math.sin(2 * ph), 0, 0.03 * s), "Cape2": (0.10 + 0.06 * math.sin(2 * ph + 0.8), 0, 0),
        "HairRoot": (0.10 + 0.05 * math.sin(2 * ph), 0, 0),
    }, {"Hips": (0, 0.008 * math.cos(2 * ph) - 0.004, 0)})


def run(u):
    ph = TAU * u
    s, c = math.sin(ph), math.cos(ph)
    kR = 0.25 + 1.45 * max(0.0, c) ** 1.2
    kL = 0.25 + 1.45 * max(0.0, -c) ** 1.2
    return ({
        "Hips": (0, -0.16 * s, 0.04 * c), "Spine": (0.16, 0.08 * s, 0), "Chest": (0.08, 0.18 * s, 0),
        "Neck": (-0.10, -0.06 * s, 0), "Head": (-0.10, -0.10 * s, 0),
        "ThighR": (-0.86 * s - 0.12, 0, 0), "ThighL": (0.86 * s - 0.12, 0, 0),
        "ShinR": (kR, 0, 0), "ShinL": (kL, 0, 0),
        "FootR": (0.20 * max(0.0, -s) - 0.15 * max(0.0, s), 0, 0), "FootL": (0.20 * max(0.0, s) - 0.15 * max(0.0, -s), 0, 0),
        "ToeR": (-0.3 * max(0.0, -s), 0, 0), "ToeL": (-0.3 * max(0.0, s), 0, 0),
        "UpperArmR": (0.62 * s, 0, 0.16), "UpperArmL": (-0.62 * s, 0, -0.16),
        "ForearmR": (-1.30 - 0.15 * s, 0, 0), "ForearmL": (-1.30 + 0.15 * s, 0, 0),
        "Cape1": (0.55 + 0.08 * math.sin(2 * ph), 0, 0.05 * s), "Cape2": (0.30 + 0.10 * math.sin(2 * ph + 1.0), 0, 0),
        "HairRoot": (0.35 + 0.06 * math.sin(2 * ph), 0, 0),
    }, {"Hips": (0, 0.020 * math.cos(2 * ph) - 0.012, 0)})


def dash(u):
    ph = TAU * u
    v = math.sin(ph * 2) * 0.03
    return ({
        "Spine": (0.36 + v, 0, 0), "Chest": (0.14, 0, 0), "Neck": (-0.25, 0, 0), "Head": (-0.2, 0, 0),
        "ThighR": (-0.95, 0, 0.05), "ShinR": (0.70, 0, 0), "FootR": (-0.2, 0, 0),
        "ThighL": (0.62, 0, -0.05), "ShinL": (1.05, 0, 0), "FootL": (0.45, 0, 0),
        "UpperArmR": (0.95, 0, 0.38), "UpperArmL": (0.95, 0, -0.38), "ForearmR": (-0.30, 0, 0), "ForearmL": (-0.30, 0, 0),
        "Cape1": (0.95 + v, 0, 0), "Cape2": (0.45, 0, 0), "HairRoot": (0.8, 0, 0),
    }, {"Hips": (0, -0.10, 0)})


def fly(u):
    ph = TAU * u
    b = math.sin(ph)
    return ({
        "Spine": (0.06, 0, 0), "Chest": (0.03 + 0.02 * b, 0, 0), "Head": (-0.04, 0, 0),
        "ThighR": (-0.16, 0, 0.04), "ShinR": (0.22, 0, 0), "FootR": (-0.06, 0, 0),
        "ThighL": (0.14, 0, -0.04), "ShinL": (0.16, 0, 0), "FootL": (0.04, 0, 0),
        "UpperArmR": (0.40 + 0.04 * b, 0, 0.36), "UpperArmL": (0.40 + 0.04 * b, 0, -0.36),
        "ForearmR": (-0.25, 0, 0), "ForearmL": (-0.25, 0, 0),
        "Cape1": (0.62 + 0.07 * b, 0, 0.04 * math.cos(ph)), "Cape2": (0.32 + 0.08 * math.sin(ph + 0.9), 0, 0),
        "HairRoot": (0.45 + 0.06 * b, 0, 0),
    }, {"Hips": (0, -0.03 + 0.008 * b, 0)})


def meditate(u):
    ph = TAU * u
    b = math.sin(ph)
    return ({
        "Spine": (-0.02, 0, 0), "Chest": (0.02 * b, 0, 0), "Neck": (0.04, 0, 0), "Head": (0.10, 0, 0),
        "ThighR": (-1.48, 0, 0.62), "ThighL": (-1.48, 0, -0.62),
        "ShinR": (2.42, 0, 0), "ShinL": (2.42, 0, 0), "FootR": (0.30, 0, -0.3), "FootL": (0.30, 0, 0.3),
        "UpperArmR": (-0.18, 0, -0.02), "UpperArmL": (-0.18, 0, 0.02),
        "ForearmR": (-1.08, 0, -0.80), "ForearmL": (-1.08, 0, 0.80), "HandR": (0, 0, -0.2), "HandL": (0, 0, 0.2),
        "Cape1": (0.12, 0, 0), "Cape2": (0.55, 0, 0), "HairRoot": (0.05 + 0.02 * b, 0, 0),
    }, {"Hips": (0, -0.64 + 0.004 * b, 0)})


def hit(u):
    k = math.sin(min(1.0, u * 1.6) * math.pi) if u < 0.625 else 0.0
    k = max(k, (1 - u) * 0.3 if u > 0.4 else k)
    return ({
        "Spine": (-0.30 * k, 0, 0), "Chest": (-0.12 * k, 0, 0), "Head": (-0.28 * k, 0, 0),
        "UpperArmR": (-0.2 * k, 0, 0.10 + 0.5 * k), "UpperArmL": (-0.2 * k, 0, -0.10 - 0.5 * k),
        "ForearmR": (-0.2 - 0.4 * k, 0, 0), "ForearmL": (-0.2 - 0.4 * k, 0, 0),
        "ThighR": (0.10 * k, 0, 0), "ThighL": (-0.22 * k, 0, 0), "ShinL": (0.25 * k, 0, 0), "ShinR": (0.08, 0, 0),
        "Cape1": (0.20 * k, 0, 0), "HairRoot": (0.3 * k, 0, 0),
    }, {"Hips": (0, -0.02 * k, -0.03 * k)})


def death(u):
    k = 1 - (1 - min(1.0, u * 1.25)) ** 2
    return ({
        "Spine": (-0.20 * k, 0, 0), "Chest": (-0.10 * k, 0, 0), "Head": (0.0, 0.42 * k, 0),
        "UpperArmR": (-0.2 * k, 0, 0.10 + 1.0 * k), "UpperArmL": (-0.15 * k, 0, -0.10 - 1.1 * k),
        "ForearmR": (-0.25 * k, 0, 0), "ForearmL": (-0.35 * k, 0, 0),
        "ThighR": (-0.22 * k, 0, 0.10 * k), "ThighL": (0.08 * k, 0, -0.06 * k), "ShinR": (0.45 * k, 0, 0), "ShinL": (0.15 * k, 0, 0),
        "FootR": (0.3 * k, 0, 0), "FootL": (0.4 * k, 0, 0), "Cape1": (0.1 * k, 0, 0),
    }, {"Hips": (0, 0, 0)})


CLIPS = [("Idle", 120, idle), ("Walk", 60, walk), ("Run", 40, run), ("Dash", 24, dash), ("Fly", 120, fly),
         ("Meditate", 120, meditate), ("Hit", 21, hit), ("Death", 60, death)]
for name, frames, fn in CLIPS:
    make_action(name, frames, fn)
scene.frame_start, scene.frame_end = 0, 120


# ---------------------------------------------------------------- 预览渲染（可选，Workbench 正交）
def preview(clip_name, frame, out_png, show=None, yaw=0.3):
    for o in objs:
        o.hide_render = bool(show) and o.name not in show
    ad = arm_obj.animation_data
    for t in ad.nla_tracks:
        t.mute = t.name != clip_name
    scene.frame_set(frame)
    cam = bpy.data.objects.get("PrevCam")
    if cam is None:
        cd = bpy.data.cameras.new("PrevCam")
        cd.type = "ORTHO"
        cd.ortho_scale = 2.0
        cam = bpy.data.objects.new("PrevCam", cd)
        scene.collection.objects.link(cam)
        scene.camera = cam
    d = 6.0
    pitch = 0.45
    tgt = V3(0, 0.85, 0)
    pos3 = (math.sin(yaw) * math.cos(pitch) * d, 0.85 + math.sin(pitch) * d, math.cos(yaw) * math.cos(pitch) * d)
    cam.location = V3(*pos3)
    direction = tgt - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_object_outline = True
    scene.render.resolution_x, scene.render.resolution_y = 640, 800
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- 导出 GLB
for o in objs:
    o.hide_render = False
for t in arm_obj.animation_data.nla_tracks:
    t.mute = False
os.makedirs(os.path.dirname(OUT), exist_ok=True)
for o in bpy.context.scene.objects:
    o.select_set(o.type in ("ARMATURE", "MESH"))

kwargs = dict(filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
              export_animations=True, export_skins=True, export_morph=False, export_texcoords=True,
              export_normals=True, export_tangents=False, export_materials="EXPORT", export_image_format="WEBP",
              export_image_quality=82, export_cameras=False,
              export_lights=False, export_animation_mode="NLA_TRACKS", export_force_sampling=True,
              export_frame_step=1, export_optimize_animation_size=True, export_anim_single_armature=True,
              export_def_bones=False, export_rest_position_armature=True, export_vertex_color="NONE")
for _ in range(30):
    try:
        bpy.ops.export_scene.gltf(**kwargs)
        break
    except TypeError as ex:
        msg = str(ex)
        bad = [k for k in list(kwargs) if ('"%s"' % k) in msg or ("'%s'" % k) in msg]
        if not bad:
            raise
        for k in bad:
            print("[rig3d] 导出器不支持参数，已剔除:", k)
            kwargs.pop(k)
print("[rig3d] 已导出:", OUT, os.path.getsize(OUT), "bytes")

if PREVIEW_DIR:
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    base = ["P_body_base", "P_hair_bun", "P_head_h_cloth", "P_a_long_wide", "P_legs_l_cloth", "P_feet_f_cloth"]
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "idle_front.png"), base, yaw=0.25)
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "idle_back.png"), base, yaw=0.25 + math.pi)
    preview("Run", 10, os.path.join(PREVIEW_DIR, "run10.png"), base, yaw=1.35)
    # 主角齐天锁子黄金甲全身 + 道侣云裳长发造型预览
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "dasheng_front.png"),
            ["P_body_base", "P_hair_bun", "P_head_dasheng", "P_a_dasheng", "P_legs_dasheng", "P_feet_dasheng", "P_cape_default"], yaw=0.35)
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "ycs_front.png"),
            ["P_body_base", "P_hair_long", "P_a_long_wide", "P_legs_l_cloth", "P_feet_f_cloth"], yaw=0.25)
    # 脸部超近景特写盲审（检验五官神采、剑眉星瞳、球面平滑法线无黑三角）
    cam = bpy.data.objects.get("PrevCam")
    if cam:
        cam.data.ortho_scale = 0.48
        tgt = V3(0, 1.48, 0.02)
        cam.location = V3(0.08, 1.50, 1.8)
        cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()
        for o in objs:
            o.hide_render = o.name not in ("P_body_base", "P_hair_bun", "P_head_h_cloth", "P_a_long_wide")
        for t in arm_obj.animation_data.nla_tracks:
            t.mute = t.name != "Idle"
        scene.frame_set(0)
        scene.render.resolution_x, scene.render.resolution_y = 640, 640
        scene.render.filepath = os.path.join(PREVIEW_DIR, "face_closeup.png")
        bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- 四足妖兽母骨架（独立 GLB）
beast_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rig3d_beast_parts.py")
exec(compile(open(beast_src, encoding="utf-8").read(), beast_src, "exec"), globals())
