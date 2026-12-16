# -*- coding: utf-8 -*-
"""
《九天仙途》v2.1 · 开源专业 VRM 动漫底模重塑与火影赛璐璐 UV 贴图工具库
供 build-rig3d-blender.py 调用：
  1. 从系统临时目录（tools/fetch-open-assets.mjs 下载）导入专业人类雕刻师的 VRM/GLB 底模；
  2. 将 T-Pose 双臂自然垂放并微拢五指对齐本项目 Rest Pose，125 骨平滑权重 1:1 无损折叠到 30 根标准母骨架；
  3. 保留人类雕刻的瓜子动漫脸型、立体眼眶与双耳，剔除无 Alpha 裁切会变黑块的矩形贴片，
     改沿真实眼眶/眉骨/唇线三维曲面贴合精雕零废边动漫五官，并施加球面法线传递（Data Transfer）根治脸部脏影；
  4. 提取并轻量减面 HairSample_Male / AvatarSample_B / HairSample_Female / AvatarSample_A 专业分层发束，
     自动剔除现代猫耳与发卡孤岛，全程赋予火影手绘发丝天使环 UV 贴图；
  5. 为全部材质自动挂接压缩内嵌的手绘赛璐璐 UV 贴图，同时 100% 保持现有 30 骨、8 动画与 P_* 部件名契约。
"""
import bpy
import bmesh
import math
import os
import tempfile
from mathutils import Vector, Matrix, Euler

OPEN_ASSETS_DIR = os.environ.get(
    "JT_OPEN_ASSETS_DIR",
    os.path.join(tempfile.gettempdir(), "jiutian-open-assets"),
)
TEX_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "textures")


def _asset_path(filename):
    fp = os.path.join(OPEN_ASSETS_DIR, filename)
    if not os.path.exists(fp):
        raise FileNotFoundError(
            f"缺少开源专业底模 {fp}，请先运行: node jiutian-3d/tools/fetch-open-assets.mjs --all"
        )
    return fp


def load_tex_image(filename):
    """加载 assets/textures/ 下的手绘 UV 贴图并打包入内存，避免重复载入。"""
    fp = os.path.join(TEX_DIR, filename)
    if not os.path.exists(fp):
        return None
    for img in bpy.data.images:
        if os.path.abspath(bpy.path.abspath(img.filepath)) == os.path.abspath(fp):
            return img
    img = bpy.data.images.load(fp, check_existing=True)
    try:
        img.pack()
    except Exception:
        pass
    return img


def attach_texture_to_material(mat, tex_filename, tint_rgba=None):
    """给 Blender 材质节点树的 Principled BSDF Base Color 挂接手绘 UV 贴图（glTF 导出时自动内嵌）。"""
    img = load_tex_image(tex_filename)
    if img is None:
        return
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex_node = next((n for n in nt.nodes if n.type == "TEX_IMAGE"), None)
    if tex_node is None:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    bsdf.inputs["Roughness"].default_value = 0.85
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15
    # 清除原有 Base Color 连接
    for lk in list(nt.links):
        if lk.to_socket == bsdf.inputs["Base Color"]:
            nt.links.remove(lk)
    if tint_rgba is not None:
        # glTF 2.0 导出器会把 Mix(MULTIPLY, Color, Image) 正确导出为 baseColorFactor + baseColorTexture
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = tint_rgba
        nt.links.new(tex_node.outputs["Color"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])


# ================================================================ VRM 125 骨 → 本项目 30 骨映射
# 注意：VRM 导入 Blender 时正面朝 +Y；绕 Z 轴转 180° 面向 -Y（Three.js +Z）后：
# 原 VRM 的 _L_（旋转前 -X）落到 +X，对应本项目 *R（+X）；原 _R_（旋转前 +X）落到 -X，对应本项目 *L（-X）！
def map_vrm_bone(vrm_name):
    n = vrm_name
    if n in ("J_Bip_C_Hips", "Root", "Hips"):
        return "Hips"
    if n == "J_Bip_C_Spine":
        return "Spine"
    if n in ("J_Bip_C_Chest", "J_Bip_C_UpperChest") or "Bust" in n:
        return "Chest"
    if n == "J_Bip_C_Neck":
        return "Neck"
    if n == "J_Bip_C_Head" or "FaceEye" in n:
        return "Head"
    if "Hair" in n:
        return "HairRoot"
    # 左右四肢：绕 Z 转 180° 后 L↔R 互换以严格对齐本项目 L=-X, R=+X
    side = None
    if "_L_" in n:
        side = "R"
    elif "_R_" in n:
        side = "L"
    if side:
        if "Shoulder" in n:
            return "Shoulder" + side
        if "UpperArm" in n:
            return "UpperArm" + side
        if "LowerArm" in n:
            return "Forearm" + side
        if any(k in n for k in ("Hand", "Thumb", "Index", "Middle", "Ring", "Little")):
            return "Hand" + side
        if "UpperLeg" in n or "Skirt" in n:
            return "Thigh" + side
        if "LowerLeg" in n:
            return "Shin" + side
        if "Foot" in n:
            return "Foot" + side
        if "Toe" in n:
            return "Toe" + side
    return "Chest"


def _pose_vrm_arms_down(arm_obj):
    """在 VRM 原骨架上将水平 T-Pose 双臂自然下垂至接近本项目 Rest Pose，并微拢五指便于握持兵刃。"""
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones

    def rot_bone_world(bname, axis_world, angle_rad):
        p = pb.get(bname)
        if not p:
            return
        p.rotation_mode = "QUATERNION"
        # 将世界轴转换到骨骼局部空间旋转
        R_world = Matrix.Rotation(angle_rad, 3, axis_world)
        M_bone = (arm_obj.matrix_world.to_3x3() @ p.bone.matrix_local.to_3x3())
        R_local = M_bone.inverted() @ R_world @ M_bone
        p.rotation_quaternion = (R_local.to_quaternion() @ p.rotation_quaternion).normalized()

    # 右手定则核验：VRM 左臂沿 -X 展开，绕 +Y 转 -ang 得 (-cos, 0, -sin) 即垂直向下(-Z)自然垂臂！
    # 右臂沿 +X 展开，绕 +Y 转 +ang 得 (+cos, 0, -sin) 即垂直向下(-Z)自然垂臂！
    rot_bone_world("J_Bip_L_Shoulder", Vector((0, 1, 0)), -0.06)
    rot_bone_world("J_Bip_R_Shoulder", Vector((0, 1, 0)), +0.06)
    rot_bone_world("J_Bip_L_UpperArm", Vector((0, 1, 0)), -1.36)
    rot_bone_world("J_Bip_R_UpperArm", Vector((0, 1, 0)), +1.36)
    # 肘部微前屈（面向 +Y，向前弯肘绕 +X 转 -ang 使下臂向 +Y 微倾）
    rot_bone_world("J_Bip_L_LowerArm", Vector((1, 0, 0)), -0.08)
    rot_bone_world("J_Bip_R_LowerArm", Vector((1, 0, 0)), -0.08)
    # 五指自然向内微握（垂臂后掌心朝向躯干内侧，向内收拢成侠客自然握拳/握剑手势，告别外翘手指！）
    for s, sgn in (("L", -1), ("R", 1)):
        for finger in ("Index", "Middle", "Ring", "Little"):
            for seg, ang in (("1", 0.42), ("2", 0.58), ("3", 0.36)):
                rot_bone_world(f"J_Bip_{s}_{finger}{seg}", Vector((0, 1, 0)), sgn * ang)
        rot_bone_world(f"J_Bip_{s}_Thumb1", Vector((0, 0, 1)), -sgn * 0.25)
        rot_bone_world(f"J_Bip_{s}_Thumb2", Vector((1, 0, 0)), 0.28)
        rot_bone_world(f"J_Bip_{s}_Thumb3", Vector((1, 0, 0)), 0.22)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()


def _apply_armature_and_bake(mesh_obj):
    """应用 Armature 修改器固化当前自然垂臂姿态，清除形变键（Shape Keys）以便编辑。"""
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    # 先移除形态键（如有）以免 apply_modifier 报错
    if mesh_obj.data.shape_keys:
        mesh_obj.shape_key_clear()
    for m in list(mesh_obj.modifiers):
        if m.type == "ARMATURE":
            bpy.ops.object.modifier_apply(modifier=m.name)
    # 将世界变换烘焙到顶点
    mw = mesh_obj.matrix_world.copy()
    mesh_obj.parent = None
    mesh_obj.matrix_world = Matrix.Identity(4)
    mesh_obj.data.transform(mw)
    mesh_obj.data.update()


def _collapse_vertex_groups(mesh_obj, bone_names, force_bone=None):
    """将 VRM 125 个顶点组无损合并折叠到本项目 30 根标准母骨架骨名。"""
    me = mesh_obj.data
    n_verts = len(me.vertices)
    acc = [{} for _ in range(n_verts)]
    if force_bone:
        for i in range(n_verts):
            acc[i][force_bone] = 1.0
    else:
        idx_to_target = {}
        for vg in mesh_obj.vertex_groups:
            idx_to_target[vg.index] = map_vrm_bone(vg.name)
        for vi, v in enumerate(me.vertices):
            d = acc[vi]
            for g in v.groups:
                tgt = idx_to_target.get(g.group)
                if tgt and g.weight > 1e-5:
                    d[tgt] = d.get(tgt, 0.0) + g.weight
            if not d:
                d["Head" if v.co.z > 1.36 else "Chest"] = 1.0
    mesh_obj.vertex_groups.clear()
    vgs = {bn: mesh_obj.vertex_groups.new(name=bn) for bn in bone_names}
    for vi, d in enumerate(acc):
        # WebGL 蒙皮最多 4 根骨骼影响，保留权重最大的前 4 根并归一化
        top = sorted(d.items(), key=lambda kv: kv[1], reverse=True)[:4]
        tot = sum(w for _, w in top)
        if tot <= 1e-6:
            vgs["Chest"].add([vi], 1.0, "REPLACE")
            continue
        for bn, w in top:
            if bn in vgs:
                vgs[bn].add([vi], w / tot, "REPLACE")


def _fit_mesh_to_master_rig(mesh_obj, src_head_z, src_hips_z, src_sh_x, src_hand_pos, src_ankle_z):
    """将面向 +Y 的 VRM 网格旋转 180° 面向 -Y（Three.js +Z），并精准缩放对齐到本项目母骨架。"""
    me = mesh_obj.data
    # 1) 绕 Z 转 180°：(x, y, z) -> (-x, -y, z)
    # 2) 按身高比例均匀缩放，使 Head 枢轴精确对齐到 1.375m（本项目 HEAD_Y=1.375）
    #    同时脚底贴 0.0，确保肩/头/臀/腿视觉比例修长俊朗（标准 6~6.5 头身火影少年比例！）
    target_head_z = 1.385
    scale_z = target_head_z / max(0.5, src_head_z)
    scale_xy = scale_z * 1.01
    # 手臂垂放后手腕位置到本项目 HandR=(+0.179, -0.024, 0.752) 的微调偏移量
    for v in me.vertices:
        x = -v.co.x * scale_xy
        y = -v.co.y * scale_xy
        z = v.co.z * scale_z
        # 手臂区（|x| > 0.115 且 z < 1.32）柔和贴合到本项目 HandR=(±0.179, y3=0.752, z3=+0.024 -> bl y=-0.024)
        # 确保微握五指双手自然完整地露出在袖口(z≈0.82)之下！
        if abs(x) > 0.110 and 0.50 < z < 1.32:
            t_arm = min(1.0, (abs(x) - 0.110) / 0.065)
            sgn = 1.0 if x >= 0 else -1.0
            hand_x_cur = abs(src_hand_pos.x) * scale_xy
            hand_z_cur = src_hand_pos.z * scale_z
            hand_y_cur = -src_hand_pos.y * scale_xy
            t_low = max(0.0, min(1.0, (1.28 - z) / 0.50))
            x += sgn * (0.178 - hand_x_cur) * t_arm * (0.45 + 0.55 * t_low)
            z += (0.768 - hand_z_cur) * t_arm * t_low
            y += (-0.016 - hand_y_cur) * t_arm * t_low
        v.co = Vector((x, y, z))
    me.update()


def apply_spherical_face_normals(mesh_obj, face_mat_idx=None, center_bl=None):
    """对动漫脸部网格施加球面平滑法线（Data Transfer CUSTOM_NORMAL），彻底根治鼻梁脸颊黑三角脏影。"""
    me = mesh_obj.data
    verts_face = []
    if face_mat_idx is not None:
        for p in me.polygons:
            if p.material_index == face_mat_idx:
                for vi in p.vertices:
                    verts_face.append(me.vertices[vi].co)
    if not verts_face:
        verts_face = [v.co for v in me.vertices]
    cx = sum(v.x for v in verts_face) / len(verts_face)
    cy = sum(v.y for v in verts_face) / len(verts_face)
    cz = sum(v.z for v in verts_face) / len(verts_face)
    # 球心位于人脸中心略偏后（+Y 侧为后脑，-Y 侧为正脸），让整张脸朝前平滑过渡
    if center_bl is None:
        center_bl = Vector((cx, cy + 0.035, cz + 0.005))

    # 构造仅包含脸皮顶点的临时顶点组
    vg_name = "_face_norm_mask"
    vg = mesh_obj.vertex_groups.new(name=vg_name)
    if face_mat_idx is not None:
        f_vis = set()
        for p in me.polygons:
            if p.material_index == face_mat_idx:
                for vi in p.vertices:
                    # 仅对前脸（排除耳朵后面）做球面平滑，保留耳朵轮廓立体感
                    co = me.vertices[vi].co
                    if co.y < center_bl.y + 0.02 and abs(co.x) < 0.095:
                        f_vis.add(vi)
        if f_vis:
            vg.add(list(f_vis), 1.0, "REPLACE")
    else:
        vg.add(list(range(len(me.vertices))), 1.0, "REPLACE")

    # 创建光滑参考球
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.16, location=center_bl)
    sphere = bpy.context.active_object
    for p in sphere.data.polygons:
        p.use_smooth = True

    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    for p in me.polygons:
        p.use_smooth = True
    mod = mesh_obj.modifiers.new("FaceSphericalNormals", "DATA_TRANSFER")
    mod.object = sphere
    mod.vertex_group = vg_name
    mod.use_loop_data = True
    mod.data_types_loops = {"CUSTOM_NORMAL"}
    mod.loop_mapping = "POLYINTERP_NEAREST"
    mod.mix_factor = 0.88  # 保留 12% 原鼻梁微立体感 + 88% 球面干净动漫二分光影
    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except Exception as ex:
        print("[vrm_retarget] 球面法线应用降级:", ex)
        mesh_obj.modifiers.remove(mod)
    vg_cur = mesh_obj.vertex_groups.get(vg_name)
    if vg_cur is not None:
        mesh_obj.vertex_groups.remove(vg_cur)
    bpy.data.objects.remove(sphere, do_unlink=True)


def decimate_preserve_uv(mesh_obj, ratio):
    """带 UV 边界保护的轻量减面，把高模 VRM 压至黄金手游面数同时保留全部锐利发尖与脸型轮廓。"""
    if ratio >= 0.98:
        return
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    mod = mesh_obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    mod.delimit = {"UV", "MATERIAL"}
    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
    except Exception:
        mesh_obj.modifiers.remove(mod)


def _add_curved_ribbon_on_face(bm, pts_bl, widths, mat_idx, uvs_x=None, normal_out=Vector((0, -1, 0))):
    """沿一系列贴合人脸曲面的 3D 空间中心点，生成弯曲变宽的零废边矢量薄带（用于剑眉、上眼线、睫毛翼、嘴唇）。"""
    n = len(pts_bl)
    if n < 2:
        return []
    rings = []
    for i in range(n):
        p = pts_bl[i]
        t_vec = (pts_bl[min(n - 1, i + 1)] - pts_bl[max(0, i - 1)]).normalized()
        up_vec = normal_out.cross(t_vec)
        if up_vec.length < 1e-5:
            up_vec = Vector((0, 0, 1))
        else:
            up_vec.normalize()
        # 始终确保 up_vec 朝 +Z 方向（向上）
        if up_vec.z < 0:
            up_vec = -up_vec
        hw = widths[i] * 0.5
        v_top = bm.verts.new(p + up_vec * hw)
        v_bot = bm.verts.new(p - up_vec * hw)
        rings.append((v_top, v_bot))
    faces = []
    uv_layer = bm.loops.layers.uv.verify()
    for i in range(n - 1):
        vt0, vb0 = rings[i]
        vt1, vb1 = rings[i + 1]
        try:
            f = bm.faces.new((vb0, vb1, vt1, vt0))
            f.normal_update()
            # 强制正面朝向人脸正前方（Blender -Y），根治左右眼对称时其中一侧被背面剔除消失！
            if f.normal.y > 0:
                f.normal_flip()
            f.material_index = mat_idx
            f.smooth = True
            u0 = (i / (n - 1)) if uvs_x is None else uvs_x[i]
            u1 = ((i + 1) / (n - 1)) if uvs_x is None else uvs_x[i + 1]
            for lp, uv in zip(f.loops, ((u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0))):
                lp[uv_layer].uv = uv
            faces.append(f)
        except ValueError:
            pass
    return faces


def _add_curved_disc_on_eye(bm, center_bl, rx, rz, curve_depth, mat_idx, seg=18, z_offset=0.0):
    """在眼球曲面生成弧形圆盘（用于虹膜、瞳孔核心、双星高光），自带 0..1 居中圆盘 UV（强制法线朝人脸正前 -Y）。"""
    uv_layer = bm.loops.layers.uv.verify()
    vc = bm.verts.new(Vector((center_bl.x, center_bl.y - curve_depth + z_offset, center_bl.z)))
    ring = []
    for i in range(seg):
        a = i / seg * math.tau
        dx = math.cos(a) * rx
        dz = math.sin(a) * rz
        dy = (dx * dx / max(1e-6, rx * rx) + dz * dz / max(1e-6, rz * rz)) * curve_depth * 0.65
        ring.append(bm.verts.new(Vector((center_bl.x + dx, center_bl.y - curve_depth + dy + z_offset, center_bl.z + dz))))
    faces = []
    for i in range(seg):
        v1 = ring[i]
        v2 = ring[(i + 1) % seg]
        try:
            f = bm.faces.new((vc, v1, v2))
            f.normal_update()
            if f.normal.y > 0:
                f.normal_flip()
            f.material_index = mat_idx
            f.smooth = True
            a1 = i / seg * math.tau
            a2 = ((i + 1) % seg) / seg * math.tau
            uvs = (
                (0.5, 0.5),
                (0.5 + math.cos(a1) * 0.44, 0.5 + math.sin(a1) * 0.44),
                (0.5 + math.cos(a2) * 0.44, 0.5 + math.sin(a2) * 0.44),
            )
            for lp, uv in zip(f.loops, uvs):
                lp[uv_layer].uv = uv
            faces.append(f)
        except ValueError:
            pass
    return faces


def _sample_face_y(face_verts, x_target, z_target):
    """在人脸皮肤前表面顶点中查询 (x_target, z_target) 附近最靠前（Blender 最小 Y）的贴面 Y 坐标。"""
    best_y = None
    best_d = 1e9
    # 加权 K 近邻平滑插值，避免单顶点抖动
    cand = []
    for co in face_verts:
        if co.y > 0.01:  # 只查前半脸（面向 -Y）
            continue
        dx = co.x - x_target
        dz = co.z - z_target
        d2 = dx * dx + dz * dz
        if d2 < 0.00055:
            cand.append((d2, co.y))
        if d2 < best_d:
            best_d = d2
            best_y = co.y
    if cand:
        cand.sort(key=lambda t: t[0])
        top = cand[:6]
        ws = [1.0 / (d2 + 1e-6) for d2, _ in top]
        return sum(w * y for w, (_, y) in zip(ws, top)) / sum(ws)
    return best_y if best_y is not None else -0.09


def build_vrm_body_and_face(arm_obj, bone_names, materials, mat_indices, vrm_file="HairSample_Male.glb"):
    """
    从开源 VRM 专业底模构建 P_body_base：
    - 人类雕刻师的瓜子动漫脸型、立体鼻梁与双耳 + 球面法线防脏影；
    - 保留专业雕刻眼白曲面，并沿真实眼眶/眉骨/唇线三维曲面精雕零废边火影动漫五官（剑眉、凤眼眼线、双层含光星瞳、薄唇）；
    - 保留专业雕刻脖颈、锁骨、微握拳真实五指双手与脚踝（裁去被衣袍覆盖的躯干与腿部皮肤以极致减面防穿模）。
    """
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=_asset_path(vrm_file))
    added = [o for o in bpy.data.objects if o not in before]
    vrm_arm = next((o for o in added if o.type == "ARMATURE"), None)
    vrm_body = next((o for o in added if o.type == "MESH" and "Body" in o.name), None)
    vrm_face = next((o for o in added if o.type == "MESH" and "Face" in o.name), None)
    if not (vrm_arm and vrm_body and vrm_face):
        raise RuntimeError(f"VRM {vrm_file} 缺少 Armature/Body/Face 节点")

    # 记录 T-Pose 关键基准坐标
    src_head_z = (vrm_arm.matrix_world @ vrm_arm.data.bones["J_Bip_C_Head"].head_local).z
    src_hips_z = (vrm_arm.matrix_world @ vrm_arm.data.bones["J_Bip_C_Hips"].head_local).z
    src_sh_x = abs((vrm_arm.matrix_world @ vrm_arm.data.bones["J_Bip_L_UpperArm"].head_local).x)
    src_ankle_z = (vrm_arm.matrix_world @ vrm_arm.data.bones["J_Bip_L_Foot"].head_local).z

    # 1) 垂臂并微握五指
    _pose_vrm_arms_down(vrm_arm)
    # 采样垂臂后手掌世界位置（在 VRM 坐标系下）
    pb_hand = vrm_arm.pose.bones["J_Bip_L_Hand"]
    src_hand_pos = (vrm_arm.matrix_world @ pb_hand.head).copy()

    # 2) 应用 Armature 固化 Body 与 Face
    _apply_armature_and_bake(vrm_body)
    _apply_armature_and_bake(vrm_face)
    _fit_mesh_to_master_rig(vrm_body, src_head_z, src_hips_z, src_sh_x, src_hand_pos, src_ankle_z)
    _fit_mesh_to_master_rig(vrm_face, src_head_z, src_hips_z, src_sh_x, src_hand_pos, src_ankle_z)

    # 删除不需要的 VRM 导入残留对象（Hair/Armature/Icosphere）
    for o in added:
        if o not in (vrm_body, vrm_face) and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    # 3) 处理 Body：仅保留皮肤槽（Body_00_SKIN），且裁去完全被衣服包裹的躯干中段与长裤段，
    #    保留完整脖颈+锁骨（z >= 1.245）、前臂末端与真实五指双拳（|x| > 0.135 且 z < 0.87）以极致轻量零穿模！
    bm_b = bmesh.new()
    bm_b.from_mesh(vrm_body.data)
    skin_slot_ids = {i for i, m in enumerate(vrm_body.data.materials) if m and "SKIN" in m.name.upper()}
    kill_b = []
    for f in bm_b.faces:
        if f.material_index not in skin_slot_ids:
            kill_b.append(f)
            continue
        c = f.calc_center_median()
        keep_neck = (c.z >= 1.250 and abs(c.x) < 0.12)
        keep_hand = (abs(c.x) > 0.115 and 0.62 <= c.z <= 0.875)
        if not (keep_neck or keep_hand):
            kill_b.append(f)
    bmesh.ops.delete(bm_b, geom=kill_b, context="FACES")
    for f in bm_b.faces:
        f.material_index = 0
        f.smooth = True
    bm_b.to_mesh(vrm_body.data)
    bm_b.free()
    vrm_body.data.materials.clear()
    vrm_body.data.materials.append(materials["skin"])
    decimate_preserve_uv(vrm_body, 0.45)  # 精致五指手掌 + 脖颈，保持顺滑轮廓且极轻量
    _collapse_vertex_groups(vrm_body, bone_names)

    # 4) 处理 Face：保留专业雕刻脸皮（Face_00_SKIN）+ 眼白弧面（EyeWhite）+ 唇内口腔（FaceMouth），
    #    彻底剔除无 Alpha 裁切会出矩形废边的 Alpha 贴片（Brow / Eyeline / Eyelash / EyeHighlight / EyeIris / EyeExtra）
    me_f = vrm_face.data
    slot_map = {}
    keep_slots = set()
    eye_white_verts = []
    iris_ref_verts = []
    mouth_verts = []
    face_skin_verts = []
    for i, m in enumerate(me_f.materials):
        mn = (m.name if m else "").upper()
        if "FACE_00_SKIN" in mn or mn.endswith("_SKIN"):
            slot_map[i] = "skin"
            keep_slots.add(i)
        elif "EYEWHITE" in mn:
            slot_map[i] = "white"
            keep_slots.add(i)
        elif "EYEIRIS" in mn:
            # 仅记录专业雕刻师精准定位的虹膜三维坐标，网格本身稍后用零废边弯曲圆盘重建
            for p in me_f.polygons:
                if p.material_index == i:
                    for vi in p.vertices:
                        iris_ref_verts.append(me_f.vertices[vi].co.copy())
        elif "FACEMOUTH" in mn:
            for p in me_f.polygons:
                if p.material_index == i:
                    for vi in p.vertices:
                        mouth_verts.append(me_f.vertices[vi].co.copy())

    for p in me_f.polygons:
        role = slot_map.get(p.material_index)
        if role == "skin":
            for vi in p.vertices:
                face_skin_verts.append(me_f.vertices[vi].co.copy())
        elif role == "white":
            for vi in p.vertices:
                eye_white_verts.append(me_f.vertices[vi].co.copy())

    bm_f = bmesh.new()
    bm_f.from_mesh(me_f)
    kill_f = [f for f in bm_f.faces if f.material_index not in keep_slots]
    bmesh.ops.delete(bm_f, geom=kill_f, context="FACES")

    # 重新统一材质槽顺序：[face (暖肤色+火影腮红UV，命中 style=1 防脏影), white, iris (全彩火影星目UV，命中 faceDetail),
    #                      lash (纯墨黑眼线/瞳核，命中 faceDetail 绝不套膨胀黑壳!), hair (剑眉随发色，命中 eye 组), mouth, blush]
    f_mat_roles = ["face", "white", "iris", "lash", "hair", "mouth", "blush"]
    f_mi = {r: idx for idx, r in enumerate(f_mat_roles)}
    for f in bm_f.faces:
        role = slot_map.get(f.material_index, "skin")
        if role == "skin":
            role = "face"
        f.material_index = f_mi[role]
        f.smooth = True

    # ---- 基于专业雕刻师的真实眼眶/虹膜/唇线三维坐标，精雕零废边《火影忍者》俊朗动漫五官！----
    # 从 iris_ref_verts / eye_white_verts 自动读出精准双眼中心与尺寸
    pos_iris = [v for v in iris_ref_verts if v.x > 0.005]
    pos_ew = [v for v in eye_white_verts if v.x > 0.005]
    if pos_iris and pos_ew:
        eye_cx = (min(v.x for v in pos_iris) + max(v.x for v in pos_iris)) * 0.5
        eye_cz = (min(v.z for v in pos_iris) + max(v.z for v in pos_iris)) * 0.5
        eye_cy = min(v.y for v in pos_ew)  # 眼白最靠前表面（Blender -Y 为前）
        ew_xmin = min(v.x for v in pos_ew)
        ew_xmax = max(v.x for v in pos_ew)
        ew_zmin = min(v.z for v in pos_ew)
        ew_zmax = max(v.z for v in pos_ew)
        iris_r = min((max(v.x for v in pos_iris) - min(v.x for v in pos_iris)) * 0.44,
                     (max(v.z for v in pos_iris) - min(v.z for v in pos_iris)) * 0.45)
    else:
        eye_cx, eye_cy, eye_cz = 0.038, -0.088, 1.440
        ew_xmin, ew_xmax = 0.018, 0.060
        ew_zmin, ew_zmax = 1.425, 1.452
        iris_r = 0.013

    for sx in (-1.0, 1.0):
        # A) 双层火影风俊朗星目（iris 全彩手绘星目 UV + lash 深邃瞳核 + 双星高光，全部命中 faceDetail 绝不糊描边黑壳！）
        ir_x = iris_r * 1.16
        ir_z = iris_r * 1.24
        ic = Vector((sx * eye_cx, eye_cy - 0.0018, eye_cz + 0.0005))
        _add_curved_disc_on_eye(bm_f, ic, ir_x, ir_z, 0.0020, f_mi["iris"], seg=20, z_offset=-0.0006)
        _add_curved_disc_on_eye(bm_f, Vector((sx * eye_cx, eye_cy - 0.0028, eye_cz + 0.0008)),
                                ir_x * 0.42, ir_z * 0.46, 0.0012, f_mi["lash"], seg=14, z_offset=-0.0006)
        _add_curved_disc_on_eye(bm_f, Vector((sx * eye_cx - 0.0052, eye_cy - 0.0036, eye_cz + ir_z * 0.42)),
                                ir_x * 0.28, ir_z * 0.28, 0.0005, f_mi["white"], seg=10, z_offset=-0.0006)
        _add_curved_disc_on_eye(bm_f, Vector((sx * eye_cx + 0.0048, eye_cy - 0.0035, eye_cz - ir_z * 0.34)),
                                ir_x * 0.15, ir_z * 0.15, 0.0004, f_mi["white"], seg=8, z_offset=-0.0006)

        # B) 锐利火影上眼线 + 外眼角凌厉上挑眼尾（lash 材质，命中 faceDetail 绝无粗黑壳污染！）
        ew_w = ew_xmax - ew_xmin
        ew_h = ew_zmax - ew_zmin
        el_pts = []
        el_ws = []
        for k in range(9):
            t = k / 8.0
            px = sx * (ew_xmin - 0.002 + (ew_w + 0.009) * t)
            arch = math.sin(min(1.0, t * 1.06) * math.pi)
            pz = ew_zmax - 0.0018 + 0.0046 * arch + (0.0044 * max(0.0, t - 0.72) / 0.28)
            py = min(eye_cy - 0.0045, _sample_face_y(face_skin_verts, px, pz) - 0.0038)
            el_pts.append(Vector((px, py, pz)))
            el_ws.append(0.0020 + 0.0046 * math.sin(t * math.pi) ** 0.72)
        _add_curved_ribbon_on_face(bm_f, el_pts, el_ws, f_mi["lash"])

        # 下眼线极细短勾（仅外眼角 35% 轻勾，眼神更清澈俊朗不显死板横杠）
        ll_pts = []
        ll_ws = []
        for k in range(5):
            t = k / 4.0
            px = sx * (ew_xmin + ew_w * (0.58 + 0.42 * t))
            pz = ew_zmin + 0.0004 + 0.0014 * (t * t)
            py = min(eye_cy - 0.0032, _sample_face_y(face_skin_verts, px, pz) - 0.0026)
            ll_pts.append(Vector((px, py, pz)))
            ll_ws.append(0.0006 + 0.0011 * math.sin(t * math.pi))
        _add_curved_ribbon_on_face(bm_f, ll_pts, ll_ws, f_mi["lash"])

        # C) 飒爽英气火影剑眉
        br_pts = []
        br_ws = []
        brow_z0 = ew_zmax + ew_h * 0.44
        for k in range(7):
            t = k / 6.0
            px = sx * (ew_xmin - 0.004 + (ew_w + 0.012) * t)
            pz = brow_z0 + 0.0072 * math.sin(t * math.pi * 0.80) + 0.0034 * t
            py = _sample_face_y(face_skin_verts, px, pz) - 0.0045
            br_pts.append(Vector((px, py, pz)))
            br_ws.append(0.0024 + 0.0040 * math.sin(t * math.pi) ** 0.65 * (1.0 - 0.25 * t))
        _add_curved_ribbon_on_face(bm_f, br_pts, br_ws, f_mi["hair"])

    # D) 精致英气少年薄唇（严格居中盖合 VRM 原唇缝，柔和自然绝不厚重涂口红感）
    if mouth_verts:
        mz = (min(v.z for v in mouth_verts) + max(v.z for v in mouth_verts)) * 0.5 - 0.0018
        mw = min(0.015, max(0.011, (max(v.x for v in mouth_verts) - min(v.x for v in mouth_verts)) * 0.44))
    else:
        mz, mw = eye_cz - 0.059, 0.013
    m_pts = []
    m_ws = []
    for k in range(7):
        u = k / 6.0 * 2.0 - 1.0
        px = u * mw
        pz = mz + 0.0016 * (u * u) - 0.0005 * (1.0 - abs(u))
        py = _sample_face_y(face_skin_verts, px, pz) - 0.0036
        m_pts.append(Vector((px, py, pz)))
        m_ws.append(0.0009 + 0.0022 * (1.0 - u * u))
    _add_curved_ribbon_on_face(bm_f, m_pts, m_ws, f_mi["mouth"])

    # 重要：必须先清空并登记材质槽，再 bm_f.to_mesh(me_f)，否则 Blender 5.3 的 materials.clear() 会把所有面的 material_index 归零！
    me_f.materials.clear()
    for r in f_mat_roles:
        me_f.materials.append(materials[r])
    bm_f.to_mesh(me_f)
    bm_f.free()
    me_f.update()

    # 5) 对脸皮施加球面法线传递（Data Transfer），根治鼻翼与颧骨黑三角脏影！
    apply_spherical_face_normals(vrm_face, face_mat_idx=f_mi["face"])
    _collapse_vertex_groups(vrm_face, bone_names, force_bone="Head")

    # 6) 将专业雕刻的 Face 与 Body(颈+五指双手) 合并为唯一的 P_body_base，并绑定至 MasterRig！
    bpy.ops.object.select_all(action="DESELECT")
    vrm_face.select_set(True)
    vrm_body.select_set(True)
    bpy.context.view_layer.objects.active = vrm_face
    bpy.ops.object.join()
    body_obj = bpy.context.active_object
    body_obj.name = "P_body_base"
    body_obj.data.name = "P_body_base"
    body_obj.parent = arm_obj
    mod = body_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    body_obj.data.calc_loop_triangles()
    print(f"[vrm_retarget] P_body_base 构建完成（专业动漫人脸+球面法线+五指双手）: tris={len(body_obj.data.loop_triangles)}")
    return body_obj, {
        "head_top_z": max(v.co.z for v in body_obj.data.vertices),
        "head_center_z": eye_cz + 0.008,
        "eye_cz": eye_cz,
        "scale_z": 1.385 / max(0.5, src_head_z),
    }


def _remove_small_or_high_ear_islands(bm, keep_mode="all"):
    """按连通岛过滤 VRM 发型中的多余小饰品/猫耳（例如 HairSample_Female 头顶左右对称猫耳）。"""
    bm.faces.ensure_lookup_table()
    seen = set()
    kill = []
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        isl, st = [], [f0]
        seen.add(f0.index)
        while st:
            f = st.pop()
            isl.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        st.append(g)
        cs = [f.calc_center_median() for f in isl]
        min_z = min(c.z for c in cs)
        max_z = max(c.z for c in cs)
        avg_x = sum(c.x for c in cs) / len(cs)
        avg_y = sum(c.y for c in cs) / len(cs)
        if keep_mode == "strip_catears":
            # 猫耳特征：位于头顶两侧最上方、体量小且底部悬浮在头顶线以上
            if min_z > 1.50 and abs(avg_x) > 0.03 and len(isl) < 600:
                kill.extend(isl)
        elif keep_mode == "strip_side_bows":
            # 清理长发底模两侧高出耳际向外横翘的小双马尾束，留下 100% 飘逸顺滑的古典仙女黑长直
            if min_z > 1.43 and abs(avg_x) > 0.085 and len(isl) < 900:
                kill.extend(isl)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context="FACES")


def build_vrm_hair_part(
    part_name,
    vrm_file,
    arm_obj,
    bone_names,
    materials,
    keep_slots=None,
    decimate_ratio=0.30,
    strip_mode="all",
    add_topknot=False,
    add_crown=None,
    add_ponytail=False,
    add_hairpins=False,
    add_back_strands=False,
    wild_spikes=False,
    low_bun=False,
    scale_adjust=1.0,
    z_offset=0.0,
):
    """
    直接从开源专业人类雕刻 VRM 提取分层动漫发束，自动对齐至 P_body_base 头部（1.385m 基准），
    可选叠加古风仙侠高束发髻/鎏金冠/白玉簪/飘逸马尾，并映射火影发丝天使环 UV 贴图。
    """
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=_asset_path(vrm_file))
    added = [o for o in bpy.data.objects if o not in before]
    vrm_arm = next((o for o in added if o.type == "ARMATURE"), None)
    vrm_hair = next((o for o in added if o.type == "MESH" and "Hair" in o.name), None)
    if not (vrm_arm and vrm_hair):
        raise RuntimeError(f"VRM {vrm_file} 缺少 Hair 网格")

    src_head_pos = (vrm_arm.matrix_world @ vrm_arm.data.bones["J_Bip_C_Head"].head_local).copy()
    _apply_armature_and_bake(vrm_hair)

    for o in added:
        if o is not vrm_hair and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    # 对齐到与 HairSample_Male 同一头枢轴 (0, 0, 1.385) 与统一头宽比例
    scale_z = (1.385 / max(0.5, src_head_pos.z)) * scale_adjust
    scale_xy = scale_z * 1.01
    # 旋转 180° 面向 -Y（Three.js +Z），并确保头骨锚点落到与 P_body_base 完全一致的 (0, -0.005, 1.385)
    me = vrm_hair.data
    hx_t, hy_t, hz_t = -src_head_pos.x * scale_xy, -src_head_pos.y * scale_xy, src_head_pos.z * scale_z
    dx = 0.0 - hx_t
    dy = -0.0055 - hy_t
    dz = 1.385 - hz_t + z_offset
    for v in me.vertices:
        v.co = Vector((-v.co.x * scale_xy + dx, -v.co.y * scale_xy + dy, v.co.z * scale_z + dz))
    # 微微将遮挡双眼的过低前额刘海尖端向上/向两侧自然微拨 1.4cm，让火影俊朗双瞳神采完全展现！
    for v in me.vertices:
        if v.co.y < -0.045 and 1.40 < v.co.z < 1.505 and abs(v.co.x) < 0.068:
            t_eye = 1.0 - abs(v.co.x) / 0.068
            v.co.z += 0.016 * t_eye
            v.co.y -= 0.004 * t_eye
    # 狂放不羁刺发模式（P_hair_wild）：外围发梢柔和向外张扬拉锋，尽显火影反派/山贼狂侠张力
    if wild_spikes:
        center = Vector((0.0, 0.010, 1.490))
        for v in me.vertices:
            rel = v.co - center
            r = rel.length
            if r > 0.096 and v.co.z > 1.38:
                t_out = min(1.0, (r - 0.096) / 0.065)
                # 绕头周按角向起伏形成 7 组锐利大发刺轮廓
                ang = math.atan2(rel.y, rel.x)
                spike = 0.5 + 0.5 * math.sin(ang * 5.0 + rel.z * 28.0)
                push = (0.018 + 0.036 * spike) * t_out
                v.co += rel.normalized() * push
                v.co.z += 0.014 * spike * t_out
    # 贴颅低髻模式（P_hair_lowbun）：压顺颅顶并收薄两侧垂发与前额齐刘海，绝不遮脸或穿出斗笠/铁盔/员外帽
    if low_bun:
        for v in me.vertices:
            if v.co.z > 1.560:
                v.co.z = 1.560 + (v.co.z - 1.560) * 0.20
            # 前额与脸颊侧刘海向上/向后轻拢，清晰露出五官（尤其白发老妇绝不像倒扣碗！）
            if v.co.y < -0.025 and v.co.z < 1.515:
                v.co.z += 0.022 * max(0.0, min(1.0, (1.515 - v.co.z) / 0.08))
                v.co.y += 0.014
            if v.co.z > 1.47 and (v.co.x * v.co.x + v.co.y * v.co.y) > 0.0082:
                r_xy = math.hypot(v.co.x, v.co.y)
                if r_xy > 0.092:
                    k = (0.092 + (r_xy - 0.092) * 0.30) / r_xy
                    v.co.x *= k
                    v.co.y *= k
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    if keep_slots is not None:
        kill = [f for f in bm.faces if f.material_index not in keep_slots]
        bmesh.ops.delete(bm, geom=kill, context="FACES")
    if low_bun:
        # 裁去肩下长发垂段，留精致贴颈短发基底配脑后温婉低发髻
        kill_low = [f for f in bm.faces if f.calc_center_median().z < 1.355]
        if kill_low:
            bmesh.ops.delete(bm, geom=kill_low, context="FACES")
    if strip_mode != "all":
        _remove_small_or_high_ear_islands(bm, strip_mode)

    # 所有头发主体统一进材质槽 0 ("hair")，保留原 VRM 完美的沿发缕纵向 UV（直接吃火影天使环发丝贴图！）
    for f in bm.faces:
        f.material_index = 0
        f.smooth = True

    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    me.materials.append(materials["hair"])
    decimate_preserve_uv(vrm_hair, decimate_ratio)

    # 添加古风仙侠高束发髻 / 鎏金冠 / 玉簪 / 飘逸长马尾（可选）
    extra_mats = ["hair", "gold", "white", "crown", "ribbon"]
    emi = {r: i for i, r in enumerate(extra_mats)}
    me.materials.clear()
    for r in extra_mats:
        me.materials.append(materials[r])

    bm2 = bmesh.new()
    bm2.from_mesh(me)
    uv_layer = bm2.loops.layers.uv.verify()

    def add_prim(res_verts, mat_role, cyl_uv=True):
        vset = set(res_verts)
        for f in bm2.faces:
            if all(v in vset for v in f.verts):
                f.material_index = emi[mat_role]
                f.smooth = True
                if cyl_uv:
                    for lp in f.loops:
                        co = lp.vert.co
                        lp[uv_layer].uv = ((math.atan2(co.y, co.x) / math.tau) % 1.0, (co.z - 1.0) * 1.6 % 1.0)

    # 固定按 VRM 颅顶解剖高度定位发髻（绝不受头顶呆毛尖影响而悬空！）
    head_top = 1.568
    # 顺手压顺高出颅顶太多的单根细呆毛，使其自然并入发髻底座
    if add_topknot or add_crown:
        for v in bm2.verts:
            if v.co.z > 1.595 and abs(v.co.x) < 0.055 and v.co.y < 0.03:
                v.co.z = 1.595 + (v.co.z - 1.595) * 0.25
    # 1) 古风侠客高束发髻 + 鎏金束环 + 白玉发簪（严丝合缝坐落发旋顶！）
    if add_topknot:
        bz = head_top - 0.006
        by = 0.026  # Blender +Y = 颅顶略偏后
        r1 = bmesh.ops.create_uvsphere(bm2, u_segments=14, v_segments=8, radius=1.0)["verts"]
        bmesh.ops.scale(bm2, vec=(0.044, 0.044, 0.040), verts=r1)
        bmesh.ops.translate(bm2, vec=(0, by, bz + 0.026), verts=r1)
        add_prim(r1, "hair")
        r2 = bmesh.ops.create_uvsphere(bm2, u_segments=12, v_segments=6, radius=1.0)["verts"]
        bmesh.ops.scale(bm2, vec=(0.027, 0.027, 0.022), verts=r2)
        bmesh.ops.translate(bm2, vec=(0, by + 0.003, bz + 0.062), verts=r2)
        add_prim(r2, "hair")
        c_ring = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=14, radius1=0.046, radius2=0.040, depth=0.026)["verts"]
        bmesh.ops.translate(bm2, vec=(0, by, bz + 0.010), verts=c_ring)
        add_prim(c_ring, "gold" if add_crown != "crown" else "crown")
        pin = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=8, radius1=0.0055, radius2=0.0045, depth=0.135)["verts"]
        bmesh.ops.rotate(bm2, matrix=Matrix.Rotation(math.pi * 0.5, 3, "Y"), verts=pin)
        bmesh.ops.translate(bm2, vec=(0, by, bz + 0.028), verts=pin)
        add_prim(pin, "white")
        for sx in (-1, 1):
            bead = bmesh.ops.create_uvsphere(bm2, u_segments=8, v_segments=5, radius=0.008)["verts"]
            bmesh.ops.translate(bm2, vec=(sx * 0.068, by, bz + 0.028), verts=bead)
            add_prim(bead, "gold")

    # 2) 仙侠长老/掌门束发玉冠（P_hair_crown）
    if add_crown == "tall":
        bz = head_top - 0.004
        by = 0.032
        cr = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=10, radius1=0.048, radius2=0.036, depth=0.062)["verts"]
        bmesh.ops.translate(bm2, vec=(0, by, bz + 0.032), verts=cr)
        add_prim(cr, "crown")
        top_b = bmesh.ops.create_cube(bm2, size=1.0)["verts"]
        bmesh.ops.scale(bm2, vec=(0.072, 0.052, 0.014), verts=top_b)
        bmesh.ops.translate(bm2, vec=(0, by, bz + 0.066), verts=top_b)
        add_prim(top_b, "crown")

    # 3) 圣女步摇发钗与仙冠（P_hair_saintess）
    if add_hairpins:
        bz = head_top - 0.018
        for sx in (-1, 1):
            p = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=8, radius1=0.005, radius2=0.003, depth=0.165)["verts"]
            bmesh.ops.rotate(bm2, matrix=Matrix.Rotation(math.pi * 0.5 - sx * 0.42, 3, "Y"), verts=p)
            bmesh.ops.translate(bm2, vec=(sx * 0.068, 0.040, bz), verts=p)
            add_prim(p, "gold")
            gem = bmesh.ops.create_uvsphere(bm2, u_segments=8, v_segments=6, radius=0.015)["verts"]
            bmesh.ops.translate(bm2, vec=(sx * 0.095, 0.035, bz - 0.025), verts=gem)
            add_prim(gem, "crown")
        tiara = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=12, radius1=0.050, radius2=0.026, depth=0.034)["verts"]
        bmesh.ops.translate(bm2, vec=(0, -0.055, bz - 0.01), verts=tiara)
        add_prim(tiara, "crown")

    # 4) 脑后分层锋利仙侠马尾（多束长短错落的动漫发尾，告别单根胡萝卜圆锥！）
    if add_ponytail or add_back_strands:
        strands = (
            [(0.0, 0.0, 0.036, 0.36, 0.24), (-0.026, 0.008, 0.024, 0.31, 0.28), (0.026, 0.008, 0.024, 0.31, 0.28),
             (-0.044, -0.004, 0.018, 0.25, 0.20), (0.044, -0.004, 0.018, 0.25, 0.20)]
            if add_ponytail
            else [(0.0, 0.0, 0.032, 0.28, 0.22), (-0.026, 0.006, 0.022, 0.24, 0.26), (0.026, 0.006, 0.022, 0.24, 0.26)]
        )
        y_root = 0.115
        z_root = 1.505 if add_ponytail else 1.480
        for dx_s, dy_s, rad, length, sway in strands:
            segs = 7
            ring_verts = []
            for k in range(segs):
                t = k / (segs - 1)
                r = rad * (1.0 - 0.88 * (t ** 1.15))
                if k == segs - 1:
                    r = 0.002
                cy = y_root + dy_s + sway * (t ** 1.25) * 0.26
                cz = z_root - length * t
                cx = dx_s * (1.0 + 0.55 * t)
                ring = []
                ns = 7
                for j in range(ns):
                    a = j / ns * math.tau
                    # 扁平剑叶截面（动漫飘逸发束感）
                    ring.append(bm2.verts.new(Vector((cx + math.cos(a) * r * 1.25, cy + math.sin(a) * r * 0.65, cz))))
                ring_verts.append(ring)
            for k in range(segs - 1):
                r0, r1 = ring_verts[k], ring_verts[k + 1]
                for j in range(len(r0)):
                    j2 = (j + 1) % len(r0)
                    f = bm2.faces.new((r0[j], r0[j2], r1[j2], r1[j]))
                    f.material_index = emi["hair"]
                    f.smooth = True
                    v0 = 1.0 - k / (segs - 1)
                    v1 = 1.0 - (k + 1) / (segs - 1)
                    for lp, uv in zip(f.loops, ((j / len(r0), v0), (j2 / len(r0), v0), (j2 / len(r0), v1), (j / len(r0), v1))):
                        lp[uv_layer].uv = uv
        if add_ponytail:
            tie = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=12, radius1=0.036, radius2=0.034, depth=0.022)["verts"]
            bmesh.ops.rotate(bm2, matrix=Matrix.Rotation(0.45, 3, "X"), verts=tie)
            bmesh.ops.translate(bm2, vec=(0, y_root - 0.005, z_root + 0.005), verts=tie)
            add_prim(tie, "ribbon")

    # 5) 温婉脑后低发髻 + 横簪（P_hair_lowbun：坐落枕骨后方 y=+0.105, z=1.425，绝不干涉头顶斗笠/铁盔/官帽）
    if low_bun:
        bun = bmesh.ops.create_uvsphere(bm2, u_segments=14, v_segments=8, radius=1.0)["verts"]
        bmesh.ops.scale(bm2, vec=(0.046, 0.038, 0.042), verts=bun)
        bmesh.ops.translate(bm2, vec=(0, 0.108, 1.428), verts=bun)
        add_prim(bun, "hair")
        pin = bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=8, radius1=0.0045, radius2=0.0038, depth=0.135)["verts"]
        bmesh.ops.rotate(bm2, matrix=Matrix.Rotation(math.pi * 0.5 - 0.22, 3, "Y"), verts=pin)
        bmesh.ops.translate(bm2, vec=(0, 0.118, 1.430), verts=pin)
        add_prim(pin, "crown")

    bm2.to_mesh(me)
    bm2.free()
    me.update()

    # 按高度平滑分配 Head -> HairRoot -> Chest 权重，让垂发与马尾在奔跑/御剑时飘逸跟随！
    vrm_hair.vertex_groups.clear()
    vg_head = vrm_hair.vertex_groups.new(name="Head")
    vg_hair = vrm_hair.vertex_groups.new(name="HairRoot")
    vg_chest = vrm_hair.vertex_groups.new(name="Chest")
    for bn in bone_names:
        if bn not in ("Head", "HairRoot", "Chest"):
            vrm_hair.vertex_groups.new(name=bn)
    for vi, v in enumerate(me.vertices):
        z = v.co.z
        y = v.co.y  # Blender +Y = 脑后
        if z > 1.44 or y < 0.05:
            vg_head.add([vi], 1.0, "REPLACE")
        elif z > 1.24:
            t = (1.44 - z) / 0.20
            vg_head.add([vi], 1.0 - 0.78 * t, "REPLACE")
            vg_hair.add([vi], 0.78 * t, "REPLACE")
        else:
            t = min(1.0, (1.24 - z) / 0.28)
            vg_hair.add([vi], 0.75 * (1.0 - 0.55 * t), "REPLACE")
            vg_chest.add([vi], 0.25 + 0.45 * t, "REPLACE")

    vrm_hair.name = part_name
    me.name = part_name
    vrm_hair.parent = arm_obj
    mod = vrm_hair.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    me.calc_loop_triangles()
    print(f"[vrm_retarget] {part_name} 构建完成（专业动漫发束）: tris={len(me.loop_triangles)}")
    return vrm_hair
