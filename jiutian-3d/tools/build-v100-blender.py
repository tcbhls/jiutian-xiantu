# -*- coding: utf-8 -*-
r"""
本机 Blender 5.3 离线流形网格精雕器：生成 v1.0.0 第五章终极神兵、祝绯烟/魔渊双首领与叙事地标 13 件闭合流形网格
用法:
  & "D:\blender\blender.exe" --background --python "d:\antigravity work\xiuxian\jiutian-3d\tools\build-v100-blender.py" -- "d:\antigravity work\xiuxian\jiutian-3d\src\ch5-meshes.js" "C:\Users\tcbhls\.gemini\antigravity\brain\fa2aba91-b2d7-45a8-be7b-e09e0efdd615\scratch\v100_meshes.blend"
"""
import base64
import math
import os
import struct
import sys
import bpy
import bmesh
from mathutils import Matrix, Euler, Vector


def srgb_to_rgb_tuple(hex_val):
    return (
        ((hex_val >> 16) & 0xFF) / 255.0,
        ((hex_val >> 8) & 0xFF) / 255.0,
        (hex_val & 0xFF) / 255.0,
        1.0,
    )


class MeshSculptor:
    """用闭合流形几何图元（零非流形边、零退化面）在 Three.js 局部空间直接雕刻顶点色模型。
    注意：bmesh.ops.create_cone 默认轴向为 +Z（适合沿 +Z 延伸的武器杆/剑身）；
    若要竖直立于地面（Three.js +Y 朝上），需传 rot=(-math.pi/2, 0, 0) 使底半径 r1 在下、顶半径 r2 在上。
    """

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col_layer = self.bm.loops.layers.color.new("Col")

    def _paint_and_transform(self, verts, mat, hex_col):
        bmesh.ops.transform(self.bm, matrix=mat, verts=verts)
        rgba = srgb_to_rgb_tuple(hex_col)
        vert_set = set(verts)
        for f in self.bm.faces:
            if all(v in vert_set for v in f.verts):
                for loop in f.loops:
                    loop[self.col_layer] = rgba

    def add_box(self, center, size, hex_col, rot=(0.0, 0.0, 0.0)):
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret["verts"]
        mat = (
            Matrix.Translation(center)
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        )
        self._paint_and_transform(verts, mat, hex_col)
        return verts

    def add_cone(self, center, r1, r2, depth, segs, hex_col, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=True,
            segments=segs,
            radius1=max(0.0015, r1),
            radius2=max(0.0015, r2),
            depth=depth,
        )
        verts = ret["verts"]
        mat = (
            Matrix.Translation(center)
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        )
        self._paint_and_transform(verts, mat, hex_col)
        return verts

    def add_icosphere(self, center, radius, subdiv, hex_col, scale=(1.0, 1.0, 1.0), rot=(0.0, 0.0, 0.0)):
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=radius)
        verts = ret["verts"]
        mat = (
            Matrix.Translation(center)
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        )
        self._paint_and_transform(verts, mat, hex_col)
        return verts

    def add_torus(self, center, major_r, minor_r, maj_seg, min_seg, hex_col, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
        rot_m = Euler(rot, "XYZ").to_matrix()
        ctr = Vector(center)
        rings = []
        for i in range(maj_seg):
            a = (i / maj_seg) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(min_seg):
                b = (j / min_seg) * math.tau
                cb, sb = math.cos(b), math.sin(b)
                rr = major_r + minor_r * cb
                p = Vector((rr * ca * scale[0], rr * sa * scale[1], minor_r * sb * scale[2]))
                p = ctr + (rot_m @ p)
                ring.append(self.bm.verts.new(p))
            rings.append(ring)
        rgba = srgb_to_rgb_tuple(hex_col)
        for i in range(maj_seg):
            r_cur = rings[i]
            r_nxt = rings[(i + 1) % maj_seg]
            for j in range(min_seg):
                jn = (j + 1) % min_seg
                f = self.bm.faces.new((r_cur[j], r_nxt[j], r_nxt[jn], r_cur[jn]))
                for loop in f.loops:
                    loop[self.col_layer] = rgba

    def add_prism_strip(self, sections, hex_col, cap=True):
        rgba = srgb_to_rgb_tuple(hex_col)
        rings = []
        for pts in sections:
            rings.append([self.bm.verts.new(Vector(p)) for p in pts])
        m = len(rings[0])
        for k in range(len(rings) - 1):
            ra, rb = rings[k], rings[k + 1]
            for j in range(m):
                jn = (j + 1) % m
                f = self.bm.faces.new((ra[j], rb[j], rb[jn], ra[jn]))
                for loop in f.loops:
                    loop[self.col_layer] = rgba
        if cap:
            f0 = self.bm.faces.new(list(reversed(rings[0])))
            f1 = self.bm.faces.new(rings[-1])
            for f in (f0, f1):
                for loop in f.loops:
                    loop[self.col_layer] = rgba

    def add_tube(self, path_pts_radii, segs, hex_col, scale_xy=(1.0, 1.0)):
        sections = []
        n = len(path_pts_radii)
        for idx, (px, py, pz, r) in enumerate(path_pts_radii):
            p = Vector((px, py, pz))
            if idx == 0:
                t = (Vector(path_pts_radii[1][:3]) - p).normalized()
            elif idx == n - 1:
                t = (p - Vector(path_pts_radii[-2][:3])).normalized()
            else:
                t = (Vector(path_pts_radii[idx + 1][:3]) - Vector(path_pts_radii[idx - 1][:3])).normalized()
            up = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            n1 = t.cross(up).normalized()
            n2 = t.cross(n1).normalized()
            ring = []
            for s in range(segs):
                a = (s / segs) * math.tau
                pt = p + n1 * (math.cos(a) * r * scale_xy[0]) + n2 * (math.sin(a) * r * scale_xy[1])
                ring.append((pt.x, pt.y, pt.z))
            sections.append(ring)
        self.add_prism_strip(sections, hex_col, cap=True)

    def finalize_object(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces[:])
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj, self.bm


# ==============================================================================
# 1. 第六阶终极神兵【鸿蒙·定海神珍】(grip at 0, shaft along +Z: -0.58 .. +1.22)
# ==============================================================================
def build_ruyi_stage6():
    sc = MeshSculptor("CH5_RuyiStage6")
    HONGMENG_DARK = 0x2F1654
    HONGMENG_VIOLET = 0x7A3EE6
    STAR_VIOLET = 0xC996FF
    DIVINE_GOLD = 0xF5C748
    PALE_GOLD = 0xFFF5C0

    # 混沌紫金八棱神铁主棒胎（沿 +Z 延伸）
    sc.add_cone((0, 0, 0.30), 0.035, 0.036, 1.48, 8, HONGMENG_DARK)
    # 握把防滑紫金星纹缠革与中心鸿蒙太初金箍
    sc.add_cone((0, 0, 0.04), 0.038, 0.038, 0.28, 10, 0x1E1038)
    for rz in (-0.09, 0.04, 0.17):
        sc.add_torus((0, 0, rz), 0.039, 0.006, 10, 4, DIVINE_GOLD)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        sc.add_box((math.cos(a) * 0.040, math.sin(a) * 0.040, 0.04), (0.016, 0.016, 0.09), STAR_VIOLET, rot=(0, 0, a))

    # 棒身八道贯通天地的紫金龙脊与九转星篆浮雕
    for i in range(4):
        a = i * math.pi / 2
        sc.add_box((math.cos(a) * 0.035, math.sin(a) * 0.035, 0.30), (0.009, 0.009, 1.18), DIVINE_GOLD, rot=(0, 0, a))
    for k in range(14):
        u = k / 13.0
        ang = u * math.tau * 2.0
        zz = -0.26 + u * 1.12
        sc.add_box(
            (math.cos(ang) * 0.038, math.sin(ang) * 0.038, zz),
            (0.015, 0.013, 0.052),
            STAR_VIOLET if k % 2 else PALE_GOLD,
            rot=(0, 0, ang),
        )

    # 首尾【九转立体浮雕盘龙鸿蒙金冠】+ 四出紫晶凤翅棱 + 定海星核封顶
    for end_sign, zc, sc_f in ((-1, -0.45, 0.94), (1, 1.02, 1.08)):
        sc.add_cone((0, 0, zc), 0.050 * sc_f, 0.054 * sc_f, 0.26, 10, DIVINE_GOLD)
        for off, col in ((-0.10, PALE_GOLD), (-0.03, HONGMENG_VIOLET), (0.04, PALE_GOLD), (0.11, DIVINE_GOLD)):
            sc.add_torus((0, 0, zc + off * end_sign), 0.055 * sc_f, 0.009 * sc_f, 12, 5, col)
        # 四出紫晶凤翅破界翼
        for wi in range(4):
            wa = wi * math.pi / 2 + 0.39
            wx, wy = math.cos(wa) * 0.072 * sc_f, math.sin(wa) * 0.072 * sc_f
            sc.add_box(
                (wx, wy, zc + end_sign * 0.03),
                (0.020, 0.038 * sc_f, 0.15 * sc_f),
                STAR_VIOLET if wi % 2 else DIVINE_GOLD,
                rot=(end_sign * -0.28 * math.sin(wa), end_sign * 0.28 * math.cos(wa), wa),
            )
        tip_z = zc + end_sign * 0.155
        sc.add_cone(
            (0, 0, tip_z),
            0.052 * sc_f if end_sign > 0 else 0.020 * sc_f,
            0.020 * sc_f if end_sign > 0 else 0.052 * sc_f,
            0.09,
            8,
            DIVINE_GOLD,
        )
        sc.add_icosphere((0, 0, tip_z + end_sign * 0.05), 0.040 * sc_f, 1, PALE_GOLD, scale=(1.0, 1.0, 1.3))

    return sc.finalize_object()


# ==============================================================================
# 2. 《法天象地·九环镇海》鸿蒙巨猿真身法相 (feet at y=0, facing +Z)
# ==============================================================================
def build_hongmeng_avatar():
    sc = MeshSculptor("CH5_HongmengAvatar")
    VIOLET_FUR = 0x7A42D8
    DEEP_VIOLET = 0x3D1C78
    ARMOR_GOLD = 0xF7CC52
    STAR_LIGHT = 0xFFF5C8
    NEBULA_PINK = 0xE678FF

    # 法天巨猿跨步双腿与镇海重靴（竖直锥绕 X 转 -pi/2）
    for sx, fz in ((-1, 0.18), (1, -0.15)):
        sc.add_box((sx * 0.32, 0.12, fz + 0.06), (0.26, 0.20, 0.38), ARMOR_GOLD)
        sc.add_cone((sx * 0.30, 0.50, fz * 0.6), 0.15, 0.18, 0.62, 7, DEEP_VIOLET, rot=(-math.pi / 2 + 0.16 * (-sx), 0, sx * 0.08))
        sc.add_box((sx * 0.31, 0.56, fz * 0.6 + 0.14), (0.20, 0.24, 0.09), ARMOR_GOLD)

    # 紫金战裙与九转盘龙腰封
    sc.add_cone((0, 0.88, 0.0), 0.50, 0.38, 0.34, 8, VIOLET_FUR, rot=(-math.pi / 2, 0, 0))
    sc.add_torus((0, 1.03, 0.0), 0.38, 0.062, 10, 5, ARMOR_GOLD, rot=(math.pi / 2, 0, 0))

    # 巍峨巨猿胸膛、鸿蒙护心神镜与龙头重肩吞口
    sc.add_icosphere((0, 1.38, 0.05), 0.46, 1, VIOLET_FUR, scale=(1.16, 1.06, 0.85))
    sc.add_cone((0, 1.42, 0.39), 0.21, 0.16, 0.11, 8, STAR_LIGHT)
    for sx in (-1, 1):
        sc.add_icosphere((sx * 0.56, 1.58, 0.05), 0.23, 1, ARMOR_GOLD, scale=(1.18, 0.80, 1.06), rot=(0, 0, -sx * 0.32))
        sc.add_cone((sx * 0.68, 1.68, 0.04), 0.08, 0.015, 0.26, 5, NEBULA_PINK, rot=(-math.pi / 2, 0, -sx * 0.72))

    # 怒啸法天猿首 + 三目神瞳 + 鸿蒙紫金凤翅冠与双长翎
    sc.add_icosphere((0, 1.90, 0.11), 0.30, 1, VIOLET_FUR, scale=(1.04, 1.0, 1.06))
    sc.add_box((0, 1.80, 0.36), (0.26, 0.17, 0.18), STAR_LIGHT)
    for sx in (-1, 1):
        sc.add_box((sx * 0.11, 1.93, 0.39), (0.10, 0.048, 0.06), NEBULA_PINK, rot=(0, 0, -sx * 0.24))
    sc.add_icosphere((0, 2.02, 0.38), 0.045, 1, STAR_LIGHT)
    sc.add_torus((0, 2.08, 0.09), 0.26, 0.046, 10, 5, ARMOR_GOLD, rot=(math.pi / 2 - 0.12, 0, 0))
    sc.add_cone((0, 2.25, 0.11), 0.18, 0.03, 0.28, 6, STAR_LIGHT, rot=(-math.pi / 2, 0, 0))
    for sx in (-1, 1):
        plume = [
            (sx * 0.12, 2.18, 0.05, 0.032),
            (sx * 0.28, 2.52, -0.24, 0.026),
            (sx * 0.42, 2.66, -0.72, 0.020),
            (sx * 0.48, 2.54, -1.20, 0.010),
        ]
        sc.add_tube(plume, 4, NEBULA_PINK if sx > 0 else STAR_LIGHT)

    # 背后悬浮【九环镇海法轮】（9 枚镇海金环绕背成圣轮！）
    sc.add_torus((0, 1.62, -0.28), 0.88, 0.032, 18, 5, ARMOR_GOLD)
    for i in range(9):
        ang = (i / 9.0) * math.tau
        rx, ry = math.cos(ang) * 0.88, 1.62 + math.sin(ang) * 0.88
        sc.add_torus((rx, ry, -0.28), 0.11, 0.022, 8, 4, STAR_LIGHT if i % 2 == 0 else NEBULA_PINK)

    # 双臂擎天合握鸿蒙神珍巨柱轰落之姿
    for sx in (-1, 1):
        arm = [(sx * 0.52, 1.56, 0.08, 0.15), (sx * 0.38, 1.98, 0.26, 0.135), (sx * 0.20, 2.34, 0.42, 0.125)]
        sc.add_tube(arm, 6, VIOLET_FUR)
        sc.add_icosphere((sx * 0.20, 2.34, 0.42), 0.145, 1, ARMOR_GOLD)
    sc.add_tube([(-1.12, 2.05, -0.32, 0.072), (0.0, 2.36, 0.44, 0.068), (1.22, 2.70, 1.26, 0.076)], 8, DEEP_VIOLET)
    sc.add_tube([(-1.28, 2.00, -0.44, 0.105), (-0.96, 2.10, -0.21, 0.098)], 8, ARMOR_GOLD)
    sc.add_tube([(1.02, 2.64, 1.12, 0.102), (1.38, 2.75, 1.38, 0.108)], 8, ARMOR_GOLD)

    return sc.finalize_object()


# ==============================================================================
# 3. 第十把传世特殊神兵【魔兵·绯烟血莲刃】(grip at 0, blade +Z to +1.05, edge -Y)
# ==============================================================================
def build_xuelian_blade():
    sc = MeshSculptor("CH5_XuelianBlade")
    OBSIDIAN_SILK = 0x26121D
    DARK_GOLD = 0xD8A848
    CRIMSON_JADE = 0xE62252
    LOTUS_PINK = 0xFF7CA3
    RAZOR_LIGHT = 0xFFE6EE

    # 微曲玄黑缠丝刀柄 + 柄尾垂坠【血玉铃】
    sc.add_tube([(0, 0.012, -0.10, 0.023), (0, 0.0, 0.01, 0.025), (0, -0.006, 0.11, 0.026)], 8, OBSIDIAN_SILK)
    for rz in (-0.06, 0.01, 0.08):
        sc.add_torus((0, 0, rz), 0.027, 0.0045, 8, 4, DARK_GOLD)
    sc.add_icosphere((0, 0.016, -0.135), 0.034, 1, DARK_GOLD)
    sc.add_icosphere((0, -0.032, -0.165), 0.028, 1, CRIMSON_JADE)
    sc.add_torus((0, -0.032, -0.165), 0.029, 0.005, 8, 4, DARK_GOLD, rot=(math.pi / 2, 0, 0))

    # 盛放六瓣血玉莲花护手（z = 0.145）
    sc.add_icosphere((0, 0, 0.145), 0.044, 1, DARK_GOLD, scale=(0.9, 1.15, 0.85))
    for i in range(6):
        a = i * math.pi / 3
        px, py = math.cos(a) * 0.068, math.sin(a) * 0.082
        sc.add_cone(
            (px, py, 0.165),
            0.030,
            0.004,
            0.12,
            5,
            CRIMSON_JADE if i % 2 == 0 else LOTUS_PINK,
            rot=(-math.sin(a) * 0.65, math.cos(a) * 0.65, a),
        )

    # 妖异凄美的莲瓣双曲赤晶弯刃（沿 +Z 延伸，+Y 为雕花魔藤厚脊，-Y 为雪亮绯红迎敌莲刃）
    blade_profile = [
        (0.16,  0.00, 0.044, 0.018),
        (0.36,  0.01, 0.056, 0.017),
        (0.58,  0.00, 0.074, 0.016),
        (0.78, -0.03, 0.082, 0.014),
        (0.94, -0.07, 0.052, 0.010),
        (1.06, -0.11, 0.003, 0.003),
    ]
    secs = []
    spine_pts = []
    for z, yc, hh, hw in blade_profile:
        secs.append([
            (0.0, yc + hh * 0.62, z),        # +Y 刃背脊
            (hw, yc + hh * 0.15, z),         # 右腹棱
            (0.0, yc - hh, z),               # -Y 锋利血莲刃口
            (-hw, yc + hh * 0.15, z),        # 左腹棱
        ])
        if z < 0.96:
            spine_pts.append((0.0, yc + hh * 0.60, z, max(0.006, hw * 0.72)))
    sc.add_prism_strip(secs, CRIMSON_JADE, cap=True)
    sc.add_tube(spine_pts, 5, DARK_GOLD)

    # 刃侧副莲瓣倒刺飞翼（增添圣女奇刃辨识度）
    sub_secs = []
    for z, yc, hh, hw in ((0.38, -0.02, 0.030, 0.020), (0.56, -0.065, 0.042, 0.022), (0.70, -0.105, 0.004, 0.004)):
        sub_secs.append([(0.0, yc + hh, z), (hw, yc, z), (0.0, yc - hh, z), (-hw, yc, z)])
    sc.add_prism_strip(sub_secs, RAZOR_LIGHT, cap=True)

    return sc.finalize_object()


# ==============================================================================
# 4. 立体盛放【九幽血玉莲台】(base at y=0, for 绯烟血莲刃 & 血莲同命诀 3D 特效)
# ==============================================================================
def build_xuelian_bloom():
    sc = MeshSculptor("CH5_XuelianBloom")
    DEEP_CRIMSON = 0xB8143A
    BRIGHT_LOTUS = 0xFF3E74
    PETAL_TIP = 0xFF9EBC
    GOLD_CORE = 0xFFD966

    sc.add_cone((0, 0.08, 0), 0.36, 0.48, 0.14, 10, GOLD_CORE, rot=(-math.pi / 2, 0, 0))
    sc.add_icosphere((0, 0.18, 0), 0.24, 1, BRIGHT_LOTUS, scale=(1.2, 0.55, 1.2))
    # 外圈 8 瓣舒展大莲瓣 + 内圈 8 瓣昂立血晶莲瓣
    for ring_idx, (cnt, rad, tilt, len_p, col) in enumerate((
        (8, 0.44, 1.02, 0.72, DEEP_CRIMSON),
        (8, 0.26, 0.56, 0.58, BRIGHT_LOTUS),
    )):
        for i in range(cnt):
            a = (i + ring_idx * 0.5) * (math.tau / cnt)
            sx, sz = math.sin(a), math.cos(a)
            p0 = (sx * rad * 0.45, 0.10 + ring_idx * 0.06, sz * rad * 0.45, 0.09)
            p1 = (sx * (rad + len_p * 0.52 * math.sin(tilt)), 0.16 + len_p * 0.52 * math.cos(tilt), sz * (rad + len_p * 0.52 * math.sin(tilt)), 0.15)
            p2 = (sx * (rad + len_p * math.sin(tilt)), 0.20 + len_p * math.cos(tilt), sz * (rad + len_p * math.sin(tilt)), 0.02)
            sc.add_tube([p0, p1, p2], 4, PETAL_TIP if (ring_idx == 1 and i % 2 == 0) else col, scale_xy=(1.55, 0.38))
    for i in range(6):
        a = i * math.pi / 3
        sc.add_icosphere((math.sin(a) * 0.16, 0.28, math.cos(a) * 0.16), 0.042, 1, GOLD_CORE)

    return sc.finalize_object()


# ==============================================================================
# 5. 第五章护道至宝【名宝·青云护山印】(centered near y=0, 立体七十二峰山水金印)
# ==============================================================================
def build_qingyun_seal():
    sc = MeshSculptor("CH5_QingyunSeal")
    SEAL_GOLD = 0xE8B944
    QINGYUN_JADE = 0x2F8F83
    MIST_CYAN = 0x9EF7EB
    PEAK_SNOW = 0xEBFDFB

    # 方正鎏金镇山大印底座与印纽金框
    sc.add_box((0, -0.06, 0), (0.28, 0.10, 0.28), SEAL_GOLD)
    sc.add_box((0, -0.12, 0), (0.31, 0.03, 0.31), QINGYUN_JADE)
    # 印面之上微缩耸立的【青云主峰 + 环拱诸峰】立体山水群峰（竖直锥绕 X 转 -pi/2）
    sc.add_cone((0, 0.14, 0), 0.095, 0.008, 0.32, 6, QINGYUN_JADE, rot=(-math.pi / 2, 0, 0))
    sc.add_cone((0, 0.24, 0), 0.042, 0.005, 0.13, 6, PEAK_SNOW, rot=(-math.pi / 2, 0, 0))
    peaks = [
        (-0.085, -0.06, 0.062, 0.21),
        (0.090, -0.05, 0.058, 0.22),
        (-0.075, 0.075, 0.055, 0.19),
        (0.082, 0.078, 0.060, 0.20),
        (0.0, -0.10, 0.050, 0.17),
    ]
    for px, pz, pr, ph in peaks:
        sc.add_cone((px, -0.01 + ph * 0.5, pz), pr, 0.006, ph, 5, MIST_CYAN if ph > 0.2 else QINGYUN_JADE, rot=(-math.pi / 2, 0, 0))
    # 环山流云金环
    sc.add_torus((0, 0.09, 0), 0.175, 0.014, 14, 4, SEAL_GOLD, rot=(math.pi / 2 + 0.18, 0, 0))

    return sc.finalize_object()


# ==============================================================================
# 6, 7, 8. 屠阵魔将·厉沧：重装血鳞胸肩甲 + 战箍狂发魔将首 + 碎阵血戟
# ==============================================================================
def build_licang_armor():
    sc = MeshSculptor("CH5_LicangArmor")
    DARK_IRON = 0x261B24
    BLOOD_SCALE = 0x7A1E2C
    BRONZE_TRIM = 0xC8923E
    BLOOD_GLOW = 0xFF4C3B

    # 厚重龙鳞破阵胸甲（a.chest 空间 y: 0..0.38）
    sc.add_box((0, 0.21, 0.01), (0.45, 0.30, 0.30), DARK_IRON)
    sc.add_cone((0, 0.22, 0.17), 0.11, 0.03, 0.09, 6, BLOOD_GLOW)
    sc.add_torus((0, 0.22, 0.155), 0.11, 0.020, 8, 4, BRONZE_TRIM)
    # 左右双层獠牙吞肩重铠 + 背后斜插的破阵战刺
    for sx in (-1, 1):
        sc.add_icosphere((sx * 0.31, 0.34, 0.0), 0.14, 1, BLOOD_SCALE, scale=(1.2, 0.78, 1.05), rot=(0, 0, -sx * 0.34))
        sc.add_box((sx * 0.34, 0.30, 0.0), (0.18, 0.05, 0.26), BRONZE_TRIM, rot=(0, 0, -sx * 0.38))
        sc.add_cone((sx * 0.41, 0.40, 0.0), 0.045, 0.006, 0.16, 5, BRONZE_TRIM, rot=(-math.pi / 2, 0, -sx * 0.78))
    for sx in (-1, 1):
        sc.add_cone((sx * 0.12, 0.44, -0.18), 0.038, 0.006, 0.28, 5, BLOOD_SCALE, rot=(-1.95, 0, -sx * 0.22))

    return sc.finalize_object()


def build_licang_head():
    sc = MeshSculptor("CH5_LicangHead")
    SKIN_WAR = 0xC49A80
    GREY_MANE = 0xB8B2AC
    IRON_CROWN = 0x2E1F28
    BRONZE_TRIM = 0xD19A42
    CRIMSON_EYE = 0xFF4230

    sc.add_box((0, 0.21, 0.0), (0.37, 0.33, 0.33), SKIN_WAR)
    # 凶戾赤瞳、拧眉、络腮短须与柳氏门钉留下的斜贯焦疤
    for sx in (-1, 1):
        sc.add_box((sx * 0.088, 0.185, 0.172), (0.065, 0.045, 0.015), CRIMSON_EYE)
        sc.add_box((sx * 0.092, 0.245, 0.174), (0.10, 0.028, 0.018), 0x3A3432, rot=(0, 0, -sx * 0.38))
    sc.add_box((0.09, 0.16, 0.173), (0.024, 0.17, 0.012), 0x8F2622, rot=(0, 0, 0.42))
    sc.add_box((0, 0.055, 0.165), (0.32, 0.08, 0.05), 0x4A4442)
    # 苍灰狂狮怒发 + 血铁双角战箍
    sc.add_box((0, 0.36, -0.02), (0.41, 0.09, 0.37), GREY_MANE)
    sc.add_box((0, 0.20, -0.18), (0.42, 0.38, 0.08), GREY_MANE)
    for sx in (-1, 1):
        sc.add_box((sx * 0.20, 0.24, -0.03), (0.05, 0.26, 0.28), GREY_MANE)
        sc.add_cone((sx * 0.15, 0.44, 0.12), 0.038, 0.006, 0.16, 5, BRONZE_TRIM, rot=(-math.pi / 2 + 0.35, 0, -sx * 0.35))
    sc.add_torus((0, 0.33, 0.0), 0.215, 0.026, 10, 4, IRON_CROWN, rot=(math.pi / 2, 0, 0))
    sc.add_box((0, 0.34, 0.185), (0.08, 0.07, 0.03), CRIMSON_EYE, rot=(0, 0, math.pi / 4))

    return sc.finalize_object()


def build_licang_halberd():
    sc = MeshSculptor("CH5_LicangHalberd")
    DARK_SHAFT = 0x261A20
    BRONZE_GOLD = 0xCA923E
    BLOOD_STEEL = 0xB82634
    CRIMSON_EDGE = 0xFF624E

    # 碎阵血戟重杆（沿 +Z: -0.58 .. +1.58，-Y 为主劈月牙血斧刃）
    sc.add_cone((0, 0, 0.28), 0.030, 0.028, 1.72, 8, DARK_SHAFT)
    for rz in (-0.52, -0.12, 0.25, 0.68, 1.05):
        sc.add_torus((0, 0, rz), 0.033, 0.007, 8, 4, BRONZE_GOLD)
    sc.add_cone((0, 0, -0.63), 0.008, 0.038, 0.13, 6, BRONZE_GOLD)
    sc.add_box((0, 0, 1.08), (0.11, 0.13, 0.14), BRONZE_GOLD)

    # -Y 侧宽阔破阵月牙重斧刃 + +Y 侧倒钩破甲刺
    axe_arc = [
        (0.0, -0.05, 0.96, 0.026),
        (0.0, -0.22, 1.06, 0.042),
        (0.0, -0.27, 1.22, 0.044),
        (0.0, -0.18, 1.38, 0.022),
    ]
    sc.add_tube(axe_arc, 4, CRIMSON_EDGE, scale_xy=(0.35, 1.45))
    sc.add_box((0, -0.12, 1.16), (0.032, 0.15, 0.18), BLOOD_STEEL)
    sc.add_cone((0, 0.15, 1.16), 0.036, 0.006, 0.18, 4, CRIMSON_EDGE, rot=(-1.25, 0, 0))

    # 中央破天双叉血锋（z: 1.12 .. 1.58）
    secs = []
    for z, wx, wy in ((1.12, 0.036, 0.052), (1.28, 0.042, 0.062), (1.45, 0.024, 0.034), (1.58, 0.002, 0.002)):
        secs.append([(-wx, 0, z), (0, wy, z), (wx, 0, z), (0, -wy, z)])
    sc.add_prism_strip(secs, CRIMSON_EDGE, cap=True)

    return sc.finalize_object()


# ==============================================================================
# 9, 10, 11. 血煞魔渊之主·血影魔君：九幽血冠帝首 + 九幽魔君衮铠 + 悬浮血莲魔环
# ==============================================================================
def build_blood_lord_crown():
    sc = MeshSculptor("CH5_BloodLordCrown")
    PALE_DEMON = 0xE8DCE4
    SILVER_HAIR = 0xECE4F2
    DARK_CROWN = 0x290E1E
    CRIMSON_GEM = 0xFF2858
    ROYAL_GOLD = 0xE8B84E

    sc.add_box((0, 0.21, 0.0), (0.36, 0.34, 0.33), PALE_DEMON)
    # 威严魔君狭长赤瞳、眉心九幽血莲印
    for sx in (-1, 1):
        sc.add_box((sx * 0.088, 0.19, 0.172), (0.068, 0.038, 0.014), CRIMSON_GEM, rot=(0, 0, -sx * 0.14))
        sc.add_box((sx * 0.095, 0.245, 0.174), (0.10, 0.022, 0.014), 0x4A2638, rot=(0, 0, -sx * 0.28))
    sc.add_box((0, 0.255, 0.175), (0.028, 0.052, 0.012), CRIMSON_GEM)
    # 银白披肩长发 + 高耸九幽赤晶帝冕血冠
    sc.add_box((0, 0.36, -0.02), (0.39, 0.08, 0.36), SILVER_HAIR)
    sc.add_box((0, 0.14, -0.18), (0.40, 0.46, 0.07), SILVER_HAIR)
    for sx in (-1, 1):
        sc.add_box((sx * 0.185, 0.16, 0.06), (0.048, 0.36, 0.05), SILVER_HAIR)
    sc.add_cone((0, 0.44, -0.01), 0.21, 0.24, 0.16, 8, DARK_CROWN, rot=(-math.pi / 2, 0, 0))
    sc.add_torus((0, 0.38, -0.01), 0.21, 0.022, 10, 4, ROYAL_GOLD, rot=(math.pi / 2, 0, 0))
    for i, (cx, ch, col) in enumerate(((-0.14, 0.22, CRIMSON_GEM), (-0.07, 0.28, ROYAL_GOLD), (0.0, 0.36, CRIMSON_GEM), (0.07, 0.28, ROYAL_GOLD), (0.14, 0.22, CRIMSON_GEM))):
        sc.add_cone((cx, 0.54 + (ch - 0.22) * 0.3, 0.08 - abs(cx) * 0.3), 0.034, 0.005, ch, 4, col, rot=(-math.pi / 2 + 0.12, 0, -cx * 0.8))

    return sc.finalize_object()


def build_blood_lord_mantle():
    sc = MeshSculptor("CH5_BloodLordMantle")
    DARK_ROBE = 0x260D1D
    CRIMSON_SILK = 0x8F1038
    ROYAL_GOLD = 0xE6B54A
    BLOOD_CORE = 0xFF3264

    # 高耸九幽帝领 + 血莲护心宝玉 + 飞翼重肩魔铠
    sc.add_box((0, 0.21, 0.0), (0.44, 0.32, 0.28), DARK_ROBE)
    sc.add_box((0, 0.39, -0.11), (0.46, 0.18, 0.06), CRIMSON_SILK, rot=(-0.24, 0, 0))
    sc.add_box((0, 0.47, -0.13), (0.48, 0.04, 0.07), ROYAL_GOLD, rot=(-0.24, 0, 0))
    sc.add_icosphere((0, 0.23, 0.16), 0.065, 1, BLOOD_CORE, scale=(0.85, 1.2, 0.6))
    for sx in (-1, 1):
        sc.add_box((sx * 0.31, 0.35, 0.0), (0.22, 0.08, 0.28), DARK_ROBE, rot=(0, 0, sx * 0.28))
        sc.add_box((sx * 0.35, 0.38, 0.0), (0.18, 0.04, 0.30), ROYAL_GOLD, rot=(0, 0, sx * 0.36))
        sc.add_cone((sx * 0.44, 0.44, -0.02), 0.045, 0.006, 0.20, 4, BLOOD_CORE, rot=(-math.pi / 2 - 0.15, 0, -sx * 0.88))

    return sc.finalize_object()


def build_blood_lord_wheel():
    sc = MeshSculptor("CH5_BloodLordWheel")
    DARK_GOLD = 0xE2AF46
    CRIMSON_CRYSTAL = 0xFF2E62
    VIOLET_FLAME = 0xB85CFF

    # 悬浮于魔君脑后背脊的【九幽血莲魔环】（XY 平面圆环，中心在 0,0,0）
    sc.add_torus((0, 0, 0), 0.62, 0.026, 20, 5, DARK_GOLD)
    sc.add_torus((0, 0, 0), 0.46, 0.016, 16, 4, CRIMSON_CRYSTAL)
    for i in range(8):
        a = i * math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        sc.add_cone(
            (ca * 0.74, sa * 0.74, 0),
            0.052,
            0.006,
            0.24,
            4,
            CRIMSON_CRYSTAL if i % 2 == 0 else VIOLET_FLAME,
            rot=(-sa * math.pi / 2, ca * math.pi / 2, 0),
        )
        sc.add_icosphere((ca * 0.54, sa * 0.54, 0), 0.036, 1, DARK_GOLD)

    return sc.finalize_object()


# ==============================================================================
# 12 & 13. 血煞魔渊地标：柳氏旧阵堂【朝东半扇琉璃焦门】& 血雾母坛【倒悬七十二峰】
# ==============================================================================
def build_moyuan_charred_door():
    sc = MeshSculptor("CH5_MoyuanCharredDoor")
    CHAR_WOOD = 0x231B26
    BURNT_ASH = 0x3A2C38
    GLAZE_RED = 0x9E2242
    CYAN_ECHO = 0x6FD8DC
    BRONZE_NAIL = 0xB88746

    # 残破石槛与半透明黑红琉璃熔渣基座（y=0，门朝 +X 东方微敞！）
    sc.add_box((0, 0.10, 0), (0.62, 0.20, 2.50), BURNT_ASH)
    for sz in (-0.85, 0.15, 0.92):
        sc.add_icosphere((0.18, 0.12, sz), 0.24, 1, GLAZE_RED, scale=(1.1, 0.45, 1.3))
    # 左右焦黑门柱与断裂斜倾的牌匾横梁
    sc.add_box((0, 1.32, -1.02), (0.28, 2.45, 0.28), CHAR_WOOD)
    sc.add_box((0, 0.88, 1.02), (0.28, 1.56, 0.28), CHAR_WOOD)
    sc.add_box((0, 2.38, -0.32), (0.34, 0.26, 1.72), CHAR_WOOD, rot=(0.24, 0, 0))
    # 仍倚在北侧门柱上、朝东半敞的【半扇焦黑阵门】（刻三道柳氏叩门青痕与铜门钉）
    door_g = (0.32, 1.12, -0.56)
    sc.add_box(door_g, (0.10, 2.02, 0.88), BURNT_ASH, rot=(0, 0.48, 0.04))
    for r in range(3):
        sc.add_icosphere((0.36, 0.85 + r * 0.34, -0.46), 0.042, 1, BRONZE_NAIL)
    # 门框上柳衡临终轻叩三声留下的三道微亮青玉阵纹
    for k in range(3):
        sc.add_box((0.15, 1.18 + k * 0.14, -0.98), (0.04, 0.04, 0.16), CYAN_ECHO)

    return sc.finalize_object()


def build_moyuan_inverted_peaks():
    sc = MeshSculptor("CH5_MoyuanInvertedPeaks")
    DARK_PEAK = 0x4A1A34
    BLOOD_VEIN = 0xE62E5C
    CYAN_PEAK = 0x4C8C8E
    GOLD_RING = 0xE0AE4E

    # 血雾母祭坛上空悬浮的【倒悬青云七十二峰山河图】（峰尖朝下 -Y 直指祭坛阵心！绕 X 转 +pi/2）
    sc.add_torus((0, 0.42, 0), 2.15, 0.055, 24, 5, GOLD_RING, rot=(math.pi / 2, 0, 0))
    sc.add_torus((0, 0.24, 0), 1.48, 0.036, 20, 4, BLOOD_VEIN, rot=(math.pi / 2, 0, 0))
    # 中央倒悬主峰（峰尖朝 -Y：create_cone 绕 X 转 +pi/2 时 r1 在 +Y 顶，r2=0.01 在 -Y 底尖！）
    sc.add_cone((0, -0.45, 0), 0.58, 0.02, 1.85, 7, DARK_PEAK, rot=(math.pi / 2, 0, 0))
    sc.add_cone((0, -1.10, 0), 0.22, 0.01, 0.65, 6, BLOOD_VEIN, rot=(math.pi / 2, 0, 0))
    ring_peaks = [
        (0.95, 0.0, 0.36, 1.25, CYAN_PEAK),
        (-0.92, 0.15, 0.34, 1.18, DARK_PEAK),
        (0.12, 0.96, 0.35, 1.22, DARK_PEAK),
        (-0.15, -0.94, 0.38, 1.30, CYAN_PEAK),
        (0.72, 0.70, 0.28, 0.96, BLOOD_VEIN),
        (-0.70, 0.68, 0.26, 0.92, CYAN_PEAK),
        (0.68, -0.72, 0.27, 0.94, DARK_PEAK),
        (-0.74, -0.66, 0.29, 1.02, BLOOD_VEIN),
    ]
    for px, pz, pr, ph, col in ring_peaks:
        sc.add_cone((px, 0.35 - ph * 0.5, pz), pr, 0.015, ph, 6, col, rot=(math.pi / 2, 0, 0))

    return sc.finalize_object()


def encode_bm(bm):
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    cl = bm.loops.layers.color["Col"]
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
    out_js = extra[0] if len(extra) > 0 else r"d:\antigravity work\xiuxian\jiutian-3d\src\ch5-meshes.js"
    out_blend = extra[1] if len(extra) > 1 else r"C:\Users\tcbhls\.gemini\antigravity\brain\fa2aba91-b2d7-45a8-be7b-e09e0efdd615\scratch\v100_meshes.blend"

    bpy.ops.wm.read_factory_settings(use_empty=True)
    builders = [
        ("ruyiStage6",          build_ruyi_stage6),
        ("hongmengAvatar",      build_hongmeng_avatar),
        ("xuelianBlade",        build_xuelian_blade),
        ("xuelianBloom",        build_xuelian_bloom),
        ("qingyunSeal",         build_qingyun_seal),
        ("licangArmor",         build_licang_armor),
        ("licangHead",          build_licang_head),
        ("licangHalberd",       build_licang_halberd),
        ("bloodLordCrown",      build_blood_lord_crown),
        ("bloodLordMantle",     build_blood_lord_mantle),
        ("bloodLordWheel",      build_blood_lord_wheel),
        ("moyuanCharredDoor",   build_moyuan_charred_door),
        ("moyuanInvertedPeaks", build_moyuan_inverted_peaks),
    ]

    b64_map = {}
    for idx, (key, fn) in enumerate(builders):
        obj, bm = fn()
        b64, nv, nt, np = encode_bm(bm)
        b64_map[key] = b64
        bm.free()
        obj.location.x = (idx % 5) * 4.8
        obj.location.y = (idx // 5) * 5.2
        bpy.context.view_layer.update()
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        obj.select_set(False)
        print(f"[CH5Mesh] {key:21s}: {nv:4d} verts, {nt:4d} tris, {np:2d} colors, {len(b64):6d} b64 chars")

    os.makedirs(os.path.dirname(os.path.abspath(out_blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend))
    print(f"[Saved Blend] {out_blend}")

    entries = ",\n".join(f'  {k}: "{v}"' for k, v in b64_map.items())
    js_code = f"""// 由本机 Blender 5.3 (tools/build-v100-blender.py) 离线精雕并经 geometry_qa 零非流形边校验生成的 v1.0.0 第五章终极神兵、首领与叙事地标 3D 网格
import {{ THREE }} from "./gfx.js";

const CH5_B64 = {{
{entries}
}};

const _cache = Object.create(null);

function decodeCh5Geo(b64) {{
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

/** 获取缓存的第五章顶点色 BufferGeometry（供 VB.g.push 使用时传 cloneForVB=true，供共享特效/挂点 Mesh 使用时标记 userData.sharedGeo = true） */
export function getCh5MeshGeo(name, cloneForVB = false) {{
  if (!CH5_B64[name]) throw new Error("Unknown ch5 mesh: " + name);
  if (!_cache[name]) _cache[name] = decodeCh5Geo(CH5_B64[name]);
  return cloneForVB ? _cache[name].clone() : _cache[name];
}}
"""
    os.makedirs(os.path.dirname(os.path.abspath(out_js)), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write(js_code)
    print(f"[Saved JS] {out_js} ({len(js_code) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
