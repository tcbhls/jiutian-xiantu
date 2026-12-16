# -*- coding: utf-8 -*-
"""
《九天仙途》v2.1 · 八套主题套装 + 六件传奇散件 雕塑级真 3D 蒙皮换装部件（全彩手绘赛璐璐 UV 版）
由 build-rig3d-blender.py 以 exec(..., globals()) 方式载入，直接复用其中的 Part / W / build_* 构件与母骨架骨名。
全部坐标为 Three 坐标（Y 上、面朝 +Z、R=+X），并严格按 VRM 专业动漫底模实测解剖标尺精准贴合：
  - 下巴 y=1.341 · 嘴唇 y=1.380, z=0.100 · 鼻尖 y=1.402, z=0.116
  - 双眼 y=1.436, x=±0.038, z=0.095 · 眉弓 y=1.464 · 前额 y=1.500~1.535, r=(0.096,0.103) · 颅顶 y=1.568
全部 8 大主题套装 + 传奇天机星袍均挂载专属全彩手绘赛璐璐 UV 贴图（tex_*），同时保留底层 robe/robe2/pants/boots
以保障 DoubleSide 内衬层次与遮挡剪影代理（sil）100% 完整。
"""

WH = W(Head=1)

# VRM 真实面部轮廓近似曲面 Z（面朝 +Z，精准对应下巴 1.341 ~ 颅顶 1.568）
def vrm_face_z(x, y):
    t = (y - 1.448) / 0.116
    t_c = max(-0.96, min(0.96, t))
    rx = 0.088 * (1.0 - 0.34 * max(0.0, -t_c) ** 1.5)
    rz = 0.098 * (1.0 - 0.16 * max(0.0, -t_c) ** 1.4)
    q = max(0.0, 1.0 - t_c * t_c - (x / max(0.03, rx)) ** 2)
    z = 0.008 + rz * math.sqrt(q)
    # 鼻梁微隆起
    if abs(x) < 0.022 and 1.392 < y < 1.445:
        z += 0.014 * (1.0 - abs(x) / 0.022) * math.sin(((y - 1.392) / 0.053) * math.pi)
    return z


# ================================================================ 通用雕塑构件
def head_band(P, y=1.518, rx=0.098, rz=0.105, h=0.022, mat="gold", z_off=-0.006):
    """紧贴 VRM 颅骨椭圆周长的精致额抹/额冠带（告别悬空正圆呼啦圈！）。"""
    P.loft([
        (0, y - h * 0.5, z_off, rx, rz, WH),
        (0, y + h * 0.5, z_off - 0.002, rx * 1.01, rz * 1.01, WH),
    ], mat, n=20, cap0=False, cap1=False)


def _loft_tube(P, pts, mat, n=8, cap0=True, cap1=True):
    """沿任意 3D 空间曲线放样平滑椭圆截面（用于弯角、龙角、长翎、飘逸丝带、飞天披帛）。
    pts: [(x, y, z, rx, ry, w_dict)] — 垂直于切向构建局部法框，无扭转零穿洞。
    """
    m = len(pts)
    if m < 2:
        return
    vr = []
    for i, (x, y, z, rx, ry, w) in enumerate(pts):
        p = Vector((x, y, z))
        p_prev = Vector(pts[max(0, i - 1)][:3])
        p_next = Vector(pts[min(m - 1, i + 1)][:3])
        tan = (p_next - p_prev)
        if tan.length < 1e-6:
            tan = Vector((0, 1, 0))
        else:
            tan.normalize()
        up_ref = Vector((0, 0, 1)) if abs(tan.z) < 0.90 else Vector((1, 0, 0))
        bx = tan.cross(up_ref).normalized()
        by = bx.cross(tan).normalized()
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n
            co = p + bx * (math.cos(a) * rx) + by * (math.sin(a) * ry)
            v = P.bm.verts.new(co)
            P.weight(v, w)
            ring.append(v)
        vr.append(ring)
    faces = []
    for i in range(m - 1):
        for j in range(n):
            j2 = (j + 1) % n
            faces.append(P.bm.faces.new((vr[i][j], vr[i][j2], vr[i + 1][j2], vr[i + 1][j])))
    for idx, on in ((0, cap0), (m - 1, cap1)):
        if not on:
            continue
        x, y, z, _, _, w = pts[idx]
        cv = P.bm.verts.new(Vector((x, y, z)))
        P.weight(cv, w)
        ring = vr[idx]
        for j in range(n):
            j2 = (j + 1) % n
            faces.append(P.bm.faces.new((ring[j], ring[j2], cv) if idx == 0 else (ring[j2], ring[j], cv)))
    for f in faces:
        f.material_index = MI[mat]
        f.smooth = True


def _back_flowing_ribbon(P, x0, y0, z0, length, width, mat, sway_x=0.04, arch_z=-0.06, bone_mode="hair"):
    """脑后/肩背流畅弯曲飘逸厚丝带（封闭椭圆扁带，双面可见绝不透明穿洞！）。"""
    pts = []
    segs = 7
    for i in range(segs):
        t = i / (segs - 1)
        x = x0 + sway_x * math.sin(t * math.pi * 0.95)
        y = y0 - length * t
        z = z0 + arch_z * (t ** 1.15) - 0.015 * math.sin(t * math.pi)
        rw = width * (1.0 - 0.28 * t)
        rd = 0.0042
        if bone_mode == "hair":
            w = W(HairRoot=min(0.92, 0.12 + 0.80 * t), Head=max(0.08, 0.88 - 0.80 * t))
        else:
            if t < 0.5:
                w = W(Chest=max(0.0, 0.55 - t), Cape1=0.45 + t)
            else:
                k = (t - 0.5) * 2.0
                w = W(Cape1=max(0.10, 1.0 - 0.85 * k), Cape2=0.85 * k)
        pts.append((x, y, z, rw, rd, w))
    _loft_tube(P, pts, mat, n=6, cap0=True, cap1=True)


def _add_solid_draped_panel(P, ang0, ang1, rows, mat_outer, mat_inner, wfn, cols=7, fold_amp=0.010, fold_freq=2.5, thick=0.007):
    """构建带真实厚度与内衬撞色的立体开叉衣摆/甲裙：外层走全彩 tex_*，内层走 mat_inner，四边封口零穿洞零纸片感！"""
    outer_grid, inner_grid = [], []
    for ri, (y, rx, rz, z_off, w) in enumerate(rows):
        t_row = ri / max(1, len(rows) - 1)
        row_o, row_i = [], []
        for ci in range(cols):
            u = ci / (cols - 1)
            a = ang0 + (ang1 - ang0) * u
            edge_curve = math.sin(u * math.pi)
            fold = fold_amp * (0.25 + 0.75 * t_row) * math.sin(u * math.pi * fold_freq) * edge_curve
            y_cur = y + (0.036 * (1.0 - edge_curve) if ri == len(rows) - 1 else 0.0)
            ca, sa = math.cos(a), math.sin(a)
            co_o = Vector((ca * (rx + fold), y_cur, sa * (rz + fold) + z_off))
            co_i = Vector((ca * (rx + fold - thick), y_cur, sa * (rz + fold - thick) + z_off))
            vo = P.bm.verts.new(co_o)
            vi = P.bm.verts.new(co_i)
            wt = wfn(co_o, w) if wfn else w
            P.weight(vo, wt)
            P.weight(vi, wt)
            row_o.append(vo)
            row_i.append(vi)
        outer_grid.append(row_o)
        inner_grid.append(row_i)
    nr = len(rows)
    mo, mi_in = MI[mat_outer], MI[mat_inner]
    for ri in range(nr - 1):
        is_hem = (ri == nr - 2)
        for ci in range(cols - 1):
            is_side = (ci == 0 or ci == cols - 2)
            # 外表面（法线朝外）
            fo = P.bm.faces.new((outer_grid[ri][ci], outer_grid[ri + 1][ci], outer_grid[ri + 1][ci + 1], outer_grid[ri][ci + 1]))
            fo.material_index = mi_in if (is_hem or is_side) else mo
            fo.smooth = True
            # 内衬表面（反向绕序，法线朝内）
            fi = P.bm.faces.new((inner_grid[ri][ci], inner_grid[ri][ci + 1], inner_grid[ri + 1][ci + 1], inner_grid[ri + 1][ci]))
            fi.material_index = mi_in
            fi.smooth = True
    # 底边封口（厚实滚边）
    for ci in range(cols - 1):
        fb = P.bm.faces.new((outer_grid[-1][ci], inner_grid[-1][ci], inner_grid[-1][ci + 1], outer_grid[-1][ci + 1]))
        fb.material_index = mi_in
        fb.smooth = True
    # 左右侧边封口
    for ri in range(nr - 1):
        fl = P.bm.faces.new((outer_grid[ri][0], inner_grid[ri][0], inner_grid[ri + 1][0], outer_grid[ri + 1][0]))
        fr = P.bm.faces.new((outer_grid[ri][-1], outer_grid[ri + 1][-1], inner_grid[ri + 1][-1], inner_grid[ri][-1]))
        fl.material_index = fr.material_index = mi_in
        fl.smooth = fr.smooth = True


def _add_tex_robe_shell(P, tex_mat, trim_mat, long=True, wide=True):
    """在标准 build_a 外侧 +5mm 优雅叠加全彩手绘赛璐璐 UV 外袍躯干、广袖/劲袖外层与五片双层立体开叉裙摆！
    既让全彩手绘锦缎纹样纤毫毕现，又完整保留底层 robe/robe2 确保剪影代理（sil）与撞色领缘无懈可击。
    """
    # 1) 贴身全彩手绘外袍躯干壳（外扩 5mm 防 Z-fighting）
    P.loft([
        (0, 0.910, 0.0,   0.123, 0.091, W(Hips=1)),
        (0, 0.995, 0.0,   0.111, 0.083, W(Hips=0.5, Spine=0.5)),
        (0, 1.095, 0.004, 0.129, 0.093, W(Spine=0.55, Chest=0.45)),
        (0, 1.195, 0.006, 0.151, 0.103, W(Chest=1)),
        (0, 1.275, 0.004, 0.157, 0.099, W(Chest=1)),
        (0, 1.320, 0.002, 0.098, 0.075, W(Chest=0.8, Neck=0.2)),
    ], tex_mat, n=18, cap0=False, cap1=False, shape=chest_shape)
    # 2) 全彩广袖 / 劲袖外层壳（保留小臂滚边）
    for s, sx in (("L", -1), ("R", 1)):
        x0, x1, x2 = sx * SH_X, sx * (SH_X + 0.006), sx * (SH_X + 0.010)
        U, F, H = "UpperArm" + s, "Forearm" + s, "Hand" + s
        if wide:
            def w_shape(a, ri):
                if ri < 3:
                    return 1.0
                k = ri - 2
                back_drop = max(0.0, -math.sin(a))
                return 1.0 + back_drop * (0.14 * k)
            P.loft([
                (x0 - sx * 0.006, 1.292, 0.0,   0.053, 0.053, W(**{U: 0.55, "Shoulder" + s: 0.45})),
                (x0, 1.225, 0.0,    0.050, 0.052, W(**{U: 1.0})),
                (x1, 1.125, 0.0,    0.048, 0.050, W(**{U: 0.92, F: 0.08})),
                (x1, EL_Y,  0.002,  0.051, 0.054, W(**{U: 0.50, F: 0.50})),
                (x2, 0.940, -0.010, 0.061, 0.075, W(**{F: 1.0})),
                (x2, 0.855, -0.026, 0.072, 0.101, W(**{F: 0.90, H: 0.10})),
            ], tex_mat, n=14, cap0=False, cap1=False, shape=w_shape)
        else:
            P.loft([
                (x0 - sx * 0.006, 1.292, 0.0,   0.053, 0.053, W(**{U: 0.55, "Shoulder" + s: 0.45})),
                (x0, 1.225, 0.0,   0.050, 0.052, W(**{U: 1.0})),
                (x1, 1.125, 0.0,   0.047, 0.049, W(**{U: 0.92, F: 0.08})),
                (x1, EL_Y,  0.002, 0.045, 0.047, W(**{U: 0.50, F: 0.50})),
                (x2, 0.915, 0.008, 0.040, 0.042, W(**{F: 1.0})),
            ], tex_mat, n=12, cap0=False, cap1=False)
    # 3) 双层立体全彩五片开叉衣摆（外覆 tex_mat + 内衬与滚边 trim_mat，单侧分权奔跑零拉丝！）
    wfn_front = lambda co, w: W(Hips=max(0.66, w.get("Hips", 0.7)), ThighL=(1 - max(0.66, w.get("Hips", 0.7))) * 0.5, ThighR=(1 - max(0.66, w.get("Hips", 0.7))) * 0.5)
    wfn_L = _panel_wfn_single("ThighL")
    wfn_R = _panel_wfn_single("ThighR")
    if long:
        f_rows = [
            (0.975, 0.124, 0.096, 0.003, W(Hips=1.0)),
            (0.820, 0.149, 0.123, 0.011, W(Hips=0.88)),
            (0.580, 0.170, 0.144, 0.022, W(Hips=0.75)),
            (0.340, 0.184, 0.156, 0.029, W(Hips=0.68)),
            (0.212, 0.193, 0.164, 0.034, W(Hips=0.65)),
        ]
        b_rows = [
            (0.975, 0.126, 0.098, -0.005, W(Hips=1.0)),
            (0.810, 0.155, 0.129, -0.014, W(Hips=0.78)),
            (0.560, 0.182, 0.158, -0.027, W(Hips=0.48)),
            (0.320, 0.203, 0.180, -0.039, W(Hips=0.32)),
            (0.175, 0.216, 0.194, -0.050, W(Hips=0.25)),
        ]
        s_rows = [
            (0.975, 0.128, 0.100, 0.0, W(Hips=1.0)),
            (0.820, 0.153, 0.123, 0.0, W(Hips=0.75)),
            (0.580, 0.178, 0.144, 0.0, W(Hips=0.44)),
            (0.370, 0.195, 0.156, 0.0, W(Hips=0.30)),
            (0.265, 0.204, 0.164, 0.0, W(Hips=0.24)),
        ]
        _add_solid_draped_panel(P, math.radians(60), math.radians(120), f_rows, tex_mat, trim_mat, wfn_front, cols=6, fold_amp=0.009)
        _add_solid_draped_panel(P, math.radians(212), math.radians(268), b_rows, tex_mat, trim_mat, wfn_L, cols=6, fold_amp=0.011)
        _add_solid_draped_panel(P, math.radians(272), math.radians(328), b_rows, tex_mat, trim_mat, wfn_R, cols=6, fold_amp=0.011)
        _add_solid_draped_panel(P, math.radians(-35), math.radians(48), s_rows, tex_mat, trim_mat, wfn_R, cols=5, fold_amp=0.008)
        _add_solid_draped_panel(P, math.radians(132), math.radians(215), s_rows, tex_mat, trim_mat, wfn_L, cols=5, fold_amp=0.008)
    else:
        f_mid = [
            (0.975, 0.124, 0.096, 0.003, W(Hips=1.0)),
            (0.825, 0.147, 0.121, 0.010, W(Hips=0.86)),
            (0.650, 0.167, 0.139, 0.016, W(Hips=0.73)),
            (0.542, 0.178, 0.148, 0.020, W(Hips=0.68)),
        ]
        b_mid = [
            (0.975, 0.126, 0.098, -0.005, W(Hips=1.0)),
            (0.820, 0.153, 0.127, -0.012, W(Hips=0.78)),
            (0.635, 0.176, 0.150, -0.021, W(Hips=0.50)),
            (0.520, 0.188, 0.160, -0.026, W(Hips=0.35)),
        ]
        s_mid = [
            (0.975, 0.128, 0.100, 0.0, W(Hips=1.0)),
            (0.830, 0.151, 0.123, 0.0, W(Hips=0.76)),
            (0.660, 0.173, 0.141, 0.0, W(Hips=0.46)),
            (0.560, 0.184, 0.150, 0.0, W(Hips=0.34)),
        ]
        _add_solid_draped_panel(P, math.radians(56), math.radians(124), f_mid, tex_mat, trim_mat, wfn_front, cols=6, fold_amp=0.008)
        _add_solid_draped_panel(P, math.radians(214), math.radians(268), b_mid, tex_mat, trim_mat, wfn_L, cols=5, fold_amp=0.009)
        _add_solid_draped_panel(P, math.radians(272), math.radians(326), b_mid, tex_mat, trim_mat, wfn_R, cols=5, fold_amp=0.009)
        _add_solid_draped_panel(P, math.radians(-35), math.radians(46), s_mid, tex_mat, trim_mat, wfn_R, cols=5, fold_amp=0.007)
        _add_solid_draped_panel(P, math.radians(134), math.radians(215), s_mid, tex_mat, trim_mat, wfn_L, cols=5, fold_amp=0.007)


# ================================================================ 一、头冠 head（全部精准贴合 VRM 头围）
def feather(P, x0, side, mat_a, mat_b, n=12, length=0.64):
    """v2.1 大圣凤翅双长翎：优雅细长扁羽，自紫金冠侧向后上方斜扬 45° 后顺风柔韧弧弯后飘。"""
    pts = []
    x, y, z = x0, 1.590, 0.008
    seg = length / (n - 1)
    for i in range(n):
        t = i / (n - 1)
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
    head_band(P, y=1.525, rx=0.100, rz=0.106, h=0.024, mat="gold")
    head_band(P, y=1.540, rx=0.098, rz=0.104, h=0.016, mat="trim")
    P.box((0, 1.555, 0.104), (0.048, 0.046, 0.018), "gold", WH, rot=(-0.22, 0, math.pi / 4))
    P.ellipsoid((0, 1.555, 0.114), (0.016, 0.016, 0.010), "ribbon", WH, seg=10, rings=6)
    for sx in (-1, 1):
        P.ellipsoid((sx * 0.096, 1.548, 0.015), (0.022, 0.032, 0.026), "gold", WH, seg=10, rings=6)
        P.box((sx * 0.112, 1.588, -0.002), (0.014, 0.075, 0.038), "gold", WH, rot=(-0.18, sx * 0.25, -sx * 0.42))
        feather(P, sx * 0.068, sx, "fix_f6ead0", "fix_5a281c")
    P.cone((0, 1.635, -0.024), 0.044, 0.018, 0.072, "gold", WH, seg=10)
    P.torus((0, 1.604, -0.024), 0.044, 0.009, "ribbon", WH, seg=12, sseg=4)
    return P


def build_head_duanyue():
    """黑鳞断岳重盔面甲：紧贴 VRM 颅骨的全彩黑鳞头盔 + 弧弯霸气双牛角 + 锐利护眉/护鼻/下颌恶鬼面甲 + 三层垂颈护项。"""
    P = Part("P_head_duanyue")
    # 1) 紧贴 VRM 颅顶(1.568)的流线穹顶黑鳞战盔壳（全彩 tex_duanyue_armor）
    P.loft([
        (0, 1.468, -0.012, 0.112, 0.115, WH),
        (0, 1.515, -0.010, 0.114, 0.118, WH),
        (0, 1.558, -0.010, 0.102, 0.106, WH),
        (0, 1.588, -0.012, 0.064, 0.070, WH),
        (0, 1.602, -0.014, 0.024, 0.028, WH),
    ], "tex_duanyue_armor", n=18, cap0=False, cap1=True)
    # 挖空正前双目观察窗（露出火影锐利眼神！）
    kill = [f for f in P.bm.faces if (lambda c: c.z > 0.055 and c.y < 1.505 and abs(c.x) < 0.088)(f.calc_center_median())]
    if kill:
        bmesh.ops.delete(P.bm, geom=kill, context="FACES")
    # 盔顶暗红鎏金竖脊 + 额前折角护眉檐
    P.box((0, 1.586, 0.015), (0.018, 0.042, 0.175), "trim", WH, rot=(0.14, 0, 0))
    for sx in (-1, 1):
        P.box((sx * 0.044, 1.494, 0.106), (0.064, 0.018, 0.020), "trim", WH, rot=(-0.22, -sx * 0.34, sx * 0.18))
    # 锐利护鼻梁
    P.box((0, 1.448, 0.116), (0.016, 0.074, 0.016), "trim", WH, rot=(-0.08, 0, 0))
    # 弧形贴合 VRM 下颚线的玄铁恶鬼护颌面甲（绝不方盒子！）
    jaw_pts = []
    for i in range(7):
        u = i / 6.0 * 2.0 - 1.0
        a = u * 1.15
        px = math.sin(a) * 0.094
        pz = 0.015 + math.cos(a) * 0.100
        py = 1.376 + 0.016 * (u * u)
        jaw_pts.append((px, py, pz, 0.012, 0.026 * (1.0 - 0.18 * u * u), WH))
    _loft_tube(P, jaw_pts, "tex_duanyue_armor", n=6, cap0=True, cap1=True)
    P.box((0, 1.372, 0.118), (0.036, 0.014, 0.012), "trim", WH)
    # 两侧弧形护颊板 + 脑后黑鳞垂颈护项
    for sx in (-1, 1):
        P.box((sx * 0.104, 1.430, 0.022), (0.018, 0.095, 0.072), "tex_duanyue_armor", WH, rot=(0, -sx * 0.25, -sx * 0.08))
        P.box((sx * 0.106, 1.390, 0.024), (0.020, 0.014, 0.074), "trim", WH, rot=(0, -sx * 0.25, -sx * 0.08))
    P.loft([
        (0, 1.468, -0.024, 0.114, 0.106, WH),
        (0, 1.390, -0.044, 0.128, 0.112, W(Head=0.6, Neck=0.4)),
    ], "tex_duanyue_armor", n=14, cap0=False, cap1=False)
    kill_neck = [f for f in P.bm.faces if (lambda c: c.y < 1.465 and c.z > -0.020 and abs(c.x) < 0.092 and c.y > 1.385)(f.calc_center_median())]
    if kill_neck:
        bmesh.ops.delete(P.bm, geom=kill_neck, context="FACES")
    # 两侧从太阳穴腾起并向前上方优美弯弧的 7 段霸气黑鳞魔牛角！
    for sx in (-1, 1):
        horn = []
        for i in range(7):
            t = i / 6.0
            hx = sx * (0.088 + 0.095 * math.sin(t * math.pi * 0.62) - 0.022 * (t ** 2.2))
            hy = 1.535 + 0.145 * (t ** 1.15)
            hz = 0.028 + 0.072 * (t ** 1.35) - 0.018 * math.sin(t * math.pi)
            r = 0.020 * (1.0 - 0.84 * (t ** 1.1)) + 0.0025
            horn.append((hx, hy, hz, r, r * 0.92, WH))
        _loft_tube(P, horn[:-2], "fix_2a1b22", n=8, cap0=True, cap1=False)
        _loft_tube(P, horn[-3:], "trim", n=8, cap0=False, cap1=True)
    return P


def build_head_bihai():
    """沧澜玉簪冠：贴合 VRM 额际的流云细金抹额 + 额心沧澜冰珠 + 贴顶镂空金莲冠 + 斜插冰晶长玉簪 + 双条水蓝仙带。"""
    P = Part("P_head_bihai")
    head_band(P, y=1.515, rx=0.097, rz=0.104, h=0.015, mat="gold")
    P.ellipsoid((0, 1.520, 0.106), (0.014, 0.018, 0.009), "fix_8ef0ff", WH, seg=10, rings=6)
    for sx in (-1, 1):
        # 两侧流云小金翼贴额饰
        P.ellipsoid((sx * 0.056, 1.526, 0.092), (0.028, 0.012, 0.008), "gold", WH, seg=8, rings=5, rot=(0, -sx * 0.55, sx * 0.25))
    # 紧坐 VRM 发髻与颅顶（y=1.568~1.620，绝不悬空！）的镂空金莲冠座
    P.loft([
        (0, 1.574, -0.024, 0.048, 0.048, WH),
        (0, 1.608, -0.024, 0.054, 0.052, WH),
        (0, 1.624, -0.024, 0.036, 0.036, WH),
    ], "gold", n=12, cap0=True, cap1=True)
    P.ellipsoid((0, 1.616, 0.024), (0.015, 0.018, 0.010), "fix_8ef0ff", WH, seg=10, rings=6)
    # 穿冠冰晶玉簪（横贯发髻两端缀明珠）
    P.cone((0, 1.602, -0.024), 0.0055, 0.0045, 0.220, "fix_8ef0ff", WH, seg=8, rot=(0, 0, math.pi / 2 + 0.14))
    for sx in (-1, 1):
        P.ellipsoid((sx * 0.112, 1.602 - sx * 0.015, -0.024), (0.013, 0.013, 0.013), "gold", WH, seg=8, rings=6)
        _back_flowing_ribbon(P, sx * 0.028, 1.545, -0.108, 0.34, 0.016, "ribbon", sway_x=sx * 0.045, arch_z=-0.065, bone_mode="hair")
    return P


def build_head_wuya():
    """剑心道冠：贴合 VRM 颅顶的三层剑仙鎏金玉冠 + 青金细额箍 + 白玉通天簪 + 飘逸剑绶双尾（彻底告别旧版悬浮到 1.75m！）。"""
    P = Part("P_head_wuya")
    head_band(P, y=1.518, rx=0.097, rz=0.104, h=0.016, mat="fix_2a4a5a")
    head_band(P, y=1.525, rx=0.099, rz=0.106, h=0.006, mat="gold")
    P.box((0, 1.526, 0.106), (0.026, 0.028, 0.010), "gold", WH, rot=(-0.15, 0, math.pi / 4))
    # 贴顶剑仙玉冠（精准坐落在 y=1.568~1.648，绝不浮空！）
    P.loft([
        (0, 1.572, -0.024, 0.048, 0.048, WH),
        (0, 1.618, -0.024, 0.044, 0.044, WH),
        (0, 1.638, -0.024, 0.056, 0.052, WH),
        (0, 1.648, -0.024, 0.046, 0.044, WH),
    ], "gold", n=12, cap0=True, cap1=True)
    P.box((0, 1.608, 0.024), (0.032, 0.042, 0.008), "fix_2a4a5a", WH)
    P.box((0, 1.608, 0.028), (0.010, 0.034, 0.006), "gold", WH)
    # 穿冠白玉长道簪
    P.cone((0, 1.610, -0.024), 0.0055, 0.0055, 0.205, "fix_f6ead0", WH, seg=8, rot=(0, 0, math.pi / 2))
    for sx in (-1, 1):
        _back_flowing_ribbon(P, sx * 0.024, 1.540, -0.108, 0.36, 0.015, "gold", sway_x=sx * 0.036, arch_z=-0.060, bone_mode="hair")
    return P


def build_head_longhun():
    """雷龙法冠：贴额紫金龙纹额箍 + 额心雷晶宝玉 + 8 段平滑弯曲分叉苍龙角（告别四节拼甜筒！）。"""
    P = Part("P_head_longhun")
    head_band(P, y=1.520, rx=0.098, rz=0.105, h=0.020, mat="gold")
    head_band(P, y=1.530, rx=0.099, rz=0.106, h=0.008, mat="fix_ccadff")
    P.ellipsoid((0, 1.532, 0.108), (0.016, 0.022, 0.010), "fix_ccadff", WH, seg=10, rings=6)
    # 颅顶紫金小龙冠
    P.loft([
        (0, 1.572, -0.024, 0.046, 0.046, WH),
        (0, 1.618, -0.024, 0.032, 0.034, WH),
    ], "gold", n=10, cap0=True, cap1=True)
    # 两侧平滑弯曲后仰分叉苍龙角
    for sx in (-1, 1):
        main_horn = []
        for i in range(8):
            t = i / 7.0
            hx = sx * (0.064 + 0.092 * (t ** 0.92))
            hy = 1.545 + 0.185 * (t ** 1.05) + 0.015 * math.sin(t * math.pi * 1.4)
            hz = 0.026 - 0.115 * (t ** 1.15)
            r = 0.017 * (1.0 - 0.80 * t) + 0.0025
            main_horn.append((hx, hy, hz, r, r * 0.92, WH))
        _loft_tube(P, main_horn[:-2], "fix_e8d8a8", n=8, cap0=True, cap1=False)
        _loft_tube(P, main_horn[-3:], "fix_ccadff", n=8, cap0=False, cap1=True)
        # 龙角中段向上斜出的标志性分叉小杈
        fork_horn = []
        bx, by, bz = main_horn[3][:3]
        for i in range(5):
            t = i / 4.0
            fork_horn.append((bx + sx * 0.018 * t, by + 0.072 * t, bz + 0.038 * t, 0.010 * (1 - 0.78 * t) + 0.002, 0.009 * (1 - 0.78 * t) + 0.002, WH))
        _loft_tube(P, fork_horn, "fix_ccadff", n=6, cap0=True, cap1=True)
    return P


def build_head_xuelian():
    """血莲魔冠：贴额暗渊黑金箍 + 7 瓣双层立体盛开绯红血莲冠 + 鎏金莲蕊 + 猩红双飘带（彻底告别悬空！）。"""
    P = Part("P_head_xuelian")
    head_band(P, y=1.518, rx=0.098, rz=0.105, h=0.020, mat="fix_2a0610")
    head_band(P, y=1.528, rx=0.100, rz=0.107, h=0.007, mat="gold")
    # 7 瓣围绕前额到太阳穴斜展盛放的立体绯红血莲瓣（基部紧坐额带 y=1.528！）
    for i in range(7):
        ang = (i - 3) * 0.34
        center_scale = 1.0 - 0.16 * abs(i - 3)
        px0 = math.sin(ang) * 0.092
        pz0 = -0.004 + math.cos(ang) * 0.098
        pts = []
        for k in range(5):
            t = k / 4.0
            out = 0.018 * (t ** 1.4)
            px = px0 + math.sin(ang) * out
            pz = pz0 + math.cos(ang) * out
            py = 1.525 + 0.072 * center_scale * t
            rw = 0.018 * math.sin(max(0.08, t * math.pi)) * center_scale + 0.002
            pts.append((px, py, pz, rw, 0.0055, WH))
        _loft_tube(P, pts, "fix_ff4f88", n=6, cap0=True, cap1=True)
    # 额心鎏金血玉莲蕊
    P.ellipsoid((0, 1.545, 0.110), (0.016, 0.020, 0.010), "gold", WH, seg=10, rings=6)
    P.ellipsoid((0, 1.545, 0.117), (0.009, 0.012, 0.006), "fix_ff4f88", WH, seg=8, rings=5)
    for sx in (-1, 1):
        _back_flowing_ribbon(P, sx * 0.026, 1.535, -0.108, 0.38, 0.017, "fix_ff4f88", sway_x=sx * 0.048, arch_z=-0.070, bone_mode="hair")
    return P


def build_head_drunk():
    """传奇·酒剑仙斗笠：贴合 VRM 颅顶(1.578)的微凹弧面竹编大斗笠（帽檐优雅落在 y=1.532 微遮额眉，绝不浮空！）+ 下颌赤红系带。"""
    P = Part("P_head_drunk")
    # 6 环弯曲弧面大斗笠（经典武侠剑客微凹弧线帽身，内外交错双层封闭零透底！）
    P.loft([
        (0, 1.530, -0.006, 0.285, 0.285, WH),
        (0, 1.554, -0.006, 0.215, 0.215, WH),
        (0, 1.584, -0.006, 0.145, 0.145, WH),
        (0, 1.618, -0.006, 0.088, 0.088, WH),
        (0, 1.652, -0.006, 0.036, 0.036, WH),
        (0, 1.674, -0.006, 0.008, 0.008, WH),
    ], "fix_c8a868", n=20, cap0=True, cap1=True)
    # 斗笠厚竹编外缘箍 + 笠顶赤红扎绳 + 竹尖顶结
    P.torus((0, 1.530, -0.006), 0.285, 0.011, "fix_8a6a3a", WH, seg=22, sseg=5)
    P.torus((0, 1.608, -0.006), 0.104, 0.011, "ribbon", WH, seg=14, sseg=4)
    P.ellipsoid((0, 1.676, -0.006), (0.014, 0.012, 0.014), "fix_8a6a3a", WH, seg=8, rings=5)
    # 紧贴 VRM 两颊至下巴（y=1.535 -> 1.335）打结的赤红笠绳
    for sx in (-1, 1):
        cord = [
            (sx * 0.095, 1.532, 0.018, 0.0045, 0.0045, WH),
            (sx * 0.088, 1.445, 0.048, 0.0045, 0.0045, WH),
            (sx * 0.052, 1.370, 0.072, 0.0045, 0.0045, WH),
            (sx * 0.008, 1.334, 0.078, 0.0045, 0.0045, WH),
        ]
        _loft_tube(P, cord, "fix_8a2f25", n=5, cap0=True, cap1=True)
    return P


def build_head_ghost():
    """传奇·鬼市无常面具：沿 VRM 真实正脸曲面精雕的贴面薄壳暗部无常面具（严密对齐双眼/鼻梁/唇位，绝不穿脸不悬空！）。"""
    P = Part("P_head_ghost")
    # 构造贴合 VRM 瓜子脸的薄壳双面网格（y: 1.348~1.528, x: -0.086~+0.086）
    rows, cols = 8, 9
    o_grid, i_grid = [], []
    for ri in range(rows):
        tv = ri / (rows - 1)
        y = 1.348 + (1.528 - 1.348) * tv
        # 下颌收尖、额头圆润的面具轮廓半宽
        hw = 0.085 * math.sin(max(0.18, min(0.95, 0.16 + tv * 0.80)) * math.pi)
        ro, ri_row = [], []
        for ci in range(cols):
            u = ci / (cols - 1) * 2.0 - 1.0
            x = u * hw
            z_base = vrm_face_z(x, y)
            zo = z_base + 0.011
            zi = z_base + 0.004
            vo = P.bm.verts.new(Vector((x, y, zo)))
            vi = P.bm.verts.new(Vector((x, y, zi)))
            P.weight(vo, WH)
            P.weight(vi, WH)
            ro.append(vo)
            ri_row.append(vi)
        o_grid.append(ro)
        i_grid.append(ri_row)
    mf = MI["fix_f2f0ea"]
    for ri in range(rows - 1):
        for ci in range(cols - 1):
            f1 = P.bm.faces.new((o_grid[ri][ci], o_grid[ri][ci + 1], o_grid[ri + 1][ci + 1], o_grid[ri + 1][ci]))
            f2 = P.bm.faces.new((i_grid[ri][ci], i_grid[ri + 1][ci], i_grid[ri + 1][ci + 1], i_grid[ri][ci + 1]))
            f1.material_index = f2.material_index = mf
            f1.smooth = f2.smooth = True
    # 四周封边
    for ci in range(cols - 1):
        for gA, gB in ((o_grid[0], i_grid[0]), (i_grid[-1], o_grid[-1])):
            f = P.bm.faces.new((gA[ci], gB[ci], gB[ci + 1], gA[ci + 1]))
            f.material_index = mf
            f.smooth = True
    for ri in range(rows - 1):
        for cidx, flip in ((0, False), (-1, True)):
            vs = (o_grid[ri][cidx], o_grid[ri + 1][cidx], i_grid[ri + 1][cidx], i_grid[ri][cidx])
            f = P.bm.faces.new(vs[::-1] if flip else vs)
            f.material_index = mf
            f.smooth = True
    # 严密对齐 VRM 真眼的狭长凤眼墨孔（y=1.438, x=±0.036）+ 猩红诡笑唇纹 + 额心无常黑符
    for sx in (-1, 1):
        ex, ey = sx * 0.036, 1.438
        ez = vrm_face_z(ex, ey) + 0.013
        P.box((ex, ey, ez), (0.034, 0.010, 0.005), "eye", WH, rot=(0, -sx * 0.30, sx * 0.22))
        P.box((ex, ey + 0.018, ez), (0.030, 0.005, 0.004), "fix_c82822", WH, rot=(0, -sx * 0.30, sx * 0.26))
    P.box((0, 1.382, vrm_face_z(0, 1.382) + 0.013), (0.044, 0.009, 0.005), "fix_c82822", WH)
    P.box((0, 1.494, vrm_face_z(0, 1.494) + 0.013), (0.012, 0.036, 0.005), "fix_1c1816", WH)
    P.box((0, 1.498, vrm_face_z(0, 1.498) + 0.013), (0.034, 0.008, 0.005), "fix_1c1816", WH)
    # 绕脑后固定细黑绳
    head_band(P, y=1.452, rx=0.095, rz=0.100, h=0.009, mat="fix_1c1816", z_off=-0.008)
    return P


# ================================================================ 二、衣甲 a（全 8 套 + 天机星袍均载全彩手绘赛璐璐 UV！）
def pauldron(P, s, sx, mat, trim, big=1.0, spikes=0):
    """雕塑级层叠流线肩甲（贴合肩线弧度 + 金属镶边 + 可选流线弯曲尖刺）。"""
    U, Sh = "UpperArm" + s, "Shoulder" + s
    w_main = W(**{U: 0.72, Sh: 0.28})
    # 双层贴肩弧形肩甲片
    P.ellipsoid((sx * 0.175, 1.294, 0.0), (0.076 * big, 0.046 * big, 0.072 * big), mat, w_main, seg=14, rings=8)
    P.ellipsoid((sx * 0.184, 1.252, 0.0), (0.068 * big, 0.032 * big, 0.066 * big), mat, W(**{U: 0.90, Sh: 0.10}), seg=12, rings=6)
    P.torus((sx * 0.176, 1.272, 0.0), 0.070 * big, 0.0075, trim, W(**{U: 1}), seg=14, sseg=4)
    # 顺滑弧弯肩刺（告别生硬直斜圆锥！）
    for k in range(spikes):
        z_off = (k - (spikes - 1) * 0.5) * 0.036
        sp_pts = []
        for i in range(5):
            t = i / 4.0
            px = sx * (0.190 + 0.072 * big * t)
            py = 1.318 + 0.068 * big * (t ** 1.15)
            pz = z_off - 0.015 * t
            r = 0.014 * (1.0 - 0.85 * t) + 0.002
            sp_pts.append((px, py, pz, r, r, W(**{U: 1})))
        _loft_tube(P, sp_pts, trim, n=6, cap0=True, cap1=True)


def tassets(P, mat, trim, length=0.25):
    """立体双层弧形四片战甲裙（单侧分权奔跑零拉丝，外层全彩甲片 + 金属厚包边）。"""
    wfn_f = lambda co, w: W(Hips=0.72, ThighL=0.14, ThighR=0.14)
    wfn_L = _panel_wfn_single("ThighL")
    wfn_R = _panel_wfn_single("ThighR")
    rows = [
        (0.955, 0.128, 0.102, 0.0, W(Hips=1.0)),
        (0.955 - length * 0.45, 0.152, 0.126, 0.0, W(Hips=0.72)),
        (0.955 - length, 0.168, 0.140, 0.0, W(Hips=0.45)),
    ]
    _add_solid_draped_panel(P, math.radians(58), math.radians(122), rows, mat, trim, wfn_f, cols=5, fold_amp=0.004, thick=0.010)
    _add_solid_draped_panel(P, math.radians(238), math.radians(302), rows, mat, trim, wfn_f, cols=5, fold_amp=0.004, thick=0.010)
    _add_solid_draped_panel(P, math.radians(-26), math.radians(34), rows, mat, trim, wfn_R, cols=5, fold_amp=0.004, thick=0.010)
    _add_solid_draped_panel(P, math.radians(146), math.radians(206), rows, mat, trim, wfn_L, cols=5, fold_amp=0.004, thick=0.010)


def build_a_dasheng():
    """齐天锁子黄金甲：全彩手绘龙鳞黄金胸甲（tex_dasheng_armor UV）+ 护心镜 + 吞肩兽双层金甲 + 朱红翻领 + 分层甲裙。"""
    P = build_a("P_a_dasheng", False, False, armor=False)
    P.loft([(0, 1.052, 0.004, 0.132, 0.096, W(Spine=0.5, Chest=0.5)),
            (0, 1.155, 0.008, 0.152, 0.108, W(Chest=1)),
            (0, 1.258, 0.006, 0.158, 0.104, W(Chest=1))], "tex_dasheng_armor", n=16, cap0=False, cap1=False, shape=chest_shape)
    P.loft([(0, 1.305, 0.002, 0.086, 0.072, W(Chest=0.75, Neck=0.25)),
            (0, 1.358, 0.002, 0.072, 0.062, W(Neck=0.85, Head=0.15))], "ribbon", n=14, cap0=False, cap1=False)
    P.loft([(0, 1.048, 0.004, 0.136, 0.100, W(Spine=0.5, Chest=0.5)),
            (0, 1.072, 0.004, 0.138, 0.102, W(Spine=0.45, Chest=0.55))], "gold", n=16, cap0=False, cap1=False, shape=chest_shape)
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "tex_dasheng_armor", "gold", big=1.22, spikes=2)
        P.cone((sx * 0.210, 1.215, 0.0), 0.016, 0.028, 0.080, "ribbon", W(**{"UpperArm" + s: 1}), seg=8)
    P.ellipsoid((0, 1.168, 0.118), (0.052, 0.052, 0.014), "gold", W(Chest=1), seg=14, rings=7)
    P.ellipsoid((0, 1.168, 0.128), (0.024, 0.024, 0.009), "ribbon", W(Chest=1), seg=10, rings=6)
    P.ellipsoid((0, 1.185, -0.106), (0.112, 0.122, 0.024), "tex_dasheng_armor", W(Chest=1), seg=12, rings=6)
    tassets(P, "tex_dasheng_armor", "gold", 0.22)
    return P


def build_a_duanyue():
    """黑鳞断岳重甲：全彩玄铁红缝黑鳞胸铠（tex_duanyue_armor）+ 霸气三刃肩甲 + 胸前血煞兽心镜 + 立体黑鳞战裙 + 背甲盾。"""
    P = build_a("P_a_duanyue", False, False, armor=False)
    # 雕塑立体黑鳞重胸铠（彻底取代旧排骨方块！）
    P.loft([
        (0, 1.040, 0.004, 0.134, 0.098, W(Spine=0.5, Chest=0.5)),
        (0, 1.148, 0.009, 0.158, 0.112, W(Chest=1)),
        (0, 1.262, 0.007, 0.164, 0.108, W(Chest=1)),
    ], "tex_duanyue_armor", n=16, cap0=False, cap1=False, shape=chest_shape)
    # 猩红金属高护领 + 胸口血煞护心镜 + 胸甲 V 型红金棱纹
    P.loft([
        (0, 1.298, 0.002, 0.092, 0.078, W(Chest=0.8, Neck=0.2)),
        (0, 1.352, 0.000, 0.082, 0.072, W(Neck=0.85, Head=0.15)),
    ], "trim", n=14, cap0=False, cap1=False)
    P.ellipsoid((0, 1.168, 0.122), (0.048, 0.056, 0.016), "fix_2a1b22", W(Chest=1), seg=12, rings=6)
    P.torus((0, 1.168, 0.126), 0.046, 0.008, "trim", W(Chest=1), seg=14, sseg=4, rot=(math.pi / 2, 0, 0))
    P.ellipsoid((0, 1.168, 0.133), (0.018, 0.022, 0.009), "trim", W(Chest=1), seg=8, rings=5)
    # 左右三尖弧刃霸王黑鳞肩铠 + 重甲前臂护腕
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "tex_duanyue_armor", "trim", big=1.26, spikes=3)
        x2 = sx * (SH_X + 0.010)
        P.loft([(x2, 0.920, 0.008, 0.042, 0.044, W(**{"Forearm" + s: 1})),
                (x2, 0.828, 0.013, 0.036, 0.038, W(**{"Forearm" + s: 0.85, "Hand" + s: 0.15}))], "tex_duanyue_armor", n=12, cap0=False, cap1=False)
        P.torus((x2, 0.916, 0.008), 0.043, 0.007, "trim", W(**{"Forearm" + s: 1}), seg=12, sseg=4)
    # 菱形黑鳞背甲盾 + 四片重甲战裙
    P.ellipsoid((0, 1.180, -0.114), (0.122, 0.138, 0.026), "tex_duanyue_armor", W(Chest=1), seg=12, rings=6)
    P.box((0, 1.180, -0.136), (0.020, 0.210, 0.014), "trim", W(Chest=1))
    tassets(P, "tex_duanyue_armor", "trim", 0.26)
    return P


def build_a_qingming():
    """青冥幽影刺客装：全彩幽青暗纹劲装（tex_qingming_cloth）+ 暗部高立掩面围领 + 飘逸青翠双尾长围巾 + 刺客护臂苦无袋。"""
    P = build_a("P_a_qingming", False, False, armor=False)
    _add_tex_robe_shell(P, "tex_qingming_cloth", "robe2", long=False, wide=False)
    # 火影暗部风高立修身掩面围领（紧裹至下巴下沿，尽显冷峻刺客气质）
    P.loft([
        (0, 1.275, 0.004, 0.156, 0.106, W(Chest=1)),
        (0, 1.318, 0.002, 0.104, 0.084, W(Chest=0.65, Neck=0.35)),
        (0, 1.372, 0.006, 0.074, 0.068, W(Neck=0.80, Head=0.20)),
    ], "tex_qingming_cloth", n=16, cap0=False, cap1=False)
    # 围领荧光青翠领口包边
    P.loft([
        (0, 1.362, 0.006, 0.076, 0.070, W(Neck=0.80, Head=0.20)),
        (0, 1.374, 0.006, 0.075, 0.069, W(Neck=0.80, Head=0.20)),
    ], "robe2", n=16, cap0=False, cap1=False)
    # 背后双条不对称顺滑弯弧飘逸刺客围巾长尾（随 Cape1/Cape2 奔跑猎猎翻飞，彻底告别旧三块板砖！）
    _back_flowing_ribbon(P, 0.065, 1.320, -0.108, 0.64, 0.028, "tex_qingming_cloth", sway_x=0.075, arch_z=-0.085, bone_mode="cape")
    _back_flowing_ribbon(P, 0.095, 1.310, -0.114, 0.48, 0.020, "robe2", sway_x=0.090, arch_z=-0.075, bone_mode="cape")
    # 刺客轻装皮护肩 + 小臂荧光青翠束带护腕 + 右腰苦无暗器包
    for s, sx in (("L", -1), ("R", 1)):
        P.ellipsoid((sx * 0.162, 1.288, 0.0), (0.056, 0.032, 0.054), "tex_qingming_cloth", W(**{"UpperArm" + s: 0.7, "Shoulder" + s: 0.3}), seg=12, rings=6)
        x2 = sx * (SH_X + 0.010)
        P.torus((x2, 0.875, 0.011), 0.038, 0.006, "robe2", W(**{"Forearm" + s: 1}), seg=12, sseg=4)
        P.torus((x2, 0.840, 0.013), 0.035, 0.006, "robe2", W(**{"Forearm" + s: 0.85, "Hand" + s: 0.15}), seg=12, sseg=4)
    P.box((0.122, 0.960, -0.020), (0.032, 0.074, 0.048), "fix_0c2224", W(Hips=1), rot=(0, 0, -0.12))
    P.box((0.138, 0.976, -0.020), (0.008, 0.018, 0.046), "robe2", W(Hips=1))
    return P


def build_a_bihai():
    """碧海流仙袍：全彩素白碧浪金云仙纱（tex_bihai_robe）+ 环身飞天水蓝仙帛披帛 + 冰晶广袖饰环 + 寒玉腰佩。"""
    P = build_a("P_a_bihai", True, True, armor=False)
    _add_tex_robe_shell(P, "tex_bihai_robe", "robe2", long=True, wide=True)
    # 20 段全程 C2 平滑圆润飞天水蓝仙帛披帛（柔和绕肩背成流畅敦煌飞天 S 弧，绝无硬折角！）
    halo = []
    segs = 21
    for i in range(segs):
        u = i / (segs - 1) * 2.0 - 1.0  # -1(左垂尾) -> 0(肩后圆弧顶) -> +1(右垂尾)
        au = abs(u)
        sgn = 1.0 if u >= 0 else -1.0
        # 优雅平滑的抛物/三角组合弧线：中间圆润高拱、肩侧柔和圆转下垂、尾端微向外飘扬
        px = sgn * (0.255 * math.sin(min(1.0, au * 1.45) * math.pi * 0.5) + 0.025 * (au ** 2.2))
        py = 1.405 - 0.680 * (au ** 2.35)
        pz = -0.175 + 0.105 * (au ** 1.6) - 0.040 * math.sin(au * math.pi)
        w = (
            W(Chest=0.60, Cape1=0.40) if au < 0.45
            else W(Cape1=max(0.15, 1.0 - (au - 0.45) / 0.55 * 0.80), Cape2=min(0.85, (au - 0.45) / 0.55 * 0.80))
        )
        halo.append((px, py, pz, 0.020 * (1.0 - 0.30 * au), 0.0042, w))
    _loft_tube(P, halo, "ribbon", n=6, cap0=True, cap1=True)
    # 广袖冰晶流云袖环 + 蓝玉流苏佩
    for s, sx in (("L", -1), ("R", 1)):
        x2 = sx * (SH_X + 0.010)
        P.torus((x2, 0.850, -0.022), 0.088, 0.006, "fix_8ef0ff", W(**{"Forearm" + s: 0.9, "Hand" + s: 0.1}), seg=14, sseg=4)
    P.ellipsoid((0, 1.005, 0.106), (0.026, 0.030, 0.011), "fix_8ef0ff", W(Hips=0.5, Spine=0.5), seg=10, rings=6)
    return P


def build_a_wuya():
    """无涯青云袍：全彩深靛青鎏金回纹祥云道袍（tex_brocade）+ 纯白祥云丝绸前绶带（tex_wuya_robe）+ 双肩鎏金云剑披肩。"""
    P = build_a("P_a_wuya", True, True, armor=False)
    _add_tex_robe_shell(P, "tex_brocade", "gold", long=True, wide=True)
    # 胸前至膝下的立体双层纯白祥云丝绸道家剑绶挂片（贴合身形弧垂，告别旧版生硬斜板！）
    wfn_f = lambda co, w: W(Hips=0.72, ThighL=0.14, ThighR=0.14)
    stole_rows = [
        (0.980, 0.134, 0.106, 0.006, W(Hips=1.0)),
        (0.760, 0.160, 0.132, 0.018, W(Hips=0.82)),
        (0.520, 0.178, 0.150, 0.028, W(Hips=0.72)),
        (0.360, 0.186, 0.158, 0.034, W(Hips=0.68)),
    ]
    _add_solid_draped_panel(P, math.radians(74), math.radians(106), stole_rows, "tex_wuya_robe", "gold", wfn_f, cols=5, fold_amp=0.005, thick=0.007)
    # 双肩贴肩鎏金流云剑翼护肩（优雅弧线云肩 + 精致向后掠飞小剑羽，告别朝外乱戳的奇异长矛！）
    for s, sx in (("L", -1), ("R", 1)):
        w_sh = W(**{"Shoulder" + s: 0.55, "UpperArm" + s: 0.45})
        P.ellipsoid((sx * 0.162, 1.292, 0.0), (0.068, 0.028, 0.068), "gold", w_sh, seg=12, rings=6)
        P.ellipsoid((sx * 0.162, 1.296, 0.0), (0.056, 0.022, 0.058), "tex_brocade", w_sh, seg=10, rings=5)
        # 优雅向后上方微扬的剑翼金饰
        wing = []
        for i in range(5):
            t = i / 4.0
            wing.append((sx * (0.176 + 0.052 * t), 1.300 + 0.048 * (t ** 1.1), -0.018 - 0.068 * t,
                         0.016 * (1 - 0.72 * t) + 0.003, 0.005, W(**{"UpperArm" + s: 0.7, "Shoulder" + s: 0.3})))
        _loft_tube(P, wing, "fix_ffda80", n=6, cap0=True, cap1=True)
    return P


def build_a_longhun():
    """沧溟星宿龙魂袍：全彩深蓝紫苍龙星宿法袍（tex_longhun_robe）+ 霸气敞开式紫金高翻领 + 雷云法肩 + 紫晶雷印垂饰。"""
    P = build_a("P_a_longhun", True, True, armor=False)
    _add_tex_robe_shell(P, "tex_longhun_robe", "robe2", long=True, wide=True)
    # 霸气仙尊敞开式后高翻领（仅环绕后颈与两颊侧，正面留 V 字豁口绝不遮脸！）
    P.loft([
        (0, 1.295, -0.008, 0.118, 0.094, W(Chest=0.80, Neck=0.20)),
        (0, 1.355, -0.014, 0.116, 0.096, W(Chest=0.45, Neck=0.55)),
        (0, 1.402, -0.022, 0.124, 0.102, W(Neck=0.65, Head=0.35)),
    ], "tex_longhun_robe", n=16, cap0=False, cap1=False)
    kill_col = [f for f in P.bm.faces if (lambda c: c.y > 1.305 and c.z > 0.025 and abs(c.x) < 0.082)(f.calc_center_median())]
    if kill_col:
        bmesh.ops.delete(P.bm, geom=kill_col, context="FACES")
    # 双肩紫金雷云法肩 + 雷电紫晶肩珠
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "tex_longhun_robe", "fix_ccadff", big=1.08, spikes=1)
        P.ellipsoid((sx * 0.175, 1.318, 0.036), (0.016, 0.016, 0.012), "fix_ccadff", W(**{"UpperArm" + s: 0.75, "Shoulder" + s: 0.25}), seg=8, rings=5)
    # 腰前悬浮紫晶雷印扣 + 精致紫金星芒双垂带（彻底告别裙上乱粘 6 颗紫豆子！）
    P.box((0, 1.005, 0.106), (0.044, 0.044, 0.014), "gold", W(Hips=0.5, Spine=0.5), rot=(0, 0, math.pi / 4))
    P.ellipsoid((0, 1.005, 0.114), (0.016, 0.016, 0.008), "fix_ccadff", W(Hips=0.5, Spine=0.5), seg=8, rings=5)
    for sx in (-1, 1):
        _back_flowing_ribbon(P, sx * 0.075, 1.310, -0.112, 0.62, 0.022, "fix_ccadff", sway_x=sx * 0.055, arch_z=-0.075, bone_mode="cape")
    return P


def build_a_zhenhai():
    """镇海玄武铁壁甲：全彩深海六角玄武龟甲重铠（tex_zhenhai_armor）+ 双层铁壁霸王肩甲 + 雕塑级玄武穹顶龟甲背盾 + 重甲裙。"""
    P = build_a("P_a_zhenhai", False, False, armor=False)
    # 雄浑厚重全彩六角玄武胸铠
    P.loft([
        (0, 1.038, 0.004, 0.136, 0.100, W(Spine=0.5, Chest=0.5)),
        (0, 1.150, 0.010, 0.162, 0.116, W(Chest=1)),
        (0, 1.264, 0.008, 0.168, 0.112, W(Chest=1)),
    ], "tex_zhenhai_armor", n=16, cap0=False, cap1=False, shape=chest_shape)
    # 胸前碧青玄水核心铭文镜 + 厚重金属包边领
    P.loft([
        (0, 1.298, 0.002, 0.094, 0.080, W(Chest=0.8, Neck=0.2)),
        (0, 1.348, 0.000, 0.084, 0.074, W(Neck=0.85, Head=0.15)),
    ], "trim", n=14, cap0=False, cap1=False)
    P.ellipsoid((0, 1.168, 0.126), (0.050, 0.050, 0.016), "trim", W(Chest=1), seg=6, rings=5)
    P.ellipsoid((0, 1.168, 0.134), (0.032, 0.032, 0.010), "tex_zhenhai_armor", W(Chest=1), seg=6, rings=4)
    # 重装双层玄武铁壁肩甲 + 玄铁拳臂重护腕
    for s, sx in (("L", -1), ("R", 1)):
        pauldron(P, s, sx, "tex_zhenhai_armor", "trim", big=1.32, spikes=0)
        x2 = sx * (SH_X + 0.010)
        P.loft([(x2, 0.935, 0.008, 0.045, 0.047, W(**{"Forearm" + s: 1})),
                (x2, 0.825, 0.014, 0.040, 0.042, W(**{"Forearm" + s: 0.85, "Hand" + s: 0.15}))], "tex_zhenhai_armor", n=12, cap0=False, cap1=False)
        P.torus((x2, 0.930, 0.008), 0.046, 0.008, "trim", W(**{"Forearm" + s: 1}), seg=12, sseg=4)
    # 雕塑级玄武穹顶重龟背盾（全彩六角龟甲浮雕贴图 + 碧青椭圆金属护框与中脊，彻底告别浮空六角大螺母！）
    P.ellipsoid((0, 1.150, -0.126), (0.185, 0.215, 0.068), "tex_zhenhai_armor", W(Chest=0.82, Spine=0.18), seg=16, rings=10)
    P.torus((0, 1.150, -0.128), 0.182, 0.014, "trim", W(Chest=0.82, Spine=0.18), seg=18, sseg=5, rot=(math.pi / 2, 0, 0))
    P.box((0, 1.150, -0.190), (0.022, 0.340, 0.016), "trim", W(Chest=0.82, Spine=0.18))
    tassets(P, "tex_zhenhai_armor", "trim", 0.24)
    return P


def build_a_xuelian():
    """绯渊血莲魔尊袍：全彩绯红鎏金血莲锦（tex_xuelian_robe）+ 双肩层叠盛开血莲花瓣肩甲 + 高立暗金魔领 + 血莲腰扣与猩红飘带。"""
    P = build_a("P_a_xuelian", True, True, armor=False)
    _add_tex_robe_shell(P, "tex_xuelian_robe", "robe2", long=True, wide=True)
    # 魔尊敞开式高立暗金绯红魔领
    P.loft([
        (0, 1.298, -0.008, 0.114, 0.092, W(Chest=0.80, Neck=0.20)),
        (0, 1.388, -0.020, 0.122, 0.100, W(Neck=0.65, Head=0.35)),
    ], "tex_xuelian_robe", n=16, cap0=False, cap1=False)
    kill_c = [f for f in P.bm.faces if (lambda c: c.y > 1.308 and c.z > 0.025 and abs(c.x) < 0.080)(f.calc_center_median())]
    if kill_c:
        bmesh.ops.delete(P.bm, geom=kill_c, context="FACES")
    # 双肩优雅弧弯层叠绽放的立体血莲花瓣肩甲（3 片错落弧形花瓣包裹肩头！）
    for s, sx in (("L", -1), ("R", 1)):
        w_sh = W(**{"UpperArm" + s: 0.72, "Shoulder" + s: 0.28})
        for k in range(3):
            z_off = (k - 1) * 0.042
            petal = []
            for i in range(5):
                t = i / 4.0
                px = sx * (0.140 + 0.096 * t)
                py = 1.318 - 0.022 * t + 0.032 * math.sin(t * math.pi)
                pz = z_off * (1.0 + 0.45 * t)
                rw = 0.030 * math.sin(max(0.12, t * math.pi)) + 0.005
                petal.append((px, py, pz, rw, 0.007, w_sh))
            _loft_tube(P, petal, "fix_ff4f88" if k == 1 else "tex_xuelian_robe", n=6, cap0=True, cap1=True)
    # 腰心立体五瓣鎏金盛放血莲扣 + 背后双条暗金滚边猩红飘带
    P.ellipsoid((0, 1.005, 0.108), (0.034, 0.034, 0.012), "gold", W(Hips=0.5, Spine=0.5), seg=10, rings=6)
    P.ellipsoid((0, 1.005, 0.116), (0.022, 0.022, 0.009), "fix_ff4f88", W(Hips=0.5, Spine=0.5), seg=8, rings=5)
    for sx in (-1, 1):
        _back_flowing_ribbon(P, sx * 0.082, 1.310, -0.114, 0.68, 0.024, "fix_ff4f88", sway_x=sx * 0.068, arch_z=-0.080, bone_mode="cape")
    return P


def build_a_tianji():
    """传奇·天机算天袍：全彩玄紫八卦浑天星仪锦（tex_tianji_robe）+ 背部双交悬浮鎏金浑天仪背环 + 星宿玉带。"""
    P = build_a("P_a_tianji", True, True, armor=False)
    _add_tex_robe_shell(P, "tex_tianji_robe", "gold", long=True, wide=True)
    # 背部肩胛后方悬浮的精致双交鎏金浑天星仪背环（告别腰间粗呼啦圈和裙底 9 颗黄豆！）
    wc = W(Chest=1)
    P.torus((0, 1.240, -0.155), 0.195, 0.0075, "gold", wc, seg=24, sseg=5, rot=(math.pi / 2, 0, 0))
    P.torus((0, 1.240, -0.162), 0.155, 0.0055, "gold", wc, seg=20, sseg=4, rot=(math.pi / 2 + 0.25, 0.35, 0))
    for i in range(6):
        a = i * math.tau / 6.0
        P.ellipsoid((math.cos(a) * 0.195, 1.240 + math.sin(a) * 0.195, -0.155), (0.012, 0.012, 0.012), "fix_f3c167", wc, seg=8, rings=5)
    # 胸前鎏金星辰云肩装饰边
    for s, sx in (("L", -1), ("R", 1)):
        P.ellipsoid((sx * 0.160, 1.292, 0.0), (0.062, 0.024, 0.062), "gold", W(**{"Shoulder" + s: 0.55, "UpperArm" + s: 0.45}), seg=12, rings=6)
    return P


# ================================================================ 三、下裳 legs（流线雕塑护胫护膝，零方盒、全员奔跑大腿连贯！）
def build_legs_dasheng():
    """齐天大圣虎皮战裙（流畅分片开叉折褶虎皮裙 + 鎏金护膝）。"""
    P = build_legs("P_legs_dasheng")
    greaves(P, "tex_dasheng_armor", "gold", thigh=False)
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
    """雕塑级流线包胫重甲护腿 + 立体护膝盖（彻底告别原版贴在小腿前的两块长方板砖！）。"""
    for s, sx in (("L", -1), ("R", 1)):
        T, S = "Thigh" + s, "Shin" + s
        x = sx * LEG_X
        # 流线包裹小腿的弧面护胫甲
        P.loft([
            (x, 0.440, 0.006, 0.056, 0.060, W(**{T: 0.35, S: 0.65})),
            (x, 0.335, 0.004, 0.055, 0.059, W(**{S: 1})),
            (x, 0.215, -0.004, 0.048, 0.052, W(**{S: 1})),
        ], mat, n=12, cap0=False, cap1=False)
        P.torus((x, 0.432, 0.006), 0.057, 0.007, trim, W(**{T: 0.4, S: 0.6}), seg=12, sseg=4)
        # 雕塑护膝甲盖
        P.ellipsoid((x, KNEE_Y + 0.012, 0.054), (0.048, 0.048, 0.026), trim, W(**{T: 0.5, S: 0.5}), seg=10, rings=6)
        P.ellipsoid((x, KNEE_Y + 0.012, 0.066), (0.024, 0.028, 0.014), mat, W(**{T: 0.5, S: 0.5}), seg=8, rings=5)
        if thigh:
            # 流线大腿外侧弧形护腿甲
            P.ellipsoid((x + sx * 0.028, 0.655, 0.010), (0.046, 0.112, 0.062), mat, W(**{T: 1}), seg=10, rings=6, rot=(0, 0, -sx * 0.08))
            P.torus((x + sx * 0.006, 0.555, 0.004), 0.060, 0.006, trim, W(**{T: 1}), seg=12, sseg=4)


def build_legs_duanyue():
    P = build_legs("P_legs_duanyue")
    greaves(P, "tex_duanyue_armor", "fix_b83c28")
    return P


def build_legs_qingming():
    """踏影紧身裤：火影忍者风精致斜缠绷带护胫 + 大腿苦无绑带。"""
    P = build_legs("P_legs_qingming")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * LEG_X
        for k in range(5):
            P.torus((x, 0.195 + 0.052 * k, -0.004), 0.048 - 0.0015 * k, 0.0055, "fix_4df5d0" if k == 4 else "fix_e8e2d0",
                    W(**{"Shin" + s: 1}), seg=12, sseg=4, rot=(0.14 if k % 2 else -0.14, 0, 0))
        P.torus((x, 0.650, 0.002), 0.061, 0.007, "fix_e8e2d0", W(**{"Thigh" + s: 1}), seg=12, sseg=4)
    return P


def build_legs_bihai():
    """踏浪云纱裤：轻逸宽腿云纱仙裤（pants_hi 阈值同步 0.78 保证奔跑大腿连贯绝不断截！）+ 碧蓝冰浪裤脚。"""
    P = Part("P_legs_bihai")
    for s, sx in (("L", -1), ("R", 1)):
        T, S = "Thigh" + s, "Shin" + s
        x = sx * LEG_X
        P.loft([(x * 0.78, 0.895, 0.0, 0.072, 0.072, W(Hips=0.8, **{T: 0.2})),
                (x, 0.70, 0.002, 0.068, 0.070, W(**{T: 1})),
                (x, KNEE_Y, 0.006, 0.062, 0.064, W(**{T: 0.5, S: 0.5})),
                (x, 0.26, 0.0, 0.068, 0.070, W(**{S: 1})),
                (x, 0.13, -0.006, 0.072, 0.074, W(**{S: 1}))], "pants", n=12, cap0=False, cap1=False)
        P.loft([(x, 0.145, -0.006, 0.074, 0.076, W(**{S: 1})),
                (x, 0.122, -0.006, 0.075, 0.077, W(**{S: 1}))], "fix_8ef0ff", n=12, cap0=False, cap1=False)
    for f in P.bm.faces:
        if f.material_index == MI["pants"] and f.calc_center_median().y > 0.78:
            f.material_index = MI["pants_hi"]
    return P


def build_legs_wuya():
    P = build_legs("P_legs_wuya")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * LEG_X
        P.torus((x, KNEE_Y - 0.02, 0.004), 0.052, 0.0075, "fix_ffda80", W(**{"Shin" + s: 1}), seg=12, sseg=4)
        P.ellipsoid((x, KNEE_Y + 0.01, 0.048), (0.032, 0.034, 0.016), "fix_ffda80", W(**{"Thigh" + s: 0.5, "Shin" + s: 0.5}), seg=8, rings=5)
    return P


def build_legs_longhun():
    P = build_legs("P_legs_longhun")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * LEG_X
        P.torus((x, KNEE_Y - 0.015, 0.004), 0.053, 0.007, "fix_ccadff", W(**{"Shin" + s: 1}), seg=12, sseg=4)
        P.ellipsoid((x + sx * 0.045, 0.33, 0.0), (0.012, 0.135, 0.024), "fix_ccadff", W(**{"Shin" + s: 1}), seg=8, rings=5)
    return P


def build_legs_zhenhai():
    P = build_legs("P_legs_zhenhai")
    greaves(P, "tex_zhenhai_armor", "fix_61e7e0")
    return P


def build_legs_xuelian():
    P = build_legs("P_legs_xuelian")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * LEG_X
        P.ellipsoid((x, KNEE_Y + 0.012, 0.050), (0.036, 0.040, 0.018), "fix_ff4f88", W(**{"Thigh" + s: 0.5, "Shin" + s: 0.5}), seg=8, rings=5)
        for k in range(3):
            P.ellipsoid((x + sx * 0.044, 0.22 + 0.085 * k, 0.016), (0.012, 0.024, 0.007), "fix_ff4f88", W(**{"Shin" + s: 1}), seg=8, rings=4)
    return P


def build_legs_smith():
    P = build_legs("P_legs_smith")
    greaves(P, "fix_5a626e", "fix_cfd6de")
    return P


# ================================================================ 四、鞋履 feet（全员精致流线云头剑靴/重甲战靴，告别方盒脚！）
def toe_curl(P, mat, up=0.05):
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * (LEG_X + 0.004)
        pts = [
            (x, 0.034, 0.132, 0.024, 0.018, W(**{"Toe" + s: 1})),
            (x, 0.044 + up * 0.4, 0.162, 0.015, 0.012, W(**{"Toe" + s: 1})),
            (x, 0.054 + up, 0.174, 0.005, 0.005, W(**{"Toe" + s: 1})),
        ]
        _loft_tube(P, pts, mat, n=8, cap0=True, cap1=True)


def boot_cuff(P, mat, y=0.215, r=0.050):
    for s, sx in (("L", -1), ("R", 1)):
        P.torus((sx * (LEG_X + 0.004), y, -0.010), r, 0.009, mat, W(**{"Shin" + s: 1}), seg=12, sseg=4)


def build_feet_dasheng():
    P = build_feet("P_feet_dasheng")
    toe_curl(P, "gold", 0.055)
    boot_cuff(P, "gold")
    return P


def build_feet_duanyue():
    """踏煞重靴：流线黑鳞铁甲鞋面 + 赤红锐利靴尖 + 重甲护踝（彻底告别大铁方盒！）。"""
    P = build_feet("P_feet_duanyue")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * (LEG_X + 0.004)
        Fo, To = "Foot" + s, "Toe" + s
        P.loft([
            (x, 0.052, 0.008, 0.048, 0.042, W(**{Fo: 1})),
            (x, 0.046, 0.088, 0.046, 0.036, W(**{Fo: 0.5, To: 0.5})),
            (x, 0.042, 0.156, 0.030, 0.022, W(**{To: 1})),
        ], "tex_duanyue_armor", n=10, axis="z", cap0=True, cap1=True)
    toe_curl(P, "fix_b83c28", 0.04)
    boot_cuff(P, "fix_b83c28", 0.224, 0.054)
    return P


def build_feet_qingming():
    P = build_feet("P_feet_qingming")
    for s, sx in (("L", -1), ("R", 1)):
        for k in range(3):
            P.torus((sx * (LEG_X + 0.004), 0.095 + 0.042 * k, -0.010), 0.048, 0.0055, "fix_4df5d0" if k == 2 else "fix_e8e2d0",
                    W(**{"Shin" + s: 1}), seg=12, sseg=4)
    return P


def build_feet_wuya():
    P = build_feet("P_feet_wuya")
    toe_curl(P, "fix_ffda80", 0.04)
    boot_cuff(P, "fix_ffda80", 0.210, 0.050)
    return P


def build_feet_longhun():
    P = build_feet("P_feet_longhun")
    boot_cuff(P, "fix_ccadff")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * (LEG_X + 0.004)
        wing = [
            (x + sx * 0.042, 0.115, -0.015, 0.012, 0.005, W(**{"Shin" + s: 1})),
            (x + sx * 0.062, 0.150, -0.048, 0.009, 0.004, W(**{"Shin" + s: 1})),
            (x + sx * 0.075, 0.195, -0.078, 0.003, 0.003, W(**{"Shin" + s: 1})),
        ]
        _loft_tube(P, wing, "fix_ccadff", n=6, cap0=True, cap1=True)
    return P


def build_feet_zhenhai():
    """裂地玄铁靴：流线玄武六角重甲靴面 + 碧青重踝箍（告别大方盒靴！）。"""
    P = build_feet("P_feet_zhenhai")
    for s, sx in (("L", -1), ("R", 1)):
        x = sx * (LEG_X + 0.004)
        Fo, To = "Foot" + s, "Toe" + s
        P.loft([
            (x, 0.054, 0.004, 0.050, 0.044, W(**{Fo: 1})),
            (x, 0.048, 0.088, 0.048, 0.038, W(**{Fo: 0.5, To: 0.5})),
            (x, 0.044, 0.156, 0.034, 0.025, W(**{To: 1})),
        ], "tex_zhenhai_armor", n=10, axis="z", cap0=True, cap1=True)
    boot_cuff(P, "fix_61e7e0", 0.220, 0.056)
    return P


def build_feet_xuelian():
    P = build_feet("P_feet_xuelian")
    toe_curl(P, "fix_ff4f88", 0.035)
    boot_cuff(P, "fix_ff4f88")
    return P


def build_feet_qingyun():
    P = build_feet("P_feet_qingyun")
    boot_cuff(P, "fix_2f6f7a", 0.185, 0.049)
    toe_curl(P, "gold", 0.03)
    return P


def build_feet_penglai():
    P = build_feet("P_feet_penglai")
    toe_curl(P, "fix_8ef0ff", 0.045)
    boot_cuff(P, "fix_8ef0ff", 0.195, 0.050)
    return P


ARMOR_PARTS = [
    build_head_dasheng, build_head_duanyue, build_head_bihai, build_head_wuya, build_head_longhun, build_head_xuelian, build_head_drunk, build_head_ghost,
    build_a_dasheng, build_a_duanyue, build_a_qingming, build_a_bihai, build_a_wuya, build_a_longhun, build_a_zhenhai, build_a_xuelian, build_a_tianji,
    build_legs_dasheng, build_legs_duanyue, build_legs_qingming, build_legs_bihai, build_legs_wuya, build_legs_longhun, build_legs_zhenhai, build_legs_xuelian, build_legs_smith,
    build_feet_dasheng, build_feet_duanyue, build_feet_qingming, build_feet_wuya, build_feet_longhun, build_feet_zhenhai, build_feet_xuelian, build_feet_qingyun, build_feet_penglai,
]
