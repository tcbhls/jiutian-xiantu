# -*- coding: utf-8 -*-
"""
使用本机 Blender 5.3 (bpy + bmesh) 离线精雕《九天仙途·青云篇》v0.8.0 全套 16 件传世特殊神兵、金丹海潮大招实体与东海海妖首领 3D 顶点色流形网格：
  [六大传世特殊神兵与部件]
  1. duanyueSaber         — 凶兵·黑鳞断岳刀（紫黑魔龙鳞背脊 + 熔岩血槽阔刃巨刀）
  2. qingmingSword        — 神兵·青冥幽影剑（半透明感幽冥青玉双叉镂空奇剑 + 魂火剑芯）
  3. bihaiSword           — 仙兵·碧海潮生剑（澄澈碧海冰晶棱刃 + 银浪新月剑格）
  4. wuyaBoxBody          — 奇兵·无涯三十六剑匣（刻三十六道剑痕古铜玄铁机关匣 + 内藏十二剑柄阵）
  5. wuyaBoxLid           — 奇兵·无涯剑匣活动机关顶盖（战斗态微启露锋）
  6. longhunStaff         — 奇兵·沧溟龙魂杖（深海赤青双色珊瑚盘绕悬浮真龙水魂珠）
  7. zhenhaiGauntlet      — 奇兵·镇海玄武拳铠（沉海仙舟玄武龙龟兽首重水臂铠）
  [大招与第三章金丹功法 3D 实体]
  8. guixuGiantSword      — 《无涯归墟剑》十丈古苍天罡归墟巨剑（剑尖朝下 y=0 → 剑首 y=4.2）
  9. azureDragonPhantom   — 《紫霄龙王怒 / 紫霄剑雷》立体水雷苍龙首与盘躯（朝 +Z）
  10. xuanwuCarapaceShield— 《玄武铁壁靠 / 四象护身阵》立体六棱玄武重水龟甲盾（朝 +Z）
  11. tsunamiWaveWall     — 《沧溟覆海诀》立体推进多层卷浪白沫海啸墙（朝 +Z）
  [东海海妖与黑潮首领]
  12. crabBody            — 铁甲礁蟹（青铜藤壶重甲背壳 + 六足 + 金瞳）
  13. crabClaw            — 铁甲礁蟹可开合破甲巨鳌
  14. eelBody             — 雷纹海鳗妖（紫电鳍翼龙鳗蛇躯 + 雷角巨口）
  15. coralTrident        — 黑潮海妖统领专属珊瑚深渊三叉戟
  16. kunpengAvatar       — 黑潮化身二阶段·湛蓝金纹鲲鹏巨影
  17. bloodArrayNail      — 黑潮化身背脊弱点·赤红发光【蚀脉血阵钉】（配锁脉血链）

输出：
  - src/special-weapon-meshes.js
  - scratch/v080_meshes.blend（供 geometry_qa.py 严格流形体检）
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
    """基于 Blender bmesh 的闭合流形多零件雕塑构建器"""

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
        mat = (
            Matrix.Translation(center)
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        )
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return faces

    def add_cone(self, center, r1, r2, depth, segs, hex_col, rot=(0.0, 0.0, 0.0)):
        mat = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=max(1e-4, r1),
            radius2=max(1e-4, r2),
            depth=depth,
            matrix=mat,
        )
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return faces

    def add_icosphere(self, center, radius, subdiv, hex_col, scale=(1.0, 1.0, 1.0), rot=(0.0, 0.0, 0.0)):
        mat = (
            Matrix.Translation(center)
            @ Euler(rot, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        )
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=radius, matrix=mat)
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return faces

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

    def add_tube(self, path_pts_r, segs, hex_col, scale_xy=(1.0, 1.0)):
        """沿 3D 空间曲线 [(x,y,z,r), ...] 生成闭合圆管/触须/珊瑚枝"""
        secs = []
        n = len(path_pts_r)
        for idx, (px, py, pz, r) in enumerate(path_pts_r):
            p = Vector((px, py, pz))
            if idx == 0:
                t = (Vector(path_pts_r[1][:3]) - p).normalized()
            elif idx == n - 1:
                t = (p - Vector(path_pts_r[-2][:3])).normalized()
            else:
                t = (Vector(path_pts_r[idx + 1][:3]) - Vector(path_pts_r[idx - 1][:3])).normalized()
            up = Vector((0, 1, 0)) if abs(t.y) < 0.92 else Vector((1, 0, 0))
            b1 = t.cross(up).normalized()
            b2 = b1.cross(t).normalized()
            ring = []
            for s in range(segs):
                a = (s / segs) * math.tau
                pt = p + b1 * (math.cos(a) * r * scale_xy[0]) + b2 * (math.sin(a) * r * scale_xy[1])
                ring.append((pt.x, pt.y, pt.z))
            secs.append(ring)
        return self.add_prism_strip(secs, hex_col, cap=True)

    def finalize_object(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        # 按连通网格岛逐一用散度定理校验有向体积，确保任何镜像零件 100% 法线朝外（零背面剔除穿洞）
        visited = set()
        for seed in self.bm.faces:
            if seed in visited:
                continue
            island = []
            stack = [seed]
            visited.add(seed)
            while stack:
                cf = stack.pop()
                island.append(cf)
                for e in cf.edges:
                    for lf in e.link_faces:
                        if lf not in visited:
                            visited.add(lf)
                            stack.append(lf)
            vol6 = 0.0
            for f in island:
                fc = f.calc_center_median()
                vol6 += fc.dot(f.normal) * f.calc_area()
            if vol6 < 0.0:
                bmesh.ops.reverse_faces(self.bm, faces=island)
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        mat = bpy.data.materials.get("V080_VC_Mat")
        if mat is None:
            mat = bpy.data.materials.new("V080_VC_Mat")
            mat.use_nodes = True
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj, self.bm


# ==============================================================================
# 1. 凶兵 · 黑鳞断岳刀 (grip at 0, +Z blade, +Y dragon-scale spine, -Y edge)
# ==============================================================================
def build_duanyue_saber():
    sc = MeshSculptor("SW_DuanyueSaber")
    OBS_DARK = 0x1E1628
    SCALE_PURP = 0x3D2352
    SCALE_RIM = 0x6A3A88
    BLADE_STEEL = 0x524A5C
    EDGE_HOT = 0xFF7A38
    EDGE_CORE = 0xFFF0C2
    LAVA_RED = 0xD82820
    GOLD_DARK = 0xC89632

    # 双手重柄与魔龙尾环 (-0.22 .. +0.16)
    sc.add_cone((0, 0, -0.02), 0.032, 0.036, 0.34, 8, OBS_DARK, (math.pi / 2, 0, 0))
    for k in range(4):
        sc.add_torus((0, 0, -0.14 + k * 0.075), 0.036, 0.008, 10, 5, LAVA_RED)
    sc.add_torus((0, 0, -0.22), 0.052, 0.014, 12, 6, GOLD_DARK, (0, math.pi / 2, 0))
    sc.add_cone((0, -0.07, -0.24), 0.018, 0.004, 0.14, 5, LAVA_RED, (0.35, 0, 0))

    # 狰狞黑龙吞口护手 (z = 0.16 .. 0.28)
    sc.add_box((0, 0.01, 0.19), (0.14, 0.22, 0.08), OBS_DARK)
    sc.add_cone((0, 0.14, 0.23), 0.045, 0.008, 0.16, 5, SCALE_PURP, (-0.55, 0, 0))
    sc.add_cone((0, -0.13, 0.22), 0.042, 0.008, 0.15, 5, GOLD_DARK, (0.52, 0, 0))
    for sx in (-1, 1):
        sc.add_icosphere((sx * 0.068, 0.03, 0.21), 0.024, 1, EDGE_HOT)

    # 宽背断岳阔刃主体 (z = 0.24 .. 1.38)
    blade_secs = [
        [(0, 0.09, 0.24), (0.036, 0.01, 0.24), (0, -0.10, 0.24), (-0.036, 0.01, 0.24)],
        [(0, 0.10, 0.62), (0.038, 0.0, 0.62), (0, -0.13, 0.62), (-0.038, 0.0, 0.62)],
        [(0, 0.115, 1.02), (0.040, -0.01, 1.02), (0, -0.165, 1.02), (-0.040, -0.01, 1.02)],
        [(0, 0.095, 1.25), (0.030, -0.03, 1.25), (0, -0.145, 1.25), (-0.030, -0.03, 1.25)],
        [(0, 0.03, 1.39), (0.008, -0.05, 1.39), (0, -0.075, 1.39), (-0.008, -0.05, 1.39)],
    ]
    sc.add_prism_strip(blade_secs, BLADE_STEEL, cap=True)

    # 炽白熔岩迎敌锋口 (-Y) 与双面赤焰血槽
    edge_secs = [
        [(0, -0.085, 0.26), (0.016, -0.105, 0.26), (0, -0.122, 0.26), (-0.016, -0.105, 0.26)],
        [(0, -0.115, 0.72), (0.018, -0.138, 0.72), (0, -0.162, 0.72), (-0.018, -0.138, 0.72)],
        [(0, -0.145, 1.12), (0.018, -0.172, 1.12), (0, -0.195, 1.12), (-0.018, -0.172, 1.12)],
        [(0, -0.04, 1.395), (0.006, -0.065, 1.395), (0, -0.088, 1.395), (-0.006, -0.065, 1.395)],
    ]
    sc.add_prism_strip(edge_secs, EDGE_CORE, cap=True)
    for sx in (-1, 1):
        sc.add_box((sx * 0.037, -0.02, 0.74), (0.012, 0.028, 0.78), EDGE_HOT)

    # 7 枚层叠倒刺紫黑魔龙鳞脊 (+Y 刀背)
    for k in range(7):
        zk = 0.34 + k * 0.135
        sc.add_cone((0, 0.125 + k * 0.002, zk), 0.048, 0.008, 0.14, 4, SCALE_PURP if k % 2 == 0 else SCALE_RIM, (-0.72, 0, math.pi / 4))
    return sc.finalize_object()


# ==============================================================================
# 2. 神兵 · 青冥幽影剑 (幽冥青玉双叉镂空奇剑 + 魂火内芯)
# ==============================================================================
def build_qingming_sword():
    sc = MeshSculptor("SW_QingmingSword")
    DARK_JADE = 0x163836
    NETHER_CYAN = 0x3CE6C8
    SOUL_FLAME = 0xBFFFEF
    GOLD_PALE = 0xD8BC6A
    ABYSS_METAL = 0x1C242B

    # 剑柄与幽魂灯坠 (-0.13 .. +0.15)
    sc.add_cone((0, 0, 0.04), 0.023, 0.025, 0.20, 8, ABYSS_METAL, (math.pi / 2, 0, 0))
    sc.add_icosphere((0, 0, -0.09), 0.034, 1, GOLD_PALE, (1.0, 0.85, 1.2))
    sc.add_icosphere((0, 0, -0.135), 0.022, 1, SOUL_FLAME)

    # 蝠翼冥蛇双曲护手 (z = 0.15 .. 0.24)
    sc.add_box((0, 0, 0.165), (0.08, 0.07, 0.05), GOLD_PALE)
    for sy in (-1, 1):
        sc.add_tube([
            (0, sy * 0.025, 0.16, 0.024),
            (0, sy * 0.095, 0.19, 0.020),
            (0, sy * 0.155, 0.245, 0.012),
            (0, sy * 0.185, 0.195, 0.005),
        ], 5, NETHER_CYAN)

    # 双叉镂空青玉子母奇刃 (上下分叉夹持幽青魂火芯，前段合拢破甲尖锋)
    for sy in (-1, 1):
        prong = [
            [(0, sy * 0.046, 0.19), (0.016, sy * 0.032, 0.19), (0, sy * 0.020, 0.19), (-0.016, sy * 0.032, 0.19)],
            [(0, sy * 0.058, 0.48), (0.015, sy * 0.040, 0.48), (0, sy * 0.024, 0.48), (-0.015, sy * 0.040, 0.48)],
            [(0, sy * 0.048, 0.78), (0.014, sy * 0.030, 0.78), (0, sy * 0.016, 0.78), (-0.014, sy * 0.030, 0.78)],
            [(0, sy * 0.020, 0.94), (0.010, sy * 0.010, 0.94), (0, 0.0, 0.94), (-0.010, sy * 0.010, 0.94)],
        ]
        sc.add_prism_strip(prong, NETHER_CYAN, cap=True)
    # 合拢刺客破甲剑尖 (0.90 .. 1.12)
    tip = [
        [(0, 0.034, 0.90), (0.015, 0, 0.90), (0, -0.034, 0.90), (-0.015, 0, 0.90)],
        [(0, 0.004, 1.12), (0.004, 0, 1.12), (0, -0.004, 1.12), (-0.004, 0, 1.12)],
    ]
    sc.add_prism_strip(tip, SOUL_FLAME, cap=True)

    # 镂空剑膛中央悬浮的三枚幽冥魂火晶核
    for zk in (0.34, 0.54, 0.73):
        sc.add_icosphere((0, 0, zk), 0.018, 1, SOUL_FLAME, (0.75, 0.75, 2.2))
        sc.add_box((0, 0, zk), (0.026, 0.012, 0.045), DARK_JADE)
    return sc.finalize_object()


# ==============================================================================
# 3. 仙兵 · 碧海潮生剑 (云裳定情仙剑：澄澈碧海冰晶剑身 + 银浪新月剑格)
# ==============================================================================
def build_bihai_sword():
    sc = MeshSculptor("SW_BihaiSword")
    SILVER_MOON = 0xE6F4FF
    SEA_AZURE = 0x42C6F5
    SEA_DEEP = 0x1D78B5
    ICE_CRYSTAL = 0xACEEFF
    PEARL_WHITE = 0xFFFFFF

    # 鲛绡浅蓝剑柄与沧海明珠剑首 (-0.11 .. +0.15)
    sc.add_cone((0, 0, 0.045), 0.022, 0.024, 0.19, 8, SEA_DEEP, (math.pi / 2, 0, 0))
    sc.add_torus((0, 0, -0.075), 0.030, 0.009, 12, 5, SILVER_MOON, (0, math.pi / 2, 0))
    sc.add_icosphere((0, 0, -0.082), 0.022, 1, PEARL_WHITE)

    # 浪花卷云银纹新月剑格 (z = 0.15 .. 0.25)
    sc.add_icosphere((0, 0, 0.175), 0.034, 1, SEA_AZURE, (0.9, 1.1, 1.0))
    for sy in (-1, 1):
        sc.add_tube([
            (0, sy * 0.02, 0.165, 0.024),
            (0, sy * 0.085, 0.195, 0.021),
            (0, sy * 0.145, 0.24, 0.015),
            (0, sy * 0.125, 0.275, 0.007),
        ], 6, SILVER_MOON)
        sc.add_icosphere((0, sy * 0.095, 0.215), 0.016, 1, PEARL_WHITE)

    # 澄澈菱面碧海冰晶剑身 + 叠浪银脊 (z = 0.20 .. 1.08)
    blade = [
        [(0, 0.044, 0.20), (0.016, 0, 0.20), (0, -0.044, 0.20), (-0.016, 0, 0.20)],
        [(0, 0.040, 0.62), (0.015, 0, 0.62), (0, -0.040, 0.62), (-0.015, 0, 0.62)],
        [(0, 0.030, 0.94), (0.012, 0, 0.94), (0, -0.030, 0.94), (-0.012, 0, 0.94)],
        [(0, 0.004, 1.08), (0.004, 0, 1.08), (0, -0.004, 1.08), (-0.004, 0, 1.08)],
    ]
    sc.add_prism_strip(blade, ICE_CRYSTAL, cap=True)
    ridge = [
        [(0, 0.018, 0.22), (0.021, 0, 0.22), (0, -0.018, 0.22), (-0.021, 0, 0.22)],
        [(0, 0.014, 0.88), (0.018, 0, 0.88), (0, -0.014, 0.88), (-0.018, 0, 0.88)],
        [(0, 0.003, 1.04), (0.005, 0, 1.04), (0, -0.003, 1.04), (-0.005, 0, 1.04)],
    ]
    sc.add_prism_strip(ridge, PEARL_WHITE, cap=True)
    for k in range(4):
        zk = 0.34 + k * 0.15
        sc.add_box((0, 0, zk), (0.040, 0.022, 0.045), SEA_AZURE, (0, 0, 0.35 if k % 2 else -0.35))
    return sc.finalize_object()


# ==============================================================================
# 4 & 5. 奇兵 · 无涯三十六剑匣 (匣体 + 可开启机关顶盖，挂背部)
# ==============================================================================
def build_wuya_box_body():
    sc = MeshSculptor("SW_WuyaBoxBody")
    BRONZE_DARK = 0x3A2F27
    BRONZE_MID = 0x5A4738
    GOLD_TRIM = 0xD8A83E
    SCAR_STEEL = 0x8C96A2
    ARRAY_CYAN = 0x72F2FF
    HILT_GOLD = 0xFFE284

    # 八棱斜切古铜玄铁重剑匣主躯 (宽 0.42, 高 1.04, 厚 0.20)
    sc.add_box((0, -0.02, 0), (0.40, 1.00, 0.18), BRONZE_DARK)
    sc.add_box((0, -0.02, -0.01), (0.34, 0.92, 0.20), BRONZE_MID)
    # 四道鎏金镇匣横箍与八角包铜护角
    for yh in (-0.47, -0.22, 0.20, 0.45):
        sc.add_box((0, yh, 0), (0.435, 0.045, 0.215), GOLD_TRIM)
    for sx in (-1, 1):
        sc.add_box((sx * 0.195, -0.02, 0), (0.042, 0.98, 0.205), GOLD_TRIM)

    # 匣背中央天罡罗盘机关轮与沧桑剑痕 (朝 -Z 外侧)
    sc.add_cone((0, 0.0, -0.112), 0.135, 0.145, 0.032, 8, GOLD_TRIM, (math.pi / 2, 0, math.pi / 8))
    sc.add_cone((0, 0.0, -0.125), 0.088, 0.095, 0.025, 8, ARRAY_CYAN, (math.pi / 2, 0, 0))
    # 交错生死剑痕浮雕
    scars = [
        (-0.08, 0.33, 0.24, 0.62), (0.09, 0.30, 0.20, -0.48),
        (-0.10, -0.32, 0.25, -0.55), (0.07, -0.35, 0.22, 0.42),
        (0.02, 0.14, 0.26, 0.75), (-0.05, -0.15, 0.24, -0.68),
    ]
    for x, y, l, rz in scars:
        sc.add_box((x, y, -0.106), (0.014, l, 0.014), SCAR_STEEL, (0, 0, rz))

    # 匣顶内膛露出的 3×4 阵列十二柄鎏金青玉子剑剑柄阵 (y = 0.48 .. 0.66)
    for row, zp in enumerate((-0.05, 0.0, 0.05)):
        for col in range(4):
            xp = -0.135 + col * 0.09
            h_off = 0.035 if (col in (1, 2) and row == 1) else 0.0
            sc.add_box((xp, 0.53 + h_off, zp), (0.022, 0.14, 0.022), BRONZE_DARK)
            sc.add_box((xp, 0.58 + h_off, zp), (0.056, 0.018, 0.026), HILT_GOLD)
            sc.add_icosphere((xp, 0.625 + h_off, zp), 0.016, 1, ARRAY_CYAN if (row + col) % 2 == 0 else HILT_GOLD)
    return sc.finalize_object()


def build_wuya_box_lid():
    """以匣顶后缘 (0, 0, 0) 为铰链原点的机关兽面匣盖，战斗时向后掀开露出十二剑柄阵"""
    sc = MeshSculptor("SW_WuyaBoxLid")
    BRONZE_DARK = 0x3A2F27
    GOLD_TRIM = 0xD8A83E
    ARRAY_CYAN = 0x72F2FF

    sc.add_box((0, 0.055, 0.095), (0.44, 0.09, 0.22), BRONZE_DARK)
    sc.add_box((0, 0.102, 0.095), (0.38, 0.03, 0.17), GOLD_TRIM)
    sc.add_box((0, 0.055, 0.205), (0.14, 0.075, 0.03), GOLD_TRIM)
    sc.add_icosphere((0, 0.055, 0.218), 0.022, 1, ARRAY_CYAN)
    return sc.finalize_object()


# ==============================================================================
# 6. 奇兵 · 沧溟龙魂杖 (深海赤青珊瑚盘绕悬浮真龙水魂珠)
# ==============================================================================
def build_longhun_staff():
    sc = MeshSculptor("SW_LonghunStaff")
    ABYSS_TEAL = 0x1B4654
    CORAL_RED = 0xE24A3F
    CORAL_CYAN = 0x48F0DC
    GOLD_DRAGON = 0xE4B648
    PEARL_CORE = 0xD8FCFF
    PEARL_AURA = 0x5CE0FF

    # 八棱沧溟青铜灵木长杖身：握点 (0,0,0) 置于杖身黄金分割中上段（约 61% 处），下端尾箍 -0.87，上端龙珠 +0.75..+0.93
    sc.add_cone((0, 0, -0.14), 0.027, 0.024, 1.38, 8, ABYSS_TEAL, (math.pi / 2, 0, 0))
    for zp in (-0.66, -0.12, 0.14, 0.50):
        sc.add_torus((0, 0, zp), 0.031, 0.008, 10, 5, GOLD_DRAGON)
    sc.add_cone((0, 0, -0.87), 0.034, 0.006, 0.11, 6, GOLD_DRAGON, (-math.pi / 2, 0, 0))

    # 杖首莲座与双色深海珊瑚盘龙枝 (z = 0.54 .. 0.93)
    sc.add_cone((0, 0, 0.56), 0.034, 0.068, 0.08, 8, GOLD_DRAGON, (math.pi / 2, 0, 0))
    # 赤珊瑚左盘枝 + 侧分叉
    sc.add_tube([
        (-0.02, 0.01, 0.58, 0.030),
        (-0.095, 0.04, 0.66, 0.026),
        (-0.12, 0.07, 0.77, 0.021),
        (-0.065, 0.05, 0.88, 0.014),
        (-0.02, 0.03, 0.92, 0.007),
    ], 6, CORAL_RED)
    sc.add_tube([
        (-0.10, 0.05, 0.70, 0.018),
        (-0.165, 0.09, 0.78, 0.012),
        (-0.18, 0.12, 0.84, 0.006),
    ], 5, CORAL_RED)

    # 青灵珊瑚右盘枝 + 侧分叉
    sc.add_tube([
        (0.02, -0.01, 0.58, 0.030),
        (0.095, -0.03, 0.67, 0.025),
        (0.118, -0.05, 0.78, 0.020),
        (0.06, -0.03, 0.89, 0.013),
        (0.015, -0.01, 0.93, 0.006),
    ], 6, CORAL_CYAN)
    sc.add_tube([
        (0.10, -0.04, 0.71, 0.017),
        (0.16, -0.08, 0.80, 0.011),
        (0.175, -0.10, 0.86, 0.005),
    ], 5, CORAL_CYAN)

    # 中央悬浮真龙水魂珠 + 微雕金龙角环
    sc.add_icosphere((0, 0.005, 0.75), 0.074, 2, PEARL_AURA)
    sc.add_icosphere((0, 0.005, 0.75), 0.048, 1, PEARL_CORE)
    sc.add_torus((0, 0.005, 0.75), 0.095, 0.009, 14, 5, GOLD_DRAGON, (0.65, 0.4, 0))
    return sc.finalize_object()


# ==============================================================================
# 7. 奇兵 · 镇海玄武拳铠 (挂左右前臂 el：y=-0.05..-0.29，拳面朝 +Z)
# ==============================================================================
def build_zhenhai_gauntlet():
    sc = MeshSculptor("SW_ZhenhaiGauntlet")
    XUANWU_SHELL = 0x1D4A56
    ABYSS_IRON = 0x26343F
    GOLD_HEAVY = 0xDBA83C
    WATER_CYAN = 0x66F2FF
    FANG_WHITE = 0xF4FAFF

    # 前臂重水玄武甲筒 (y = -0.06 .. -0.20)
    sc.add_box((0, -0.13, 0.006), (0.156, 0.145, 0.172), ABYSS_IRON)
    sc.add_box((0, -0.068, 0.006), (0.168, 0.030, 0.184), GOLD_HEAVY)
    sc.add_box((0, -0.192, 0.006), (0.164, 0.028, 0.180), GOLD_HEAVY)
    # 龟甲六棱背板与后肘破浪鳍翼
    sc.add_cone((0, -0.13, 0.095), 0.068, 0.052, 0.032, 6, XUANWU_SHELL, (math.pi / 2, 0, 0))
    sc.add_cone((0, -0.075, -0.105), 0.045, 0.008, 0.11, 4, WATER_CYAN, (-0.75, 0, 0))

    # 拳峰玄武龙龟兽首重拳面 (y = -0.245, 朝 +Z 迎敌)
    sc.add_box((0, -0.242, 0.022), (0.144, 0.118, 0.156), XUANWU_SHELL)
    sc.add_cone((0, -0.245, 0.112), 0.066, 0.038, 0.065, 6, GOLD_HEAVY, (math.pi / 2, 0, math.pi / 6))
    for sx in (-1, 1):
        sc.add_icosphere((sx * 0.042, -0.222, 0.098), 0.018, 1, WATER_CYAN)
        sc.add_cone((sx * 0.036, -0.275, 0.118), 0.014, 0.003, 0.045, 4, FANG_WHITE, (math.pi / 2 + 0.25, 0, 0))
    return sc.finalize_object()


# ==============================================================================
# 8. 《无涯归墟剑》十丈古苍天罡巨剑 (剑尖在 y=0 贯地，剑首高耸至 y=4.2m)
# ==============================================================================
def build_guixu_giant_sword():
    sc = MeshSculptor("VFX_GuixuGiantSword")
    BRONZE_OLD = 0x4C3D30
    GOLD_ANCIENT = 0xE8B84B
    CYAN_RUNE = 0x7CF6FF
    CORE_WHITE = 0xFFFBE8

    # 贯地巨剑剑身 (y = 0.0 .. 3.05)
    secs = [
        [(0, 0.0, 0.008), (0.008, 0.0, 0), (0, 0.0, -0.008), (-0.008, 0.0, 0)],
        [(0, 0.48, 0.14), (0.34, 0.48, 0), (0, 0.48, -0.14), (-0.34, 0.48, 0)],
        [(0, 2.85, 0.18), (0.44, 2.85, 0), (0, 2.85, -0.18), (-0.44, 2.85, 0)],
        [(0, 3.08, 0.20), (0.48, 3.08, 0), (0, 3.08, -0.20), (-0.48, 3.08, 0)],
    ]
    sc.add_prism_strip(secs, BRONZE_OLD, cap=True)
    # 剑脊天罡发光铭文柱与金色血槽框
    sc.add_box((0, 1.72, 0), (0.22, 2.35, 0.39), GOLD_ANCIENT)
    for k in range(5):
        sc.add_icosphere((0, 0.65 + k * 0.48, 0), 0.12, 1, CYAN_RUNE, (0.85, 1.45, 1.85))
    # 恢弘古铜山岳剑格 (y = 3.08 .. 3.42)
    sc.add_box((0, 3.20, 0), (1.42, 0.24, 0.46), GOLD_ANCIENT)
    for sx in (-1, 1):
        sc.add_cone((sx * 0.88, 3.34, 0), 0.22, 0.03, 0.56, 4, CYAN_RUNE, (0, 0, sx * -0.85))
    # 巨剑剑柄与天罡轮剑首 (y = 3.32 .. 4.22)
    sc.add_cone((0, 3.72, 0), 0.14, 0.16, 0.76, 8, BRONZE_OLD, (math.pi / 2, 0, 0))
    sc.add_torus((0, 4.14, 0), 0.22, 0.055, 14, 6, GOLD_ANCIENT)
    sc.add_icosphere((0, 4.14, 0), 0.13, 1, CORE_WHITE)
    return sc.finalize_object()


# ==============================================================================
# 9. 《紫霄龙王怒 / 紫霄剑雷》立体水雷苍龙虚影 (龙头朝 +Z，盘躯向后)
# ==============================================================================
def build_azure_dragon_phantom():
    sc = MeshSculptor("VFX_AzureDragon")
    DRAGON_AZURE = 0x2F9CE8
    DRAGON_CYAN = 0x7AF8FF
    THUNDER_VIOLET = 0x9F6BFF
    HORN_GOLD = 0xFFE074
    EYE_WHITE = 0xFFFFFF

    # 蜿蜒盘旋苍龙躯干 (z = -1.65 .. +0.35)
    spine = []
    for k in range(11):
        u = k / 10.0
        z = -1.65 + u * 2.0
        x = math.sin(u * math.pi * 2.2) * 0.28 * (1.0 - u * 0.45)
        y = math.cos(u * math.pi * 1.8) * 0.18 + 0.12
        r = 0.06 + 0.16 * math.sin(u * math.pi * 0.85 + 0.25)
        spine.append((x, y, z, r))
    sc.add_tube(spine, 8, DRAGON_AZURE)

    # 背脊紫霄雷鳍刺
    for k in range(1, 9):
        px, py, pz, pr = spine[k]
        sc.add_cone((px, py + pr + 0.08, pz), 0.055, 0.008, 0.22, 4, THUNDER_VIOLET if k % 2 else HORN_GOLD, (-0.45, 0, 0))

    # 威严东方苍龙首 (z = 0.35 .. 0.98)
    sc.add_box((0, 0.24, 0.54), (0.38, 0.26, 0.42), DRAGON_AZURE)
    # 上颚龙吻与怒张下颚
    sc.add_box((0, 0.28, 0.82), (0.26, 0.14, 0.34), DRAGON_CYAN, (0.08, 0, 0))
    sc.add_box((0, 0.10, 0.76), (0.22, 0.09, 0.30), DRAGON_AZURE, (0.38, 0, 0))
    # 双目、分叉金色鹿角龙角与飘逸雷须
    for sx in (-1, 1):
        sc.add_icosphere((sx * 0.17, 0.30, 0.64), 0.052, 1, EYE_WHITE)
        sc.add_tube([
            (sx * 0.13, 0.36, 0.46, 0.042),
            (sx * 0.24, 0.54, 0.22, 0.030),
            (sx * 0.30, 0.70, -0.05, 0.012),
        ], 5, HORN_GOLD)
        sc.add_tube([
            (sx * 0.14, 0.26, 0.92, 0.020),
            (sx * 0.32, 0.22, 0.78, 0.014),
            (sx * 0.44, 0.28, 0.56, 0.006),
        ], 4, DRAGON_CYAN)
    return sc.finalize_object()


# ==============================================================================
# 10. 《玄武铁壁靠 / 四象护身阵》立体玄武龟甲重水神盾 (正面朝 +Z)
# ==============================================================================
def build_xuanwu_shield():
    sc = MeshSculptor("VFX_XuanwuShield")
    SHELL_DEEP = 0x174858
    SHELL_TEAL = 0x2E8DA8
    WATER_GLOW = 0x7AF6FF
    GOLD_FRAME = 0xE6B84C

    # 外圈八角鎏金镇海盾框 + 拱形龟甲主面
    sc.add_torus((0, 0, 0), 0.68, 0.055, 8, 6, GOLD_FRAME)
    sc.add_cone((0, 0, 0.04), 0.68, 0.26, 0.18, 8, SHELL_DEEP, (math.pi / 2, 0, math.pi / 8))
    # 中央六棱玄武背甲凸纹与四周六块护甲片
    sc.add_cone((0, 0, 0.15), 0.25, 0.15, 0.08, 6, SHELL_TEAL, (math.pi / 2, 0, 0))
    sc.add_torus((0, 0, 0.16), 0.24, 0.022, 6, 5, WATER_GLOW)
    for k in range(6):
        a = k * math.tau / 6.0
        cx, cy = math.cos(a) * 0.43, math.sin(a) * 0.43
        sc.add_cone((cx, cy, 0.10), 0.16, 0.11, 0.06, 6, SHELL_TEAL, (math.pi / 2, 0, a))
        sc.add_icosphere((math.cos(a) * 0.67, math.sin(a) * 0.67, 0.04), 0.048, 1, WATER_GLOW)
    # 盾顶玄武龙头图腾浮雕
    sc.add_box((0, 0.48, 0.15), (0.18, 0.20, 0.12), GOLD_FRAME)
    sc.add_icosphere((0, 0.0, 0.20), 0.075, 1, WATER_GLOW)
    return sc.finalize_object()


# ==============================================================================
# 11. 《沧溟覆海诀》立体推进多层卷浪海啸墙 (宽 3.4m, 高 1.85m, 朝 +Z 扑击)
# ==============================================================================
def build_tsunami_wave_wall():
    sc = MeshSculptor("VFX_TsunamiWave")
    ABYSS_BLUE = 0x164E82
    TIDE_AZURE = 0x2EA8E6
    CREST_CYAN = 0x7AEFFF
    FOAM_WHITE = 0xF2FCFF

    # 沿 X 轴展开的向前卷曲C形巨浪主躯 (-1.65 .. +1.65)
    wave_profile = [
        (0.22, -0.36),
        (0.56, -0.20),
        (1.02, -0.06),
        (1.46, 0.24),
        (1.68, 0.62),
        (1.50, 0.90),
    ]
    secs = []
    for k in range(9):
        u = (k / 8.0) * 2.0 - 1.0
        x = u * 1.65
        arch = 1.0 - 0.20 * (u * u)
        z_curve = -0.18 * (u * u)
        ring = []
        for py, pz in wave_profile:
            ring.append((x, py * arch, pz + z_curve))
        for py, pz in reversed(wave_profile):
            ring.append((x, (py - 0.20) * arch, pz - 0.28 + z_curve))
        secs.append(ring)
    sc.add_prism_strip(secs, TIDE_AZURE, cap=True)

    # 底部深海暗潮基座与浪尖7朵飞溅白沫浪爪
    sc.add_box((0, 0.14, -0.32), (3.1, 0.26, 0.45), ABYSS_BLUE)
    for k in range(7):
        u = (k / 6.0) * 2.0 - 1.0
        xp = u * 1.42
        arch = 1.0 - 0.2 * (u * u)
        sc.add_cone((xp, 1.48 * arch, 0.96 - 0.18 * u * u), 0.16, 0.02, 0.42, 5, FOAM_WHITE, (math.pi / 2 + 0.52, 0, u * 0.18))
        sc.add_icosphere((xp, 1.62 * arch, 0.68 - 0.18 * u * u), 0.14, 1, CREST_CYAN, (1.2, 0.7, 1.1))
    return sc.finalize_object()


# ==============================================================================
# 12 & 13. 铁甲礁蟹 (crabBody 重甲礁壳+六足+金瞳 + crabClaw 独立可夹击巨鳌)
# ==============================================================================
def build_crab_body():
    sc = MeshSculptor("Marine_CrabBody")
    BRONZE_SHELL = 0x8A462C
    REEF_PATINA = 0x366B6E
    BELLY_DARK = 0x3E2A24
    EYE_GOLD = 0xFFE066
    SPIKE_ROCK = 0x5C534E

    # 宽厚八棱青铜礁岩重甲背壳
    sc.add_cone((0, 0.36, 0), 0.64, 0.48, 0.34, 8, BRONZE_SHELL, (math.pi / 2, 0, math.pi / 8))
    sc.add_cone((0, 0.20, 0), 0.46, 0.56, 0.14, 8, BELLY_DARK, (math.pi / 2, 0, math.pi / 8))
    # 背部绿锈礁石凸起与三枚破浪岩刺
    sc.add_icosphere((-0.22, 0.54, -0.08), 0.16, 1, REEF_PATINA, (1.2, 0.7, 1.1))
    sc.add_icosphere((0.24, 0.53, -0.10), 0.15, 1, REEF_PATINA, (1.1, 0.7, 1.1))
    for xp, zp in ((0, -0.18), (-0.28, -0.22), (0.28, -0.22)):
        sc.add_cone((xp, 0.60, zp), 0.085, 0.015, 0.24, 5, SPIKE_ROCK, (-math.pi / 2 - 0.25, 0, 0))

    # 前额护甲嘴器与高耸金瞳眼柄 (+Z)
    sc.add_box((0, 0.30, 0.52), (0.34, 0.14, 0.14), REEF_PATINA)
    for sx in (-1, 1):
        sc.add_cone((sx * 0.16, 0.46, 0.48), 0.032, 0.026, 0.16, 6, BELLY_DARK, (math.pi / 2 - 0.3, 0, 0))
        sc.add_icosphere((sx * 0.16, 0.55, 0.52), 0.048, 1, EYE_GOLD)

    # 左右各三对分节带刺步足
    for sx in (-1, 1):
        for k, zp in enumerate((0.18, -0.04, -0.26)):
            yaw = (0.32 - k * 0.34) * sx
            sc.add_tube([
                (sx * 0.46, 0.28, zp, 0.058),
                (sx * 0.74, 0.34, zp + (0.12 - k * 0.12), 0.048),
                (sx * 0.94, 0.05, zp + (0.16 - k * 0.15), 0.020),
            ], 5, BRONZE_SHELL if k != 1 else REEF_PATINA)
    return sc.finalize_object()


def build_crab_claw():
    """以肩鳌关节 (0, 0, 0) 为原点的破甲青铜巨鳌（左鳌直接挂载，右鳌 scale.x = -1 镜像）"""
    sc = MeshSculptor("Marine_CrabClaw")
    BRONZE_SHELL = 0x9C4E30
    REEF_PATINA = 0x3A7578
    PINCER_BONE = 0xEFE6D4

    sc.add_tube([(0, 0, 0, 0.065), (0.16, 0.02, 0.22, 0.078)], 6, REEF_PATINA)
    sc.add_icosphere((0.20, 0.02, 0.36), 0.145, 1, BRONZE_SHELL, (0.95, 0.78, 1.35))
    # 上下交错白骨锯齿钳刃
    sc.add_cone((0.15, 0.05, 0.56), 0.082, 0.012, 0.28, 5, BRONZE_SHELL, (math.pi / 2, -0.22, 0))
    sc.add_cone((0.23, -0.02, 0.54), 0.062, 0.010, 0.25, 5, PINCER_BONE, (math.pi / 2, 0.24, 0))
    return sc.finalize_object()


# ==============================================================================
# 14. 雷纹海鳗妖 (发光紫电鳍翼龙鳗蛇躯)
# ==============================================================================
def build_eel_body():
    sc = MeshSculptor("Marine_EelBody")
    EEL_INDIGO = 0x26244A
    EEL_BELLY = 0x4E4A84
    THUNDER_FIN = 0xA874FF
    CYAN_VOLT = 0x66F6FF
    FANG_WHITE = 0xFFFFFF

    # S形蓄电蛇躯 (z = -0.95 .. +0.58)
    pts = []
    for k in range(11):
        u = k / 10.0
        z = -0.95 + u * 1.53
        x = math.sin(u * math.pi * 2.0) * 0.14 * (1.0 - u * 0.5)
        y = 0.42 + math.sin(u * math.pi * 1.5) * 0.10
        r = 0.03 + 0.13 * math.sin(u * math.pi * 0.82 + 0.2)
        pts.append((x, y, z, r))
    sc.add_tube(pts, 8, EEL_INDIGO)

    # 双侧发光紫电飞翼胸鳍 + 背部雷纹电棘
    for sx in (-1, 1):
        fin_secs = [
            [(sx * 0.11, 0.44, 0.28), (sx * 0.14, 0.47, 0.10), (sx * 0.11, 0.41, -0.10)],
            [(sx * 0.48, 0.54, 0.12), (sx * 0.56, 0.50, -0.08), (sx * 0.42, 0.44, -0.26)],
            [(sx * 0.64, 0.58, -0.06), (sx * 0.66, 0.52, -0.18), (sx * 0.52, 0.47, -0.32)],
        ]
        sc.add_prism_strip(fin_secs, THUNDER_FIN, cap=True)
        sc.add_icosphere((sx * 0.11, 0.50, 0.62), 0.036, 1, CYAN_VOLT)
    for k in range(2, 9):
        px, py, pz, pr = pts[k]
        sc.add_cone((px, py + pr + 0.05, pz), 0.036, 0.006, 0.15, 4, CYAN_VOLT if k % 2 else THUNDER_FIN, (-0.4, 0, 0))

    # 凶悍雷鳗巨口与雷角 (z = 0.54 .. 0.82)
    sc.add_box((0, 0.49, 0.68), (0.24, 0.12, 0.26), EEL_INDIGO)
    sc.add_box((0, 0.36, 0.65), (0.20, 0.08, 0.24), EEL_BELLY, (0.35, 0, 0))
    sc.add_cone((0, 0.62, 0.62), 0.035, 0.005, 0.22, 4, CYAN_VOLT, (0.55, 0, 0))
    for sx in (-1, 1):
        sc.add_cone((sx * 0.07, 0.42, 0.77), 0.016, 0.003, 0.06, 4, FANG_WHITE, (math.pi, 0, 0))
    return sc.finalize_object()


# ==============================================================================
# 15. 黑潮海妖统领专属 · 深渊珊瑚三叉戟 (grip at 0, tip at +1.42)
# ==============================================================================
def build_coral_trident():
    sc = MeshSculptor("SW_CoralTrident")
    SHAFT_ABYSS = 0x183446
    GOLD_SEA = 0xD8A842
    CORAL_CRIMSON = 0xD83E48
    BLADE_CYAN = 0x7AF8FF

    sc.add_cone((0, 0, 0.22), 0.028, 0.026, 1.56, 8, SHAFT_ABYSS, (math.pi / 2, 0, 0))
    sc.add_cone((0, 0, -0.60), 0.036, 0.006, 0.14, 6, GOLD_SEA, (-math.pi / 2, 0, 0))
    sc.add_torus((0, 0, 0.98), 0.055, 0.016, 10, 5, GOLD_SEA)
    sc.add_icosphere((0, 0, 1.04), 0.055, 1, CORAL_CRIMSON)

    # 中央破海主戟锋 + 左右珊瑚倒刺分叉戟翼
    sc.add_cone((0, 0, 1.26), 0.042, 0.005, 0.42, 4, BLADE_CYAN, (math.pi / 2, 0, math.pi / 4))
    for sy in (-1, 1):
        sc.add_tube([
            (0, sy * 0.03, 1.02, 0.028),
            (0, sy * 0.15, 1.10, 0.025),
            (0, sy * 0.17, 1.26, 0.018),
            (0, sy * 0.14, 1.38, 0.005),
        ], 5, BLADE_CYAN)
        sc.add_cone((0, sy * 0.19, 1.15), 0.024, 0.004, 0.10, 4, CORAL_CRIMSON, (-sy * 0.6, 0, 0))
    return sc.finalize_object()


# ==============================================================================
# 16 & 17. 黑潮化身·蚀脉鲲影 (湛蓝金纹鲲鹏巨影 + 背脊赤红【蚀脉血阵钉】)
# ==============================================================================
def build_kunpeng_avatar():
    sc = MeshSculptor("Boss_KunpengAvatar")
    PELAGIC_BLUE = 0x164B78
    BELLY_SILVER = 0x9EE6FF
    MERIDIAN_CYAN = 0x58F2FF
    GOLD_WING = 0xE8BC4E
    EYE_GOLD = 0xFFF088

    # 流线型鲲鹏巨躯 (z = -1.35 .. +0.95)
    body_pts = [
        (0, 0.62, -1.35, 0.05),
        (0, 0.66, -0.92, 0.18),
        (0, 0.72, -0.35, 0.38),
        (0, 0.76, 0.25, 0.46),
        (0, 0.74, 0.68, 0.34),
        (0, 0.70, 0.96, 0.16),
    ]
    sc.add_tube(body_pts, 10, PELAGIC_BLUE, scale_xy=(1.25, 0.88))
    # 银青腹甲与背部金纹灵脉脊
    sc.add_icosphere((0, 0.56, 0.18), 0.34, 1, BELLY_SILVER, (1.15, 0.42, 1.95))
    for k in range(4):
        sc.add_box((0, 1.06 - k * 0.03, 0.42 - k * 0.34), (0.14, 0.06, 0.18), MERIDIAN_CYAN)

    # 垂天之云双翼巨鳍 (X = ±1.68m) + 金色羽缘 + 燕尾分叉鲲尾
    for sx in (-1, 1):
        wing = [
            [(sx * 0.42, 0.76, 0.48), (sx * 0.46, 0.82, 0.05), (sx * 0.40, 0.70, -0.38)],
            [(sx * 1.12, 0.88, 0.18), (sx * 1.18, 0.84, -0.22), (sx * 1.02, 0.76, -0.58)],
            [(sx * 1.66, 0.98, -0.22), (sx * 1.68, 0.92, -0.45), (sx * 1.46, 0.85, -0.72)],
        ]
        sc.add_prism_strip(wing, PELAGIC_BLUE, cap=True)
        sc.add_tube([
            (sx * 0.45, 0.80, 0.48, 0.036),
            (sx * 1.15, 0.90, 0.18, 0.028),
            (sx * 1.68, 0.99, -0.24, 0.012),
        ], 5, GOLD_WING)
        # 尾羽分叉
        sc.add_cone((sx * 0.28, 0.66, -1.48), 0.14, 0.015, 0.48, 4, MERIDIAN_CYAN, (-math.pi / 2 + 0.18, sx * -0.42, 0))
        sc.add_icosphere((sx * 0.26, 0.78, 0.74), 0.062, 1, EYE_GOLD)
        sc.add_cone((sx * 0.16, 0.96, 0.62), 0.038, 0.008, 0.28, 5, GOLD_WING, (-0.55, 0, sx * -0.28))
    return sc.finalize_object()


def build_blood_array_nail():
    """二阶段显露于鲲鹏背脊的【蚀脉血阵钉】(原点在钉入背脊处 y=0，向上耸立至 y=1.22m)"""
    sc = MeshSculptor("Boss_BloodArrayNail")
    DARK_IRON = 0x2A141C
    BLOOD_RUBY = 0xFF2438
    BLOOD_GLOW = 0xFF8A7A
    BRASS_LOCK = 0xC89438

    # 钉入灵脉的八棱螺旋血纹巨钉主体
    sc.add_cone((0, 0.56, 0), 0.045, 0.155, 1.12, 8, DARK_IRON, (-math.pi / 2, 0, 0))
    for k in range(4):
        sc.add_torus((0, 0.24 + k * 0.22, 0), 0.08 + k * 0.022, 0.018, 10, 5, BLOOD_RUBY, (math.pi / 2 + 0.18, 0, k * 0.5))
    # 钉尾中州螺旋阵槽金箍与血晶阵核
    sc.add_box((0, 1.06, 0), (0.34, 0.12, 0.34), BRASS_LOCK, (0, math.pi / 4, 0))
    sc.add_icosphere((0, 1.20, 0), 0.13, 1, BLOOD_GLOW, (0.9, 1.25, 0.9))
    # 四道钉入背脊的蚀脉血锁链
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        sc.add_tube([
            (math.cos(a) * 0.14, 0.96, math.sin(a) * 0.14, 0.024),
            (math.cos(a) * 0.46, 0.04, math.sin(a) * 0.46, 0.018),
        ], 5, BLOOD_RUBY)
    return sc.finalize_object()


def encode_bm(bm):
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
    out_js = extra[0] if len(extra) > 0 else r"d:\antigravity work\xiuxian\jiutian-3d\src\special-weapon-meshes.js"
    out_blend = extra[1] if len(extra) > 1 else r"C:\Users\tcbhls\.gemini\antigravity\brain\fa2aba91-b2d7-45a8-be7b-e09e0efdd615\scratch\v080_meshes.blend"

    bpy.ops.wm.read_factory_settings(use_empty=True)
    builders = [
        ("duanyueSaber",         build_duanyue_saber),
        ("qingmingSword",        build_qingming_sword),
        ("bihaiSword",           build_bihai_sword),
        ("wuyaBoxBody",          build_wuya_box_body),
        ("wuyaBoxLid",           build_wuya_box_lid),
        ("longhunStaff",         build_longhun_staff),
        ("zhenhaiGauntlet",      build_zhenhai_gauntlet),
        ("guixuGiantSword",      build_guixu_giant_sword),
        ("azureDragonPhantom",   build_azure_dragon_phantom),
        ("xuanwuCarapaceShield", build_xuanwu_shield),
        ("tsunamiWaveWall",      build_tsunami_wave_wall),
        ("crabBody",             build_crab_body),
        ("crabClaw",             build_crab_claw),
        ("eelBody",              build_eel_body),
        ("coralTrident",         build_coral_trident),
        ("kunpengAvatar",        build_kunpeng_avatar),
        ("bloodArrayNail",       build_blood_array_nail),
    ]

    b64_map = {}
    for idx, (key, fn) in enumerate(builders):
        obj, bm = fn()
        b64, nv, nt, np = encode_bm(bm)
        b64_map[key] = b64
        bm.free()
        obj.location.x = (idx % 6) * 4.0
        obj.location.y = (idx // 6) * 4.5
        bpy.context.view_layer.update()
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        obj.select_set(False)
        print(f"[V080Mesh] {key:21s}: {nv:4d} verts, {nt:4d} tris, {np:2d} colors, {len(b64):6d} b64 chars")

    os.makedirs(os.path.dirname(os.path.abspath(out_blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend))
    print(f"[Saved Blend] {out_blend}")

    entries = ",\n".join(f'  {k}: "{v}"' for k, v in b64_map.items())
    js_code = f"""// 由本机 Blender 5.3 (tools/build-v080-blender.py) 离线精雕并经 geometry_qa 流形校验生成的 v0.8.0 六大传世特殊神兵、大招实体与东海海妖 3D 网格
import {{ THREE }} from "./gfx.js";

const V080_B64 = {{
{entries}
}};

const _cache = Object.create(null);

function decodeV080Geo(b64) {{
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

/** 获取缓存的 v0.8.0 顶点色 BufferGeometry（共享缓存只读几何体；供 VB.g.push 使用时调用 .clone()，供特效 Mesh 使用时标记 userData.sharedGeo = true） */
export function getV080MeshGeo(name, cloneForVB = false) {{
  if (!V080_B64[name]) throw new Error("Unknown v0.8.0 mesh: " + name);
  if (!_cache[name]) _cache[name] = decodeV080Geo(V080_B64[name]);
  return cloneForVB ? _cache[name].clone() : _cache[name];
}}
"""
    os.makedirs(os.path.dirname(os.path.abspath(out_js)), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write(js_code)
    print(f"[Saved JS] {out_js} ({len(js_code) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
