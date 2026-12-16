# -*- coding: utf-8 -*-
"""
《九天仙途》v2.0 M4 · 四足妖兽（青狼 / 狼王 / 噬灵狼 / 灵狐 / 白虎 / 雷豹）真 3D 蒙皮骨架
由 build-rig3d-blender.py 在人形 GLB 导出之后 exec 载入：清空场景 → 以与 actors.js makeWolf 程序化关节完全一致的枢轴建立
16 骨四足母骨架 → 流线体型蒙皮网格 → 导出 assets/models/rig-beast.glb。运行时由 animateWolf 的对角小跑 / 蓄势 / 扑咬 / 倒地关节
姿态以「世界对齐帧」重定向驱动骨骼（与人形同一套 local = inv(parentWorld)·J·C 算法），60fps 逐帧蒙皮。
材质角色：fur / furback / belly 随品种毛色着色，eye 为瞳色，其余为固定色。
"""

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
LEG_IDS = [("FL", -LEG_DX, FRONT_Z, True), ("FR", LEG_DX, FRONT_Z, True), ("BL", -LEG_DX, BACK_Z, False), ("BR", LEG_DX, BACK_Z, False)]
for lid, x, z, front in LEG_IDS:
    kz = z + (0 if front else -0.01)
    WBONES += [("Hip" + lid, "Torso", (x, 0.48, z), (x, 0.28, kz), True),
               ("Knee" + lid, "Hip" + lid, (x, 0.28, kz), (x, 0.04, kz + 0.03), True)]

BONES = WBONES
BONE_NAMES = [b[0] for b in BONES]
BI = {n: i for i, n in enumerate(BONE_NAMES)}
for role, col in (("fur", 0x8a7f70), ("furback", 0x5c544a), ("belly", 0xd2c6b0)):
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


def build_wolf():
    P = Part("P_beast_wolf")
    T = W(Torso=1)
    # 躯干：后臀 → 胸腔（沿 Z 放样，截面在 XY 平面）
    P.loft([(0, 0.53, -0.40, 0.10, 0.11, T), (0, 0.52, -0.24, 0.14, 0.15, T), (0, 0.51, -0.02, 0.145, 0.15, T),
            (0, 0.54, 0.18, 0.165, 0.18, W(Torso=0.85, Neck=0.15)), (0, 0.57, 0.34, 0.14, 0.16, W(Torso=0.6, Neck=0.4))], "fur", n=12, axis="z", phase=math.pi / 12)
    P.ellipsoid((0, 0.655, -0.04), (0.10, 0.035, 0.30), "furback", T, seg=10, rings=6)
    P.ellipsoid((0, 0.40, 0.02), (0.10, 0.04, 0.26), "belly", T, seg=10, rings=6)
    P.ellipsoid((0, 0.53, 0.33), (0.12, 0.13, 0.09), "belly", W(Torso=0.6, Neck=0.4), seg=10, rings=6)  # 胸前白毛
    # 颈与头
    P.loft([(0, 0.60, 0.30, 0.10, 0.11, W(Neck=0.7, Torso=0.3)), (0, 0.70, 0.40, 0.085, 0.095, W(Neck=1)),
            (0, 0.78, 0.47, 0.08, 0.09, W(Neck=0.4, Head=0.6))], "fur", n=10, cap0=False, cap1=False)
    H = W(Head=1)
    P.ellipsoid((0, 0.81, 0.52), (0.115, 0.105, 0.12), "fur", H, seg=12, rings=8)
    P.ellipsoid((0, 0.885, 0.50), (0.08, 0.035, 0.09), "furback", H, seg=10, rings=5)
    P.loft([(0, 0.785, 0.60, 0.065, 0.055, H), (0, 0.775, 0.70, 0.052, 0.045, H), (0, 0.770, 0.79, 0.036, 0.032, H)], "fur", n=10, axis="z", cap0=False)
    P.ellipsoid((0, 0.79, 0.805), (0.026, 0.022, 0.018), "fix_1c1816", H, seg=8, rings=5)
    for sx in (-1, 1):
        P.ellipsoid((sx * 0.062, 0.835, 0.618), (0.024, 0.017, 0.012), "eye", H, seg=8, rings=5, rot=(0, sx * 0.4, -sx * 0.25))
        P.ellipsoid((sx * 0.066, 0.840, 0.628), (0.008, 0.008, 0.005), "white", H, seg=6, rings=4)
        P.cone((sx * 0.065, 0.93, 0.47), 0.042, 0.004, 0.11, "furback", H, seg=4, rot=(-0.2, sx * 0.3, -sx * 0.25))
        P.ellipsoid((sx * 0.10, 0.76, 0.54), (0.04, 0.05, 0.05), "belly", H, seg=8, rings=5)
    J = W(Jaw=1)
    P.loft([(0, 0.715, 0.62, 0.05, 0.022, J), (0, 0.712, 0.72, 0.042, 0.018, J), (0, 0.712, 0.78, 0.030, 0.014, J)], "fur", n=8, axis="z")
    P.box((0, 0.728, 0.70), (0.06, 0.008, 0.14), "fix_7a2a26", J)
    for sx in (-1, 1):
        P.cone((sx * 0.025, 0.745, 0.77), 0.008, 0.002, 0.03, "white", H, seg=4, rot=(math.pi, 0, 0))
    # 蓬松三节尾
    P.loft([(0, 0.62, -0.33, 0.05, 0.05, W(Tail1=0.6, Torso=0.4)), (0, 0.62, -0.47, 0.075, 0.075, W(Tail1=1)), (0, 0.62, -0.60, 0.085, 0.085, W(Tail1=0.4, Tail2=0.6)),
            (0, 0.62, -0.74, 0.075, 0.075, W(Tail2=0.4, Tail3=0.6)), (0, 0.62, -0.86, 0.035, 0.035, W(Tail3=1))], "fur", n=10, axis="z")
    P.ellipsoid((0, 0.62, -0.86), (0.04, 0.04, 0.05), "belly", W(Tail3=1), seg=8, rings=5)
    # 四腿两节 + 爪
    for lid, x, z, front in LEG_IDS:
        Hp, Kn = "Hip" + lid, "Knee" + lid
        kz = z + (0 if front else -0.01)
        r0 = 0.068 if front else 0.085
        P.loft([(x, 0.52, z, r0, r0 * 1.1, W(**{Hp: 0.6, "Torso": 0.4})), (x, 0.40, z - (0 if front else 0.01), r0 * 0.85, r0, W(**{Hp: 1})),
                (x, 0.28, kz, 0.045, 0.05, W(**{Hp: 0.5, Kn: 0.5})), (x, 0.15, kz, 0.038, 0.042, W(**{Kn: 1})),
                (x, 0.06, kz + 0.01, 0.034, 0.036, W(**{Kn: 1}))], "fur" if front else "furback", n=10, cap0=False, cap1=False)
        P.ellipsoid((x, 0.035, kz + 0.035), (0.045, 0.032, 0.062), "fix_2a2520", W(**{Kn: 1}), seg=8, rings=5)
    return P


wolf = build_wolf()
wobj = wolf.finalize(w_obj)
wobj.data.calc_loop_triangles()
print("[rig3d] 妖兽三角面:", len(wobj.data.loop_triangles))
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
        bad = [k for k in list(bk) if ('"%s"' % k) in str(ex) or ("'%s'" % k) in str(ex)]
        if not bad:
            raise
        for k in bad:
            bk.pop(k)
print("[rig3d] 已导出妖兽:", BEAST_OUT, os.path.getsize(BEAST_OUT), "bytes")
