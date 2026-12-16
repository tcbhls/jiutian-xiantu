# -*- coding: utf-8 -*-
"""
《九天仙途》v2.0 M3 · 八套主题套装 + 六件传奇散件 真 3D 蒙皮换装部件
由 build-rig3d-blender.py 以 exec(..., globals()) 方式载入，直接复用其中的 Part / W / build_* 构件与母骨架骨名。
全部坐标为 Three 坐标（Y 上、面朝 +Z、R=+X）。材质名：配色角色（robe/robe2/armor/trim/gold/pants/boots/ribbon/cape...）
随装备 look 实时着色；fix_RRGGBB 为固定色（羽翎、虎纹、玉石等标志性细节）。
"""

WH = W(Head=1)


def skin_ring_z(x, y, k=1.0):
    return head_surface_z(x, y) + 0.012 * k


# ================================================================ 头冠 head
def head_band(P, y=1.566, r=0.112, mat="gold", tilt=0.16, minor=0.011):
    P.torus((0, y, -0.010), r, minor, mat, WH, seg=14, sseg=4, rot=(tilt, 0, 0))


def feather(P, x0, side, mat_a, mat_b, n=12, length=0.64):
    """v2.1 大圣凤翅双长翎：优雅细长扁羽，自紫金冠侧向后上方斜扬 45° 后顺风柔韧弧弯后飘（告别兔子耳白棍！）。"""
    pts = []
    x, y, z = x0, 1.590, 0.008
    seg = length / (n - 1)
    for i in range(n):
        t = i / (n - 1)
        # 起势即向后仰 35° 并外飘，中后段优雅顺风弯垂至水平偏下（经典京剧/黑神话齐天大圣双雉鸡翎！）
        ang_back = 0.60 + 1.15 * (t ** 1.05)
        ang_side = side * (0.34 + 0.28 * math.sin(t * math.pi * 0.9))
        r_w = 0.011 * (1.0 - 0.65 * t) + 0.0028
        r_d = 0.0032 * (1.0 - 0.45 * t) + 0.0014
        w = W(HairRoot=0.62 * t, Head=1.0 - 0.62 * t)
        pts.append((x, y, z, r_w, r_d, w))
        x += math.sin(ang_side) * seg
        y += math.cos(ang_back) * seg
        z -= math.sin(ang_back) * seg
    P.loft(pts[:-2], mat_a, n=8, cap0=True, cap1=False)
    P.loft(pts[-3:], mat_b, n=8, cap0=False, cap1=True)


def build_head_dasheng():
    """齐天凤翅紫金冠：紧贴颅骨双层莲瓣金冠 + 冲天凤翅护耳 + 额心赤红灵珠 + 飘逸后扬双雉鸡长翎。"""
    P = Part("P_head_dasheng")
    head_band(P, y=1.525, r=0.100, mat="gold", minor=0.012)
    head_band(P, y=1.540, r=0.098, mat="trim", minor=0.008)
    P.box((0, 1.555, 0.104), (0.048, 0.046, 0.018), "gold", WH, rot=(-0.22, 0, math.pi / 4))
    P.ellipsoid((0, 1.555, 0.114), (0.016, 0.016, 0.010), "ribbon", WH, seg=10, rings=6)
    for sx in (-1, 1):
        P.ellipsoid((sx * 0.096, 1.548, 0.015), (0.022, 0.032, 0.026), "gold", WH, seg=10, rings=6)
        P.box((sx * 0.112, 1.588, -0.002), (0.014, 0.075, 0.038), "gold", WH, rot=(-0.18, sx * 0.25, -sx * 0.42))
        feather(P, sx * 0.068, sx, "fix_f6ead0", "fix_5a281c")
    # 紫金莲瓣冠顶（紧贴颅顶发髻）
    P.cone((0, 1.635, -0.024), 0.044, 0.018, 0.072, "gold", WH, seg=10)
    P.torus((0, 1.604, -0.024), 0.044, 0.009, "ribbon", WH, seg=12, sseg=4)
    return P


def build_head_duanyue():
    P = Part("P_head_duanyue")
    v = P.ellipsoid(HEAD_C + Vector((0, 0.024, -0.006)), (HEAD_R[0] + 0.022, HEAD_R[1] + 0.012, HEAD_R[2] + 0.022), "armor", WH, seg=14, rings=9,
                    deform=lambda co: head_deform(Vector((co.x, co.y, co.z))))
    kill = [f for f in P._faces_of(v) if (lambda c: (c.z > HEAD_C.z + 0.03 and HEAD_C.y - 0.06 < c.y < HEAD_C.y + 0.035) or c.y < HEAD_C.y - 0.09)(f.calc_center_median())]
    bmesh.ops.delete(P.bm, geom=kill, context="FACES")
    # 黑鳞面甲：下半脸护颚 + 鼻梁护条
    P.box((0, 1.430, 0.112), (0.150, 0.050, 0.030), "armor", WH, rot=(0.15, 0, 0))
    P.box((0, 1.500, 0.130), (0.020, 0.075, 0.016), "trim", WH)
    for sx in (-1, 1):
        P.cone((sx * 0.085, 1.66, 0.0), 0.024, 0.004, 0.17, "trim", WH, seg=6, rot=(-0.25, 0, -sx * 0.55))
        P.box((sx * 0.112, 1.46, 0.06), (0.020, 0.09, 0.07), "armor", WH, rot=(0, -sx * 0.3, 0))
    P.box((0, 1.635, 0.105), (0.13, 0.016, 0.02), "trim", WH, rot=(-0.4, 0, 0))
    return P


def build_head_bihai():
    P = Part("P_head_bihai")
    P.cone((0, 1.676, -0.032), 0.050, 0.034, 0.040, "gold", WH, seg=10)
    P.ellipsoid((0, 1.700, 0.004), (0.016, 0.016, 0.010), "fix_8ef0ff", WH, seg=8, rings=5)
    for sx in (-1, 1):
        P.cone((sx * 0.02, 1.69, -0.03), 0.006, 0.003, 0.24, "fix_8ef0ff", WH, seg=5, rot=(0, 0, math.pi / 2 + sx * 0.25))
        P.box((sx * 0.03, 1.56, -0.13), (0.022, 0.20, 0.005), "ribbon", W(HairRoot=0.7, Head=0.3), rot=(0.25, 0, sx * 0.12))
    return P


def build_head_wuya():
    P = Part("P_head_wuya")
    P.box((0, 1.712, -0.030), (0.070, 0.062, 0.070), "gold", WH)
    P.box((0, 1.752, -0.030), (0.100, 0.014, 0.080), "gold", WH)
    P.box((0, 1.712, 0.008), (0.040, 0.040, 0.006), "fix_2a4a5a", WH)
    P.cone((0, 1.714, -0.030), 0.006, 0.006, 0.20, "fix_f6ead0", WH, seg=6, rot=(0, 0, math.pi / 2))
    return P


def build_head_longhun():
    P = Part("P_head_longhun")
    head_band(P, mat="gold", minor=0.012)
    P.ellipsoid((0, 1.596, 0.114), (0.018, 0.018, 0.012), "fix_ccadff", WH, seg=8, rings=5)
    for sx in (-1, 1):
        x, y, z = sx * 0.07, 1.61, 0.02
        for i in range(4):  # 龙角三折
            t = i / 3
            P.cone((x, y + 0.035, z - 0.02 * t), 0.018 * (1 - 0.6 * t), 0.012 * (1 - 0.6 * t), 0.08, "fix_e8d8a8" if i < 3 else "fix_ccadff", WH, seg=6,
                   rot=(-0.4 - 0.5 * t, 0, -sx * (0.35 + 0.3 * t)))
            x += sx * 0.03 * (1 + t); y += 0.06 * (1 - 0.3 * t); z -= 0.03 * (1 + t)
    return P


def build_head_xuelian():
    P = Part("P_head_xuelian")
    head_band(P, mat="fix_2a0610", minor=0.012)
    for i in range(7):
        a = -math.pi / 2 + (i - 3) * 0.32
        x, z = math.cos(a) * 0.075, -math.sin(a) * 0.075 * -1
        P.ellipsoid((math.sin((i - 3) * 0.32) * 0.07, 1.64, -0.01 + math.cos((i - 3) * 0.32) * 0.07), (0.022, 0.050, 0.010), "fix_ff4f88", WH, seg=8, rings=5,
                    rot=(-0.5, (i - 3) * 0.32, 0))
    P.ellipsoid((0, 1.625, 0.075), (0.016, 0.016, 0.012), "gold", WH, seg=8, rings=5)
    return P


def build_head_drunk():
    P = Part("P_head_drunk")
    P.cone((0, 1.700, -0.01), 0.300, 0.012, 0.150, "fix_c8a868", WH, seg=14)
    P.torus((0, 1.628, -0.01), 0.300, 0.010, "fix_8a6a3a", WH, seg=16, sseg=4)
    P.torus((0, 1.660, -0.01), 0.120, 0.012, "ribbon", WH, seg=12, sseg=4)
    for sx in (-1, 1):
        P.box((sx * 0.11, 1.52, 0.02), (0.008, 0.16, 0.008), "fix_8a2f25", WH)
    return P


def build_head_ghost():
    P = Part("P_head_ghost")
    v = P.ellipsoid(HEAD_C + Vector((0, -0.01, 0.018)), (HEAD_R[0] + 0.006, HEAD_R[1] - 0.01, HEAD_R[2] + 0.006), "fix_f2f0ea", WH, seg=12, rings=8,
                    deform=lambda co: head_deform(Vector((co.x, co.y, co.z))))
    kill = [f for f in P._faces_of(v) if f.calc_center_median().z < HEAD_C.z + 0.035]
    bmesh.ops.delete(P.bm, geom=kill, context="FACES")
    for sx in (-1, 1):
        P.box((sx * 0.044, 1.495, head_surface_z(sx * 0.044, 1.495) + 0.012), (0.036, 0.010, 0.008), "eye", WH, rot=(0, 0, -sx * 0.25))
    P.box((0, 1.430, head_surface_z(0, 1.43) + 0.020), (0.050, 0.010, 0.008), "fix_c82822", WH)
    P.box((0, 1.60, 0.11), (0.10, 0.016, 0.016), "fix_1c1816", WH)
    return P


# ================================================================ 衣甲 a（在通用躯干/袖/裙基础上叠加标志性结构）
def pauldron(P, s, sx, mat, trim, big=1.0, spikes=0):
    U, Sh = "UpperArm" + s, "Shoulder" + s
    P.ellipsoid((sx * 0.178, 1.292, 0), (0.080 * big, 0.052 * big, 0.078 * big), mat, W(**{U: 0.75, Sh: 0.25}), seg=10, rings=6)
    P.torus((sx * 0.178, 1.262, 0), 0.072 * big, 0.008, trim, W(**{U: 1}), seg=12, sseg=4)
    for k in range(spikes):
        P.cone((sx * (0.20 + 0.02 * k), 1.34, -0.02 + 0.04 * k), 0.018, 0.003, 0.08, trim, W(**{U: 1}), seg=5, rot=(0, 0, -sx * 0.6))


def scale_rows(P, y0, y1, mat, rows=4, w=0.30, z=0.122):
    for r in range(rows):
        y = y0 + (y1 - y0) * r / max(1, rows - 1)
        n = 5
        for i in range(n):
            x = (i - (n - 1) / 2) * (w / n)
            P.box((x, y, z), (w / n * 0.92, 0.026, 0.010), mat, W(Chest=1) if y > 1.1 else W(Spine=0.6, Chest=0.4), rot=(-0.05, 0, 0))


def tassets(P, mat, trim, length=0.24):
    wfn = skirt_wfn_factory(True)
    for (x, z, ry) in ((0, 0.130, 0), (0, -0.125, math.pi), (0.12, 0.02, math.pi / 2), (-0.12, 0.02, -math.pi / 2)):
        P.box((x, 0.90 - length / 2, z), (0.13, length, 0.018), mat, W(Hips=0.6, ThighR=0.4), rot=(0, ry, 0), wfn=wfn)
        P.box((x, 0.90 - length + 0.01, z * 1.02), (0.135, 0.022, 0.022), trim, W(Hips=0.6, ThighR=0.4), rot=(0, ry, 0), wfn=wfn)


def back_ribbons(P, mat, length=0.75):
    for sx in (-1, 1):
        rows = [(1.30, W(Cape1=0.5, Chest=0.5)), (1.05, W(Cape1=1)), (0.80, W(Cape1=0.4, Cape2=0.6)), (1.30 - length, W(Cape2=1))]
        for i in range(len(rows) - 1):
            (ya, wa), (yb, wb) = rows[i], rows[i + 1]
            P.box((sx * 0.14, (ya + yb) / 2, -0.13 - 0.02 * i), (0.05, ya - yb, 0.006), mat, W(**{k: (wa.get(k, 0) + wb.get(k, 0)) / 2 for k in set(wa) | set(wb)}))


def build_a_dasheng():
    """齐天锁子黄金甲：全彩手绘龙鳞黄金胸甲（tex_dasheng_armor UV）+ 护心镜 + 吞肩兽双层金甲 + 朱红翻领 + 分层甲裙。"""
    P = build_a("P_a_dasheng", False, False, armor=False)
    # 雕塑级锁子黄金胸甲（专属全彩龙鳞黄金甲 UV 贴图！）
    P.loft([(0, 1.052, 0.004, 0.132, 0.096, W(Spine=0.5, Chest=0.5)),
            (0, 1.155, 0.008, 0.152, 0.108, W(Chest=1)),
            (0, 1.258, 0.006, 0.158, 0.104, W(Chest=1))], "tex_dasheng_armor", n=16, cap0=False, cap1=False, shape=chest_shape)
    P.loft([(0, 1.305, 0.002, 0.086, 0.072, W(Chest=0.75, Neck=0.25)),
            (0, 1.358, 0.002, 0.072, 0.062, W(Neck=0.85, Head=0.15))], "ribbon", n=14, cap0=False, cap1=False)
    P.loft([(0, 1.048, 0.004, 0.136, 0.100, W(Spine=0.5, Chest=0.5)),
            (0, 1.072, 0.004, 0.138, 0.102, W(Spine=0.45, Chest=0.55))], "gold", n=16, cap0=False, cap1=False, shape=chest_shape)
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "tex_dasheng_armor", "gold", big=1.24, spikes=2)
        P.cone((sx * 0.210, 1.215, 0.0), 0.016, 0.028, 0.080, "ribbon", W(**{"UpperArm" + s: 1}), seg=8)
    P.ellipsoid((0, 1.168, 0.118), (0.052, 0.052, 0.014), "gold", W(Chest=1), seg=14, rings=7)
    P.ellipsoid((0, 1.168, 0.128), (0.024, 0.024, 0.009), "ribbon", W(Chest=1), seg=10, rings=6)
    P.ellipsoid((0, 1.185, -0.106), (0.112, 0.122, 0.024), "tex_dasheng_armor", W(Chest=1), seg=12, rings=6)
    tassets(P, "tex_dasheng_armor", "gold", 0.22)
    return P


def build_a_duanyue():
    P = build_a("P_a_duanyue", False, False, armor=True)
    scale_rows(P, 1.06, 1.24, "trim", rows=5)
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "armor", "trim", big=1.25, spikes=3)
    tassets(P, "armor", "trim", 0.28)
    P.box((0, 1.20, -0.118), (0.22, 0.20, 0.02), "armor", W(Chest=1))
    return P


def build_a_qingming():
    P = build_a("P_a_qingming", False, False)
    P.loft([(0, 1.30, 0.0, 0.086, 0.070, W(Chest=0.7, Neck=0.3)), (0, 1.38, 0.004, 0.064, 0.058, W(Neck=0.8, Head=0.2))], "robe", n=12, cap0=False, cap1=False)
    P.loft([(0, 1.25, 0.004, 0.165, 0.112, W(Chest=1)), (0, 1.32, 0.0, 0.110, 0.084, W(Chest=0.7, Neck=0.3))], "robe2", n=12, cap0=False, cap1=False)
    # 斜挎面巾长尾（随披风骨飘动）
    for i, (y, w) in enumerate(((1.30, W(Cape1=0.4, Chest=0.6)), (1.08, W(Cape1=1)), (0.86, W(Cape1=0.4, Cape2=0.6)))):
        P.box((0.10, y - 0.11, -0.13 - 0.02 * i), (0.05, 0.22, 0.006), "robe2", w, rot=(0, 0, 0.12))
    return P


def build_a_bihai():
    P = build_a("P_a_bihai", True, True)
    back_ribbons(P, "ribbon", 0.85)
    for sx in (-1, 1):
        P.torus((sx * 0.172, 0.835, 0.01), 0.088, 0.006, "fix_8ef0ff", W(**{("Forearm" + ("R" if sx > 0 else "L")): 1}), seg=12, sseg=4)
    P.loft([(0, 0.215, 0.010, 0.225, 0.185, W(Hips=0.22, ThighR=0.78)), (0, 0.235, 0.010, 0.226, 0.186, W(Hips=0.22, ThighR=0.78))], "fix_8ef0ff", n=16, cap0=False, cap1=False,
           wfn=skirt_wfn_factory(True), phase=math.pi / 16)
    return P


def build_a_wuya():
    P = build_a("P_a_wuya", True, True)
    P.box((0, 0.66, 0.188), (0.12, 0.52, 0.010), "robe2", W(Hips=0.5, ThighR=0.25, ThighL=0.25), rot=(-0.12, 0, 0))
    for sx in (-1, 1):
        P.box((sx * 0.17, 1.30, 0.0), (0.040, 0.012, 0.11), "gold", W(**{("Shoulder" + ("R" if sx > 0 else "L")): 1}))
        P.cone((sx * 0.20, 1.28, -0.02), 0.010, 0.002, 0.16, "fix_ffda80", W(**{("UpperArm" + ("R" if sx > 0 else "L")): 1}), seg=4, rot=(0, 0, -sx * 1.3))
    return P


def build_a_longhun():
    P = build_a("P_a_longhun", True, True)
    P.loft([(0, 1.30, 0.0, 0.092, 0.074, W(Chest=0.7, Neck=0.3)), (0, 1.37, 0.002, 0.075, 0.064, W(Neck=0.8, Head=0.2))], "robe2", n=12, cap0=False, cap1=False)
    for i in range(6):
        P.ellipsoid(((i - 2.5) * 0.045, 0.55 + 0.05 * (i % 2), 0.19), (0.012, 0.012, 0.006), "fix_ccadff", W(Hips=0.4, ThighR=0.3, ThighL=0.3), seg=6, rings=4)
    return P


def build_a_zhenhai():
    P = build_a("P_a_zhenhai", False, False, armor=True)
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "armor", "trim", big=1.3)
    # 玄武背甲：龟壳穹顶 + 六角纹
    P.ellipsoid((0, 1.14, -0.13), (0.20, 0.22, 0.08), "armor", W(Chest=0.8, Spine=0.2), seg=12, rings=8)
    for (x, y) in ((0, 1.16), (-0.09, 1.08), (0.09, 1.08), (-0.09, 1.24), (0.09, 1.24), (0, 1.00)):
        P.cone((x, y, -0.205), 0.045, 0.040, 0.012, "trim", W(Chest=0.8, Spine=0.2), seg=6, rot=(math.pi / 2, 0, 0))
    tassets(P, "armor", "trim", 0.22)
    return P


def build_a_xuelian():
    P = build_a("P_a_xuelian", True, True)
    for s, sx in (("L", -1), ("R", 1)):
        for k in range(3):
            P.ellipsoid((sx * (0.17 + 0.02 * k), 1.30 - 0.02 * k, -0.04 + 0.04 * k), (0.035, 0.065, 0.012), "fix_ff4f88", W(**{"UpperArm" + s: 0.7, "Shoulder" + s: 0.3}), seg=8, rings=5,
                        rot=(0.3 * (k - 1), 0, -sx * 0.9))
    P.ellipsoid((0, 1.005, 0.125), (0.030, 0.030, 0.014), "fix_ff4f88", W(Hips=0.5, Spine=0.5), seg=8, rings=5)
    return P


def build_a_tianji():
    P = build_a("P_a_tianji", True, True)
    for i in range(9):
        a = i * 0.7
        P.ellipsoid((math.cos(a) * 0.18, 0.40 + 0.04 * (i % 3), math.sin(a) * 0.15 + 0.03), (0.010, 0.010, 0.010), "gold", W(Hips=0.3, ThighR=0.35, ThighL=0.35), seg=6, rings=4,
                    wfn=skirt_wfn_factory(True))
    P.torus((0, 1.12, 0.0), 0.15, 0.006, "gold", W(Chest=0.5, Spine=0.5), seg=14, sseg=4)
    return P


# ================================================================ 下裳 legs
def build_legs_dasheng():
    """齐天大圣虎皮战裙（流畅分片开叉折褶虎皮裙 + 鎏金护膝，彻底告别橘色铁桶粘黑芝麻！）。"""
    P = build_legs("P_legs_dasheng")
    greaves(P, "gold", "ribbon", thigh=False)
    wfn_L = _panel_wfn_single("ThighL")
    wfn_R = _panel_wfn_single("ThighR")
    rows_t = [
        (0.965, 0.122, 0.094, 0.0, W(Hips=1.0)),
        (0.830, 0.148, 0.122, 0.0, W(Hips=0.72)),
        (0.665, 0.168, 0.140, 0.0, W(Hips=0.42)),
        (0.585, 0.174, 0.146, 0.0, W(Hips=0.35)),
    ]
    _add_draped_panel(P, math.radians(-30), math.radians(78), rows_t, "fix_e28c2c", "fix_4a2614", wfn_R, cols=6, fold_amp=0.010, fold_freq=3.0)
    _add_draped_panel(P, math.radians(102), math.radians(210), rows_t, "fix_e28c2c", "fix_4a2614", wfn_L, cols=6, fold_amp=0.010, fold_freq=3.0)
    _add_draped_panel(P, math.radians(215), math.radians(268), rows_t, "fix_e28c2c", "fix_4a2614", wfn_L, cols=5, fold_amp=0.009, fold_freq=2.0)
    _add_draped_panel(P, math.radians(272), math.radians(325), rows_t, "fix_e28c2c", "fix_4a2614", wfn_R, cols=5, fold_amp=0.009, fold_freq=2.0)
    return P


def greaves(P, mat, trim, thigh=True):
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * LEG_X
        P.box((x, 0.30, 0.050), (0.080, 0.26, 0.030), mat, W(**{"Shin" + s: 1}), rot=(0.05, 0, 0))
        P.ellipsoid((x, KNEE_Y + 0.01, 0.055), (0.050, 0.045, 0.030), trim, W(**{"Thigh" + s: 0.5, "Shin" + s: 0.5}), seg=8, rings=5)
        if thigh:
            P.box((x + sx * 0.025, 0.66, 0.02), (0.050, 0.22, 0.10), mat, W(**{"Thigh" + s: 1}), rot=(0, 0, -sx * 0.08))


def build_legs_duanyue():
    P = build_legs("P_legs_duanyue")
    greaves(P, "fix_3a2430", "fix_b83c28")
    return P


def build_legs_qingming():
    P = build_legs("P_legs_qingming")
    for s, sx in (("L", -1), ("R", 1)):
        for k in range(4):
            P.torus((sx * LEG_X, 0.20 + 0.06 * k, -0.004), 0.046 - 0.002 * k, 0.006, "fix_e8e2d0", W(**{"Shin" + s: 1}), seg=10, sseg=4)
    return P


def build_legs_bihai():
    P = Part("P_legs_bihai")
    for s, sx in (("L", -1), ("R", 1)):
        T, S = "Thigh" + s, "Shin" + s
        x = sx * LEG_X
        P.loft([(x * 0.85, 0.900, 0.0, 0.086, 0.084, W(Hips=0.8, **{T: 0.2})), (x, 0.70, 0.002, 0.080, 0.080, W(**{T: 1})),
                (x, KNEE_Y, 0.006, 0.072, 0.074, W(**{T: 0.5, S: 0.5})), (x, 0.25, 0.0, 0.080, 0.082, W(**{S: 1})),
                (x, 0.12, -0.006, 0.084, 0.086, W(**{S: 1}))], "pants", n=12, cap0=False, cap1=False)
        P.loft([(x, 0.135, -0.006, 0.086, 0.088, W(**{S: 1})), (x, 0.115, -0.006, 0.087, 0.089, W(**{S: 1}))], "fix_8ef0ff", n=12, cap0=False, cap1=False)
    for f in P.bm.faces:
        if f.material_index == MI["pants"] and f.calc_center_median().y > 0.50:
            f.material_index = MI["pants_hi"]
    return P


def build_legs_wuya():
    P = build_legs("P_legs_wuya")
    for s, sx in (("L", -1), ("R", 1)):
        P.torus((sx * LEG_X, KNEE_Y - 0.03, 0.004), 0.054, 0.008, "fix_ffda80", W(**{"Shin" + s: 1}), seg=10, sseg=4)
    return P


def build_legs_longhun():
    P = build_legs("P_legs_longhun")
    for s, sx in (("L", -1), ("R", 1)):
        P.box((sx * (LEG_X + 0.05), 0.33, 0.0), (0.010, 0.30, 0.03), "fix_ccadff", W(**{"Shin" + s: 1}))
    return P


def build_legs_zhenhai():
    P = build_legs("P_legs_zhenhai")
    greaves(P, "fix_1e5a6a", "fix_61e7e0")
    return P


def build_legs_xuelian():
    P = build_legs("P_legs_xuelian")
    for s, sx in (("L", -1), ("R", 1)):
        for k in range(3):
            P.ellipsoid((sx * (LEG_X + 0.045), 0.22 + 0.09 * k, 0.02), (0.012, 0.022, 0.006), "fix_ff4f88", W(**{"Shin" + s: 1}), seg=6, rings=4)
    return P


def build_legs_smith():
    P = build_legs("P_legs_smith")
    greaves(P, "fix_5a626e", "fix_cfd6de")
    return P


# ================================================================ 鞋履 feet
def toe_curl(P, mat, up=0.05):
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * (LEG_X + 0.006)
        P.cone((x, 0.045 + up / 2, 0.165), 0.020, 0.004, 0.07, mat, W(**{"Toe" + s: 1}), seg=6, rot=(-0.9, 0, 0))


def boot_cuff(P, mat, y=0.215, r=0.054):
    for s, sx in (("L", -1), ("R", 1)):
        P.torus((sx * (LEG_X + 0.006), y, -0.010), r, 0.010, mat, W(**{"Shin" + s: 1}), seg=10, sseg=4)


def build_feet_dasheng():
    P = build_feet("P_feet_dasheng")
    toe_curl(P, "gold", 0.06)
    boot_cuff(P, "gold")
    return P


def build_feet_duanyue():
    P = build_feet("P_feet_duanyue")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * (LEG_X + 0.006)
        P.box((x, 0.06, 0.08), (0.10, 0.05, 0.12), "fix_3a2430", W(**{"Foot" + s: 0.5, "Toe" + s: 0.5}))
        P.cone((x, 0.06, 0.16), 0.02, 0.003, 0.06, "fix_b83c28", W(**{"Toe" + s: 1}), seg=5, rot=(math.pi / 2, 0, 0))
    boot_cuff(P, "fix_b83c28", 0.23, 0.058)
    return P


def build_feet_qingming():
    P = build_feet("P_feet_qingming")
    for s, sx in (("L", -1), ("R", 1)):
        for k in range(2):
            P.torus((sx * (LEG_X + 0.006), 0.10 + 0.05 * k, -0.01), 0.050, 0.006, "fix_e8e2d0", W(**{"Shin" + s: 1}), seg=10, sseg=4)
    return P


def build_feet_wuya():
    P = build_feet("P_feet_wuya")
    toe_curl(P, "fix_ffda80", 0.04)
    return P


def build_feet_longhun():
    P = build_feet("P_feet_longhun")
    boot_cuff(P, "fix_ccadff")
    for s, sx in (("L", -1), ("R", 1)):
        P.box((sx * (LEG_X + 0.055), 0.12, 0.0), (0.008, 0.10, 0.02), "fix_ccadff", W(**{"Shin" + s: 1}), rot=(0, 0, sx * 0.4))
    return P


def build_feet_zhenhai():
    P = build_feet("P_feet_zhenhai")
    for s, sx in (("L", -1), ("R", 1)):
        P.box((sx * (LEG_X + 0.006), 0.065, 0.06), (0.105, 0.06, 0.16), "fix_1e5a6a", W(**{"Foot" + s: 0.6, "Toe" + s: 0.4}))
    boot_cuff(P, "fix_61e7e0", 0.22, 0.06)
    return P


def build_feet_xuelian():
    P = build_feet("P_feet_xuelian")
    toe_curl(P, "fix_ff4f88", 0.03)
    boot_cuff(P, "fix_ff4f88")
    return P


def build_feet_qingyun():
    P = build_feet("P_feet_qingyun")
    boot_cuff(P, "fix_2f6f7a", 0.17, 0.05)
    return P


def build_feet_penglai():
    P = build_feet("P_feet_penglai")
    toe_curl(P, "fix_8ef0ff", 0.05)
    boot_cuff(P, "fix_8ef0ff", 0.18, 0.05)
    return P


ARMOR_PARTS = [
    build_head_dasheng, build_head_duanyue, build_head_bihai, build_head_wuya, build_head_longhun, build_head_xuelian, build_head_drunk, build_head_ghost,
    build_a_dasheng, build_a_duanyue, build_a_qingming, build_a_bihai, build_a_wuya, build_a_longhun, build_a_zhenhai, build_a_xuelian, build_a_tianji,
    build_legs_dasheng, build_legs_duanyue, build_legs_qingming, build_legs_bihai, build_legs_wuya, build_legs_longhun, build_legs_zhenhai, build_legs_xuelian, build_legs_smith,
    build_feet_dasheng, build_feet_duanyue, build_feet_qingming, build_feet_wuya, build_feet_longhun, build_feet_zhenhai, build_feet_xuelian, build_feet_qingyun, build_feet_penglai,
]
