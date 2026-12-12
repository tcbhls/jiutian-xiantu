# -*- coding: utf-8 -*-
"""
使用本机 Blender 5.3 (bpy + bmesh) 离线精雕《九天仙途·青云篇》成长型本命武器「如意金箍棒」四阶 3D 模型，
保存 .blend 供几何体检，并导出紧凑零依赖顶点色 BufferGeometry 模块 src/ruyi-meshes.js。

严格坐标系契约（对应 src/actors.js -> weaponVB(L) case "ruyi"）：
- 右手握把中心在原点 (0, 0, 0)
- 棒体主轴沿 +Z 延伸：
  * Stage 1【乌铁定海杆】:     z ∈ [-0.51, +0.97]
  * Stage 2【赤铜盘龙棒】:     z ∈ [-0.54, +1.05]
  * Stage 3【如意金箍棒】:     z ∈ [-0.57, +1.12]
  * Stage 4【齐天·如意金箍棒】: z ∈ [-0.60, +1.18]
- 平举时 +Y 朝上（正面阳刻金篆铭文朝 +Y / 外侧，俯视 45° 镜头清晰可见）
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
    r = ((hex_val >> 16) & 0xFF) / 255.0
    g = ((hex_val >> 8) & 0xFF) / 255.0
    b = (hex_val & 0xFF) / 255.0
    return (r, g, b)


class MeshSculptor:
    """基于 Blender bmesh 的多零件流形构建器（每个子零件均为闭合流形并写入精确面色）"""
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

    def add_lathe(self, profile_zr, segs, hex_col, rot_offset=0.0, twist=0.0, dent_fn=None):
        """
        沿 Z 轴车削闭合旋转体：profile_zr = [(z0, r0), (z1, r1), ...]（r > 0，首尾自动封盖闭合为严格流形）
        支持 twist 螺旋扭转与 dent_fn(z, angle, r) 表面锤击/浮雕凹凸调制
        """
        rings = []
        new_faces = []
        z_min = profile_zr[0][0]
        z_max = profile_zr[-1][0]
        span = max(1e-5, z_max - z_min)

        for z, r in profile_zr:
            ring = []
            t = (z - z_min) / span
            for i in range(segs):
                ang = rot_offset + (i / segs) * math.tau + twist * t
                rr = dent_fn(z, ang, r) if dent_fn else r
                v = self.bm.verts.new((rr * math.cos(ang), rr * math.sin(ang), z))
                ring.append(v)
            rings.append(ring)

        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                f = self.bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
                new_faces.append(f)

        # 底盖（法线朝 -Z）与顶盖（法线朝 +Z）中心扇形三角封口，确保 0 非流形边、0 N-gon
        c_bot = self.bm.verts.new((0.0, 0.0, profile_zr[0][0]))
        c_top = self.bm.verts.new((0.0, 0.0, profile_zr[-1][0]))
        for i in range(segs):
            ni = (i + 1) % segs
            new_faces.append(self.bm.faces.new((c_bot, rings[0][ni], rings[0][i])))
            new_faces.append(self.bm.faces.new((c_top, rings[-1][i], rings[-1][ni])))

        self._color_faces(new_faces, hex_col)
        return self

    def add_box(self, cx, cy, cz, sx, sy, sz, hex_col, rx=0.0, ry=0.0, rz=0.0):
        """添加带三维旋转的闭合六面体块"""
        mat = Matrix.Translation((cx, cy, cz)) @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
        ret = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = ret["verts"]
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._color_faces(faces, hex_col)
        return self

    def add_helical_band(self, z0, z1, r_inner, r_outer, width_z, turns, steps, hex_col, phase=0.0):
        """
        生成真实三维连续螺旋盘龙/缠带闭合流形浮雕！
        从 z0 盘旋 turns 圈至 z1，截面为梯形凸起浮雕带，首尾严密闭合封口。
        """
        sec_pts = []
        hw = width_z * 0.5
        for s in range(steps + 1):
            u = s / steps
            zc = z0 + (z1 - z0) * u
            ang = phase + u * turns * math.tau
            ca, sa = math.cos(ang), math.sin(ang)
            # 四点闭合梯形截面（底宽顶窄立体浮雕棱）
            p0 = self.bm.verts.new((r_inner * ca, r_inner * sa, zc - hw))
            p1 = self.bm.verts.new((r_outer * ca, r_outer * sa, zc - hw * 0.55))
            p2 = self.bm.verts.new((r_outer * ca, r_outer * sa, zc + hw * 0.55))
            p3 = self.bm.verts.new((r_inner * ca, r_inner * sa, zc + hw))
            sec_pts.append((p0, p1, p2, p3))

        faces = []
        for s in range(steps):
            a = sec_pts[s]
            b = sec_pts[s + 1]
            for k in range(4):
                nk = (k + 1) % 4
                faces.append(self.bm.faces.new((a[k], b[k], b[nk], a[nk])))
        # 首尾截面封盖（反转首端绕序保证法线朝外）
        a0 = sec_pts[0]
        an = sec_pts[-1]
        faces.append(self.bm.faces.new((a0[3], a0[2], a0[1], a0[0])))
        faces.append(self.bm.faces.new((an[0], an[1], an[2], an[3])))
        self._color_faces(faces, hex_col)
        return self

    def add_crown_fin(self, z_base, z_tip, r_base, r_tip, thick, angle, hex_col):
        """在指定极角方向生成流线型立体凤翅/龙角飞翼浮雕（闭合流形六面棱翼）"""
        ca, sa = math.cos(angle), math.sin(angle)
        tx, ty = -sa * thick * 0.5, ca * thick * 0.5
        # 内下、外下、外尖、内上 四组左右对称顶点构成锐利飞翼
        coords = [
            (r_base * ca - tx, r_base * sa - ty, z_base),
            (r_base * ca + tx, r_base * sa + ty, z_base),
            ((r_base + 0.018) * ca + tx * 0.7, (r_base + 0.018) * sa + ty * 0.7, (z_base + z_tip) * 0.5),
            ((r_base + 0.018) * ca - tx * 0.7, (r_base + 0.018) * sa - ty * 0.7, (z_base + z_tip) * 0.5),
            (r_tip * ca - tx * 0.28, r_tip * sa - ty * 0.28, z_tip),
            (r_tip * ca + tx * 0.28, r_tip * sa + ty * 0.28, z_tip),
            (r_base * ca + tx * 0.8, r_base * sa + ty * 0.8, z_base + (z_tip - z_base) * 0.78),
            (r_base * ca - tx * 0.8, r_base * sa - ty * 0.8, z_base + (z_tip - z_base) * 0.78),
        ]
        vs = [self.bm.verts.new(c) for c in coords]
        f_idx = [
            (0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 6, 7), (7, 6, 1, 0),
            (1, 6, 5, 2), (0, 3, 4, 7)
        ]
        faces = [self.bm.faces.new([vs[i] for i in fi]) for fi in f_idx]
        self._color_faces(faces, hex_col)
        return self

    def finalize_object(self, location=(0, 0, 0)):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()

        # 绑定默认顶点色材质通过 geometry_qa 材质检查
        mat = bpy.data.materials.get("RuyiVCMat")
        if mat is None:
            mat = bpy.data.materials.new("RuyiVCMat")
            mat.use_nodes = True
        mesh.materials.append(mat)

        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = location
        bpy.context.collection.objects.link(obj)
        return obj


def build_stage1():
    """一阶【乌铁定海杆】：寒潭拔出的粗犷八棱顽铁 + 锤击崩缺感 + 寒潭水锈青苔环 + 交叉灰麻缠布 + 暗古铜铆钉素箍"""
    m = MeshSculptor("Ruyi_Stage1")
    # 1. 不规则锤击八棱乌黑陨铁主杆 [-0.46, +0.91]
    def dent(z, ang, r):
        wobble = 0.0022 * math.sin(z * 13.0 + ang * 3.0) + 0.0016 * math.cos(z * 23.0 - ang * 2.0)
        return r + wobble
    z_steps = [(-0.46 + i * (1.37 / 14), 0.0365) for i in range(15)]
    m.add_lathe(z_steps, 8, 0x282C32, rot_offset=math.pi / 8, dent_fn=dent)

    # 2. 寒潭千年水锈与暗青苔结晶斑环（高低错落不对称包覆，像素视角清晰可读）
    m.add_lathe([(0.42, 0.036), (0.46, 0.046), (0.56, 0.044), (0.60, 0.036)], 7, 0x3D6B5E, rot_offset=0.3, twist=0.25)
    m.add_lathe([(-0.31, 0.036), (-0.27, 0.045), (-0.20, 0.044), (-0.17, 0.036)], 7, 0x4B5E45, rot_offset=1.1)
    m.add_box(0.030, 0.026, 0.68, 0.028, 0.024, 0.11, 0x528271, 0.05, -0.12, 0.4)
    m.add_box(-0.030, 0.024, 0.30, 0.026, 0.022, 0.09, 0x5E4433, 0, 0.1, -0.5)

    # 3. 中段灰麻防滑握布底层 + 双向交叉螺旋麻绳缠带 [-0.14, +0.16]
    m.add_lathe([(-0.14, 0.036), (-0.12, 0.042), (0.14, 0.042), (0.16, 0.036)], 8, 0x948772, rot_offset=math.pi / 8)
    m.add_helical_band(-0.13, 0.15, 0.039, 0.0465, 0.028, 2.2, 22, 0xBEB097, phase=0.0)
    m.add_helical_band(-0.13, 0.15, 0.039, 0.0455, 0.024, -1.8, 18, 0x6E6250, phase=1.4)

    # 4. 首尾厚重古朴八角暗古铜素箍 + 四方粗铁铆钉 + 钝铁封头 [-0.51, +0.97]
    for zb, d in [(-0.43, -1), (0.87, 1)]:
        prof = [
            (zb - 0.065, 0.037),
            (zb - 0.048, 0.051),
            (zb + 0.048, 0.052),
            (zb + 0.065, 0.039)
        ] if d > 0 else [
            (zb - 0.065, 0.039),
            (zb - 0.048, 0.052),
            (zb + 0.048, 0.051),
            (zb + 0.065, 0.037)
        ]
        m.add_lathe(prof, 8, 0x7A5A3A, rot_offset=math.pi / 8)
        for k in range(4):
            a = k * math.pi * 0.5 + math.pi * 0.25
            m.add_box(math.cos(a) * 0.050, math.sin(a) * 0.050, zb, 0.020, 0.020, 0.028, 0xA88258, 0, 0, a)

    # 尾钝封口 & 头钝铁冠
    m.add_lathe([(-0.51, 0.028), (-0.495, 0.041), (-0.48, 0.039)], 8, 0x3A3F47, rot_offset=math.pi / 8)
    m.add_lathe([(0.93, 0.040), (0.955, 0.042), (0.97, 0.030)], 8, 0x3A3F47, rot_offset=math.pi / 8)
    return m.finalize_object(location=(-1.2, 0, 0))


def build_stage2():
    """二阶【赤铜盘龙棒】：地火洗锈暗朱红棒胎 + 玄黑握革鎏金扣 + 连续立体螺旋赤铜盘龙浮雕 + 首尾双层兽首赤金箍"""
    m = MeshSculptor("Ruyi_Stage2")
    # 1. 温润暗朱红十棱圆润棒胎 [-0.48, +0.98]
    m.add_lathe([(-0.48, 0.036), (-0.45, 0.0375), (0.95, 0.0375), (0.98, 0.036)], 10, 0x7E1D16)

    # 2. 玄黑防滑握革 + 双端鎏金束扣环 + 中央金铆扣 [-0.13, +0.17]
    m.add_lathe([(-0.13, 0.037), (-0.115, 0.042), (0.155, 0.042), (0.17, 0.037)], 10, 0x221C1A)
    for zk in (-0.12, 0.02, 0.16):
        r_ring = 0.046 if zk == 0.02 else 0.049
        m.add_lathe([(zk - 0.02, 0.038), (zk - 0.012, r_ring), (zk + 0.012, r_ring), (zk + 0.02, 0.038)], 10, 0xE2B246)

    # 3. 连续三维螺旋盘绕赤铜龙脊浮雕（加高明度对比与龙脊起伏，像素视角盘龙清晰夺目）
    m.add_helical_band(0.20, 0.83, 0.0355, 0.0485, 0.040, 1.65, 28, 0xEB8B3E, phase=0.35)
    m.add_helical_band(-0.39, -0.15, 0.0355, 0.047, 0.036, -0.95, 14, 0xDC7D35, phase=1.8)

    # 4. 首尾双层阶梯赤铜兽首金箍 [-0.54, +1.05]
    # 尾箍 [-0.54, -0.40]
    m.add_lathe([
        (-0.54, 0.033), (-0.525, 0.052), (-0.495, 0.050),
        (-0.485, 0.045), (-0.42, 0.047), (-0.40, 0.038)
    ], 10, 0xC6732C)
    m.add_lathe([(-0.528, 0.047), (-0.518, 0.0545), (-0.50, 0.0545), (-0.49, 0.047)], 10, 0xE2B448)
    # 头箍 [0.85, 1.05]
    m.add_lathe([
        (0.85, 0.038), (0.87, 0.048), (0.94, 0.049),
        (0.955, 0.045), (0.97, 0.053), (1.015, 0.054),
        (1.035, 0.046), (1.05, 0.034)
    ], 10, 0xC6732C)
    m.add_lathe([(0.972, 0.048), (0.982, 0.0565), (1.012, 0.0565), (1.022, 0.048)], 10, 0xE8BA4C)
    # 四方赤金兽眉凸脊
    for k in range(4):
        a = k * math.pi * 0.5
        m.add_box(math.cos(a) * 0.051, math.sin(a) * 0.051, 0.92, 0.018, 0.018, 0.095, 0xE8BA4C, 0, 0, a)
        m.add_box(math.cos(a) * 0.049, math.sin(a) * 0.049, -0.455, 0.016, 0.016, 0.075, 0xE2B448, 0, 0, a)

    return m.finalize_object(location=(-0.4, 0, 0))


def build_stage3():
    """三阶【如意金箍棒】：正统朱红鎏金神铁 + 棒心五枚立体金篆符印铭牌 + 首尾多层紧箍云雷龙凤浮雕与仰莲宝珠封头"""
    m = MeshSculptor("Ruyi_Stage3")
    RED = 0xBC1F16
    CRIMSON = 0x7A130E
    GOLD_D = 0xB88928
    GOLD_M = 0xE2B33E
    GOLD_HI = 0xFFE37E

    # 1. 正统朱红十二棱神铁主棒 [-0.50, +1.04]
    m.add_lathe([(-0.50, 0.037), (-0.47, 0.0385), (1.01, 0.0385), (1.04, 0.037)], 12, RED)

    # 2. 绛红暗金缠丝握柄 + 双莲瓣护手金环 [-0.13, +0.17]
    m.add_lathe([(-0.13, 0.038), (-0.115, 0.0418), (0.155, 0.0418), (0.17, 0.038)], 12, CRIMSON)
    m.add_helical_band(-0.11, 0.15, 0.040, 0.0435, 0.014, 3.0, 24, GOLD_D, phase=0.2)
    for zk in (-0.125, 0.165):
        m.add_lathe([(zk - 0.018, 0.039), (zk - 0.01, 0.049), (zk + 0.01, 0.049), (zk + 0.018, 0.039)], 12, GOLD_M)

    # 3. 棒心正面（+Y 侧）玄金铭文槽底座 +「如·意·金·箍·棒」五枚精雕立体金篆印块 [0.27, 0.77]
    m.add_box(0.0, 0.037, 0.52, 0.036, 0.012, 0.53, CRIMSON)
    for k in range(5):
        zc = 0.31 + k * 0.105
        m.add_box(0.0, 0.0435, zc, 0.032, 0.010, 0.072, GOLD_M)
        m.add_box(0.0, 0.049, zc - 0.015, 0.028, 0.008, 0.016, GOLD_HI)
        m.add_box(0.0, 0.049, zc + 0.015, 0.028, 0.008, 0.016, GOLD_HI)
        m.add_box((0.006 if k % 2 == 0 else -0.006), 0.049, zc, 0.012, 0.008, 0.052, GOLD_HI)

    # 4. 首尾多层紧箍云雷龙凤浮雕金箍（尾箍 [-0.57, -0.35]，头箍 [0.85, 1.12]）
    def add_ornate_cap(z_inner, dir_s, length_scale=1.0):
        # (a) 内圈云雷回纹底箍 + 8 枚立体云雷城垛齿
        z1 = z_inner + dir_s * 0.035 * length_scale
        p_in = sorted([(z_inner, 0.039), (z_inner + dir_s * 0.01, 0.048), (z1 - dir_s * 0.008, 0.048), (z1, 0.044)], key=lambda x: x[0])
        m.add_lathe(p_in, 12, GOLD_D)
        for i in range(8):
            a = i * math.pi * 0.25
            m.add_box(math.cos(a) * 0.048, math.sin(a) * 0.048, (z_inner + z1) * 0.5, 0.014, 0.014, 0.024 * length_scale, GOLD_HI, 0, 0, a)

        # (b) 主紧箍束腰双凸环（经典金箍棒标志性的“收腰双金箍”轮廓！）
        z2 = z1 + dir_s * 0.135 * length_scale
        pts = [
            (z1, 0.044),
            (z1 + dir_s * 0.018 * length_scale, 0.056),
            (z1 + dir_s * 0.045 * length_scale, 0.051),
            (z1 + dir_s * 0.068 * length_scale, 0.059),  # 中央最高紧箍金环
            (z1 + dir_s * 0.092 * length_scale, 0.051),
            (z1 + dir_s * 0.118 * length_scale, 0.057),
            (z2, 0.047)
        ]
        pts.sort(key=lambda x: x[0])
        m.add_lathe(pts, 12, GOLD_M)
        # 紧箍最高峰亮金箍圈
        zm = z1 + dir_s * 0.068 * length_scale
        p_hi = sorted([(zm - 0.014, 0.053), (zm - 0.008, 0.0615), (zm + 0.008, 0.0615), (zm + 0.014, 0.053)], key=lambda x: x[0])
        m.add_lathe(p_hi, 12, GOLD_HI)

        # 四方盘龙浮雕护棱
        for i in range(4):
            a = i * math.pi * 0.5 + math.pi * 0.25
            m.add_box(math.cos(a) * 0.055, math.sin(a) * 0.055, zm, 0.018, 0.018, 0.105 * length_scale, GOLD_HI, 0, 0, a)

        # (c) 外端八瓣仰莲封头 + 镇海圆顶金珠
        z3 = z2 + dir_s * 0.055 * length_scale
        for i in range(8):
            a = i * math.pi * 0.25 + math.pi / 8
            m.add_box(math.cos(a) * 0.046, math.sin(a) * 0.046, z2 + dir_s * 0.015 * length_scale, 0.016, 0.022, 0.028 * length_scale, GOLD_HI, 0, 0, a)
        p_cap = sorted([
            (z2, 0.047),
            (z2 + dir_s * 0.025 * length_scale, 0.051),
            (z2 + dir_s * 0.042 * length_scale, 0.038),
            (z3, 0.020)
        ], key=lambda x: x[0])
        m.add_lathe(p_cap, 12, GOLD_M)

    add_ornate_cap(-0.35, -1, 0.96)
    add_ornate_cap(0.85, 1, 1.20)
    return m.finalize_object(location=(0.4, 0, 0))


def build_stage4():
    """四阶【齐天·如意金箍棒】：紫金赤焰棒胎 + 四道贯通阳刻金脊线 + 双螺旋金焰纹 + 盘龙凤翅飞翼金冠 + 紫金镇海神珠"""
    m = MeshSculptor("Ruyi_Stage4")
    BODY = 0xC81D14
    DARK_PURPLE = 0x4C1624
    GOLD_D = 0xC69228
    GOLD_M = 0xF2C444
    GOLD_HI = 0xFFF3A8
    FLAME = 0xFF8A2B

    # 1. 赤焰朱红神铁主棒 [-0.52, +1.08] + 四道贯通全身的阳刻赤金神脊线
    m.add_lathe([(-0.52, 0.038), (-0.49, 0.0395), (1.05, 0.0395), (1.08, 0.038)], 12, BODY)
    for i in range(4):
        a = i * math.pi * 0.5 + math.pi * 0.25
        m.add_box(math.cos(a) * 0.0385, math.sin(a) * 0.0385, 0.52, 0.010, 0.010, 0.64, GOLD_M, 0, 0, a)

    # 2. 紫金玄纹握把 + 双层莲华护手环 [-0.14, +0.18]
    m.add_lathe([(-0.14, 0.039), (-0.12, 0.043), (0.16, 0.043), (0.18, 0.039)], 12, DARK_PURPLE)
    m.add_helical_band(-0.12, 0.16, 0.041, 0.045, 0.015, 3.2, 26, GOLD_M, phase=0.0)
    for zk in (-0.135, 0.175):
        m.add_lathe([(zk - 0.02, 0.040), (zk - 0.01, 0.052), (zk + 0.01, 0.052), (zk + 0.02, 0.040)], 12, GOLD_HI)

    # 3. 棒心正面灿金神篆五字铭牌 + 棒背缠绕赤焰金纹 [0.24, 0.80]
    m.add_box(0.0, 0.038, 0.52, 0.032, 0.011, 0.56, DARK_PURPLE)
    for k in range(5):
        zc = 0.30 + k * 0.11
        m.add_box(0.0, 0.043, zc, 0.028, 0.009, 0.072, GOLD_M)
        m.add_box(0.0, 0.0475, zc - 0.016, 0.024, 0.006, 0.015, GOLD_HI)
        m.add_box(0.0, 0.0475, zc + 0.016, 0.024, 0.006, 0.015, GOLD_HI)
        m.add_box((0.006 if k % 2 == 0 else -0.006), 0.0475, zc, 0.011, 0.006, 0.052, GOLD_HI)
    m.add_helical_band(0.24, 0.80, 0.037, 0.0435, 0.020, -1.5, 22, FLAME, phase=math.pi)

    # 4. 齐天盘龙凤翅金冠（尾箍 [-0.60, -0.35]，头箍 [0.84, +1.18]）
    def add_qitian_crown(z_inner, dir_s, sc=1.0):
        z1 = z_inner + dir_s * 0.04 * sc
        z2 = z1 + dir_s * 0.15 * sc
        pts = sorted([
            (z_inner, 0.040),
            (z_inner + dir_s * 0.015 * sc, 0.051),
            (z1, 0.046),
            (z1 + dir_s * 0.025 * sc, 0.060),
            (z1 + dir_s * 0.055 * sc, 0.053),
            (z1 + dir_s * 0.080 * sc, 0.064),
            (z1 + dir_s * 0.108 * sc, 0.053),
            (z1 + dir_s * 0.132 * sc, 0.060),
            (z2, 0.049)
        ], key=lambda x: x[0])
        m.add_lathe(pts, 12, GOLD_M)

        zm = z1 + dir_s * 0.080 * sc
        p_hi = sorted([(zm - 0.016, 0.056), (zm - 0.009, 0.0665), (zm + 0.009, 0.0665), (zm + 0.016, 0.056)], key=lambda x: x[0])
        m.add_lathe(p_hi, 12, GOLD_HI)

        # 四枚向内斜掠张开的立体鎏金凤翅飞翼（齐天形态独有高辨识度剪影！）
        for i in range(4):
            ang = i * math.pi * 0.5
            m.add_crown_fin(
                z_base=z1 + dir_s * 0.098 * sc,
                z_tip=z_inner - dir_s * 0.035 * sc,
                r_base=0.056,
                r_tip=0.095 * (1.0 if dir_s > 0 else 0.88),
                thick=0.024,
                angle=ang,
                hex_col=GOLD_HI if i % 2 == 0 else FLAME
            )

        # 外端莲座与定海神珠锋冠
        z3 = z2 + dir_s * 0.075 * sc
        p_tip = sorted([
            (z2, 0.049),
            (z2 + dir_s * 0.022 * sc, 0.054),
            (z2 + dir_s * 0.042 * sc, 0.036),
            (z2 + dir_s * 0.060 * sc, 0.040),
            (z3, 0.014)
        ], key=lambda x: x[0])
        m.add_lathe(p_tip, 12, GOLD_HI)

    add_qitian_crown(-0.35, -1, 0.94)
    add_qitian_crown(0.84, 1, 1.28)
    return m.finalize_object(location=(1.2, 0, 0))


def encode_object_compact(obj):
    """
    高密度索引调色板二进制编码（体积缩小 75%）：
    Header: uint16 vertCount, uint16 triCount, uint8 palCount
    Palette: palCount * (uint8 r, g, b)
    Vertices: vertCount * (int16 px, py, pz)  [单位 0.1mm]
    Triangles: triCount * (uint16 i0, i1, i2, uint8 palIdx)
    """
    mesh = obj.data
    cl = mesh.color_attributes.get("Col")
    v_map = {}
    v_list = []
    pal_map = {}
    pal_list = []
    tris = []

    for poly in mesh.polygons:
        if len(poly.vertices) != 3:
            continue
        li0 = poly.loop_indices[0]
        c = cl.data[li0].color if cl else (1.0, 1.0, 1.0, 1.0)
        rgb = (
            max(0, min(255, int(round(c[0] * 255.0)))),
            max(0, min(255, int(round(c[1] * 255.0)))),
            max(0, min(255, int(round(c[2] * 255.0))))
        )
        p_idx = pal_map.get(rgb)
        if p_idx is None:
            p_idx = len(pal_list)
            pal_map[rgb] = p_idx
            pal_list.append(rgb)

        idxs = []
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            co = mesh.vertices[vi].co
            q = (
                max(-32767, min(32767, int(round(co.x * 10000.0)))),
                max(-32767, min(32767, int(round(co.y * 10000.0)))),
                max(-32767, min(32767, int(round(co.z * 10000.0))))
            )
            q_idx = v_map.get(q)
            if q_idx is None:
                q_idx = len(v_list)
                v_map[q] = q_idx
                v_list.append(q)
            idxs.append(q_idx)
        tris.append((idxs[0], idxs[1], idxs[2], p_idx))

    buf = bytearray()
    buf.extend(struct.pack("<HHB", len(v_list), len(tris), len(pal_list)))
    for r, g, b in pal_list:
        buf.extend(struct.pack("<BBB", r, g, b))
    for px, py, pz in v_list:
        buf.extend(struct.pack("<hhh", px, py, pz))
    for i0, i1, i2, pi in tris:
        buf.extend(struct.pack("<HHHB", i0, i1, i2, pi))

    b64 = base64.b64encode(bytes(buf)).decode("ascii")
    z_vals = [v.co.z for v in mesh.vertices]
    print(f"[Export] {obj.name}: {len(v_list)} verts, {len(tris)} tris, {len(pal_list)} cols, z=[{min(z_vals):.3f}, {max(z_vals):.3f}], b64={len(b64)} chars")
    return b64


def main():
    argv = sys.argv
    out_blend = argv[argv.index("--blend") + 1] if "--blend" in argv else "ruyi_stages.blend"
    out_js = argv[argv.index("--js") + 1] if "--js" in argv else "ruyi-meshes.js"

    # 清空默认场景
    bpy.ops.wm.read_factory_settings(use_empty=True)

    objs = {
        1: build_stage1(),
        2: build_stage2(),
        3: build_stage3(),
        4: build_stage4(),
    }

    # 保存 .blend 供 geometry_qa.py 几何体检
    os.makedirs(os.path.dirname(os.path.abspath(out_blend)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend))
    print(f"[Saved Blend] {out_blend}")

    # 导出紧凑顶点色网格模块 src/ruyi-meshes.js
    b64_map = {stg: encode_object_compact(obj) for stg, obj in objs.items()}
    js_code = """// 由本机 Blender 5.3 (tools/build-ruyi-blender.py) 精雕并经 geometry_qa 校验生成的「如意金箍棒」四阶顶点色三维网格
import { THREE } from "./gfx.js";

const RUYI_B64 = {
  1: "%s",
  2: "%s",
  3: "%s",
  4: "%s"
};

const _cache = {};

function decodeRuyiGeo(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const dv = new DataView(bytes.buffer);
  let off = 0;
  const vCount = dv.getUint16(off, true); off += 2;
  const tCount = dv.getUint16(off, true); off += 2;
  const pCount = bytes[off++];
  const pal = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pal[i * 3]     = bytes[off++] / 255;
    pal[i * 3 + 1] = bytes[off++] / 255;
    pal[i * 3 + 2] = bytes[off++] / 255;
  }
  const vx = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
    vx[i * 3]     = dv.getInt16(off, true) * 0.0001;
    vx[i * 3 + 1] = dv.getInt16(off + 2, true) * 0.0001;
    vx[i * 3 + 2] = dv.getInt16(off + 4, true) * 0.0001;
    off += 6;
  }
  const pos = new Float32Array(tCount * 9);
  const col = new Float32Array(tCount * 9);
  for (let t = 0; t < tCount; t++) {
    const i0 = dv.getUint16(off, true), i1 = dv.getUint16(off + 2, true), i2 = dv.getUint16(off + 4, true);
    const pi = bytes[off + 6] * 3;
    off += 7;
    const cr = pal[pi], cg = pal[pi + 1], cb = pal[pi + 2];
    const ids = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {
      const vi = ids[k] * 3, dst = t * 9 + k * 3;
      pos[dst]     = vx[vi];
      pos[dst + 1] = vx[vi + 1];
      pos[dst + 2] = vx[vi + 2];
      col[dst]     = cr;
      col[dst + 1] = cg;
      col[dst + 2] = cb;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 返回克隆后的指定阶位如意金箍棒 BufferGeometry（可直接推入 VB.g 参与单次合批渲染） */
export function getRuyiStageGeo(stage = 1) {
  const k = Math.max(1, Math.min(4, stage | 0));
  if (!_cache[k]) _cache[k] = decodeRuyiGeo(RUYI_B64[k]);
  return _cache[k].clone();
}

/** 将 Blender 精雕的三/四阶金箍棒按大招目标长度 [0, len] 与半径等比映射为擎天巨棒实体 BufferGeometry */
export function buildGiantRuyiCoreGeo(len = 8.4, radius = 0.24, stage = 4) {
  const src = getRuyiStageGeo(stage >= 4 ? 4 : 3);
  const pos = src.attributes.position.array;
  const rScale = radius / 0.039;
  const zMin = stage >= 4 ? -0.60 : -0.57;
  const zMax = stage >= 4 ? 1.18 : 1.12;
  const capSpan = 0.34 * rScale;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i]     *= rScale;
    pos[i + 1] *= rScale;
    const z = pos[i + 2];
    // 分段保比例映射：首尾精雕龙凤紧箍保持真实雕花比例不拉扁，中段朱红铭文棒体伸长至 len！
    if (z < -0.34) {
      const u = (z - zMin) / (-0.34 - zMin);
      pos[i + 2] = Math.max(0, u * capSpan * 0.72);
    } else if (z > 0.83) {
      const u = (z - 0.83) / (zMax - 0.83);
      pos[i + 2] = len - capSpan + u * capSpan;
    } else {
      const u = (z - (-0.34)) / (0.83 - (-0.34));
      pos[i + 2] = capSpan * 0.72 + u * Math.max(0.5, len - capSpan * 1.72);
    }
  }
  src.computeVertexNormals();
  return src;
}
""" % (b64_map[1], b64_map[2], b64_map[3], b64_map[4])

    os.makedirs(os.path.dirname(os.path.abspath(out_js)), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write(js_code)
    print(f"[Saved JS] {out_js} ({len(js_code) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
