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

MATS = ["skin", "hair", "robe", "robe2", "sash", "pants", "boots", "inner", "eye", "white", "gold", "blush",
        "mouth", "ribbon", "armor", "trim", "cape", "pants_hi", "sole", "crown", "beard", "apron"]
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
    "skin": 0xf3cfa8, "hair": 0x23201e, "robe": 0xf2f0ea, "robe2": 0x4a7fb5, "sash": 0x2f5f8f, "pants": 0x3b4a5c,
    "boots": 0x2a2420, "inner": 0xfbf7ee, "eye": 0x1c1816, "white": 0xffffff, "gold": 0xcaa23a, "blush": 0xf2a08e,
    "mouth": 0xb4504a, "ribbon": 0x4a7fb5, "armor": 0x6f7780, "trim": 0xcaa23a, "cape": 0x2f3a6a, "pants_hi": 0x3b4a5c, "sole": 0xf2ede0, "crown": 0xcaa23a, "beard": 0xe0dcd4, "apron": 0xf2e6cc,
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


def make_mat(mname):
    m = bpy.data.materials.new(mname)
    col = hex_rgba(MAT_PREVIEW[mname])
    m.diffuse_color = col
    try:
        bsdf = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
        if bsdf:
            bsdf.inputs["Base Color"].default_value = col
            bsdf.inputs["Roughness"].default_value = 0.8
    except Exception:
        pass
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


# ---------------------------------------------------------------- 头冠槽 head：青布发带（默认 h_cloth）
def build_head_cloth():
    P = Part("P_head_h_cloth")
    WH = W(Head=1)
    P.torus((0, 1.566, -0.010), 0.110, 0.0085, "ribbon", WH, seg=14, sseg=4, rot=(0.16, 0, 0))
    for sx in (-1, 1):
        P.box((sx * 0.026, 1.48, -0.150), (0.026, 0.20, 0.006), "ribbon", W(HairRoot=0.7, Head=0.3), rot=(0.30, 0, sx * 0.14))
    P.box((0, 1.570, -0.125), (0.040, 0.030, 0.016), "ribbon", WH, rot=(0.6, 0, 0))
    return P


# ---------------------------------------------------------------- 上衣槽 a：长袍广袖（默认道袍）/ 中袍窄袖
def chest_shape(a, ri):
    # 前胸微隆、后背平直
    s = math.sin(a)
    return 1.0 + (0.06 * s if s > 0 else 0.03 * s)


def skirt_wfn_factory(top_hips):
    def wfn(co, w):
        # 左右分权：x>0 跟随右腿、x<0 跟随左腿，中缝两腿均分（裙摆随步伐撕开而不穿腿）
        hips = w.get("Hips", 0)
        legs = 1 - hips
        wr = smooth(-0.045, 0.045, co.x)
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
    P.loft([(0, 0.90, 0.0, 0.132, 0.098, W(Hips=1)),
            (0, 1.00, 0.0, 0.122, 0.090, W(Hips=0.5, Spine=0.5)),
            (0, 1.10, 0.004, 0.136, 0.098, W(Spine=0.6, Chest=0.4)),
            (0, 1.20, 0.006, 0.152, 0.106, W(Chest=1)),
            (0, 1.275, 0.004, 0.158, 0.098, W(Chest=1)),
            (0, 1.322, 0.002, 0.098, 0.074, W(Chest=0.8, Neck=0.2))], c, n=14, cap0=False, shape=chest_shape)
    # 交领右衽：外襟斜压 + 白色中衣领口
    P.box((0.010, 1.190, 0.116), (0.028, 0.270, 0.010), "robe2", W(Chest=0.8, Spine=0.2), rot=(-0.12, 0, 0.46))
    P.box((0.025, 1.275, 0.106), (0.026, 0.090, 0.010), "robe2", W(Chest=1), rot=(-0.22, 0, -0.62))
    P.box((-0.004, 1.292, 0.098), (0.034, 0.040, 0.008), "inner", W(Chest=1), rot=(-0.30, 0, 0))
    for sx in (-1, 1):  # 肩头圆润
        P.ellipsoid((sx * 0.160, 1.272, 0.0), (0.054, 0.036, 0.054), c, W(**{"Shoulder" + ("R" if sx > 0 else "L"): 0.4, "UpperArm" + ("R" if sx > 0 else "L"): 0.6}), seg=10, rings=7)
    # 腰封 + 前垂双绦
    P.loft([(0, 0.965, 0, 0.130, 0.097, W(Hips=0.7, Spine=0.3)),
            (0, 1.045, 0, 0.128, 0.095, W(Hips=0.4, Spine=0.6))], "sash", n=14, cap0=False, cap1=False)
    P.torus((0, 1.005, 0), 0.130, 0.006, "gold", W(Hips=0.5, Spine=0.5), seg=16, sseg=4, rot=(0, 0, 0))
    P.box((0.040, 0.875, 0.136), (0.020, 0.18, 0.006), "sash", W(Hips=1), rot=(-0.16, 0, 0.04))
    P.box((0.068, 0.890, 0.134), (0.018, 0.15, 0.006), "sash", W(Hips=1), rot=(-0.16, 0, -0.06))
    P.ellipsoid((-0.060, 0.935, 0.126), (0.020, 0.026, 0.010), "trim", W(Hips=1), seg=6, rings=4)  # 玉佩
    if armor:
        P.loft([(0, 1.06, 0.004, 0.142, 0.106, W(Spine=0.5, Chest=0.5)),
                (0, 1.16, 0.008, 0.160, 0.116, W(Chest=1)),
                (0, 1.26, 0.006, 0.166, 0.110, W(Chest=1))], "armor", n=14, cap0=False, cap1=False, shape=chest_shape)
        P.ellipsoid((0, 1.17, 0.118), (0.040, 0.040, 0.010), "trim", W(Chest=1), seg=10, rings=6)
        for s, sx in (("L", -1), ("R", 1)):
            P.ellipsoid((sx * 0.172, 1.29, 0), (0.074, 0.048, 0.072), "armor", W(**{"UpperArm" + s: 0.75, "Shoulder" + s: 0.25}), seg=10, rings=6)
            P.torus((sx * 0.172, 1.268, 0), 0.066, 0.007, "trim", W(**{"UpperArm" + s: 1}), seg=12, sseg=4)


def build_sleeves(P, wide):
    for s, sx in (("L", -1), ("R", 1)):
        x0, x1, x2 = sx * SH_X, sx * (SH_X + 0.006), sx * (SH_X + 0.010)
        U, F, H = "UpperArm" + s, "Forearm" + s, "Hand" + s
        P.loft([(x0, 1.288, 0.0, 0.046, 0.046, W(**{U: 0.6, "Shoulder" + s: 0.4})),
                (x0, 1.230, 0.0, 0.050, 0.052, W(**{U: 1})),
                (x1, 1.120, 0.0, 0.046, 0.048, W(**{U: 1})),
                (x1, EL_Y, 0.002, 0.046, 0.048, W(**{U: 0.5, F: 0.5}))], "robe", n=10, cap0=False, cap1=False)
        if wide:
            P.loft([(x1, EL_Y, 0.002, 0.048, 0.050, W(**{U: 0.5, F: 0.5})),
                    (x2, 0.950, 0.006, 0.058, 0.064, W(**{F: 1})),
                    (x2, 0.870, 0.008, 0.074, 0.086, W(**{F: 1})),
                    (x2, 0.820, 0.010, 0.082, 0.094, W(**{F: 0.85, H: 0.15}))], "robe", n=12, cap0=False, cap1=False)
            P.loft([(x2, 0.832, 0.010, 0.084, 0.096, W(**{F: 0.9, H: 0.1})),
                    (x2, 0.808, 0.010, 0.086, 0.098, W(**{F: 0.8, H: 0.2}))], "robe2", n=12, cap0=False, cap1=False)
        else:
            P.loft([(x1, EL_Y, 0.002, 0.046, 0.048, W(**{U: 0.5, F: 0.5})),
                    (x2, 0.930, 0.008, 0.040, 0.042, W(**{F: 1})),
                    (x2, 0.850, 0.010, 0.036, 0.038, W(**{F: 0.9, H: 0.1}))], "robe", n=10, cap0=False, cap1=False)
            P.loft([(x2, 0.870, 0.010, 0.040, 0.042, W(**{F: 1})),
                    (x2, 0.830, 0.012, 0.039, 0.041, W(**{F: 0.8, H: 0.2}))], "robe2", n=10, cap0=False, cap1=False)


def build_skirt(P, long):
    wfn = skirt_wfn_factory(True)
    if long:
        rings = [(0, 1.000, 0.0, 0.126, 0.094, W(Hips=1.0)),
                 (0, 0.870, 0.0, 0.158, 0.124, W(Hips=0.85, ThighR=0.15)),
                 (0, 0.640, 0.004, 0.184, 0.150, W(Hips=0.45, ThighR=0.55)),
                 (0, 0.400, 0.008, 0.204, 0.166, W(Hips=0.28, ThighR=0.72)),
                 (0, 0.190, 0.010, 0.216, 0.176, W(Hips=0.22, ThighR=0.78))]
        hem = [(0, 0.205, 0.010, 0.219, 0.179, W(Hips=0.22, ThighR=0.78)),
               (0, 0.165, 0.010, 0.222, 0.182, W(Hips=0.22, ThighR=0.78))]
    else:
        rings = [(0, 1.000, 0.0, 0.126, 0.094, W(Hips=1.0)),
                 (0, 0.860, 0.0, 0.156, 0.122, W(Hips=0.85, ThighR=0.15)),
                 (0, 0.680, 0.004, 0.178, 0.144, W(Hips=0.45, ThighR=0.55)),
                 (0, 0.540, 0.006, 0.188, 0.152, W(Hips=0.35, ThighR=0.65))]
        hem = [(0, 0.555, 0.006, 0.191, 0.155, W(Hips=0.35, ThighR=0.65)),
               (0, 0.525, 0.006, 0.193, 0.157, W(Hips=0.35, ThighR=0.65))]
    P.loft(rings, "robe", n=16, cap0=False, cap1=False, wfn=wfn, phase=math.pi / 16)
    P.loft(hem, "robe2", n=16, cap0=False, cap1=False, wfn=wfn, phase=math.pi / 16)
    # 前襟中缝金线
    P.box((0.0, 0.78 if long else 0.80, 0.150 if long else 0.135), (0.012, 0.36 if long else 0.26, 0.006), "robe2", W(Hips=0.6, ThighR=0.2, ThighL=0.2), rot=(-0.10, 0, 0))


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


# ---------------------------------------------------------------- 裤槽 legs：束脚长裤
def build_legs(name="P_legs_l_cloth"):
    P = Part(name)
    for s, sx in (("L", -1), ("R", 1)):
        T, S, Fo = "Thigh" + s, "Shin" + s, "Foot" + s
        x = sx * LEG_X
        P.loft([(x * 0.85, 0.900, 0.0, 0.082, 0.080, W(Hips=0.8, **{T: 0.2})),
                (x, 0.820, 0.0, 0.074, 0.074, W(Hips=0.3, **{T: 0.7})),
                (x, 0.680, 0.002, 0.066, 0.068, W(**{T: 1})),
                (x, KNEE_Y, 0.006, 0.052, 0.054, W(**{T: 0.5, S: 0.5})),
                (x, 0.330, 0.002, 0.050, 0.052, W(**{S: 1})),
                (x, 0.170, -0.008, 0.040, 0.042, W(**{S: 1}))], "pants", n=10, cap0=False, cap1=True)
    # 大腿上段与裆部单独材质 pants_hi：穿长袍时运行时隐藏，彻底杜绝迈腿时裤腿顶穿袍面
    for f in P.bm.faces:
        if f.material_index == MI["pants"] and f.calc_center_median().y > 0.50:
            f.material_index = MI["pants_hi"]
    P.ellipsoid((0, 0.86, 0.0), (0.100, 0.060, 0.075), "pants_hi", W(Hips=1), seg=10, rings=5)
    return P


# ---------------------------------------------------------------- 鞋槽 feet：青云布靴
def build_feet(name="P_feet_f_cloth"):
    P = Part(name)
    for s, sx in (("L", -1), ("R", 1)):
        S, Fo, To = "Shin" + s, "Foot" + s, "Toe" + s
        x = sx * (LEG_X + 0.006)
        P.loft([(x, 0.215, -0.010, 0.046, 0.048, W(**{S: 1})),
                (x, 0.120, -0.012, 0.044, 0.046, W(**{S: 0.7, Fo: 0.3})),
                (x, 0.070, -0.010, 0.046, 0.050, W(**{Fo: 1}))], "boots", n=10, cap0=False, cap1=False)
        P.loft([(x, 0.218, -0.010, 0.050, 0.052, W(**{S: 1})),
                (x, 0.196, -0.010, 0.050, 0.052, W(**{S: 1}))], "trim", n=10, cap0=False, cap1=False)
        P.loft([(x, 0.050, -0.050, 0.040, 0.042, W(**{Fo: 1})),
                (x, 0.048, 0.010, 0.046, 0.042, W(**{Fo: 1})),
                (x, 0.040, 0.085, 0.044, 0.036, W(**{Fo: 0.5, To: 0.5})),
                (x, 0.030, 0.150, 0.034, 0.026, W(**{To: 1}))], "boots", n=10, axis="z", cap0=True, cap1=True,
               phase=math.pi / 10)
        P.box((x, 0.008, 0.045), (0.088, 0.016, 0.22), "sole", W(**{Fo: 0.6, To: 0.4}))
    return P


# ---------------------------------------------------------------- 组装导出
parts = [build_body(), build_hair_bun(), build_head_cloth(),
         build_a("P_a_long_wide", True, True), build_a("P_a_mid_narrow", False, False),
         build_a("P_a_long_armor", True, False, armor=True), build_a("P_a_mid_armor", False, False, armor=True),
         build_cape(), build_legs(), build_feet()]
objs_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rig3d_armor_parts.py")
exec(compile(open(objs_src, encoding="utf-8").read(), objs_src, "exec"), globals())
parts += [fn() for fn in ARMOR_PARTS]
npc_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rig3d_npc_parts.py")
exec(compile(open(npc_src, encoding="utf-8").read(), npc_src, "exec"), globals())
parts += [fn() for fn in NPC_PARTS]
objs = [p.finalize(arm_obj) for p in parts]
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
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_object_outline = True
    scene.render.resolution_x, scene.render.resolution_y = 420, 520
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
              export_animations=True, export_skins=True, export_morph=False, export_texcoords=False,
              export_normals=True, export_tangents=False, export_materials="EXPORT", export_cameras=False,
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
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "idle_front.png"), base, yaw=0.3)
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "idle_back.png"), base, yaw=0.3 + math.pi)
    preview("Walk", 15, os.path.join(PREVIEW_DIR, "walk15.png"), base, yaw=1.2)
    preview("Run", 10, os.path.join(PREVIEW_DIR, "run10.png"), base, yaw=1.4)
    preview("Meditate", 0, os.path.join(PREVIEW_DIR, "meditate.png"), base, yaw=0.5)
    preview("Idle", 0, os.path.join(PREVIEW_DIR, "armor_mid.png"),
            ["P_body_base", "P_hair_bun", "P_a_mid_armor", "P_legs_l_cloth", "P_feet_f_cloth", "P_cape_default"], yaw=0.6)

# ---------------------------------------------------------------- 四足妖兽母骨架（独立 GLB）
beast_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rig3d_beast_parts.py")
exec(compile(open(beast_src, encoding="utf-8").read(), beast_src, "exec"), globals())
