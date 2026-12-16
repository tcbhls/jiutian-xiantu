# -*- coding: utf-8 -*-
"""
《九天仙途》v2.1 · 全 5 章 NPC 胡须 / 围裙 / 10 款专属头饰与面饰（严格对齐 VRM 实测解剖标尺）
由 build-rig3d-blender.py 在 rig3d_armor_parts.py 之后 exec(..., globals()) 载入：
  - 全部 9 款发型均已由 build-rig3d-blender.py 中 VRM_HAIR_OVERRIDES 采用开源专业人类雕刻 VRM 分层发束替代；
  - 本文件提供严格校准至 VRM 瓜子脸（下巴 y=1.341, 嘴 y=1.380, 鼻 y=1.402, 双眼 y=1.436, 额 y=1.500~1.535, 颅顶 y=1.568）
    的雕塑级胡须、褶皱围裙以及 10 款 NPC 专属头饰与面饰（守卫铁盔、书生方巾、山林兜帽、钱管事员外帽、阿古西域头巾、
    天工傀儡黄符面、劫修蒙面巾、独眼黑皮眼罩、盲剑客绸带眼罩、石小锤黄铜风镜），彻底消灭最后残余体素方块配件！
"""


# ================================================================ 一、胡须与围裙（VRM 毫米级贴合）
def build_beard_long():
    """飘逸三缕长仙髯 + 流畅下垂八字胡（精准对齐 VRM 上唇 y=1.388, z=0.104 与下巴 y=1.341, z=0.088）。"""
    P = Part("P_beard_long")
    # 1) 上唇飘逸弧弯长八字胡
    for sx in (-1, 1):
        mus = [
            (sx * 0.004, 1.389, 0.104, 0.0065, 0.0045, WH),
            (sx * 0.022, 1.387, 0.101, 0.0075, 0.0050, WH),
            (sx * 0.044, 1.372, 0.092, 0.0065, 0.0045, WH),
            (sx * 0.056, 1.334, 0.086, 0.0045, 0.0038, W(Head=0.85, Neck=0.15)),
            (sx * 0.058, 1.292, 0.084, 0.0020, 0.0020, W(Head=0.70, Chest=0.30)),
        ]
        _loft_tube(P, mus, "beard", n=6, cap0=True, cap1=True)
    # 2) 下颌三缕长短错落的仙风长髯（告别旧版单根萝卜圆锥！）
    strands = [
        (0.0, 0.028, 0.235, 0.014),
        (-0.024, 0.017, 0.178, 0.010),
        (0.024, 0.017, 0.178, 0.010),
    ]
    for dx, rw0, length, sway_z in strands:
        pts = []
        for i in range(6):
            t = i / 5.0
            px = dx * (1.0 + 0.18 * t)
            py = 1.356 - length * t
            pz = 0.091 + sway_z * math.sin(t * math.pi * 0.7) + 0.012 * t
            rw = rw0 * (1.0 - 0.85 * (t ** 1.1)) + 0.002
            rd = 0.013 * (1.0 - 0.78 * t) + 0.002
            w = W(Head=max(0.30, 1.0 - 0.65 * t), Chest=min(0.70, 0.65 * t))
            pts.append((px, py, pz, rw, rd, w))
        _loft_tube(P, pts, "beard", n=7, cap0=True, cap1=True)
    return P


def build_beard_full():
    """霸气雕塑络腮大胡子（紧贴 VRM 下颌 U 形轮廓环抱两腮 + 浓密下巴须 + 浓厚八字胡，告别大土豆下巴！）。"""
    P = Part("P_beard_full")
    # 沿两腮耳下到下巴的 U 形浓密腮须弧带
    jaw_beard = []
    for i in range(9):
        u = i / 8.0 * 2.0 - 1.0
        a = u * 1.28
        px = math.sin(a) * 0.088
        pz = 0.014 + math.cos(a) * 0.084
        py = 1.356 + 0.056 * (u * u)
        rw = 0.018 * (1.0 - 0.35 * u * u) + 0.006
        rh = 0.032 * (1.0 - 0.30 * u * u) + 0.010
        jaw_beard.append((px, py, pz, rw, rh, WH))
    _loft_tube(P, jaw_beard, "beard", n=7, cap0=True, cap1=True)
    # 下巴中央威严浓密短须簇
    for dx, rw0, l in ((0.0, 0.032, 0.115), (-0.026, 0.020, 0.085), (0.026, 0.020, 0.085)):
        pts = []
        for i in range(5):
            t = i / 4.0
            pts.append((dx, 1.355 - l * t, 0.093 + 0.008 * t, rw0 * (1.0 - 0.78 * t) + 0.003, 0.018 * (1.0 - 0.72 * t) + 0.003,
                        W(Head=max(0.55, 1.0 - 0.45 * t), Chest=min(0.45, 0.45 * t))))
        _loft_tube(P, pts, "beard", n=7, cap0=True, cap1=True)
    # 浓密上唇胡
    for sx in (-1, 1):
        mus = [
            (sx * 0.004, 1.389, 0.105, 0.0085, 0.006, WH),
            (sx * 0.026, 1.385, 0.098, 0.0090, 0.006, WH),
            (sx * 0.052, 1.370, 0.084, 0.0080, 0.005, WH),
        ]
        _loft_tube(P, mus, "beard", n=6, cap0=True, cap1=True)
    return P


def build_mustache():
    """精致贴唇八字胡（精准对齐 VRM 上唇 y=1.389, z=0.104，俏皮精明）。"""
    P = Part("P_beard_mustache")
    for sx in (-1, 1):
        mus = [
            (sx * 0.004, 1.389, 0.105, 0.0060, 0.0042, WH),
            (sx * 0.020, 1.388, 0.102, 0.0068, 0.0045, WH),
            (sx * 0.038, 1.382, 0.094, 0.0050, 0.0036, WH),
            (sx * 0.052, 1.374, 0.088, 0.0022, 0.0022, WH),
        ]
        _loft_tube(P, mus, "beard", n=6, cap0=True, cap1=True)
    return P


def build_apron():
    """贴合收腰新身段的带褶皱工匠/市井布围裙（外层厚片双面零透洞，告别悬空漂浮木板！）。"""
    P = Part("P_extra_apron")
    wfn_f = lambda co, w: W(Hips=max(0.68, w.get("Hips", 0.7)), ThighL=(1 - max(0.68, w.get("Hips", 0.7))) * 0.5, ThighR=(1 - max(0.68, w.get("Hips", 0.7))) * 0.5)
    rows = [
        (0.995, 0.125, 0.098, 0.004, W(Hips=1.0)),
        (0.840, 0.150, 0.124, 0.012, W(Hips=0.86)),
        (0.660, 0.168, 0.142, 0.020, W(Hips=0.74)),
        (0.560, 0.175, 0.148, 0.024, W(Hips=0.70)),
    ]
    _add_solid_draped_panel(P, math.radians(52), math.radians(128), rows, "apron", "apron", wfn_f, cols=6, fold_amp=0.006, thick=0.006)
    # 束腰系带
    P.loft([
        (0, 0.985, 0.0, 0.124, 0.095, W(Hips=0.6, Spine=0.4)),
        (0, 1.015, 0.0, 0.123, 0.094, W(Hips=0.5, Spine=0.5)),
    ], "apron", n=16, cap0=False, cap1=False)
    return P


# ================================================================ 二、10 款精雕 NPC 专属头饰与面饰（彻底消灭最后残余体素小方块！）
def build_head_helmet():
    """守城卫兵/军卒玄铁缨盔（贴合 VRM 颅顶，含额檐/护颊/红盔缨，告别借用断岳大牛角盔！）。"""
    P = Part("P_head_helmet")
    P.loft([
        (0, 1.480, -0.010, 0.109, 0.114, WH),
        (0, 1.528, -0.010, 0.111, 0.116, WH),
        (0, 1.568, -0.010, 0.096, 0.100, WH),
        (0, 1.596, -0.010, 0.056, 0.060, WH),
        (0, 1.610, -0.010, 0.018, 0.020, WH),
    ], "armor", n=16, cap0=False, cap1=True)
    # 额前弧形铁眉檐 + 盔沿金属箍
    head_band(P, y=1.494, rx=0.112, rz=0.118, h=0.018, mat="trim", z_off=-0.010)
    P.box((0, 1.492, 0.116), (0.118, 0.014, 0.032), "trim", WH, rot=(0.24, 0, 0))
    # 两侧弧形护颊与垂颈护片
    for sx in (-1, 1):
        P.box((sx * 0.102, 1.438, 0.010), (0.015, 0.088, 0.066), "armor", WH, rot=(0, -sx * 0.22, -sx * 0.08))
    # 盔顶枪尖 + 飘逸赤红盔缨
    P.cone((0, 1.640, -0.010), 0.016, 0.004, 0.065, "trim", WH, seg=8)
    _back_flowing_ribbon(P, 0.0, 1.648, -0.022, 0.22, 0.020, "ribbon", sway_x=0.0, arch_z=-0.095, bone_mode="hair")
    return P


def build_head_scholar():
    """青衫书生/儒修四方巾玉冠（包容 topknot 发髻，贴合 VRM 颅顶 + 儒雅双垂带）。"""
    P = Part("P_head_scholar")
    head_band(P, y=1.522, rx=0.099, rz=0.106, h=0.026, mat="robe2")
    P.box((0, 1.524, 0.106), (0.024, 0.024, 0.008), "gold", WH, rot=(0, 0, math.pi / 4))
    # 儒雅高方帽冠（优雅包覆发髻）
    P.loft([
        (0, 1.535, -0.012, 0.096, 0.102, WH),
        (0, 1.608, -0.016, 0.082, 0.086, WH),
        (0, 1.645, -0.018, 0.086, 0.088, WH),
    ], "robe2", n=8, cap0=False, cap1=True, phase=math.pi / 8)
    P.box((0, 1.642, -0.018), (0.118, 0.010, 0.118), "robe2", WH)
    for sx in (-1, 1):
        _back_flowing_ribbon(P, sx * 0.028, 1.525, -0.110, 0.26, 0.014, "robe2", sway_x=sx * 0.022, arch_z=-0.045, bone_mode="hair")
    return P


def build_head_hood():
    """山林弓手/行客弧形连肩兜帽（优雅罩住头部与松散发型，露出英气正脸！）。"""
    P = Part("P_head_hood")
    P.loft([
        (0, 1.320, -0.018, 0.128, 0.122, W(Chest=0.55, Neck=0.45)),
        (0, 1.420, -0.016, 0.124, 0.130, W(Head=0.80, Neck=0.20)),
        (0, 1.510, -0.012, 0.126, 0.136, WH),
        (0, 1.576, -0.014, 0.108, 0.118, WH),
        (0, 1.608, -0.026, 0.056, 0.068, WH),
    ], "hood", n=16, cap0=False, cap1=True)
    # 挖出正脸大开口（露出清晰动漫双眼与脸庞）
    kill = [f for f in P.bm.faces if (lambda c: c.z > 0.045 and c.y < 1.540 and abs(c.x) < 0.098)(f.calc_center_median())]
    if kill:
        bmesh.ops.delete(P.bm, geom=kill, context="FACES")
    # 兜帽垂于脑后的尖尾垂褶
    tail = [
        (0, 1.588, -0.085, 0.052, 0.036, WH),
        (0, 1.505, -0.148, 0.038, 0.024, W(Head=0.6, HairRoot=0.4)),
        (0, 1.415, -0.185, 0.014, 0.012, W(HairRoot=0.8, Head=0.2)),
    ]
    _loft_tube(P, tail, "hood", n=8, cap0=True, cap1=True)
    return P


def build_head_merchant_cap():
    """钱管事专属：黑缎镶金六合员外帽 + 额心翡翠宝玉 + 珊瑚红顶珠（严贴 VRM 颅顶 y=1.508~1.615！）。"""
    P = Part("P_head_merchant_cap")
    # 鎏金宽帽箍 + 黑缎六合穹顶瓜皮帽
    head_band(P, y=1.515, rx=0.104, rz=0.110, h=0.024, mat="gold", z_off=-0.008)
    P.loft([
        (0, 1.524, -0.008, 0.104, 0.110, WH),
        (0, 1.564, -0.008, 0.098, 0.104, WH),
        (0, 1.596, -0.008, 0.064, 0.068, WH),
        (0, 1.608, -0.008, 0.020, 0.022, WH),
    ], "fix_241c22", n=16, cap0=False, cap1=True)
    # 额心镶金翡翠帽正 + 帽顶朱红玛瑙顶珠
    P.box((0, 1.522, 0.108), (0.030, 0.026, 0.012), "gold", WH)
    P.ellipsoid((0, 1.522, 0.114), (0.011, 0.011, 0.007), "fix_4ae09a", WH, seg=8, rings=5)
    P.ellipsoid((0, 1.616, -0.008), (0.018, 0.016, 0.018), "fix_e03c2e", WH, seg=10, rings=6)
    return P


def build_head_turban():
    """阿古专属：西域多层厚缠防沙黄沙头巾 + 暗红编织箍绳与垂尾（严贴 VRM 颅顶 y=1.505~1.618！）。"""
    P = Part("P_head_turban")
    # 多层交叉缠绕的蓬松黄沙头巾卷
    P.loft([
        (0, 1.502, -0.008, 0.112, 0.118, WH),
        (0, 1.538, -0.008, 0.122, 0.126, WH),
        (0, 1.576, -0.008, 0.110, 0.114, WH),
        (0, 1.606, -0.008, 0.072, 0.076, WH),
        (0, 1.618, -0.008, 0.026, 0.028, WH),
    ], "fix_d8b882", n=16, cap0=False, cap1=True)
    # 斜向交叉缠布隆起纹理 + 暗红编箍
    P.torus((0, 1.532, -0.006), 0.114, 0.020, "fix_e4c896", WH, seg=16, sseg=6, rot=(0.18, 0, 0.14))
    P.torus((0, 1.564, -0.008), 0.106, 0.018, "fix_c4a068", WH, seg=16, sseg=6, rot=(-0.14, 0, -0.16))
    head_band(P, y=1.514, rx=0.120, rz=0.125, h=0.016, mat="fix_9e2c22", z_off=-0.008)
    # 脑后飘垂的防沙巾尾
    _back_flowing_ribbon(P, 0.048, 1.510, -0.120, 0.24, 0.028, "fix_d8b882", sway_x=0.032, arch_z=-0.045, bone_mode="hair")
    _back_flowing_ribbon(P, 0.022, 1.505, -0.122, 0.20, 0.018, "fix_9e2c22", sway_x=0.018, arch_z=-0.040, bone_mode="hair")
    return P


def build_head_puppet():
    """天工机关傀儡专属：精雕玄木傀儡面壳 + 额中朱砂镇魂黄符（严贴 VRM 瓜子脸！）。"""
    P = Part("P_head_puppet")
    # 贴面玄木面壳
    rows, cols = 7, 9
    o_grid, i_grid = [], []
    for ri in range(rows):
        tv = ri / (rows - 1)
        y = 1.348 + (1.530 - 1.348) * tv
        hw = 0.084 * math.sin(max(0.18, min(0.95, 0.16 + tv * 0.80)) * math.pi)
        ro, ri_row = [], []
        for ci in range(cols):
            u = ci / (cols - 1) * 2.0 - 1.0
            x = u * hw
            zb = vrm_face_z(x, y)
            vo = P.bm.verts.new(Vector((x, y, zb + 0.010)))
            vi = P.bm.verts.new(Vector((x, y, zb + 0.004)))
            P.weight(vo, WH)
            P.weight(vi, WH)
            ro.append(vo)
            ri_row.append(vi)
        o_grid.append(ro)
        i_grid.append(ri_row)
    mp = MI["fix_d6b482"]
    for ri in range(rows - 1):
        for ci in range(cols - 1):
            f1 = P.bm.faces.new((o_grid[ri][ci], o_grid[ri][ci + 1], o_grid[ri + 1][ci + 1], o_grid[ri + 1][ci]))
            f2 = P.bm.faces.new((i_grid[ri][ci], i_grid[ri + 1][ci], i_grid[ri + 1][ci + 1], i_grid[ri][ci + 1]))
            f1.material_index = f2.material_index = mp
            f1.smooth = f2.smooth = True
    # 额中至鼻梁贴挂一道飘逸朱砂镇魂黄符！
    fz = vrm_face_z(0, 1.455) + 0.014
    P.box((0, 1.452, fz), (0.046, 0.115, 0.006), "fix_e9c95a", WH, rot=(-0.05, 0, 0))
    P.box((0, 1.484, fz + 0.004), (0.030, 0.008, 0.004), "fix_b83a2a", WH)
    P.box((0, 1.452, fz + 0.004), (0.009, 0.056, 0.004), "fix_b83a2a", WH)
    P.box((0, 1.422, fz + 0.004), (0.030, 0.008, 0.004), "fix_b83a2a", WH)
    head_band(P, y=1.515, rx=0.098, rz=0.104, h=0.016, mat="robe2")
    return P


def build_extra_mask():
    """蒙面刺客/劫修专属：贴合 VRM 下半脸（鼻梁 y=1.418 至下巴 y=1.340）的玄色半面布巾，露锋利双目！"""
    P = Part("P_extra_mask")
    rows, cols = 5, 9
    o_grid, i_grid = [], []
    for ri in range(rows):
        tv = ri / (rows - 1)
        y = 1.338 + (1.418 - 1.338) * tv
        hw = 0.088 * (0.72 + 0.28 * tv)
        ro, ri_row = [], []
        for ci in range(cols):
            u = ci / (cols - 1) * 2.0 - 1.0
            a = u * 1.38
            x = math.sin(a) * hw
            # 鼻梁顶微高、两颊紧贴脸面外扩 7mm
            zb = vrm_face_z(x, y) if abs(x) < 0.082 else (0.010 + math.cos(a) * 0.086)
            zo = max(zb + 0.009, 0.012 + math.cos(a) * (0.096 if tv > 0.5 else 0.090))
            zi = zo - 0.006
            vo = P.bm.verts.new(Vector((x, y, zo)))
            vi = P.bm.verts.new(Vector((x, y, zi)))
            P.weight(vo, WH)
            P.weight(vi, WH)
            ro.append(vo)
            ri_row.append(vi)
        o_grid.append(ro)
        i_grid.append(ri_row)
    mm = MI["mask"]
    for ri in range(rows - 1):
        for ci in range(cols - 1):
            f1 = P.bm.faces.new((o_grid[ri][ci], o_grid[ri][ci + 1], o_grid[ri + 1][ci + 1], o_grid[ri + 1][ci]))
            f2 = P.bm.faces.new((i_grid[ri][ci], i_grid[ri + 1][ci], i_grid[ri + 1][ci + 1], i_grid[ri][ci + 1]))
            f1.material_index = f2.material_index = mm
            f1.smooth = f2.smooth = True
    # 绕耳后固定绑带
    head_band(P, y=1.404, rx=0.094, rz=0.098, h=0.010, mat="mask", z_off=-0.010)
    return P


def build_extra_eyepatch():
    """独眼老七专属：精准覆于 -X 侧眼眶（x=-0.038, y=1.436）的弧形黑皮眼罩 + 斜贯前额绕脑黑皮绳！"""
    P = Part("P_extra_eyepatch")
    ex, ey = -0.038, 1.436
    ez = vrm_face_z(ex, ey) + 0.010
    P.ellipsoid((ex, ey, ez), (0.025, 0.022, 0.008), "eyepatch", WH, seg=12, rings=6, rot=(0, 0.34, 0.08))
    # 斜绕前额至脑后的玄黑皮绳
    strap = []
    for i in range(13):
        a = i / 12.0 * math.tau
        px = math.sin(a) * 0.096
        pz = -0.006 + math.cos(a) * 0.104
        # 经过 (-0.038, 1.436) 并向对侧额际 (+0.07, 1.505) 斜升
        py = 1.472 + 0.038 * math.sin(a + 0.45)
        strap.append((px, py, pz, 0.0045, 0.0038, WH))
    _loft_tube(P, strap, "eyepatch", n=5, cap0=False, cap1=False)
    return P


def build_extra_blindfold():
    """盲修/蒙眼剑客专属：精准覆过双眼（y=1.422~1.456）的柔韧绸带眼罩 + 脑后飘逸双带尾！"""
    P = Part("P_extra_blindfold")
    P.loft([
        (0, 1.418, -0.002, 0.095, 0.106, WH),
        (0, 1.456, -0.002, 0.096, 0.108, WH),
    ], "blindfold", n=20, cap0=False, cap1=False)
    P.box((0, 1.436, -0.108), (0.028, 0.022, 0.014), "blindfold", WH)
    for sx in (-1, 1):
        _back_flowing_ribbon(P, sx * 0.016, 1.432, -0.112, 0.24, 0.014, "blindfold", sway_x=sx * 0.030, arch_z=-0.048, bone_mode="hair")
    return P


def build_extra_goggles():
    """石小锤专属：精准斜卡 VRM 前额（y=1.522）的天工城黄铜双筒水晶护目风镜 + 棕色皮带！"""
    P = Part("P_extra_goggles")
    head_band(P, y=1.520, rx=0.099, rz=0.106, h=0.016, mat="fix_3b281c")
    for sx in (-1, 1):
        gx, gy, gz = sx * 0.038, 1.524, 0.106
        P.cone((gx, gy, gz), 0.024, 0.022, 0.018, "gold", WH, seg=12, rot=(math.pi / 2, -sx * 0.22, 0))
        P.ellipsoid((gx, gy, gz + 0.008), (0.017, 0.017, 0.006), "fix_8be4e8", WH, seg=10, rings=5, rot=(0, -sx * 0.22, 0))
    P.box((0, 1.524, 0.110), (0.026, 0.010, 0.010), "gold", WH)
    return P


NPC_PARTS = [
    build_beard_long, build_beard_full, build_mustache, build_apron,
    build_head_helmet, build_head_scholar, build_head_hood, build_head_merchant_cap,
    build_head_turban, build_head_puppet, build_extra_mask, build_extra_eyepatch,
    build_extra_blindfold, build_extra_goggles,
]
