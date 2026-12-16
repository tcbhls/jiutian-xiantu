# -*- coding: utf-8 -*-
"""
《九天仙途》v2.0 M4 · 核心 NPC 与道侣真 3D 发型 / 胡须 / 围裙部件（共享母骨架）
由 build-rig3d-blender.py 以 exec(..., globals()) 载入。发色走 hair 角色，冠饰走 crown 角色，围裙走 apron 角色。
"""


def hair_cap(P, kill_face=True, extra=0.010):
    v = P.ellipsoid(HEAD_C + Vector((0, 0.010, -0.004)), (HEAD_R[0] + extra, HEAD_R[1] + 0.008, HEAD_R[2] + extra), "hair", W(Head=1), seg=14, rings=10,
                    deform=lambda co: head_deform(Vector((co.x, co.y, co.z))))
    if kill_face:
        kill = [f for f in P._faces_of(v)
                if (lambda c: (c.z > HEAD_C.z + 0.02 and c.y < HEAD_C.y + 0.040 and abs(c.x) < 0.098) or c.y < HEAD_C.y - 0.085)(f.calc_center_median())]
        bmesh.ops.delete(P.bm, geom=kill, context="FACES")
    return v


def bangs(P, sets):
    for (x, y, rz, l) in sets:
        z = head_surface_z(x, y) + 0.006
        P.cone((x, y - l / 2, z), 0.020, 0.004, l, "hair", W(Head=1), seg=5, rot=(0.25, 0, rz + math.pi))


STD_BANGS = ((-0.062, 1.572, 0.42, 0.060), (-0.020, 1.582, 0.20, 0.052), (0.034, 1.578, -0.30, 0.062), (0.078, 1.562, -0.55, 0.058))


def back_sheet(P, y_top=1.56, y_bot=1.12, width=0.115, depth=0.050, z0=-0.095, mat="hair"):
    rows = 6
    rings = []
    for i in range(rows):
        t = i / (rows - 1)
        y = y_top + (y_bot - y_top) * t
        w = W(Head=1 - t, HairRoot=t) if t < 0.7 else W(HairRoot=0.6, Chest=0.4)
        rings.append((0, y, z0 - 0.035 * t, width * (1 + 0.15 * t), depth * (1 - 0.3 * t), w))
    P.loft(rings, mat, n=10, cap0=False, cap1=True)


def build_hair_long():
    P = Part("P_hair_long")
    hair_cap(P)
    bangs(P, STD_BANGS)
    back_sheet(P, 1.58, 1.08)
    for sx in (-1, 1):
        P.cone((sx * 0.100, 1.38, 0.035), 0.022, 0.006, 0.26, "hair", W(Head=0.7, Chest=0.3), seg=6, rot=(0.05, 0, math.pi + sx * 0.05))
    return P


def build_hair_saintess():
    P = build_hair_long()
    P.name = "P_hair_saintess"
    for sx in (-1, 1):
        P.cone((sx * 0.07, 1.64, -0.05), 0.006, 0.004, 0.16, "gold", W(Head=1), seg=5, rot=(0.3, 0, math.pi / 2 - sx * 0.4))
        P.ellipsoid((sx * 0.095, 1.60, -0.04), (0.016, 0.016, 0.012), "crown", W(Head=1), seg=8, rings=5)
    P.torus((0, 1.585, -0.01), 0.112, 0.006, "crown", W(Head=1), seg=14, sseg=4, rot=(0.2, 0, 0))
    return P


def build_hair_pony():
    P = Part("P_hair_pony")
    hair_cap(P)
    bangs(P, STD_BANGS)
    P.torus((0, 1.60, -0.115), 0.028, 0.008, "crown", W(Head=1), seg=10, sseg=4, rot=(math.pi / 2 - 0.4, 0, 0))
    P.cone((0, 1.42, -0.17), 0.040, 0.008, 0.34, "hair", W(HairRoot=0.8, Head=0.2), seg=7, rot=(math.pi - 0.25, 0, 0))
    return P


def build_hair_crown():
    P = Part("P_hair_crown")
    hair_cap(P)
    bangs(P, ((-0.05, 1.585, 0.35, 0.04), (0.05, 1.585, -0.35, 0.04)))
    P.ellipsoid((0, 1.662, -0.028), (0.044, 0.040, 0.044), "hair", W(Head=1), seg=10, rings=6)
    P.cone((0, 1.690, -0.028), 0.050, 0.038, 0.050, "crown", W(Head=1), seg=8)
    P.box((0, 1.720, -0.028), (0.070, 0.010, 0.050), "crown", W(Head=1))
    P.cone((0, 1.700, -0.028), 0.005, 0.005, 0.18, "white", W(Head=1), seg=5, rot=(0, 0, math.pi / 2))
    return P


def build_hair_loose():
    P = Part("P_hair_loose")
    hair_cap(P, extra=0.016)
    bangs(P, ((-0.07, 1.57, 0.5, 0.08), (-0.025, 1.585, 0.15, 0.07), (0.03, 1.58, -0.25, 0.08), (0.08, 1.56, -0.6, 0.07)))
    back_sheet(P, 1.58, 1.24, width=0.13, depth=0.06)
    return P


def build_hair_wild():
    P = Part("P_hair_wild")
    hair_cap(P, extra=0.020)
    for i in range(9):
        a = -math.pi * 0.9 + i * (math.pi * 1.8 / 8)
        x, z = math.sin(a) * 0.10, -math.cos(a) * 0.10 * -1
        P.cone((math.sin(a) * 0.105, 1.60 + 0.03 * math.cos(a), -math.cos(a) * 0.10 * 1), 0.035, 0.004, 0.12, "hair", W(Head=1), seg=5,
               rot=(-0.9 * math.cos(a) - 0.3, 0, -0.9 * math.sin(a)))
    back_sheet(P, 1.55, 1.30, width=0.12, depth=0.06)
    return P


def build_hair_topknot():
    P = Part("P_hair_topknot")
    hair_cap(P)
    bangs(P, ((-0.05, 1.585, 0.35, 0.04), (0.05, 1.585, -0.35, 0.04)))
    P.ellipsoid((0, 1.660, -0.030), (0.038, 0.036, 0.038), "hair", W(Head=1), seg=10, rings=6)
    P.torus((0, 1.640, -0.030), 0.036, 0.007, "crown", W(Head=1), seg=10, sseg=4)
    return P


def build_hair_lowbun():
    P = Part("P_hair_lowbun")
    hair_cap(P)
    P.ellipsoid((0, 1.50, -0.135), (0.055, 0.050, 0.045), "hair", W(Head=1), seg=10, rings=6)
    P.cone((0, 1.51, -0.15), 0.005, 0.005, 0.16, "crown", W(Head=1), seg=5, rot=(0, 0, math.pi / 2 - 0.3))
    return P


def build_beard_long():
    P = Part("P_beard_long")
    P.cone((0, 1.31, 0.10), 0.050, 0.008, 0.26, "beard", W(Head=0.75, Chest=0.25), seg=8, rot=(math.pi - 0.25, 0, 0))
    for sx in (-1, 1):
        P.cone((sx * 0.025, 1.45, 0.122), 0.010, 0.003, 0.07, "beard", W(Head=1), seg=5, rot=(0, 0, math.pi / 2 + sx * 1.0))
    return P


def build_beard_full():
    P = Part("P_beard_full")
    P.ellipsoid((0, 1.405, 0.07), (0.105, 0.075, 0.075), "beard", W(Head=1), seg=12, rings=7)
    P.cone((0, 1.33, 0.09), 0.065, 0.015, 0.14, "beard", W(Head=0.8, Chest=0.2), seg=8, rot=(math.pi - 0.3, 0, 0))
    return P


def build_mustache():
    P = Part("P_beard_mustache")
    for sx in (-1, 1):
        P.cone((sx * 0.028, 1.445, head_surface_z(sx * 0.028, 1.445) + 0.006), 0.010, 0.003, 0.06, "beard", W(Head=1), seg=5, rot=(0, 0, math.pi / 2 + sx * 1.2))
    return P


def build_apron():
    P = Part("P_extra_apron")
    wfn = skirt_wfn_factory(True)
    P.box((0, 0.78, 0.150), (0.20, 0.36, 0.010), "apron", W(Hips=0.5, ThighR=0.25, ThighL=0.25), rot=(-0.14, 0, 0), wfn=wfn)
    P.box((0, 0.97, 0.130), (0.24, 0.035, 0.012), "apron", W(Hips=1))
    return P


NPC_PARTS = [build_hair_long, build_hair_saintess, build_hair_pony, build_hair_crown, build_hair_loose, build_hair_wild, build_hair_topknot,
             build_hair_lowbun, build_beard_long, build_beard_full, build_mustache, build_apron]
