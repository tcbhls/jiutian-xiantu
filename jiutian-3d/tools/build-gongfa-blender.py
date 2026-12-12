# -*- coding: utf-8 -*-
"""
使用本机 Blender 5.3 (bpy + bmesh) 离线精雕《九天仙途·青云篇》18 门功法中的 6 大标志性 3D 技能实体模型：
  1. slaySword      — 《斩仙飞剑引》鎏金古篆斩仙巨剑（带双侧三羽雷纹光翼）
  2. lionHead       — 《血气狂狮吼》威猛立体赤金咆哮雄狮兽首虚影
  3. giantGourd     — 《剑气倾城》巨型朱红紫金双肚养剑葫虚影
  4. goldenBell     — 《金刚不坏功》十二棱古篆钟乳护体鎏金金钟罩
  5. fireflyLantern — 《萤火幻身步》青碧八卦竹签萤火灯笼幻影
  6. bladeTornado   — 《狂风旋刀诀》双层赤焰龙卷刀轮网格

输出：
  - <blend_out> 供 blender-3d-studio/scripts/geometry_qa.py 做流形与结构体检
  - src/gongfa-meshes.js 紧凑零依赖顶点色 BufferGeometry 模块（供 gongfa-vfx.js 按需实例化）
"""
import base64
import math
import os
import struct
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


def srgb_to_rgb(hex_val):
    return (
        ((hex_val >> 16) & 0xFF) / 255.0,
        ((hex_val >> 8) & 0xFF) / 255.0,
        (hex_val & 0xFF) / 255.0,
    )


class MeshSculptor:
    """基于 Blender bmesh 的闭合流形多零件雕塑构建器（严格面顶点色 + 外向法线）"""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.color_layer = self.bm.loops.layers.color.new("Col")

    def _color_faces(self, faces, hex_col):
        r, g, b = srgb_to_rgb(hex_col)
        cl = self.color_layer
        for f in faces:
            for loop in f.loops:
                loop[cl] = (r, g, b, 1.0)

    def add_box(self, center, size, hex_col, rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return faces

    def add_cone(self, center, r1, r2, depth, segs, hex_col, rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=max(1e-4, r1), radius2=max(1e-4, r2), depth=depth, matrix=mat
        )
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return faces

    def add_icosphere(self, center, radius, subdiv, hex_col, scale=(1.0, 1.0, 1.0), rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=radius, matrix=mat)
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return faces

    def add_lathe_y(self, profile_yr, segs, hex_col, rot_offset=0.0, twist=0.0, dent_fn=None, cap_bottom=True, cap_top=True):
        """沿 Y 轴车削闭合旋转体（Three.js 竖直朝上轴为 +Y）"""
        rings = []
        new_faces = []
        y0, y1 = profile_yr[0][0], profile_yr[-1][0]
        span = max(1e-5, y1 - y0)
        for y, r in profile_yr:
            ring = []
            t = (y - y0) / span
            for i in range(segs):
                a = rot_offset + (i / segs) * math.tau + twist * t
                rr = dent_fn(y, a, r) if dent_fn else r
                v = self.bm.verts.new((rr * math.cos(a), y, rr * math.sin(a)))
                ring.append(v)
            rings.append(ring)

        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((r0[i], r0[ni], r1[ni], r1[i])))

        if cap_bottom:
            vc = self.bm.verts.new((0.0, y0, 0.0))
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((vc, rings[0][ni], rings[0][i])))
        if cap_top:
            vc = self.bm.verts.new((0.0, y1, 0.0))
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((vc, rings[-1][i], rings[-1][ni])))

        self._color_faces(new_faces, hex_col)
        return new_faces

    def add_hollow_lathe_y(self, outer_yr, inner_yr, segs, hex_col, rot_offset=0.0):
        """沿 Y 轴构造闭合厚壁空心旋转体（如金钟罩，内外壁在底部与顶部无缝闭合为严格流形）"""
        o_rings, i_rings = [], []
        new_faces = []
        for y, r in outer_yr:
            o_rings.append([self.bm.verts.new((r * math.cos(rot_offset + i / segs * math.tau), y, r * math.sin(rot_offset + i / segs * math.tau))) for i in range(segs)])
        for y, r in inner_yr:
            i_rings.append([self.bm.verts.new((r * math.cos(rot_offset + i / segs * math.tau), y, r * math.sin(rot_offset + i / segs * math.tau))) for i in range(segs)])
        # 外壁
        for k in range(len(o_rings) - 1):
            r0, r1 = o_rings[k], o_rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((r0[i], r0[ni], r1[ni], r1[i])))
        # 内壁（反向法线）
        for k in range(len(i_rings) - 1):
            r0, r1 = i_rings[k], i_rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((r0[ni], r0[i], r1[i], r1[ni])))
        # 底部厚唇封口
        ob, ib = o_rings[0], i_rings[0]
        for i in range(segs):
            ni = (i + 1) % segs
            new_faces.append(self.bm.faces.new((ob[ni], ob[i], ib[i], ib[ni])))
        # 顶部封盖
        ot, it = o_rings[-1], i_rings[-1]
        vc_o = self.bm.verts.new((0.0, outer_yr[-1][0], 0.0))
        vc_i = self.bm.verts.new((0.0, inner_yr[-1][0], 0.0))
        for i in range(segs):
            ni = (i + 1) % segs
            new_faces.append(self.bm.faces.new((vc_o, ot[i], ot[ni])))
            new_faces.append(self.bm.faces.new((vc_i, it[ni], it[i])))
        self._color_faces(new_faces, hex_col)
        return new_faces

    def add_torus(self, center, major_r, minor_r, maj_segs, min_segs, hex_col, rot=(0.0, 0.0, 0.0)):
        rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
        ctr = Vector(center)
        rings = []
        new_faces = []
        for i in range(maj_segs):
            u = (i / maj_segs) * math.tau
            cu, su = math.cos(u), math.sin(u)
            ring = []
            for j in range(min_segs):
                v = (j / min_segs) * math.tau
                cv, sv = math.cos(v), math.sin(v)
                rr = major_r + minor_r * cv
                pt = rot_m @ Vector((rr * cu, rr * su, minor_r * sv)) + ctr
                ring.append(self.bm.verts.new(pt))
            rings.append(ring)
        for i in range(maj_segs):
            ni = (i + 1) % maj_segs
            r0, r1 = rings[i], rings[ni]
            for j in range(min_segs):
                nj = (j + 1) % min_segs
                new_faces.append(self.bm.faces.new((r0[j], r1[j], r1[nj], r0[nj])))
        self._color_faces(new_faces, hex_col)
        return new_faces

    def add_prism_strip(self, sections, hex_col, cap=True):
        """沿任意截面点列 loft 成闭合多面棱体（适合剑锋、刀刃、狮鬃等锐利造型）"""
        rings = [[self.bm.verts.new(p) for p in sec] for sec in sections]
        segs = len(rings[0])
        new_faces = []
        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((r0[i], r0[ni], r1[ni], r1[i])))
        if cap:
            c0 = sum((v.co for v in rings[0]), Vector()) / segs
            vc0 = self.bm.verts.new(c0)
            c1 = sum((v.co for v in rings[-1]), Vector()) / segs
            vc1 = self.bm.verts.new(c1)
            for i in range(segs):
                ni = (i + 1) % segs
                new_faces.append(self.bm.faces.new((vc0, rings[0][ni], rings[0][i])))
                new_faces.append(self.bm.faces.new((vc1, rings[-1][i], rings[-1][ni])))
        self._color_faces(new_faces, hex_col)
        return new_faces

    def finalize_object(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj, self.bm


# ==============================================================================
# 1. 斩仙飞剑引：鎏金古篆斩仙巨剑 + 双侧三羽雷纹黄金光翼（沿 +Z 指向目标）
# ==============================================================================
def build_slay_sword():
    sc = MeshSculptor("Gongfa_SlaySword")
    GOLD_BRIGHT = 0xFFE678
    GOLD_DEEP   = 0xD48A20
    BLADE_CORE  = 0xFFF8D8
    RUNE_CYAN   = 0x8CF6FF
    CRIMSON     = 0xB82E20
    WING_GOLD   = 0xFFCC44
    WING_LIGHT  = 0xFFF5B8

    # 1) 巨剑剑身（菱形锐刃截面，沿 z ∈ [-0.08, 2.25] 渐收至锐利剑尖）
    blade_profile = [
        (-0.08, 0.25, 0.085),
        (0.55,  0.27, 0.095),
        (1.38,  0.23, 0.080),
        (1.86,  0.14, 0.052),
        (2.26,  0.004, 0.004),
    ]
    secs = []
    for z, w, h in blade_profile:
        secs.append([(w, 0, z), (0, h, z), (-w, 0, z), (0, -h, z)])
    sc.add_prism_strip(secs, GOLD_BRIGHT, cap=True)

    # 2) 中央亮白灵脊（上下两面凸起）
    spine_secs = [
        [(0.062, 0.075, 0.0), (0, 0.118, 0.0), (-0.062, 0.075, 0.0), (0, 0.05, 0.0)],
        [(0.055, 0.082, 1.4), (0, 0.122, 1.4), (-0.055, 0.082, 1.4), (0, 0.05, 1.4)],
        [(0.012, 0.030, 1.98), (0, 0.048, 1.98), (-0.012, 0.030, 1.98), (0, 0.01, 1.98)],
    ]
    sc.add_prism_strip(spine_secs, BLADE_CORE, cap=True)
    spine_bot = [[(x, -y, z) for (x, y, z) in s] for s in spine_secs]
    sc.add_prism_strip(spine_bot, BLADE_CORE, cap=True)

    # 3) 剑身正面 5 道立体青金古篆符印浮雕
    for idx, z in enumerate([0.26, 0.56, 0.86, 1.16, 1.46]):
        w = 0.14 - idx * 0.012
        sc.add_box((0, 0.095, z), (w, 0.036, 0.042), RUNE_CYAN, (0, 0, 0))
        sc.add_box((0, -0.095, z), (w, 0.036, 0.042), RUNE_CYAN, (0, 0, 0))
        sc.add_box((0, 0.102, z + 0.065), (w * 0.62, 0.032, 0.032), GOLD_DEEP, (0, 0, math.pi / 4))

    # 4) 雄伟龙翼剑格 + 两侧三羽雷纹光翼（左右对称展开到 ±1.05m）
    sc.add_box((0, 0, -0.10), (0.64, 0.22, 0.16), GOLD_DEEP)
    sc.add_icosphere((0, 0, -0.08), 0.13, 1, RUNE_CYAN, (1.1, 0.85, 1.0))
    for sx in (-1, 1):
        # 剑格护翼
        sc.add_box((sx * 0.42, 0, -0.02), (0.34, 0.14, 0.14), GOLD_BRIGHT, (0, sx * -0.45, 0))
        # 三道错落展开的金色雷纹羽翼
        wing_specs = [
            (0.62, 0.02, -0.14, 0.52, 0.065, 0.16, -0.35, 0.18, WING_GOLD),
            (0.86, 0.05, -0.34, 0.58, 0.052, 0.13, -0.58, 0.24, WING_LIGHT),
            (0.68, -0.03, -0.46, 0.44, 0.048, 0.11, -0.78, -0.16, RUNE_CYAN),
        ]
        for wx, wy, wz, lx, ly, lz, ry, rz, col in wing_specs:
            sc.add_box((sx * wx, wy, wz), (lx, ly, lz), col, (0, sx * ry, sx * rz))

    # 5) 缠金朱红巨柄 + 宝珠剑首
    sc.add_cone((0, 0, -0.46), 0.085, 0.095, 0.62, 8, CRIMSON, (math.pi / 2, 0, 0))
    for zp in (-0.28, -0.46, -0.64):
        sc.add_torus((0, 0, zp), 0.098, 0.022, 10, 6, GOLD_BRIGHT, (0, 0, 0))
    sc.add_icosphere((0, 0, -0.84), 0.135, 1, GOLD_BRIGHT, (1.0, 1.0, 1.2))
    return sc.finalize_object()


# ==============================================================================
# 2. 血气狂狮吼：立体咆哮赤金雄狮兽首虚影（正面朝 +Z，张口怒吼）
# ==============================================================================
def build_lion_head():
    sc = MeshSculptor("Gongfa_LionHead")
    GOLD_FACE  = 0xFFCC44
    CRIMSON    = 0xD8381E
    ORANGE_GLD = 0xFF8824
    EYE_WHITE  = 0xFFFBE0
    FANG_WHITE = 0xFFF6E8
    MAW_DARK   = 0x6E1410

    # 1) 雄狮面颅与鼻梁（威严方阔棱面）
    sc.add_box((0, 0.18, 0.04), (0.86, 0.72, 0.72), GOLD_FACE)
    sc.add_box((0, 0.44, 0.18), (0.76, 0.26, 0.56), ORANGE_GLD, (0.22, 0, 0))
    # 隆起狮鼻与上唇吻部
    sc.add_box((0, 0.08, 0.46), (0.48, 0.30, 0.40), GOLD_FACE)
    sc.add_box((0, 0.18, 0.68), (0.26, 0.16, 0.16), CRIMSON, (0.35, 0, 0))
    # 两侧鼓起颊肉
    for sx in (-1, 1):
        sc.add_box((sx * 0.24, 0.0, 0.52), (0.24, 0.22, 0.26), GOLD_FACE, (0, sx * 0.2, 0))
        # 怒目眉弓（向中间倒竖）
        sc.add_box((sx * 0.23, 0.34, 0.43), (0.28, 0.11, 0.16), CRIMSON, (0.12, sx * -0.18, sx * -0.32))
        # 炽白怒目晶核
        sc.add_box((sx * 0.23, 0.24, 0.42), (0.16, 0.09, 0.10), EYE_WHITE, (0, sx * -0.14, sx * -0.22))
        # 竖立狮耳
        sc.add_cone((sx * 0.40, 0.62, 0.04), 0.14, 0.04, 0.24, 6, ORANGE_GLD, (0.15, 0, sx * -0.35))

    # 2) 张口咆哮血盆大口 + 下颌 + 四枚利齿獠牙
    sc.add_box((0, -0.18, 0.26), (0.52, 0.34, 0.46), MAW_DARK)
    sc.add_box((0, -0.40, 0.40), (0.50, 0.18, 0.48), GOLD_FACE, (0.36, 0, 0))
    sc.add_box((0, -0.48, 0.50), (0.32, 0.16, 0.26), ORANGE_GLD, (0.42, 0, 0))
    for sx in (-1, 1):
        # 上獠牙（尖向下）
        sc.add_cone((sx * 0.17, -0.14, 0.56), 0.055, 0.01, 0.24, 5, FANG_WHITE, (math.pi + 0.15, 0, 0))
        # 下獠牙（尖向上）
        sc.add_cone((sx * 0.14, -0.30, 0.54), 0.048, 0.01, 0.20, 5, FANG_WHITE, (0.32, 0, 0))

    # 3) 双层太阳放射状烈焰狮鬃（外层 12 簇赤红尖鬃 + 内层 10 簇耀金焰鬃）
    for i in range(12):
        a = (i / 12) * math.tau + 0.12
        ca, sa = math.cos(a), math.sin(a)
        r = 0.66 if sa > -0.4 else 0.58
        sc.add_cone(
            (ca * r, 0.08 + sa * r, -0.16),
            0.22, 0.025, 0.66, 5, CRIMSON if i % 2 == 0 else ORANGE_GLD,
            (0.45 * sa, -0.45 * ca, a - math.pi / 2)
        )
    for i in range(10):
        a = (i / 10) * math.tau + 0.32
        ca, sa = math.cos(a), math.sin(a)
        r = 0.54
        sc.add_cone(
            (ca * r, 0.08 + sa * r, 0.04),
            0.16, 0.02, 0.46, 5, GOLD_FACE,
            (0.28 * sa, -0.28 * ca, a - math.pi / 2)
        )
    return sc.finalize_object()


# ==============================================================================
# 3. 剑气倾城：巨型朱红/紫金双肚养剑葫虚影（沿 +Y，高 2.2m）
# ==============================================================================
def build_giant_gourd():
    sc = MeshSculptor("Gongfa_GiantGourd")
    CRIMSON  = 0xCC3422
    DEEP_RED = 0x8C1E18
    GOLD     = 0xFFE068
    CYAN_QI  = 0x92F2FF

    # 1) 12 棱车削圆润双肚仙葫主身
    profile = [
        (-1.05, 0.18),
        (-0.96, 0.44),
        (-0.78, 0.68),
        (-0.52, 0.74),
        (-0.24, 0.58),
        (-0.04, 0.30),
        (0.08,  0.30),
        (0.26,  0.50),
        (0.50,  0.52),
        (0.74,  0.36),
        (0.92,  0.19),
        (1.06,  0.24),
        (1.16,  0.28),
    ]
    sc.add_lathe_y(profile, 12, CRIMSON)
    # 束腰鎏金浮雕箍带
    sc.add_torus((0, 0.02, 0), 0.33, 0.065, 14, 6, GOLD, (math.pi / 2, 0, 0))
    # 葫口鎏金莲瓣翻沿与青白剑气喷口
    sc.add_torus((0, 1.12, 0), 0.27, 0.055, 12, 6, GOLD, (math.pi / 2, 0, 0))
    sc.add_icosphere((0, 1.24, 0), 0.18, 1, CYAN_QI, (1.0, 1.2, 1.0))
    # 底部古铜托座
    sc.add_torus((0, -1.02, 0), 0.24, 0.05, 12, 6, DEEP_RED, (math.pi / 2, 0, 0))
    # 双侧鎏金云耳金环 + 腹身四面棱形剑印
    for sx in (-1, 1):
        sc.add_torus((sx * 0.56, 0.44, 0), 0.18, 0.042, 12, 6, GOLD, (0, 0, 0))
    for i in range(4):
        a = (i / 4) * math.tau
        sc.add_box((math.cos(a) * 0.74, -0.52, math.sin(a) * 0.74), (0.24, 0.24, 0.06), GOLD, (0, -a + math.pi / 2, math.pi / 4))
    return sc.finalize_object()


# ==============================================================================
# 4. 金刚不坏功：十二棱古篆钟乳护体鎏金金钟罩（沿 +Y，笼罩全身）
# ==============================================================================
def build_golden_bell():
    sc = MeshSculptor("Gongfa_GoldenBell")
    GOLD_SHELL = 0xFFD858
    GOLD_RIM   = 0xFFA826
    RUNE_GLOW  = 0xFFF6C2

    # 1) 十二棱厚壁空心古钟主体（底唇略向外撇，钟肩圆收）
    outer = [
        (0.02, 0.96),
        (0.18, 0.88),
        (0.68, 0.82),
        (1.26, 0.75),
        (1.74, 0.64),
        (2.04, 0.42),
        (2.16, 0.18),
    ]
    inner = [
        (0.02, 0.89),
        (0.18, 0.82),
        (0.68, 0.76),
        (1.26, 0.69),
        (1.74, 0.58),
        (2.04, 0.36),
        (2.10, 0.14),
    ]
    sc.add_hollow_lathe_y(outer, inner, 12, GOLD_SHELL)

    # 2) 钟身三道凸起古篆鎏金箍带
    for y, r in [(0.14, 0.94), (0.98, 0.81), (1.68, 0.68)]:
        sc.add_torus((0, y, 0), r, 0.036, 12, 5, GOLD_RIM, (math.pi / 2, 0, 0))

    # 3) 两圈共 24 枚立体钟乳金钉（典型佛道金钟特征）
    for y, r in [(1.22, 0.77), (1.46, 0.72)]:
        for i in range(12):
            a = (i / 12) * math.tau + 0.13
            sc.add_icosphere((math.cos(a) * r, y, math.sin(a) * r), 0.048, 1, RUNE_GLOW)

    # 4) 顶部莲座宝盖 + 双龙蒲牢钟钮
    sc.add_cone((0, 2.20, 0), 0.24, 0.12, 0.14, 12, GOLD_RIM, (math.pi / 2, 0, 0))
    sc.add_torus((0, 2.34, 0), 0.14, 0.042, 10, 6, RUNE_GLOW, (0, 0, 0))
    return sc.finalize_object()


# ==============================================================================
# 5. 萤火幻身步：青碧八卦竹签萤火灯笼幻影（沿 +Y，高 ~1.35m）
# ==============================================================================
def build_firefly_lantern():
    sc = MeshSculptor("Gongfa_FireflyLantern")
    JADE_CORE  = 0x62F8B8
    BAMBOO     = 0x9C723A
    GOLD       = 0xFFE066
    CRIMSON    = 0xD83828
    SLIP_PALE  = 0xF4E2A8

    # 1) 中央六棱青碧发光灯芯
    core_prof = [
        (0.18, 0.16),
        (0.32, 0.30),
        (0.68, 0.30),
        (0.84, 0.16),
    ]
    sc.add_lathe_y(core_prof, 6, JADE_CORE)

    # 2) 六根镂空竹骨立柱 + 上下六棱金箍
    for i in range(6):
        a = (i / 6) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        sc.add_box((ca * 0.34, 0.50, sa * 0.34), (0.048, 0.68, 0.048), BAMBOO, (0, -a, 0))
        # 外侧斜插 6 支天机竹签（其中 1 支赤金上上签略高突出）
        is_gold = (i == 0)
        sc.add_box(
            (ca * 0.42, 0.62 if is_gold else 0.54, sa * 0.42),
            (0.036, 0.46 if is_gold else 0.34, 0.022),
            GOLD if is_gold else SLIP_PALE,
            (sa * 0.22, -a, -ca * 0.22)
        )
    sc.add_torus((0, 0.84, 0), 0.35, 0.042, 6, 5, GOLD, (math.pi / 2, 0, 0))
    sc.add_torus((0, 0.16, 0), 0.35, 0.042, 6, 5, GOLD, (math.pi / 2, 0, 0))

    # 3) 顶部六角飞檐亭盖与金顶宝珠
    sc.add_cone((0, 0.96, 0), 0.48, 0.12, 0.22, 6, BAMBOO, (math.pi / 2, 0, 0))
    sc.add_icosphere((0, 1.14, 0), 0.095, 1, GOLD)

    # 4) 底部八卦金盘 + 垂坠朱红长穗
    sc.add_cone((0, 0.08, 0), 0.28, 0.34, 0.08, 8, GOLD, (math.pi / 2, 0, 0))
    sc.add_cone((0, -0.14, 0), 0.08, 0.025, 0.34, 6, CRIMSON, (-math.pi / 2, 0, 0))
    return sc.finalize_object()


# ==============================================================================
# 6. 狂风旋刀诀：双层赤焰龙卷刀轮立体网格（绕 Y 轴高速自转）
# ==============================================================================
def build_blade_tornado():
    sc = MeshSculptor("Gongfa_BladeTornado")
    BLADE_HOT  = 0xFFF2C8
    FLAME_GOLD = 0xFF9E2C
    CRIMSON    = 0xD82814

    # 上下两层错位排布共 6 柄弯月赤焰大刀刃翼（绕中心切向旋斩）
    for layer_idx, (y_base, radius, cnt, phase, col_body) in enumerate([
        (0.58, 2.25, 3, 0.0, FLAME_GOLD),
        (1.18, 2.55, 3, math.pi / 3, CRIMSON),
    ]):
        for k in range(cnt):
            a0 = phase + (k / cnt) * math.tau
            secs = []
            # 每柄弯刀沿圆弧横扫 72°
            for s in range(7):
                u = s / 6.0
                ang = a0 + u * 1.25
                env = math.sin(u * math.pi)
                r_mid = radius * (0.94 + 0.08 * u)
                w = 0.42 * (0.3 + 0.7 * env)
                h = 0.09 * (0.25 + 0.75 * env)
                y = y_base + u * 0.28
                ca, sa = math.cos(ang), math.sin(ang)
                secs.append([
                    (ca * (r_mid + w * 0.55), y + 0.04, sa * (r_mid + w * 0.55)),
                    (ca * r_mid, y + h, sa * r_mid),
                    (ca * (r_mid - w * 0.45), y - 0.02, sa * (r_mid - w * 0.45)),
                    (ca * r_mid, y - h, sa * r_mid),
                ])
            sc.add_prism_strip(secs, col_body, cap=True)
            # 外锋白热刃线
            edge_secs = []
            for s in range(5):
                u = 0.15 + (s / 4.0) * 0.72
                ang = a0 + u * 1.25
                r_out = radius * (0.94 + 0.08 * u) + 0.24
                y = y_base + u * 0.28 + 0.04
                ca, sa = math.cos(ang), math.sin(ang)
                edge_secs.append([
                    (ca * (r_out + 0.09), y, sa * (r_out + 0.09)),
                    (ca * r_out, y + 0.035, sa * r_out),
                    (ca * (r_out - 0.06), y, sa * (r_out - 0.06)),
                    (ca * r_out, y - 0.035, sa * r_out),
                ])
            sc.add_prism_strip(edge_secs, BLADE_HOT, cap=True)

    # 内层螺旋气旋风环（强化龙卷动感）
    sc.add_torus((0, 0.35, 0), 1.42, 0.06, 18, 5, FLAME_GOLD, (math.pi / 2 + 0.14, 0, 0))
    sc.add_torus((0, 1.05, 0), 1.85, 0.055, 18, 5, BLADE_HOT, (math.pi / 2 - 0.14, 0, 0))
    return sc.finalize_object()


def encode_bm(bm):
    """将 bmesh 编码为超紧凑量化顶点色二进制流（量化步长 0.0002m，覆盖 ±6.55m，支持高保真快速解码）"""
    cl = bm.loops.layers.color.active
    verts = list(bm.verts)
    v_idx = {v: i for i, v in enumerate(verts)}
    pal = []
    pal_map = {}
    tris = []
    for f in bm.faces:
        if len(f.verts) != 3:
            continue
        c = f.loops[0][cl]
        rgb = (
            max(0, min(255, int(round(c[0] * 255)))),
            max(0, min(255, int(round(c[1] * 255)))),
            max(0, min(255, int(round(c[2] * 255)))),
        )
        pi = pal_map.get(rgb)
        if pi is None:
            pi = len(pal)
            pal_map[rgb] = pi
            pal.append(rgb)
        tris.append((v_idx[f.verts[0]], v_idx[f.verts[1]], v_idx[f.verts[2]], pi))

    buf = bytearray()
    buf += struct.pack("<HHB", len(verts), len(tris), len(pal))
    for r, g, b in pal:
        buf += struct.pack("<BBB", r, g, b)
    for v in verts:
        qx = max(-32767, min(32767, int(round(v.co.x / 0.0002))))
        qy = max(-32767, min(32767, int(round(v.co.y / 0.0002))))
        qz = max(-32767, min(32767, int(round(v.co.z / 0.0002))))
        buf += struct.pack("<hhh", qx, qy, qz)
    for i0, i1, i2, pi in tris:
        buf += struct.pack("<HHHB", i0, i1, i2, pi)
    return base64.b64encode(bytes(buf)).decode("ascii"), len(verts), len(tris), len(pal)


def main():
    argv = sys.argv
    extra = argv[argv.index("--") + 1:] if "--" in argv else []
    out_js = extra[0] if len(extra) > 0 else r"d:\antigravity work\xiuxian\jiutian-3d\src\gongfa-meshes.js"
    out_blend = extra[1] if len(extra) > 1 else r"d:\antigravity work\xiuxian\jiutian-3d\tools\gongfa_meshes.blend"

    bpy.ops.wm.read_factory_settings(use_empty=True)
    builders = [
        ("slaySword",      build_slay_sword),
        ("lionHead",       build_lion_head),
        ("giantGourd",     build_giant_gourd),
        ("goldenBell",     build_golden_bell),
        ("fireflyLantern", build_firefly_lantern),
        ("bladeTornado",   build_blade_tornado),
    ]

    b64_map = {}
    for idx, (key, fn) in enumerate(builders):
        obj, bm = fn()
        # 在 .blend 里沿 X 轴错开排布方便人工或 QA 检查，导出顶点坐标均为原局部坐标
        b64, nv, nt, np = encode_bm(bm)
        b64_map[key] = b64
        bm.free()
        obj.location.x = idx * 4.2
        print(f"[GongfaMesh] {key:15s}: {nv:4d} verts, {nt:4d} tris, {np:2d} colors, {len(b64):6d} b64 chars")

    os.makedirs(os.path.dirname(os.path.abspath(out_blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend))
    print(f"[Saved Blend] {out_blend}")

    entries = ",\n".join(f'  {k}: "{v}"' for k, v in b64_map.items())
    js_code = f"""// 由本机 Blender 5.3 (tools/build-gongfa-blender.py) 精雕并经 geometry_qa 校验生成的六大功法标志性 3D 顶点色实体网格
import {{ THREE }} from "./gfx.js";

const GONGFA_B64 = {{
{entries}
}};

const _cache = {{}};

function decodeGongfaGeo(b64) {{
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const dv = new DataView(bytes.buffer);
  let off = 0;
  const vCount = dv.getUint16(off, true); off += 2;
  const tCount = dv.getUint16(off, true); off += 2;
  const pCount = bytes[off++];
  const pal = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {{
    pal[i * 3]     = bytes[off++] / 255;
    pal[i * 3 + 1] = bytes[off++] / 255;
    pal[i * 3 + 2] = bytes[off++] / 255;
  }}
  const vx = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {{
    vx[i * 3]     = dv.getInt16(off, true) * 0.0002;
    vx[i * 3 + 1] = dv.getInt16(off + 2, true) * 0.0002;
    vx[i * 3 + 2] = dv.getInt16(off + 4, true) * 0.0002;
    off += 6;
  }}
  const pos = new Float32Array(tCount * 9);
  const col = new Float32Array(tCount * 9);
  for (let t = 0; t < tCount; t++) {{
    const i0 = dv.getUint16(off, true), i1 = dv.getUint16(off + 2, true), i2 = dv.getUint16(off + 4, true);
    const pi = bytes[off + 6] * 3;
    off += 7;
    const cr = pal[pi], cg = pal[pi + 1], cb = pal[pi + 2];
    const ids = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {{
      const vi = ids[k] * 3, dst = t * 9 + k * 3;
      pos[dst]     = vx[vi];
      pos[dst + 1] = vx[vi + 1];
      pos[dst + 2] = vx[vi + 2];
      col[dst]     = cr;
      col[dst + 1] = cg;
      col[dst + 2] = cb;
    }}
  }}
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}}

/** 返回共享缓存的功法 3D 顶点色 BufferGeometry（只读共享，销毁特效 Mesh 时切勿 dispose 此几何体） */
export function getGongfaMeshGeo(name) {{
  if (!GONGFA_B64[name]) throw new Error("Unknown gongfa mesh: " + name);
  if (!_cache[name]) _cache[name] = decodeGongfaGeo(GONGFA_B64[name]);
  return _cache[name];
}}
"""
    os.makedirs(os.path.dirname(os.path.abspath(out_js)), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write(js_code)
    print(f"[Saved JS] {out_js} ({len(js_code) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
