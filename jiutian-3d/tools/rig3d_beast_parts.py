# -*- coding: utf-8 -*-
"""
《九天仙途》v2.1 · 四足妖兽（青狼 / 狼王 / 噬灵狼 / 灵狐 / 白虎 / 雷豹）高精 CC0 专业雕塑蒙皮骨架
由 build-rig3d-blender.py 在人形 GLB 导出之后 exec 载入：
  1. 清空场景并建立与 actors.js makeWolf 枢轴 100% 一致的 16 骨四足母骨架；
  2. 从开源 CC0 专业底模库导入 Quaternius 人类雕刻师的 Wolf.glb（1,962 面流线矫健苍狼，彻底告别旧球拼低模！）；
  3. 将原 51 骨平滑权重按镜像校验（Wolf .L(+X) → FR/BR，.R(-X) → FL/BL）无损折叠至 16 骨，并精细赋予 Jaw 下颌咬合权重；
  4. 精细划分 fur / furback / belly / eye / white / fix_1c1816 / fix_2a2520 七槽材质并补全锐利狼眼双高光；
  5. 导出轻量化 assets/models/rig-beast.glb（~150KB，60fps 逐帧蒙皮 + 赛璐璐墨黑描边）。
"""
import os
import math
import tempfile
import bmesh
import bpy
from mathutils import Matrix, Vector

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)

FRONT_Z, BACK_Z, LEG_DX = 0.24, -0.27, 0.12
WBONES = [
    ("Root", None, (0, 0, 0), (0, 0.1, 0), True),
    ("Torso", "Root", (0, 0.5, 0), (0, 0.5, 0.25), True),
    ("Neck", "Torso", (0, 0.62, 0.30), (0, 0.72, 0.40), True),
    ("Head", "Neck", (0, 0.78, 0.44), (0, 0.80, 0.70), True),
    ("Jaw", "Head", (0, 0.678, 0.685), (0, 0.66, 0.86), True),
    ("Tail1", "Torso", (0, 0.62, -0.35), (0, 0.62, -0.53), True),
    ("Tail2", "Tail1", (0, 0.62, -0.53), (0, 0.62, -0.71), True),
    ("Tail3", "Tail2", (0, 0.62, -0.71), (0, 0.62, -0.88), True),
]
LEG_IDS = [
    ("FL", -LEG_DX, FRONT_Z, True),
    ("FR", LEG_DX, FRONT_Z, True),
    ("BL", -LEG_DX, BACK_Z, False),
    ("BR", LEG_DX, BACK_Z, False),
]
for lid, x, z, front in LEG_IDS:
    kz = z + (0 if front else -0.01)
    WBONES += [
        ("Hip" + lid, "Torso", (x, 0.48, z), (x, 0.28, kz), True),
        ("Knee" + lid, "Hip" + lid, (x, 0.28, kz), (x, 0.04, kz + 0.03), True),
    ]

BONES = WBONES
BONE_NAMES = [b[0] for b in BONES]
BI = {n: i for i, n in enumerate(BONE_NAMES)}

for role, col in (
    ("fur", 0x8a7f70),
    ("furback", 0x5c544a),
    ("belly", 0xd2c6b0),
    ("fix_1c1816", 0x1c1816),
    ("fix_2a2520", 0x2a2520),
):
    if role not in MI:
        MATS.append(role)
        MAT_PREVIEW[role] = col
        MATERIALS[role] = make_mat(role)
        MI[role] = len(MATS) - 1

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


def _map_wolf_bone(src_name):
    """将 Quaternius Wolf.glb 51 骨映射至本项目 16 骨（已实测左右镜像：.L 在 +X → FR/BR，.R 在 -X → FL/BL）。"""
    n = src_name
    # 前腿（Wolf .L=+X -> FR，.R=-X -> FL）
    if n in ("FrontShoulder.L", "FrontUpperLeg.L"):
        return "HipFR"
    if n in ("FrontLowerLeg.L", "IKFrontLeg.L", "FF.L"):
        return "KneeFR"
    if n in ("FrontShoulder.R", "FrontUpperLeg.R"):
        return "HipFL"
    if n in ("FrontLowerLeg.R", "IKFrontLeg.R", "FF.R"):
        return "KneeFL"
    # 后腿（Wolf .L=+X -> BR，.R=-X -> BL）
    if n in ("BackShoulder.L", "BackLeg.L", "BackUpperLeg.L"):
        return "HipBR"
    if n in ("BackLowerLeg.L", "IKBackLeg.L", "FFB.L"):
        return "KneeBR"
    if n in ("BackShoulder.R", "BackLeg.R", "BackUpperLeg.R"):
        return "HipBL"
    if n in ("BackLowerLeg.R", "IKBackLeg.R", "FFB.R"):
        return "KneeBL"
    # 尾骨三段
    if n in ("Tail1", "Tail2", "Tail3"):
        return "Tail1"
    if n in ("Tail4", "Tail5"):
        return "Tail2"
    if n in ("Tail6", "Tail7", "Tail8"):
        return "Tail3"
    # 头耳颈
    if n == "Head" or n.startswith("Ear"):
        return "Head"
    if n.startswith("Neck"):
        return "Neck"
    # 躯干（Body / Back / Torso*）
    return "Torso"


def build_cc0_wolf(arm_obj):
    """导入开源 CC0 Quaternius Wolf.glb，精确对齐 16 骨母骨架并重塑七槽动漫赛璐璐分色。"""
    assets_dir = os.environ.get(
        "JT_OPEN_ASSETS_DIR",
        os.path.join(tempfile.gettempdir(), "jiutian-open-assets"),
    )
    wolf_fp = os.path.join(assets_dir, "Wolf.glb")
    if not os.path.exists(wolf_fp):
        raise FileNotFoundError(
            f"缺少开源 CC0 妖兽底模 {wolf_fp}，请先运行: node jiutian-3d/tools/fetch-open-assets.mjs --all"
        )

    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=wolf_fp)
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    wolf_obj = max(meshes, key=lambda o: len(o.data.vertices))

    # 1) 烘焙世界变换到网格顶点并清除原 Armature/Icosphere
    bpy.context.view_layer.objects.active = wolf_obj
    bpy.ops.object.select_all(action="DESELECT")
    wolf_obj.select_set(True)
    for m in list(wolf_obj.modifiers):
        if m.type == "ARMATURE":
            wolf_obj.modifiers.remove(m)
    mw = wolf_obj.matrix_world.copy()
    wolf_obj.parent = None
    wolf_obj.matrix_world = Matrix.Identity(4)
    wolf_obj.data.transform(mw)
    wolf_obj.data.update()

    for o in added:
        if o is not wolf_obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    # 2) 按 Three.js 坐标精准缩放与平移，使四肢、胸肩、尾根、狼首严丝合缝压在本项目 16 骨母骨架上
    me = wolf_obj.data
    sx, sy, sz = 0.365, 0.355, 0.345
    dz3 = -0.055
    # 先求最低脚底 Y3 以精准贴地
    min_y3 = min(v.co.z for v in me.vertices)
    dy3 = -min_y3 * sy + 0.002

    for v in me.vertices:
        # Blender(x, y, z) -> Three(x, z, -y)
        x3 = v.co.x * sx
        y3 = v.co.z * sy + dy3
        z3 = (-v.co.y) * sz + dz3
        # 转回 Blender(x, -z, y)
        v.co = Vector((x3, -z3, y3))
    me.update()

    # 3) 折叠原 51 个顶点组到本项目 16 骨，并给下颌吻部平滑分配 Jaw 权重（扑咬张口威武自然）
    idx_to_tgt = {vg.index: _map_wolf_bone(vg.name) for vg in wolf_obj.vertex_groups}
    n_verts = len(me.vertices)
    acc = [{} for _ in range(n_verts)]
    for vi, v in enumerate(me.vertices):
        d = acc[vi]
        for g in v.groups:
            tgt = idx_to_tgt.get(g.group)
            if tgt and g.weight > 1e-5:
                d[tgt] = d.get(tgt, 0.0) + g.weight
        if not d:
            d["Torso"] = 1.0
        # 下颌切分（Three 坐标 y3=v.co.z, z3=-v.co.y）
        y3, z3 = v.co.z, -v.co.y
        if "Head" in d and z3 > 0.625 and y3 < 0.728:
            t_y = max(0.0, min(1.0, (0.728 - y3) / 0.048))
            t_z = max(0.0, min(1.0, (z3 - 0.625) / 0.055))
            wj = 0.85 * t_y * t_z
            if wj > 0.02:
                hd = d["Head"]
                d["Head"] = hd * (1.0 - wj)
                d["Jaw"] = d.get("Jaw", 0.0) + hd * wj

    wolf_obj.vertex_groups.clear()
    vgs = {bn: wolf_obj.vertex_groups.new(name=bn) for bn in BONE_NAMES}
    for vi, d in enumerate(acc):
        top = sorted(d.items(), key=lambda kv: kv[1], reverse=True)[:4]
        tot = sum(w for _, w in top)
        if tot <= 1e-6:
            vgs["Torso"].add([vi], 1.0, "REPLACE")
            continue
        for bn, w in top:
            if bn in vgs:
                vgs[bn].add([vi], w / tot, "REPLACE")

    # 4) 精细划分七槽动漫材质：fur / furback / belly / eye / white / fix_1c1816 / fix_2a2520
    #    并保留每只眼睛位置以叠加锐利动漫高光星点
    src_mat_names = [(m.name if m else "") for m in me.materials]
    beast_roles = ["fur", "furback", "belly", "eye", "white", "fix_1c1816", "fix_2a2520"]
    bmi = {r: i for i, r in enumerate(beast_roles)}

    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    eye_centers = {1: [], -1: []}

    for f in bm.faces:
        f.normal_update()
        old_name = src_mat_names[f.material_index] if f.material_index < len(src_mat_names) else "Main"
        c = f.calc_center_median()
        x3, y3, z3 = c.x, c.z, -c.y
        ny3 = f.normal.z  # Three.js Y-up 法线分量

        if "Eye" in old_name:
            f.material_index = bmi["eye"]
            eye_centers[1 if x3 >= 0 else -1].append(c.copy())
        elif "Nose" in old_name:
            f.material_index = bmi["fix_1c1816"]
        elif "Light" in old_name:
            f.material_index = bmi["belly"]
        else:
            # 原 Main 主体毛皮按解剖部位分层：背脊/耳尖/尾脊/后腿外侧走 furback 深毛，爪尖走深爪色，其余走 fur 主毛
            if y3 < 0.042:
                f.material_index = bmi["fix_2a2520"]
            elif (
                (y3 > 0.62 and -0.35 < z3 < 0.42 and abs(x3) < 0.13 and ny3 > 0.28)
                or (y3 > 0.805 and z3 > 0.48)  # 竖耳上半部深毛
                or (z3 < -0.34 and ny3 > 0.30)  # 蓬松狼尾上脊深毛
                or (z3 < -0.14 and y3 < 0.46 and abs(x3) > 0.085)  # 后腿肌理层次
            ):
                f.material_index = bmi["furback"]
            else:
                f.material_index = bmi["fur"]
        f.smooth = True

    # 为左右狼眼各添一颗锐利动漫白高光点（挂 Head 权重）
    dl = bm.verts.layers.deform.verify()
    for sx in (-1, 1):
        pts = eye_centers[sx]
        if not pts:
            continue
        ec = sum(pts, Vector((0, 0, 0))) / len(pts)
        # 沿眼外侧与前上方偏移 6mm 露出清澈狼眸高光
        hc = Vector((ec.x + sx * 0.008, ec.y - 0.008, ec.z + 0.008))
        ret = bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=4, radius=0.009)
        vs = ret["verts"]
        for v in vs:
            v.co = v.co + hc
            v[dl][BI["Head"]] = 1.0
        vset = set(vs)
        for f in bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = bmi["white"]
                f.smooth = True

    # 为所有面补全干净平滑的纵向柱面 UV（兼容任何材质与渲染验证管线）
    for f in bm.faces:
        for lp in f.loops:
            co = lp.vert.co
            # 沿身长(-Y)与环周(X, Z)展开
            u = (math.atan2(co.z - 0.50, co.x) / math.tau) + 0.5
            v = (-co.y + 1.0) * 0.55
            lp[uv_layer].uv = (u, v)

    # 必须先登记材质槽再 to_mesh（防 Blender 5.3 清零 material_index）
    me.materials.clear()
    for r in beast_roles:
        me.materials.append(MATERIALS[r])
    bm.to_mesh(me)
    bm.free()
    me.update()

    wolf_obj.name = "P_beast_wolf"
    me.name = "P_beast_wolf"
    wolf_obj.parent = arm_obj
    mod = wolf_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    return wolf_obj


wobj = build_cc0_wolf(w_obj)
wobj.data.calc_loop_triangles()
print("[rig3d] CC0 专业雕塑妖兽三角面:", len(wobj.data.loop_triangles))
BEAST_OUT = os.path.join(os.path.dirname(OUT), "rig-beast.glb")
for o in bpy.context.scene.objects:
    o.select_set(o.type in ("ARMATURE", "MESH"))
bk = dict(kwargs)
bk["filepath"] = BEAST_OUT
bk["export_animations"] = False
for _ in range(10):
    try:
        bpy.ops.export_scene.gltf(**bk)
        break
    except TypeError as ex:
        msg = str(ex)
        bad = [k for k in list(bk) if (f'"{k}"' in msg) or (f"'{k}'" in msg)]
        if not bad:
            raise
        for k in bad:
            bk.pop(k)
print("[rig3d] 已导出 CC0 专业妖兽:", BEAST_OUT, os.path.getsize(BEAST_OUT), "bytes")
