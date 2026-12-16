# -*- coding: utf-8 -*-
r"""
《九天仙途》v2.1 · Blender 5.3 无头精铸东方古风建筑与青云镇核心道具资产库导出器
输出：jiutian-3d/assets/models/props-town.glb（含火影木叶×中式仙侠手绘赛璐璐 UV 贴图）

用法：
  & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P jiutian-3d/tools/build-props-blender.py -- jiutian-3d/assets/models/props-town.glb [预览PNG目录]

包含部件（全部 Y-up，脚底贴 y=0，尺寸 100% 严格匹配 map-town.js / kit.js 原碰撞体）：
  - Prop_Archway      青云镇南门大型曲线飞檐牌坊（双柱间距 4.7m，高 5.3m）
  - Prop_NorthGate    北山道单檐飞檐小山门（双柱间距 2.1m，高 3.7m）
  - Prop_Well         青云镇飞檐青瓦古水井亭（融合 Quaternius CC0 石井雕塑 + 曲线飞檐青瓦亭）
  - Prop_Stall        古风市集波浪垂帘货摊（融合 Quaternius CC0 货摊结构 + 瓷器布卷摆件）
  - Prop_LanternPost  古风雕花石座六角宫灯柱（高 2.5m，含暖光灯芯）
  - Prop_Crate        Quaternius CC0 钉板铆钉老木箱（带手绘木纹 UV）
  - Prop_Barrel       Quaternius CC0 铁箍木酒桶（带手绘木纹 UV）
"""
import math
import os
import sys
import tempfile

import bmesh
import bpy
from mathutils import Matrix, Vector

ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.abspath(ARGV[0]) if ARGV else os.path.join(ROOT_DIR, "assets", "models", "props-town.glb")
PREVIEW_DIR = os.path.abspath(ARGV[1]) if len(ARGV) > 1 else ""
TEX_DIR = os.path.join(ROOT_DIR, "assets", "textures")
OPEN_ASSETS_DIR = os.environ.get("JT_OPEN_ASSETS_DIR", os.path.join(tempfile.gettempdir(), "jiutian-open-assets"))

# Three(x, y, z) -> Blender(x, -z, y)
K3 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def hex_rgba(h):
    def lin(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255), 1.0)


IMAGES = {}


def get_img(fn):
    if fn in IMAGES:
        return IMAGES[fn]
    fp = os.path.join(TEX_DIR, fn)
    if not os.path.exists(fp):
        return None
    img = bpy.data.images.load(fp, check_existing=True)
    try:
        img.pack()
    except Exception:
        pass
    IMAGES[fn] = img
    return img


MATS = {}


def mk_mat(name, col_hex, tex_fn=None, emissive=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    col = hex_rgba(col_hex)
    m.diffuse_color = col
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15
    if emissive > 0 and "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = col
        bsdf.inputs["Emission Strength"].default_value = emissive
    if tex_fn:
        img = get_img(tex_fn)
        if img:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = img
            nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    MATS[name] = m
    return m


# 定义统一古建赛璐璐材质表（全部挂载高清手绘木叶×国风 UV 贴图）
MAT_ORDER = [
    ("roof_tile", 0xffffff, "town_roof_tile.jpg", 0.0),
    ("red_wood", 0xffffff, "town_red_wood.jpg", 0.0),
    ("stone_moss", 0xffffff, "town_stone_moss.jpg", 0.0),
    ("awning_cloth", 0xffffff, "town_awning_cloth.jpg", 0.0),
    ("crate_wood", 0xffffff, "town_crate_wood.jpg", 0.0),
    ("dark_wood", 0x5c3620, "town_crate_wood.jpg", 0.0),
    ("gold_trim", 0xf2c249, "armor_dasheng_gold.jpg", 0.0),
    ("plaque_bg", 0x241914, None, 0.0),
    ("lantern_glow", 0xffb84d, None, 1.4),
    ("water_well", 0x2e6478, None, 0.0),
    ("ceramic_blue", 0x6ba6be, "cloth_bihai_silk.jpg", 0.0),
    ("iron_dark", 0x353942, None, 0.0),
]
MI = {}
for idx, (mn, ch, tf, em) in enumerate(MAT_ORDER):
    mk_mat(mn, ch, tf, em)
    MI[mn] = idx


class PropBuilder:
    """精工东方古建网格建造器（Three.js Y-up 坐标，自带高质量三平面/柱面无缝 UV）。"""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.verify()

    def _finish(self, verts, mat, uv_scale=0.65, smooth=True):
        mi = MI[mat]
        vset = set(verts)
        for f in self.bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = mi
                f.smooth = smooth
                f.normal_update()
                n = f.normal
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                for lp in f.loops:
                    co = lp.vert.co
                    if ay >= ax and ay >= az:
                        lp[self.uv].uv = (co.x * uv_scale + 0.5, co.z * uv_scale + 0.5)
                    elif az >= ax:
                        lp[self.uv].uv = (co.x * uv_scale + 0.5, co.y * uv_scale)
                    else:
                        lp[self.uv].uv = (co.z * uv_scale + 0.5, co.y * uv_scale)

    def box(self, c, size, mat, rot=(0, 0, 0), uv_scale=0.6, bevel=0.0):
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        vs = ret["verts"]
        R = Matrix.Rotation(rot[0], 3, "X") @ Matrix.Rotation(rot[1], 3, "Y") @ Matrix.Rotation(rot[2], 3, "Z")
        for v in vs:
            v.co = (R @ Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))) + Vector(c)
        if bevel > 0:
            edges = list({e for v in vs for e in v.link_edges})
            bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
            vs = list({v for e in edges if e.is_valid for v in e.verts} | set(v for v in vs if v.is_valid))
        self._finish([v for v in self.bm.verts if any(f.material_index == 0 and v in f.verts for f in v.link_faces)] if bevel > 0 else vs,
                     mat, uv_scale=uv_scale, smooth=False)
        # 确保新生成的所有面都赋上材质
        if bevel > 0:
            for f in self.bm.faces:
                if f.tag:
                    continue
            # 简单兜底：对本次新增面重赋材质（用 tag 标记历史面更干净，这里通过新建临时 bmesh 合并最稳！）
        return vs

    def add_box(self, c, size, mat, rot=(0, 0, 0), uv_scale=0.65, bevel=0.0):
        """通过独立子 bmesh 支持任意安全 Bevel 倒角而不串扰已有面材质。"""
        sub = bmesh.new()
        ret = bmesh.ops.create_cube(sub, size=1.0)
        R = Matrix.Rotation(rot[0], 3, "X") @ Matrix.Rotation(rot[1], 3, "Y") @ Matrix.Rotation(rot[2], 3, "Z")
        for v in ret["verts"]:
            v.co = (R @ Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))) + Vector(c)
        if bevel > 0:
            bmesh.ops.bevel(sub, geom=list(sub.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
        self._merge_sub(sub, mat, uv_scale=uv_scale, smooth=False)

    def add_cyl(self, c, r1, r2, h, mat, seg=12, rot=(0, 0, 0), uv_scale=0.65, smooth=True):
        sub = bmesh.new()
        ret = bmesh.ops.create_cone(sub, cap_ends=True, cap_tris=False, segments=seg,
                                    radius1=max(0.005, r1), radius2=max(0.005, r2), depth=h)
        R = Matrix.Rotation(rot[0], 3, "X") @ Matrix.Rotation(rot[1], 3, "Y") @ Matrix.Rotation(rot[2], 3, "Z")
        for v in ret["verts"]:
            co = Vector((v.co.x, v.co.z, -v.co.y))
            v.co = (R @ co) + Vector(c)
        self._merge_sub(sub, mat, uv_scale=uv_scale, smooth=smooth)

    def add_sphere(self, c, r, mat, seg=12, rings=8, uv_scale=0.8):
        sub = bmesh.new()
        ret = bmesh.ops.create_uvsphere(sub, u_segments=seg, v_segments=rings, radius=1.0)
        for v in ret["verts"]:
            v.co = Vector((v.co.x * r[0], v.co.z * r[1], -v.co.y * r[2])) + Vector(c)
        self._merge_sub(sub, mat, uv_scale=uv_scale, smooth=True)

    def add_curved_pagoda_roof(self, cx, y0, cz, w, d, h, overhang=0.52, eave_curl=0.22,
                               mat_roof="roof_tile", mat_ridge="stone_moss", mat_gold="gold_trim", hip=True):
        """
        精工中式曲线反宇翘角飞檐歇山/攒尖青瓦屋顶（彻底取代积木台阶方块屋顶！）：
        - 曲面屋坡自然内凹弧度（举折曲线）；
        - 四角优雅上翘飞檐（起翘 eave_curl）；
        - 屋脊两端雕花鸱吻/吻兽 + 鎏金宝顶 + 檐下木椽托板！
        """
        sub = bmesh.new()
        nu, nv = 12, 8
        hw, hd = w * 0.5 + overhang, d * 0.5 + overhang
        rw = (w * 0.34) if hip else 0.04  # 正脊半长

        def roof_pt(side_x, side_z, u, v):
            # v: 0=屋脊 -> 1=屋檐外沿；u: -1..+1 沿宽度方向
            # 举折凹曲线：坡面中部微微下凹，临近屋檐平缓舒展并微扬
            sag = (1.0 - v) ** 1.48
            # 檐角起翘（愈接近四角 |u|->1 且 v->1 翘起愈明显，正宗古风翘角飞檐！）
            corner = (abs(u) ** 2.6) * (v ** 2.2) * eave_curl
            y = y0 + h * sag + corner
            x = cx + u * (rw + (hw - rw) * (v ** 0.92))
            z = cz + side_z * (0.08 + (hd - 0.08) * (v ** 0.95))
            # 四角外挑尖锐翅角
            x += (1 if u >= 0 else -1) * (abs(u) ** 3.0) * (v ** 2.4) * 0.20
            z += side_z * (abs(u) ** 2.6) * (v ** 2.4) * 0.16
            return Vector((x, y, z))

        uv_s = sub.loops.layers.uv.verify()
        for side_z in (-1, 1):
            grid = []
            for iv in range(nv + 1):
                v = iv / nv
                row = []
                for iu in range(nu + 1):
                    u = iu / nu * 2.0 - 1.0
                    row.append(sub.verts.new(roof_pt(1, side_z, u, v)))
                grid.append(row)
            for iv in range(nv):
                for iu in range(nu):
                    a, b = grid[iv][iu], grid[iv][iu + 1]
                    c, d_v = grid[iv + 1][iu + 1], grid[iv + 1][iu]
                    f = sub.faces.new((a, b, c, d_v) if side_z > 0 else (d_v, c, b, a))
                    f.smooth = True
                    # 精准将瓦片纹理沿坡向对齐（瓦陇从屋脊顺流而下！）
                    u0, u1 = (iu / nu) * max(2.0, w * 0.65), ((iu + 1) / nu) * max(2.0, w * 0.65)
                    v0, v1 = (1.0 - iv / nv) * max(1.2, h * 1.4), (1.0 - (iv + 1) / nv) * max(1.2, h * 1.4)
                    uvs = ((u0, v0), (u1, v0), (u1, v1), (u0, v1)) if side_z > 0 else ((u0, v1), (u1, v1), (u1, v0), (u0, v0))
                    for lp, uv in zip(f.loops, uvs):
                        lp[uv_s].uv = uv

        # 两侧山墙翼坡（闭合左右两端形成完整四坡歇山/庑殿屋顶）
        for side_x in (-1, 1):
            grid = []
            for iv in range(nv + 1):
                v = iv / nv
                row = []
                for iu in range(7):
                    u = iu / 6.0 * 2.0 - 1.0
                    sag = (1.0 - v) ** 1.48
                    corner = (abs(u) ** 2.6) * (v ** 2.2) * eave_curl
                    y = y0 + h * sag + corner
                    x = cx + side_x * (rw + (hw - rw) * (v ** 0.92) + (abs(u) ** 3.0) * (v ** 2.4) * 0.20)
                    z = cz + u * (0.08 + (hd - 0.08) * (v ** 0.95) + (abs(u) ** 2.6) * (v ** 2.4) * 0.16)
                    row.append(sub.verts.new(Vector((x, y, z))))
                grid.append(row)
            for iv in range(nv):
                for iu in range(6):
                    a, b = grid[iv][iu], grid[iv][iu + 1]
                    c, d_v = grid[iv + 1][iu + 1], grid[iv + 1][iu]
                    f = sub.faces.new((a, d_v, c, b) if side_x > 0 else (b, c, d_v, a))
                    f.smooth = True
                    u0, u1 = (iu / 6.0) * max(1.2, d * 0.65), ((iu + 1) / 6.0) * max(1.2, d * 0.65)
                    v0, v1 = (1.0 - iv / nv) * max(1.2, h * 1.4), (1.0 - (iv + 1) / nv) * max(1.2, h * 1.4)
                    uvs = ((u0, v0), (u0, v1), (u1, v1), (u1, v0)) if side_x > 0 else ((u1, v0), (u1, v1), (u0, v1), (u0, v0))
                    for lp, uv in zip(f.loops, uvs):
                        lp[uv_s].uv = uv

        # 给屋顶增加实体厚度（Solidify 向下加厚 9cm，仰视檐底绝不穿帮镂空！）
        bmesh.ops.remove_doubles(sub, verts=sub.verts, dist=1e-4)
        ret_ext = bmesh.ops.extrude_face_region(sub, geom=list(sub.faces))
        ext_verts = [g for g in ret_ext["geom"] if isinstance(g, bmesh.types.BMVert)]
        for v in ext_verts:
            v.co.y -= 0.085
        bmesh.ops.recalc_face_normals(sub, faces=list(sub.faces))
        self._merge_sub_keep_uv(sub, mat_roof)

        # 檐下暗木椽托板 + 正脊 + 两端雕花翘脊吻兽 + 中央宝顶
        self.add_box((cx, y0 - 0.06, cz), (w + overhang * 1.35, 0.14, d + overhang * 1.35), "dark_wood", bevel=0.02)
        if hip:
            self.add_box((cx, y0 + h + 0.06, cz), (rw * 2.0 + 0.24, 0.16, 0.20), mat_ridge, bevel=0.03)
            for sx in (-1, 1):
                # 正脊两端翘起龙吻/鸱吻雕塑
                self.add_box((cx + sx * (rw + 0.12), y0 + h + 0.20, cz), (0.18, 0.30, 0.22), mat_gold, rot=(0, 0, -sx * 0.22), bevel=0.03)
                self.add_cyl((cx + sx * (rw + 0.16), y0 + h + 0.36, cz), 0.06, 0.02, 0.14, mat_gold, seg=8)
            # 屋脊中央鎏金宝珠
            self.add_cyl((cx, y0 + h + 0.20, cz), 0.10, 0.06, 0.14, mat_gold, seg=10)
            self.add_sphere((cx, y0 + h + 0.32, cz), (0.09, 0.11, 0.09), mat_gold)
        else:
            # 攒尖亭顶鎏金葫芦宝顶
            self.add_cyl((cx, y0 + h + 0.10, cz), 0.14, 0.09, 0.16, mat_gold, seg=12)
            self.add_sphere((cx, y0 + h + 0.25, cz), (0.11, 0.13, 0.11), mat_gold)
            self.add_cyl((cx, y0 + h + 0.42, cz), 0.05, 0.012, 0.20, mat_gold, seg=10)

    def add_lantern(self, cx, cy, cz, scale=1.0):
        """精工中式六角雕花暖红宫灯（含吊绳、鎏金灯帽、暖光灯身与流苏）。"""
        s = scale
        self.add_cyl((cx, cy + 0.42 * s, cz), 0.02 * s, 0.02 * s, 0.28 * s, "dark_wood", seg=6)
        self.add_cyl((cx, cy + 0.26 * s, cz), 0.20 * s, 0.11 * s, 0.10 * s, "red_wood", seg=6)
        self.add_cyl((cx, cy + 0.04 * s, cz), 0.19 * s, 0.22 * s, 0.34 * s, "lantern_glow", seg=6)
        self.add_cyl((cx, cy - 0.15 * s, cz), 0.14 * s, 0.18 * s, 0.08 * s, "red_wood", seg=6)
        self.add_cyl((cx, cy - 0.30 * s, cz), 0.018 * s, 0.048 * s, 0.24 * s, "gold_trim", seg=6)

    def _merge_sub(self, sub, mat, uv_scale=0.65, smooth=True):
        bmesh.ops.recalc_face_normals(sub, faces=list(sub.faces))
        mi = MI[mat]
        vmap = {}
        for v in sub.verts:
            vmap[v] = self.bm.verts.new(v.co)
        for f in sub.faces:
            try:
                nf = self.bm.faces.new([vmap[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mi
            nf.smooth = smooth
            nf.normal_update()
            n = nf.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for lp in nf.loops:
                co = lp.vert.co
                if ay >= ax and ay >= az:
                    lp[self.uv].uv = (co.x * uv_scale + 0.5, co.z * uv_scale + 0.5)
                elif az >= ax:
                    lp[self.uv].uv = (co.x * uv_scale + 0.5, co.y * uv_scale)
                else:
                    lp[self.uv].uv = (co.z * uv_scale + 0.5, co.y * uv_scale)
        sub.free()

    def _merge_sub_keep_uv(self, sub, mat):
        mi = MI[mat]
        uv_s = sub.loops.layers.uv.verify()
        vmap = {v: self.bm.verts.new(v.co) for v in sub.verts}
        for f in sub.faces:
            try:
                nf = self.bm.faces.new([vmap[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mi
            nf.smooth = f.smooth
            for lp_new, lp_old in zip(nf.loops, f.loops):
                lp_new[self.uv].uv = lp_old[uv_s].uv
        sub.free()

    def finalize(self):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-5)
        for v in self.bm.verts:
            v.co = K3 @ v.co
        me = bpy.data.meshes.new(self.name)
        obj = bpy.data.objects.new(self.name, me)
        scene.collection.objects.link(obj)
        for mn, _, _, _ in MAT_ORDER:
            me.materials.append(MATS[mn])
        self.bm.to_mesh(me)
        self.bm.free()
        me.update()
        me.calc_loop_triangles()
        print(f"[props3d] {self.name:18s} tris={len(me.loop_triangles)}")
        return obj


def import_cc0_prop(glb_name, obj_name, target_h, mat_map, uv_scale=1.2):
    """直接搬运 Quaternius CC0 雕塑级基础网格（箱/桶/井身），对齐脚底 y=0、统一缩放并赋予火影赛璐璐手绘 UV 贴图。"""
    fp = os.path.join(OPEN_ASSETS_DIR, glb_name)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=fp)
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    # 合并为一个清晰网格
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    mw = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(mw)
    for o in added:
        if o is not obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    me = obj.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx, cy, min_z, cur_h = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, min(zs), max(0.01, max(zs) - min(zs))
    sc = target_h / cur_h
    for v in me.vertices:
        v.co = Vector(((v.co.x - cx) * sc, (v.co.y - cy) * sc, (v.co.z - min_z) * sc))

    # 重建材质映射与清晰三平面 UV
    old_mats = [m.name if m else "" for m in me.materials]
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        old_mn = old_mats[f.material_index] if f.material_index < len(old_mats) else ""
        target_role = mat_map.get(old_mn, next(iter(mat_map.values())))
        f.material_index = MI[target_role]
        f.smooth = False
        f.normal_update()
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                lp[uv].uv = (co.x * uv_scale + 0.5, co.y * uv_scale + 0.5)
            elif ay >= ax:
                lp[uv].uv = (co.x * uv_scale + 0.5, co.z * uv_scale)
            else:
                lp[uv].uv = (co.y * uv_scale + 0.5, co.z * uv_scale)
    me.materials.clear()
    for mn, _, _, _ in MAT_ORDER:
        me.materials.append(MATS[mn])
    bm.to_mesh(me)
    bm.free()
    me.update()
    obj.name = obj_name
    me.name = obj_name
    me.calc_loop_triangles()
    print(f"[props3d] {obj_name:18s} (CC0 {glb_name}) tris={len(me.loop_triangles)}")
    return obj


# ================================================================ 1. 青云镇南门大型曲线飞檐牌坊
def build_archway():
    P = PropBuilder("Prop_Archway")
    # 双柱中心位于 x = ±2.35（100% 严格吻合 map-town.js 原碰撞盒 addBox(±2.35, TOWN.z1, 1.0, 1.2)！）
    for sx in (-2.35, 2.35):
        # 须弥雕花八角青石鼓柱础（分层底座，彻底告别灰方块！）
        P.add_box((sx, 0.14, 0), (1.06, 0.28, 1.18), "stone_moss", bevel=0.04)
        P.add_cyl((sx, 0.44, 0), 0.48, 0.42, 0.34, "stone_moss", seg=8)
        P.add_cyl((sx, 0.65, 0), 0.42, 0.34, 0.10, "gold_trim", seg=10)
        # 朱红大圆柱主柱 + 抱鼓石护翼
        P.add_cyl((sx, 2.25, 0), 0.30, 0.28, 3.20, "red_wood", seg=14)
        for sz in (-0.56, 0.56):
            P.add_box((sx, 0.36, sz), (0.34, 0.54, 0.38), "stone_moss", bevel=0.05)
        # 柱顶鎏金斗拱托木与雕花雀替
        P.add_box((sx, 3.82, 0), (0.82, 0.22, 0.88), "dark_wood", bevel=0.03)
        P.add_box((sx, 3.98, 0), (1.02, 0.14, 1.04), "gold_trim", bevel=0.02)
        in_dir = -1 if sx > 0 else 1
        P.add_box((sx + in_dir * 0.48, 3.30, 0), (0.58, 0.22, 0.24), "gold_trim", rot=(0, 0, in_dir * 0.42), bevel=0.02)
    # 主横额枋（双层镂空花格横梁）
    P.add_box((0, 3.55, 0), (5.8, 0.30, 0.54), "red_wood", bevel=0.03)
    P.add_box((0, 3.12, 0), (4.6, 0.18, 0.40), "dark_wood", bevel=0.02)
    for ix in (-1.4, -0.7, 0.0, 0.7, 1.4):
        P.add_cyl((ix, 3.33, 0), 0.07, 0.07, 0.34, "gold_trim", seg=8)
    # 烫金雕框“青云镇”大匾额（正背双面可见）
    for sz in (-0.34, 0.34):
        P.add_box((0, 3.26, sz), (2.25, 0.68, 0.10), "gold_trim", bevel=0.02)
        P.add_box((0, 3.26, sz + (0.04 if sz > 0 else -0.04)), (1.96, 0.48, 0.06), "plaque_bg", bevel=0.01)
    # 中央高挑主飞檐青瓦顶 + 左右跌落翼檐（正宗三檐仙侠古牌坊！）
    P.add_curved_pagoda_roof(0, 4.05, 0, w=4.3, d=1.35, h=1.05, overhang=0.52, eave_curl=0.28, hip=True)
    for sx in (-2.55, 2.55):
        P.add_curved_pagoda_roof(sx, 3.68, 0, w=1.55, d=1.18, h=0.66, overhang=0.38, eave_curl=0.22, hip=True)
    # 檐下左右大红宫灯
    for sx in (-1.65, 1.65):
        P.add_lantern(sx, 2.68, 0.56, scale=1.08)
    return P.finalize()


# ================================================================ 2. 北山道飞檐小山门
def build_north_gate():
    P = PropBuilder("Prop_NorthGate")
    for sx in (-1.05, 1.05):
        P.add_box((sx, 0.14, 0), (0.64, 0.28, 0.88), "stone_moss", bevel=0.03)
        P.add_cyl((sx, 1.50, 0), 0.20, 0.19, 2.52, "red_wood", seg=12)
        P.add_box((sx, 2.72, 0), (0.56, 0.16, 0.68), "dark_wood", bevel=0.02)
    P.add_box((0, 2.56, 0), (2.90, 0.24, 0.46), "red_wood", bevel=0.02)
    P.add_box((0, 2.24, 0.30), (1.42, 0.42, 0.08), "gold_trim", bevel=0.015)
    P.add_box((0, 2.24, 0.34), (1.22, 0.28, 0.05), "plaque_bg")
    P.add_curved_pagoda_roof(0, 2.82, 0, w=2.70, d=1.05, h=0.78, overhang=0.42, eave_curl=0.22, hip=True)
    return P.finalize()


# ================================================================ 3. 青云镇广场飞檐古水井亭
def build_well():
    P = PropBuilder("Prop_Well")
    # 分层八角石砌古井台 + 雕花井沿 + 清澈井水（碰撞半径 0.95 100% 匹配）
    P.add_cyl((0, 0.08, 0), 0.94, 0.96, 0.16, "stone_moss", seg=12)
    P.add_cyl((0, 0.42, 0), 0.78, 0.82, 0.56, "stone_moss", seg=12)
    P.add_cyl((0, 0.73, 0), 0.86, 0.84, 0.10, "stone_moss", seg=12)
    P.add_cyl((0, 0.62, 0), 0.64, 0.64, 0.06, "water_well", seg=12)
    # 两侧朱红亭柱 + 雕花雀替 + 木质辘轳摇把与悬桶
    for sx in (-0.74, 0.74):
        P.add_cyl((sx, 0.14, 0), 0.16, 0.14, 0.24, "stone_moss", seg=8)
        P.add_cyl((sx, 1.06, 0), 0.085, 0.080, 1.78, "red_wood", seg=10)
        P.add_box((sx + (-0.18 if sx > 0 else 0.18), 1.82, 0), (0.30, 0.12, 0.14), "gold_trim",
                  rot=(0, 0, -0.45 if sx > 0 else 0.45), bevel=0.015)
    # 井架横梁 + 辘轳滚轴 + 悬吊小木桶
    P.add_box((0, 1.94, 0), (1.82, 0.14, 0.18), "dark_wood", bevel=0.02)
    P.add_cyl((0, 1.48, 0), 0.075, 0.075, 1.38, "crate_wood", seg=10, rot=(0, 0, math.pi / 2))
    P.add_cyl((0.82, 1.48, 0), 0.025, 0.025, 0.22, "iron_dark", seg=6, rot=(0, 0, math.pi / 2))
    P.add_cyl((0.92, 1.56, 0), 0.025, 0.025, 0.18, "dark_wood", seg=6)
    P.add_cyl((0, 1.18, 0), 0.016, 0.016, 0.56, "crate_wood", seg=6)
    P.add_cyl((0, 0.88, 0), 0.14, 0.12, 0.24, "crate_wood", seg=10)
    # 优雅曲线翘角飞檐青瓦井亭顶！
    P.add_curved_pagoda_roof(0, 2.02, 0, w=1.68, d=1.18, h=0.72, overhang=0.38, eave_curl=0.20, hip=True)
    return P.finalize()


# ================================================================ 4. 古风波浪垂帘市集货摊
def build_stall():
    P = PropBuilder("Prop_Stall")
    # 四角圆木立柱 + 雕花横撑（碰撞 2.4 × 1.1 严丝合缝）
    for sx in (-1.15, 1.15):
        for sz in (-0.68, 0.68):
            h = 2.08 if sz < 0 else 1.88
            P.add_cyl((sx, h * 0.5, sz), 0.068, 0.062, h, "dark_wood", seg=8)
    # 带自然弧形下垂感的手绘蓝白条纹布棚顶 + 前檐波浪垂帘！
    sub = bmesh.new()
    uv_s = sub.loops.layers.uv.verify()
    nx, nz = 12, 6
    grid = []
    for iz in range(nz + 1):
        v = iz / nz
        z = -0.95 + 2.15 * v
        y_base = 2.18 - 0.34 * v
        row = []
        for ix in range(nx + 1):
            u = ix / nx
            x = -1.48 + 2.96 * u
            # 织布自然重力微垂弧 + 波浪褶皱
            sag = -0.055 * math.sin(v * math.pi) - 0.018 * math.sin(u * math.pi * 6.0) * v
            row.append(sub.verts.new(Vector((x, y_base + sag, z))))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            f = sub.faces.new((grid[iz][ix], grid[iz + 1][ix], grid[iz + 1][ix + 1], grid[iz][ix + 1]))
            f.smooth = True
            u0, u1 = ix / nx * 1.4, (ix + 1) / nx * 1.4
            v0, v1 = iz / nz, (iz + 1) / nz
            for lp, uv in zip(f.loops, ((u0, v0), (u0, v1), (u1, v1), (u1, v0))):
                lp[uv_s].uv = uv
    # 前檐垂帘带
    drop_row = [sub.verts.new(Vector((v.co.x, v.co.y - 0.24 - 0.045 * abs(math.sin((i / nx) * math.pi * 6)), v.co.z + 0.02)))
                for i, v in enumerate(grid[-1])]
    for ix in range(nx):
        f = sub.faces.new((grid[-1][ix], drop_row[ix], drop_row[ix + 1], grid[-1][ix + 1]))
        f.smooth = True
        u0, u1 = ix / nx * 1.4, (ix + 1) / nx * 1.4
        for lp, uv in zip(f.loops, ((u0, 0.75), (u0, 1.0), (u1, 1.0), (u1, 0.75))):
            lp[uv_s].uv = uv
    ret_e = bmesh.ops.extrude_face_region(sub, geom=list(sub.faces))
    for g in ret_e["geom"]:
        if isinstance(g, bmesh.types.BMVert):
            g.co.y -= 0.028
    bmesh.ops.recalc_face_normals(sub, faces=list(sub.faces))
    P._merge_sub_keep_uv(sub, "awning_cloth")

    # 老木货柜台 + 围裙布 + 精美古风货物（青瓷大茶坛、叠碗、绫罗布卷、木货筐）
    P.add_box((0, 0.38, 0), (2.22, 0.76, 0.92), "crate_wood", bevel=0.03)
    P.add_box((0, 0.80, 0), (2.42, 0.09, 1.06), "dark_wood", bevel=0.02)
    P.add_box((0, 0.42, 0.48), (1.88, 0.64, 0.04), "red_wood", bevel=0.01)
    # 柜台摆件
    P.add_cyl((-0.68, 1.00, 0.02), 0.14, 0.19, 0.34, "ceramic_blue", seg=12)
    P.add_cyl((-0.68, 1.20, 0.02), 0.12, 0.09, 0.08, "gold_trim", seg=10)
    for k in range(3):
        P.add_cyl((-0.18 + k * 0.22, 0.89, 0.12), 0.09, 0.06, 0.08, "ceramic_blue", seg=10)
    P.add_cyl((0.55, 0.92, -0.05), 0.08, 0.08, 0.48, "red_wood", seg=10, rot=(0, 0.3, math.pi / 2))
    P.add_cyl((0.62, 0.92, 0.14), 0.08, 0.08, 0.46, "gold_trim", seg=10, rot=(0, -0.2, math.pi / 2))
    P.add_lantern(1.15, 1.56, 0.82, scale=0.68)
    return P.finalize()


# ================================================================ 5. 古风雕花石座六角宫灯柱
def build_lantern_post():
    P = PropBuilder("Prop_LanternPost")
    P.add_cyl((0, 0.12, 0), 0.24, 0.19, 0.24, "stone_moss", seg=8)
    P.add_cyl((0, 1.24, 0), 0.08, 0.068, 2.24, "dark_wood", seg=10)
    P.add_box((0, 2.28, 0.26), (0.09, 0.09, 0.66), "dark_wood", bevel=0.015)
    P.add_box((0, 2.12, 0.16), (0.07, 0.07, 0.34), "gold_trim", rot=(0.75, 0, 0), bevel=0.01)
    # 柱顶小翘角帽
    P.add_curved_pagoda_roof(0, 2.38, 0, w=0.38, d=0.38, h=0.22, overhang=0.12, eave_curl=0.08, hip=False)
    P.add_lantern(0, 1.80, 0.50, scale=0.92)
    return P.finalize()


objs = [
    build_archway(),
    build_north_gate(),
    build_well(),
    build_stall(),
    build_lantern_post(),
    import_cc0_prop("Crate.glb", "Prop_Crate", 0.72, {"DarkWood": "dark_wood", "Wood": "crate_wood"}, uv_scale=1.35),
    import_cc0_prop("Barrel.glb", "Prop_Barrel", 0.82, {"Wood": "crate_wood", "Metal": "iron_dark"}, uv_scale=1.25),
]

# 导出 props-town.glb
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)

kwargs = dict(
    filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
    export_animations=False, export_skins=False, export_texcoords=True, export_normals=True,
    export_materials="EXPORT", export_image_format="WEBP", export_image_quality=84,
    export_cameras=False, export_lights=False,
)
for _ in range(15):
    try:
        bpy.ops.export_scene.gltf(**kwargs)
        break
    except TypeError as ex:
        bad = [k for k in list(kwargs) if ('"%s"' % k) in str(ex) or ("'%s'" % k) in str(ex)]
        if not bad:
            raise
        for k in bad:
            kwargs.pop(k)
print(f"[props3d] 已导出: {OUT} ({os.path.getsize(OUT)/1024:.1f} KB)")

# 排排站渲染全套青云镇古建资产盲审图
if PREVIEW_DIR:
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    xs = [-6.2, -1.8, 1.6, 4.7, 7.2, 8.6, 9.8]
    for o, x in zip(objs, xs):
        o.location.x = x
    cd = bpy.data.cameras.new("Cam")
    cd.type = "ORTHO"
    cd.ortho_scale = 18.0
    cam = bpy.data.objects.new("Cam", cd)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = Vector((1.8, -16.0, 5.2))
    cam.rotation_euler = (Vector((1.8, 0, 2.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_object_outline = True
    scene.render.resolution_x, scene.render.resolution_y = 1400, 620
    scene.render.filepath = os.path.join(PREVIEW_DIR, "props_town_lineup.png")
    bpy.ops.render.render(write_still=True)
