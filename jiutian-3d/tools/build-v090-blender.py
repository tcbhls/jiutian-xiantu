# -*- coding: utf-8 -*-
"""
使用本机 Blender 5.3 (bpy + bmesh) 离线精雕《九天仙途·青云篇》v0.9.0 第四章《百城风云》全套 16 件传世神兵、元婴大招实体与首领生物 3D 顶点色闭合流形网格：
  [第四章神兵与五阶混元本命神兵]
  1. ruyiStage5           — 第五阶【混元·如意金箍棒】（赤金龙鳞流火棒身 + 熔岩金篆 + 首尾盘龙吞火金箍）
  2. hunyuanApe           — 《身外化身·千钧棒阵》与五阶连段协击的 3D 赤金战猿毫毛分身虚影
  3. pojunSword           — 仙兵【破军庚金剑】（凌厉白金锋矢宽刃 + 白虎吞口庚金剑格）
  4. pojunLanceHead       — 《破军冲阵斩》立体白金巨剑锋矢冲锋锥
  5. shoumenSpear         — 英魂【守门破阵枪】（首把玩家长枪：百炼战痕枪杆 + 吞口金龙 + 赤红枪缨 + 破甲龙牙枪尖）
  6. shoumenWarBanner     — 《一夫当关·镇城域》立体守城铁血战旗
  7. fenshaScimitar       — 凶兵【血影焚沙双刃】（首把玩家双弯刀：西域赤金血纹大弯刀 + 狼牙护手）
  [第四章元婴新功法 3D 实体]
  8. taixuSwordGate       — 《太虚万剑朝宗》立体太虚青玉飞仙剑门
  9. starMeteor           — 《周天星陨术》嵌紫金星火矿脉的天外巨陨石
  10. bronzeDragonPillar  — 《天机困龙阵》立体青铜蟠龙浮雕镇魔阵柱
  [第四章首领与特色生物 3D 网格]
  11. yanmoTorso          — 赤焰裂谷【炎魔·焚心】熔岩裂纹魔躯（嵌地心火髓晶核与火山双肩）
  12. yanmoHead           — 赤焰裂谷【炎魔·焚心】盘曲赤金火角魔首
  13. kuguHalberd         — 白骨荒漠【枯骨将军】专属幽冥鬼火方天画戟
  14. kuguHead            — 白骨荒漠【枯骨将军】古战盔骷髅鬼火首级
  15. beastKingArmor      — 青云镇兽潮【赤焰裂山妖王】重甲攻城战具与熔岩背棘
  16. beastKingHorns      — 青云镇兽潮【赤焰裂山妖王】巨型双曲破城赤金炎角面甲
  17. sandCamel           — 黄沙城阿古驿站旁的双峰老骆驼“沙驹”

输出：
  - src/ch4-meshes.js
  - scratch/v090_meshes.blend（供 geometry_qa.py 严格流形体检，确保 0 非流形边）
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
    """基于 Blender bmesh 的闭合流形多零件雕塑构建器（严格零非流形边）"""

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
        mat = bpy.data.materials.get("V090_VC_Mat")
        if mat is None:
            mat = bpy.data.materials.new("V090_VC_Mat")
            mat.use_nodes = True
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj, self.bm


# ==============================================================================
# 1. 第五阶【混元·如意金箍棒】 (grip at 0, shaft along +Z: -0.56 .. +1.16)
# ==============================================================================
def build_ruyi_stage5():
    sc = MeshSculptor("CH4_RuyiStage5")
    CRIMSON_CORE = 0x8A1812
    MAGMA_RED = 0xD93818
    FLAME_ORANGE = 0xFF7B24
    ROYAL_GOLD = 0xF5C242
    BRIGHT_GOLD = 0xFFF09E
    DARK_BRONZE = 0x4A2216

    # 赤金混元主棒胎（10棱柱，沿 +Z 延伸）
    sc.add_cone((0, 0, 0.28), 0.036, 0.038, 1.48, 10, CRIMSON_CORE)
    # 握把防滑乌金龙纹箍段
    sc.add_cone((0, 0, 0.02), 0.039, 0.039, 0.30, 10, DARK_BRONZE)
    for gz in (-0.13, 0.17):
        sc.add_torus((0, 0, gz), 0.041, 0.008, 10, 5, ROYAL_GOLD)

    # 双股交错盘绕的赤金龙鳞流火凸脊
    for strand in (0, 1):
        pts = []
        for i in range(13):
            u = i / 12.0
            z = -0.34 + u * 1.18
            ang = u * math.tau * 1.75 + strand * math.pi
            rr = 0.040
            pts.append((rr * math.cos(ang), rr * math.sin(ang), z, 0.009))
        sc.add_tube(pts, 5, FLAME_ORANGE if strand == 0 else ROYAL_GOLD)

    # 棒心正面 5 枚立体熔岩金篆符印
    for k in range(5):
        zk = 0.28 + k * 0.095
        sc.add_box((0, 0.041, zk), (0.028, 0.010, 0.058), BRIGHT_GOLD)
        sc.add_box((0, 0.045, zk), (0.016, 0.006, 0.032), FLAME_ORANGE)

    # 首尾双端：多层紧箍盘龙吞火浮雕金箍 + 四翼混元火冠 + 莲焰封头
    for end_sign, zc, sc_f in ((-1, -0.44, 0.92), (1, 0.98, 1.06)):
        sc.add_cone((0, 0, zc), 0.054 * sc_f, 0.058 * sc_f, 0.22, 10, ROYAL_GOLD)
        sc.add_cone((0, 0, zc), 0.062 * sc_f, 0.062 * sc_f, 0.08, 10, MAGMA_RED)
        for dz in (-0.09, 0.0, 0.09):
            sc.add_torus((0, 0, zc + dz), 0.060 * sc_f, 0.010 * sc_f, 10, 5, BRIGHT_GOLD)
        # 四向腾跃龙翼火棘
        for wi in range(4):
            wa = wi * math.pi / 2 + 0.38
            wx, wy = math.cos(wa) * 0.066 * sc_f, math.sin(wa) * 0.066 * sc_f
            sc.add_box(
                (wx, wy, zc + end_sign * 0.03),
                (0.020, 0.034 * sc_f, 0.13 * sc_f),
                FLAME_ORANGE if wi % 2 else BRIGHT_GOLD,
                rot=(end_sign * -0.26 * math.sin(wa), end_sign * 0.26 * math.cos(wa), wa),
            )
        # 封端混元莲焰宝珠
        tip_z = zc + end_sign * 0.145
        sc.add_cone(
            (0, 0, tip_z),
            0.050 * sc_f if end_sign > 0 else 0.022 * sc_f,
            0.022 * sc_f if end_sign > 0 else 0.050 * sc_f,
            0.08,
            8,
            ROYAL_GOLD,
        )
        sc.add_icosphere((0, 0, tip_z + end_sign * 0.045), 0.036 * sc_f, 1, BRIGHT_GOLD, scale=(1.0, 1.0, 1.25))

    return sc.finalize_object()


# ==============================================================================
# 2. 《身外化身·千钧棒阵》3D 赤金战猿毫毛分身虚影 (feet at y=0, facing +Z)
# ==============================================================================
def build_hunyuan_ape():
    sc = MeshSculptor("CH4_HunyuanApe")
    FUR_AMBER = 0xE67E22
    ARMOR_GOLD = 0xFFD25A
    FLAME_RED = 0xFF4E1C
    LIGHT_GOLD = 0xFFF4BD

    # 战猿弓步双腿与战靴（Three.js Y-up：竖直锥绕 X 轴转 -pi/2）
    for sx, fz in ((-1, 0.16), (1, -0.14)):
        sc.add_box((sx * 0.28, 0.10, fz + 0.05), (0.24, 0.18, 0.36), ARMOR_GOLD)
        sc.add_cone((sx * 0.27, 0.44, fz * 0.6), 0.13, 0.16, 0.54, 7, FUR_AMBER, rot=(-math.pi / 2 + 0.16 * (-sx), 0, sx * 0.08))
        sc.add_box((sx * 0.28, 0.48, fz * 0.6 + 0.12), (0.18, 0.22, 0.08), ARMOR_GOLD)

    # 虎皮战裙与混元金甲腰封
    sc.add_cone((0, 0.78, 0.0), 0.44, 0.34, 0.30, 8, FLAME_RED, rot=(-math.pi / 2, 0, 0))
    sc.add_torus((0, 0.91, 0.0), 0.34, 0.055, 10, 5, ARMOR_GOLD, rot=(math.pi / 2, 0, 0))

    # 宽阔战猿胸膛与锁子黄金护心镜
    sc.add_icosphere((0, 1.20, 0.04), 0.40, 1, FUR_AMBER, scale=(1.12, 1.05, 0.84))
    sc.add_cone((0, 1.24, 0.34), 0.18, 0.15, 0.10, 8, LIGHT_GOLD)
    for sx in (-1, 1):
        # 龙头披膊大肩甲
        sc.add_icosphere((sx * 0.48, 1.38, 0.04), 0.20, 1, ARMOR_GOLD, scale=(1.15, 0.78, 1.05), rot=(0, 0, -sx * 0.32))
        sc.add_box((sx * 0.56, 1.44, 0.04), (0.16, 0.08, 0.28), FLAME_RED, rot=(0, 0, -sx * 0.45))

    # 怒吼战猿首 + 火眼金睛 + 凤翅紫金冠双翎
    sc.add_icosphere((0, 1.66, 0.10), 0.27, 1, FUR_AMBER, scale=(1.02, 0.98, 1.06))
    sc.add_box((0, 1.58, 0.32), (0.24, 0.16, 0.18), LIGHT_GOLD)
    for sx in (-1, 1):
        sc.add_box((sx * 0.10, 1.69, 0.35), (0.09, 0.045, 0.06), FLAME_RED, rot=(0, 0, -sx * 0.24))
    sc.add_torus((0, 1.82, 0.08), 0.24, 0.042, 10, 5, ARMOR_GOLD, rot=(math.pi / 2 - 0.12, 0, 0))
    sc.add_cone((0, 1.96, 0.10), 0.16, 0.03, 0.24, 6, LIGHT_GOLD, rot=(-math.pi / 2, 0, 0))
    # 冲天双雉翎弧线后掠
    for sx in (-1, 1):
        plume = [
            (sx * 0.10, 1.92, 0.04, 0.028),
            (sx * 0.24, 2.22, -0.22, 0.024),
            (sx * 0.36, 2.34, -0.66, 0.018),
            (sx * 0.42, 2.24, -1.12, 0.010),
        ]
        sc.add_tube(plume, 4, FLAME_RED if sx > 0 else LIGHT_GOLD)

    # 飞扬猿尾
    tail_pts = [(0.0, 0.84, -0.28, 0.055), (0.16, 1.06, -0.62, 0.048), (0.24, 1.38, -0.82, 0.040), (0.12, 1.62, -0.74, 0.032)]
    sc.add_tube(tail_pts, 5, FUR_AMBER)

    # 高举过顶双手合擎混元巨棒欲劈之势（用 add_tube 精确连贯双肩->双拳与斜擎巨棒）
    for sx in (-1, 1):
        arm_pts = [(sx * 0.44, 1.36, 0.06, 0.13), (sx * 0.34, 1.72, 0.22, 0.12), (sx * 0.18, 2.02, 0.36, 0.11)]
        sc.add_tube(arm_pts, 6, FUR_AMBER)
        sc.add_icosphere((sx * 0.18, 2.02, 0.36), 0.13, 1, LIGHT_GOLD)
    rod_pts = [(-0.95, 1.76, -0.35, 0.062), (0.0, 2.04, 0.38, 0.056), (1.05, 2.34, 1.15, 0.064)]
    sc.add_tube(rod_pts, 8, FLAME_RED)
    sc.add_tube([(-1.12, 1.71, -0.48, 0.092), (-0.82, 1.80, -0.25, 0.088)], 8, LIGHT_GOLD)
    sc.add_tube([(0.88, 2.29, 1.02, 0.090), (1.22, 2.39, 1.28, 0.095)], 8, LIGHT_GOLD)

    return sc.finalize_object()


# ==============================================================================
# 3. 仙兵 · 破军庚金剑 (grip at 0, blade along +Z to +1.12)
# ==============================================================================
def build_pojun_sword():
    sc = MeshSculptor("CH4_PojunSword")
    STAR_IRON = 0x2A2F3D
    PLATINUM = 0xF2F6FF
    GENG_GOLD = 0xF4C44E
    PALE_GOLD = 0xFFF3B8
    AMBER_GEM = 0xFF8C28

    # 剑柄与八棱白虎剑首（沿 +Z）
    sc.add_cone((0, 0, 0.01), 0.025, 0.028, 0.22, 8, STAR_IRON)
    for rz in (-0.06, 0.02, 0.09):
        sc.add_torus((0, 0, rz), 0.028, 0.005, 8, 4, GENG_GOLD)
    sc.add_icosphere((0, 0, -0.125), 0.044, 1, GENG_GOLD, scale=(1.15, 0.85, 1.0))
    sc.add_box((0, 0, -0.165), (0.026, 0.026, 0.045), PLATINUM, rot=(0, math.pi / 4, 0))

    # 白虎吞口立体庚金剑格 + 左右破甲锋翼
    sc.add_box((0, 0, 0.165), (0.16, 0.074, 0.075), GENG_GOLD)
    sc.add_box((0, 0, 0.215), (0.11, 0.056, 0.068), STAR_IRON)
    for sy in (-1, 1):
        sc.add_icosphere((0, sy * 0.036, 0.185), 0.022, 1, AMBER_GEM)
    for sx in (-1, 1):
        # 斜向前张开的破军剑翼
        sc.add_box((sx * 0.135, 0, 0.205), (0.14, 0.042, 0.046), GENG_GOLD, rot=(0, sx * 0.42, 0))
        sc.add_cone((sx * 0.21, 0, 0.245), 0.024, 0.003, 0.09, 4, PALE_GOLD, rot=(0, sx * 0.85, 0))

    # 锋矢重剑宽刃（六边形截面：中厚脊 + 双侧锋利白金刃，前段扩张成破甲锋矢再急收剑尖）
    prof = [
        (0.22, 0.054, 0.020),
        (0.48, 0.048, 0.018),
        (0.84, 0.062, 0.017),  # 锋矢扩翼段
        (0.98, 0.036, 0.013),
        (1.13, 0.002, 0.002),
    ]
    secs = []
    for z, hw, ht in prof:
        secs.append([
            (-hw, 0.0, z),
            (-hw * 0.36, ht, z),
            (hw * 0.36, ht, z),
            (hw, 0.0, z),
            (hw * 0.36, -ht, z),
            (-hw * 0.36, -ht, z),
        ])
    sc.add_prism_strip(secs, PLATINUM, cap=True)

    # 贯通剑身中脊的璀璨庚金血槽金棱
    sc.add_box((0, 0, 0.60), (0.024, 0.040, 0.72), PALE_GOLD)
    sc.add_box((0, 0, 0.30), (0.040, 0.044, 0.14), GENG_GOLD)

    return sc.finalize_object()


# ==============================================================================
# 4. 《破军冲阵斩》白金巨剑锋矢冲锋锥 (along +Z: 0 .. 2.6)
# ==============================================================================
def build_pojun_lance_head():
    sc = MeshSculptor("CH4_PojunLanceHead")
    PLATINUM = 0xF5F8FF
    GENG_GOLD = 0xFFD563
    secs = []
    for z, rx, ry in ((0.0, 0.58, 0.26), (0.65, 0.72, 0.30), (1.75, 0.34, 0.16), (2.65, 0.01, 0.01)):
        secs.append([(-rx, 0, z), (0, ry, z), (rx, 0, z), (0, -ry, z)])
    sc.add_prism_strip(secs, PLATINUM, cap=True)
    for sx in (-1, 1):
        sc.add_box((sx * 0.58, 0, 0.55), (0.48, 0.05, 0.85), GENG_GOLD, rot=(0, sx * 0.35, 0))
    return sc.finalize_object()


# ==============================================================================
# 5. 英魂 · 守门破阵枪 (grip at z=0, butt at -0.66, dragon-fang spearhead to +1.48)
# ==============================================================================
def build_shoumen_spear():
    sc = MeshSculptor("CH4_ShoumenSpear")
    IRON_SHAFT = 0x3D2B26
    SCAR_WOOD = 0x6E3826
    WAR_GOLD = 0xE6B44C
    TASSEL_RED = 0xD62E24
    BRIGHT_RED = 0xFF5C42
    STEEL_TIP = 0xEEF4FA
    BLOOD_FULLER = 0x9E2620

    # 百炼玄铁八棱长枪杆（沿 +Z：-0.58 .. +1.00，握点 0 为后手黄金位，左手前握 +0.38）
    sc.add_cone((0, 0, 0.21), 0.025, 0.023, 1.58, 8, IRON_SHAFT)
    # 前后双手防滑赤皮缠带与百战铁箍
    for gz, gl in ((0.0, 0.22), (0.40, 0.24)):
        sc.add_cone((0, 0, gz), 0.027, 0.027, gl, 8, SCAR_WOOD)
    for rz in (-0.54, -0.12, 0.12, 0.27, 0.53, 0.86):
        sc.add_torus((0, 0, rz), 0.027, 0.005, 8, 4, WAR_GOLD)

    # 枪尾破地玄铁枪鐏（z: -0.58 .. -0.68，尖朝 -Z）
    sc.add_cone((0, 0, -0.62), 0.006, 0.030, 0.12, 6, WAR_GOLD)

    # 吞口金龙盘（z: 0.98 .. 1.08）
    sc.add_cone((0, 0, 1.02), 0.036, 0.048, 0.11, 8, WAR_GOLD)
    sc.add_torus((0, 0, 1.06), 0.048, 0.010, 8, 5, WAR_GOLD)

    # 蓬松飞扬的赤红英雄枪缨（8 束向外微张后掠）
    for i in range(8):
        a = (i / 8.0) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        col = BRIGHT_RED if i % 2 == 0 else TASSEL_RED
        t_pts = [
            (ca * 0.034, sa * 0.034, 1.05, 0.015),
            (ca * 0.072, sa * 0.072 - 0.015, 0.97, 0.018),
            (ca * 0.095, sa * 0.095 - 0.035, 0.87, 0.010),
        ]
        sc.add_tube(t_pts, 4, col)

    # 四棱破甲龙牙长枪尖（z: 1.06 .. 1.49）+ 左右破盾倒钩龙牙耳刃
    tip_secs = []
    for z, wx, wy in ((1.06, 0.044, 0.024), (1.16, 0.064, 0.028), (1.34, 0.034, 0.018), (1.49, 0.002, 0.002)):
        tip_secs.append([(-wx, 0, z), (0, wy, z), (wx, 0, z), (0, -wy, z)])
    sc.add_prism_strip(tip_secs, STEEL_TIP, cap=True)
    sc.add_box((0, 0, 1.21), (0.022, 0.034, 0.20), BLOOD_FULLER)

    for sx in (-1, 1):
        # 左右破盾龙牙月牙耳刺
        sc.add_box((sx * 0.068, 0, 1.13), (0.078, 0.018, 0.042), WAR_GOLD, rot=(0, -sx * 0.48, 0))
        sc.add_cone((sx * 0.105, 0, 1.16), 0.016, 0.003, 0.075, 4, STEEL_TIP, rot=(0, sx * 0.42, 0))

    return sc.finalize_object()


# ==============================================================================
# 6. 《一夫当关·镇城域》立体守城铁血战旗 (base at y=0, height ~3.55m)
# ==============================================================================
def build_shoumen_war_banner():
    sc = MeshSculptor("CH4_ShoumenWarBanner")
    STONE_DARK = 0x3D3936
    WAR_GOLD = 0xF0C254
    BANNER_RED = 0xC92A22
    CRIMSON_DARK = 0x821816
    STEEL = 0xEDF3FA

    # 镇城石鼓基座（Y-up：竖直锥绕 X 转 -pi/2）
    sc.add_cone((0, 0.14, 0), 0.42, 0.34, 0.28, 8, STONE_DARK, rot=(-math.pi / 2, 0, 0))
    sc.add_torus((0, 0.28, 0), 0.34, 0.035, 8, 5, WAR_GOLD, rot=(math.pi / 2, 0, 0))

    # 盘龙鎏金战戟主旗杆 + 顶天方天戟尖
    sc.add_cone((0, 1.72, 0), 0.048, 0.038, 3.05, 8, WAR_GOLD, rot=(-math.pi / 2, 0, 0))
    sc.add_cone((0, 3.42, 0), 0.062, 0.005, 0.38, 4, STEEL, rot=(-math.pi / 2, 0, 0))
    # 虎首横梁
    sc.add_box((0.68, 3.08, 0), (1.42, 0.065, 0.065), WAR_GOLD)
    sc.add_icosphere((1.40, 3.08, 0), 0.072, 1, WAR_GOLD)

    # 立体波浪翻卷的守城赤红金边大旗 + 双燕尾裂旗
    for k in range(8):
        x = 0.14 + k * 0.165
        wave_z = 0.09 * math.sin(k * 0.85)
        h = 1.24 - k * 0.035
        yc = 3.04 - h * 0.5
        sc.add_box((x, yc, wave_z), (0.175, h, 0.042), BANNER_RED if k < 6 else CRIMSON_DARK, rot=(0, 0.15 * math.cos(k * 0.85), 0))
        sc.add_box((x, 3.02, wave_z), (0.178, 0.055, 0.054), WAR_GOLD)
        if k < 6:
            sc.add_box((x, 3.04 - h + 0.03, wave_z), (0.178, 0.048, 0.052), WAR_GOLD)
    # 旗心立体金盾徽记
    sc.add_cone((0.62, 2.48, 0.06), 0.22, 0.20, 0.07, 6, WAR_GOLD)
    sc.add_cone((0.62, 2.48, 0.07), 0.13, 0.12, 0.08, 6, CRIMSON_DARK)

    return sc.finalize_object()


# ==============================================================================
# 7. 凶兵 · 血影焚沙双刃 (grip at 0, blade curves forward +Z and sweeps -Y/+Y)
#    约定：+Y 为厚刀背与破风血棘，-Y 为大弧度迎敌弯月刃口，100% 匹配正手握持法则
# ==============================================================================
def build_fensha_scimitar():
    sc = MeshSculptor("CH4_FenshaScimitar")
    BONE_DARK = 0x2B1E1E
    BLOOD_WRAP = 0x8F201E
    DESERT_GOLD = 0xE8AF42
    SCORCH_RED = 0xE03C24
    FLAME_EDGE = 0xFFE29E
    DARK_STEEL = 0x3C2A2E

    # 微曲防滑血绳弯刀柄（z: -0.11 .. +0.12）+ 尾端骷髅沙金刀环
    grip_pts = [(0, 0.022, -0.11, 0.025), (0, 0.005, 0.0, 0.027), (0, 0.0, 0.12, 0.029)]
    sc.add_tube(grip_pts, 6, BLOOD_WRAP, scale_xy=(0.82, 1.05))
    sc.add_torus((0, 0.03, -0.145), 0.034, 0.009, 8, 4, DESERT_GOLD, rot=(0, math.pi / 2, 0))

    # 西域赤金狼牙弯月护手（z = 0.15）
    sc.add_box((0, 0.0, 0.15), (0.072, 0.16, 0.056), DESERT_GOLD)
    sc.add_cone((0, -0.11, 0.18), 0.028, 0.004, 0.10, 4, DESERT_GOLD, rot=(math.pi * 0.72, 0, 0))
    sc.add_cone((0, 0.10, 0.13), 0.026, 0.004, 0.09, 4, DESERT_GOLD, rot=(-math.pi * 0.68, 0, 0))
    sc.add_icosphere((0, 0.0, 0.155), 0.038, 1, SCORCH_RED, scale=(1.15, 0.85, 0.85))

    # 大弧度西域弯月阔刀身（沿 +Z 延伸并在前段霸气弯折，-Y 为宽阔雪亮炽金弧刃，+Y 为暗钢血槽背脊）
    curve = [
        # (z, y_center, spine_dy, edge_dy, half_thick)
        (0.17,  0.00, 0.048, -0.052, 0.020),
        (0.36, -0.01, 0.046, -0.068, 0.019),
        (0.58, -0.01, 0.052, -0.092, 0.018),
        (0.78,  0.03, 0.064, -0.084, 0.016),
        (0.92,  0.10, 0.062, -0.038, 0.012),
        (1.01,  0.18, 0.004, -0.004, 0.002),
    ]
    blade_secs = []
    for z, yc, s_dy, e_dy, ht in curve:
        blade_secs.append([
            (0.0, yc + e_dy, z),             # -Y 锋利迎敌弯刃口
            (ht,  yc + s_dy * 0.45, z),
            (ht * 0.85, yc + s_dy, z),       # +Y 刀背右侧
            (-ht * 0.85, yc + s_dy, z),      # +Y 刀背左侧
            (-ht, yc + s_dy * 0.45, z),
        ])
    sc.add_prism_strip(blade_secs, FLAME_EDGE, cap=True)

    # 刀腹暗钢玄铁层与灼沙赤红血槽纹 + 3 枚破风狼牙背刺
    spine_secs = []
    for z, yc, s_dy, e_dy, ht in curve[:-1]:
        spine_secs.append([
            (0.0, yc + e_dy * 0.35, z),
            (ht * 1.12, yc + s_dy * 0.55, z),
            (ht * 1.05, yc + s_dy * 1.04, z),
            (-ht * 1.05, yc + s_dy * 1.04, z),
            (-ht * 1.12, yc + s_dy * 0.55, z),
        ])
    sc.add_prism_strip(spine_secs, DARK_STEEL, cap=True)
    for kz, ky in ((0.38, 0.058), (0.55, 0.066), (0.72, 0.105)):
        sc.add_cone((0, ky, kz), 0.018, 0.003, 0.075, 4, SCORCH_RED, rot=(-0.65, 0, 0))

    return sc.finalize_object()


# ==============================================================================
# 8. 《太虚万剑朝宗》立体太虚青玉飞仙剑门 (width ~2.6m, height ~2.8m)
# ==============================================================================
def build_taixu_sword_gate():
    sc = MeshSculptor("CH4_TaixuSwordGate")
    JADE_CYAN = 0x76E8E0
    CELESTIAL_BLUE = 0x3A88B8
    STAR_GOLD = 0xFFE07D
    WHITE_JADE = 0xEEFCFF

    for sx in (-1, 1):
        px = sx * 1.02
        sc.add_cone((px, 0.14, 0), 0.24, 0.20, 0.28, 8, STAR_GOLD, rot=(-math.pi / 2, 0, 0))
        sc.add_cone((px, 1.28, 0), 0.13, 0.12, 2.04, 8, WHITE_JADE, rot=(-math.pi / 2, 0, 0))
        sc.add_torus((px, 0.95, 0), 0.15, 0.025, 8, 4, STAR_GOLD, rot=(math.pi / 2, 0, 0))
        sc.add_torus((px, 1.75, 0), 0.15, 0.025, 8, 4, STAR_GOLD, rot=(math.pi / 2, 0, 0))

    # 双重飞檐仙门横梁 + 中央镇门天剑徽
    sc.add_box((0, 2.28, 0), (2.56, 0.14, 0.20), CELESTIAL_BLUE)
    sc.add_box((0, 2.52, 0), (2.92, 0.12, 0.24), JADE_CYAN)
    for sx in (-1, 1):
        sc.add_cone((sx * 1.54, 2.62, 0), 0.10, 0.01, 0.34, 4, STAR_GOLD, rot=(-math.pi / 2, 0, -sx * 0.65))
    sc.add_cone((0, 2.74, 0), 0.14, 0.01, 0.46, 4, STAR_GOLD, rot=(-math.pi / 2, 0, 0))
    sc.add_torus((0, 1.38, 0), 0.68, 0.038, 16, 5, JADE_CYAN)

    return sc.finalize_object()


# ==============================================================================
# 9. 《周天星陨术》天外紫金星陨巨石 (radius ~1.25m)
# ==============================================================================
def build_star_meteor():
    sc = MeshSculptor("CH4_StarMeteor")
    METEOR_ROCK = 0x2B1F3B
    STAR_PURPLE = 0x9B6BFF
    MOLTEN_GOLD = 0xFFCA58

    sc.add_icosphere((0, 0, 0), 1.05, 1, METEOR_ROCK, scale=(1.12, 0.94, 1.04))
    # 迸裂凸出的紫金星晶与熔岩火脉棱块
    spikes = [
        ((0.68, 0.42, 0.35), (0.3, 0.5, -0.4), STAR_PURPLE),
        ((-0.72, 0.36, -0.28), (-0.4, -0.3, 0.6), MOLTEN_GOLD),
        ((0.24, -0.68, 0.52), (2.1, 0.2, 0.3), MOLTEN_GOLD),
        ((-0.35, 0.76, 0.40), (0.4, 0.1, 0.4), STAR_PURPLE),
        ((0.46, -0.32, -0.74), (-1.4, 0.4, -0.3), STAR_PURPLE),
        ((-0.52, -0.58, 0.22), (2.3, 0.0, -0.6), MOLTEN_GOLD),
    ]
    for pos, rot, col in spikes:
        sc.add_cone(pos, 0.34, 0.04, 0.68, 5, col, rot=rot)
    sc.add_torus((0, 0, 0), 1.24, 0.048, 14, 5, MOLTEN_GOLD, rot=(0.45, 0.28, 0))

    return sc.finalize_object()


# ==============================================================================
# 10. 《天机困龙阵》立体青铜蟠龙镇魔阵柱 (base at y=0, height ~2.35m)
# ==============================================================================
def build_bronze_dragon_pillar():
    sc = MeshSculptor("CH4_BronzeDragonPillar")
    PATINA_BRONZE = 0x356B63
    ANTIQUE_GOLD = 0xE6B85C
    JADE_GLOW = 0x72FFD6
    DARK_BRONZE = 0x243A38

    sc.add_cone((0, 0.16, 0), 0.34, 0.28, 0.32, 8, DARK_BRONZE, rot=(-math.pi / 2, 0, 0))
    sc.add_cone((0, 1.12, 0), 0.19, 0.16, 1.66, 8, PATINA_BRONZE, rot=(-math.pi / 2, 0, 0))
    sc.add_cone((0, 1.98, 0), 0.25, 0.20, 0.16, 8, ANTIQUE_GOLD, rot=(-math.pi / 2, 0, 0))

    # 盘柱而上的立体鎏金蟠龙身躯与昂扬龙头
    coil = []
    for i in range(15):
        u = i / 14.0
        a = u * math.tau * 1.65
        y = 0.34 + u * 1.54
        rr = 0.205 - u * 0.02
        coil.append((math.cos(a) * rr, y, math.sin(a) * rr, 0.044 - u * 0.010))
    sc.add_tube(coil, 5, ANTIQUE_GOLD)
    lx, ly, lz, _ = coil[-1]
    sc.add_box((lx * 1.15, ly + 0.05, lz * 1.15), (0.13, 0.10, 0.16), ANTIQUE_GOLD)

    # 柱顶天机镇龙宝珠
    sc.add_icosphere((0, 2.22, 0), 0.17, 1, JADE_GLOW)
    sc.add_torus((0, 2.22, 0), 0.24, 0.024, 10, 4, ANTIQUE_GOLD, rot=(0.45, 0, 0.25))

    return sc.finalize_object()


# ==============================================================================
# 11 & 12. 赤焰裂谷首领【炎魔·焚心】魔躯胸甲 & 盘曲火角魔首
# ==============================================================================
def build_yanmo_torso():
    sc = MeshSculptor("CH4_YanmoTorso")
    OBSIDIAN = 0x26171C
    CHAR_ROCK = 0x452226
    MAGMA_ORANGE = 0xFF6E1E
    CORE_GOLD = 0xFFE86E

    # 魁梧黑曜熔岩胸膛 + 熔岩裂隙凸脉
    sc.add_icosphere((0, 0.22, 0), 0.29, 1, OBSIDIAN, scale=(1.16, 0.96, 0.82))
    # 胸口正中裸露发光的【三千年地心火髓】晶核（朝 +Z 前凸）
    sc.add_cone((0, 0.23, 0.22), 0.11, 0.02, 0.15, 6, CORE_GOLD)
    sc.add_torus((0, 0.23, 0.18), 0.12, 0.024, 8, 4, MAGMA_ORANGE)

    # 左右双肩高耸喷火火山口肩甲 + 背后三根熔岩火柱背棘
    for sx in (-1, 1):
        sc.add_cone((sx * 0.34, 0.36, 0.0), 0.16, 0.11, 0.24, 7, CHAR_ROCK, rot=(-math.pi / 2, 0, -sx * 0.38))
        sc.add_icosphere((sx * 0.38, 0.45, 0.0), 0.075, 1, MAGMA_ORANGE)
        sc.add_cone((sx * 0.46, 0.34, -0.02), 0.055, 0.008, 0.18, 5, MAGMA_ORANGE, rot=(-math.pi / 2, 0, -sx * 0.95))
    for i, yb in enumerate((0.14, 0.27, 0.39)):
        sc.add_cone((0, yb + 0.05, -0.26), 0.065, 0.010, 0.24 + i * 0.04, 5, MAGMA_ORANGE if i == 1 else CHAR_ROCK, rot=(-2.25, 0, 0))

    return sc.finalize_object()


def build_yanmo_head():
    sc = MeshSculptor("CH4_YanmoHead")
    OBSIDIAN = 0x26171C
    MAGMA_ORANGE = 0xFF6E1E
    FLAME_GOLD = 0xFFE66D

    sc.add_icosphere((0, 0.22, 0.02), 0.21, 1, OBSIDIAN, scale=(1.05, 1.0, 1.05))
    # 熔岩裂口怒目与火焰王冠鼻梁
    sc.add_box((0, 0.13, 0.20), (0.22, 0.05, 0.08), MAGMA_ORANGE)
    for sx in (-1, 1):
        sc.add_box((sx * 0.085, 0.24, 0.19), (0.08, 0.038, 0.06), FLAME_GOLD, rot=(0, 0, -sx * 0.28))
        # 盘曲冲天的巨型炎魔弯角
        horn = [
            (sx * 0.14, 0.32, 0.02, 0.058),
            (sx * 0.30, 0.44, -0.06, 0.048),
            (sx * 0.38, 0.62, 0.06, 0.032),
            (sx * 0.30, 0.78, 0.18, 0.010),
        ]
        sc.add_tube(horn, 6, MAGMA_ORANGE if sx > 0 else FLAME_GOLD)
    sc.add_cone((0, 0.44, 0.06), 0.06, 0.01, 0.20, 5, FLAME_GOLD, rot=(-math.pi / 2 + 0.2, 0, 0))

    return sc.finalize_object()


# ==============================================================================
# 13 & 14. 白骨荒漠【枯骨将军】鬼火方天画戟 & 古战盔骷髅首级
# ==============================================================================
def build_kugu_halberd():
    sc = MeshSculptor("CH4_KuguHalberd")
    DARK_BRONZE = 0x2F3832
    AGED_BONE = 0xE5DAB9
    GHOST_FLAME = 0x6BFFB8
    RUST_GOLD = 0xB89448

    # 战戟长杆（沿 +Z：握点 0，z: -0.60 .. +1.56）
    sc.add_cone((0, 0, 0.26), 0.026, 0.024, 1.72, 8, DARK_BRONZE)
    for rz in (-0.55, -0.15, 0.20, 0.65, 1.04):
        sc.add_torus((0, 0, rz), 0.029, 0.006, 8, 4, RUST_GOLD)
    sc.add_cone((0, 0, -0.64), 0.006, 0.032, 0.12, 6, AGED_BONE)

    # 骷髅吞口盘（z = 1.08）
    sc.add_icosphere((0, 0, 1.09), 0.056, 1, AGED_BONE, scale=(1.1, 0.9, 1.0))
    # 方天双侧幽绿鬼火月牙戟耳
    for sx in (-1, 1):
        ear = [
            (sx * 0.05, 0, 1.06, 0.020),
            (sx * 0.19, 0, 1.12, 0.028),
            (sx * 0.23, 0, 1.25, 0.024),
            (sx * 0.14, 0, 1.38, 0.010),
        ]
        sc.add_tube(ear, 4, GHOST_FLAME, scale_xy=(1.2, 0.42))
        sc.add_box((sx * 0.10, 0, 1.18), (0.12, 0.022, 0.042), RUST_GOLD)

    # 中央森白骨刺破天戟锋（z: 1.12 .. 1.56）
    secs = []
    for z, wx, wy in ((1.10, 0.045, 0.024), (1.24, 0.058, 0.026), (1.42, 0.028, 0.015), (1.56, 0.002, 0.002)):
        secs.append([(-wx, 0, z), (0, wy, z), (wx, 0, z), (0, -wy, z)])
    sc.add_prism_strip(secs, AGED_BONE, cap=True)

    return sc.finalize_object()


def build_kugu_head():
    sc = MeshSculptor("CH4_KuguHead")
    BONE = 0xEAE0C0
    BONE_SHADOW = 0x9E9276
    BRONZE_HELM = 0x323D37
    RUST_GOLD = 0xB89448
    GHOST_GREEN = 0x72FFB8

    # 骷髅头骨与颧骨下颌
    sc.add_icosphere((0, 0.22, 0.0), 0.185, 1, BONE, scale=(0.98, 1.05, 1.02))
    sc.add_box((0, 0.09, 0.11), (0.18, 0.09, 0.14), BONE_SHADOW)
    # 幽绿魂火双瞳
    for sx in (-1, 1):
        sc.add_icosphere((sx * 0.072, 0.21, 0.165), 0.036, 1, GHOST_GREEN)
    # 古战国青铜兜鍪战盔 + 左右护颊甲叶 + 鬼火盔缨
    sc.add_cone((0, 0.34, -0.01), 0.22, 0.14, 0.18, 8, BRONZE_HELM, rot=(-math.pi / 2, 0, 0))
    sc.add_torus((0, 0.28, 0.0), 0.20, 0.022, 8, 4, RUST_GOLD, rot=(math.pi / 2, 0, 0))
    for sx in (-1, 1):
        sc.add_box((sx * 0.195, 0.17, 0.02), (0.036, 0.19, 0.16), BRONZE_HELM, rot=(0, 0, sx * 0.14))
    sc.add_cone((0, 0.48, -0.02), 0.048, 0.012, 0.18, 6, GHOST_GREEN, rot=(-math.pi / 2 - 0.25, 0, 0))

    return sc.finalize_object()


# ==============================================================================
# 15 & 16. 青云镇兽潮【赤焰裂山妖王】攻城重甲战具 & 破城巨角面甲
# ==============================================================================
def build_beast_king_armor():
    sc = MeshSculptor("CH4_BeastKingArmor")
    DARK_IRON = 0x30242A
    BLOOD_PLATE = 0x7D2228
    WAR_GOLD = 0xDCA03C
    MAGMA_FIRE = 0xFF681E

    # 覆盖巨兽躯干的攻城重铁鞍甲与左右披甲护肋
    sc.add_box((0, 0.18, 0.04), (0.44, 0.16, 0.64), DARK_IRON)
    for sx in (-1, 1):
        sc.add_box((sx * 0.24, 0.08, 0.06), (0.10, 0.28, 0.58), BLOOD_PLATE, rot=(0, 0, -sx * 0.28))
        sc.add_box((sx * 0.27, 0.18, 0.08), (0.06, 0.06, 0.60), WAR_GOLD, rot=(0, 0, -sx * 0.28))
        sc.add_cone((sx * 0.30, 0.16, 0.22), 0.045, 0.006, 0.16, 5, WAR_GOLD, rot=(0, sx * 0.4, -sx * 1.15))

    # 背脊四簇喷涌赤焰的裂山熔岩巨棘（向上后方倾斜：绕 X 转 -2.1 rad）
    for i, z in enumerate((0.26, 0.08, -0.10, -0.28)):
        sc.add_cone((0, 0.34 - i * 0.015, z), 0.065, 0.008, 0.24 - i * 0.02, 5, MAGMA_FIRE, rot=(-2.05, 0, 0))

    return sc.finalize_object()


def build_beast_king_horns():
    sc = MeshSculptor("CH4_BeastKingHorns")
    DARK_IRON = 0x30242A
    WAR_GOLD = 0xE6AD45
    MAGMA_FIRE = 0xFF6E22

    # 攻城破门撞角铁面具（尖朝 +Z 前上方）
    sc.add_box((0, 0.10, 0.11), (0.28, 0.14, 0.24), DARK_IRON)
    sc.add_cone((0, 0.13, 0.29), 0.065, 0.008, 0.18, 4, WAR_GOLD, rot=(-0.22, 0, 0))
    for sx in (-1, 1):
        # 双曲向前冲撞的赤金巨型攻城牛魔角
        horn = [
            (sx * 0.12, 0.16, 0.04, 0.052),
            (sx * 0.26, 0.24, -0.02, 0.044),
            (sx * 0.30, 0.34, 0.14, 0.030),
            (sx * 0.22, 0.38, 0.32, 0.010),
        ]
        sc.add_tube(horn, 6, WAR_GOLD if sx > 0 else MAGMA_FIRE)

    return sc.finalize_object()


# ==============================================================================
# 17. 黄沙城阿古驿站 · 双峰老骆驼“沙驹” (feet at y=0, facing +X)
# ==============================================================================
def build_sand_camel():
    sc = MeshSculptor("CH4_SandCamel")
    CAMEL_FUR = 0xBD854C
    CAMEL_LIGHT = 0xD9A86C
    HOOF_DARK = 0x3B2A20
    RUG_RED = 0xA6322C
    RUG_GOLD = 0xE5B54F
    WOOD_PACK = 0x614128
    FLASK_TEAL = 0x3E7A70

    # 四条带膝节的修长骆驼腿与宽大沙蹄（Y-up 绕 X 转 -pi/2）
    for sx in (-0.56, 0.58):
        for sz in (-0.23, 0.23):
            sc.add_cone((sx, 0.58, sz), 0.075, 0.095, 0.96, 6, CAMEL_FUR, rot=(-math.pi / 2, 0, 0))
            sc.add_icosphere((sx, 0.54, sz), 0.088, 1, CAMEL_LIGHT)
            sc.add_cone((sx + 0.03, 0.07, sz), 0.11, 0.085, 0.14, 6, HOOF_DARK, rot=(-math.pi / 2, 0, 0))

    # 饱满骆驼躯干与双峰
    sc.add_icosphere((0.0, 1.20, 0.0), 0.48, 1, CAMEL_FUR, scale=(1.75, 0.82, 0.78))
    sc.add_icosphere((-0.38, 1.62, 0.0), 0.30, 1, CAMEL_LIGHT, scale=(1.05, 1.18, 0.82))
    sc.add_icosphere((0.36, 1.64, 0.0), 0.31, 1, CAMEL_LIGHT, scale=(1.05, 1.22, 0.82))

    # 西域朱红金边织锦驼毯 + 木鞍货箱 + 水囊
    sc.add_box((0.0, 1.40, 0.0), (1.28, 0.24, 0.84), RUG_RED)
    sc.add_box((0.0, 1.30, 0.0), (1.32, 0.07, 0.88), RUG_GOLD)
    for sz in (-1, 1):
        sc.add_box((-0.02, 1.22, sz * 0.48), (0.56, 0.38, 0.22), WOOD_PACK)
        sc.add_icosphere((0.36, 1.20, sz * 0.46), 0.15, 1, FLASK_TEAL, scale=(0.9, 1.2, 0.75))

    # U 形优美弯曲长颈 + 温顺骆驼头 + 颌下铜驼铃
    neck = [
        (0.68, 1.24, 0.0, 0.20),
        (0.98, 1.38, 0.0, 0.17),
        (1.16, 1.82, 0.0, 0.15),
        (1.24, 2.14, 0.0, 0.14),
    ]
    sc.add_tube(neck, 7, CAMEL_FUR)
    sc.add_icosphere((1.34, 2.18, 0.0), 0.20, 1, CAMEL_LIGHT, scale=(1.35, 0.88, 0.84))
    sc.add_box((1.56, 2.12, 0.0), (0.28, 0.17, 0.21), CAMEL_LIGHT)
    for sz in (-1, 1):
        sc.add_icosphere((1.38, 2.24, sz * 0.155), 0.036, 1, HOOF_DARK)
        sc.add_cone((1.22, 2.34, sz * 0.13), 0.045, 0.015, 0.14, 5, CAMEL_FUR, rot=(-math.pi / 2 + sz * 0.35, 0, 0.25))
    # 铜驼铃与短尾
    sc.add_icosphere((1.15, 1.66, 0.0), 0.068, 1, RUG_GOLD)
    tail = [(-0.82, 1.24, 0.0, 0.045), (-0.96, 0.92, 0.0, 0.035), (-0.98, 0.72, 0.0, 0.052)]
    sc.add_tube(tail, 4, HOOF_DARK)

    return sc.finalize_object()


# ==============================================================================
# 紧凑二进制调色板顶点色编码器
# ==============================================================================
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
    out_js = extra[0] if len(extra) > 0 else r"d:\antigravity work\xiuxian\jiutian-3d\src\ch4-meshes.js"
    out_blend = extra[1] if len(extra) > 1 else r"C:\Users\tcbhls\.gemini\antigravity\brain\fa2aba91-b2d7-45a8-be7b-e09e0efdd615\scratch\v090_meshes.blend"

    bpy.ops.wm.read_factory_settings(use_empty=True)
    builders = [
        ("ruyiStage5",          build_ruyi_stage5),
        ("hunyuanApe",          build_hunyuan_ape),
        ("pojunSword",          build_pojun_sword),
        ("pojunLanceHead",      build_pojun_lance_head),
        ("shoumenSpear",        build_shoumen_spear),
        ("shoumenWarBanner",    build_shoumen_war_banner),
        ("fenshaScimitar",      build_fensha_scimitar),
        ("taixuSwordGate",      build_taixu_sword_gate),
        ("starMeteor",          build_star_meteor),
        ("bronzeDragonPillar",  build_bronze_dragon_pillar),
        ("yanmoTorso",          build_yanmo_torso),
        ("yanmoHead",           build_yanmo_head),
        ("kuguHalberd",         build_kugu_halberd),
        ("kuguHead",            build_kugu_head),
        ("beastKingArmor",      build_beast_king_armor),
        ("beastKingHorns",      build_beast_king_horns),
        ("sandCamel",           build_sand_camel),
    ]

    b64_map = {}
    for idx, (key, fn) in enumerate(builders):
        obj, bm = fn()
        b64, nv, nt, np = encode_bm(bm)
        b64_map[key] = b64
        bm.free()
        obj.location.x = (idx % 6) * 4.2
        obj.location.y = (idx // 6) * 4.5
        bpy.context.view_layer.update()
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        obj.select_set(False)
        print(f"[CH4Mesh] {key:21s}: {nv:4d} verts, {nt:4d} tris, {np:2d} colors, {len(b64):6d} b64 chars")

    os.makedirs(os.path.dirname(os.path.abspath(out_blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend))
    print(f"[Saved Blend] {out_blend}")

    entries = ",\n".join(f'  {k}: "{v}"' for k, v in b64_map.items())
    js_code = f"""// 由本机 Blender 5.3 (tools/build-v090-blender.py) 离线精雕并经 geometry_qa 零非流形边校验生成的 v0.9.0 第四章神兵、元婴功法与首领生物 3D 网格
import {{ THREE }} from "./gfx.js";

const CH4_B64 = {{
{entries}
}};

const _cache = Object.create(null);

function decodeCh4Geo(b64) {{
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

/** 获取缓存的第四章顶点色 BufferGeometry（供 VB.g.push 使用时传 cloneForVB=true，供共享特效 Mesh 使用时标记 userData.sharedGeo = true） */
export function getCh4MeshGeo(name, cloneForVB = false) {{
  if (!CH4_B64[name]) throw new Error("Unknown ch4 mesh: " + name);
  if (!_cache[name]) _cache[name] = decodeCh4Geo(CH4_B64[name]);
  return cloneForVB ? _cache[name].clone() : _cache[name];
}}
"""
    os.makedirs(os.path.dirname(os.path.abspath(out_js)), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write(js_code)
    print(f"[Saved JS] {out_js} ({len(js_code) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
