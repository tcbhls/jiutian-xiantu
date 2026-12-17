"""青云手办母架。Three 坐标建模，Blender 中烘焙为 8 条独立 60 Hz NLA 轨。"""

from math import cos, pi, sin, tau

import bpy
from mathutils import Euler, Matrix, Vector


FPS = 60
LEG_X = .132
SIDES = (("L", -1), ("R", 1))
XYZ = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
ZERO = (0, 0, 0)

# 名称、父级、关节与骨尾均按游戏的 +Y 朝上、+Z 向前约定。挂点不是变形骨。
BONES = [
    ("Root", None, ZERO, (0, .08, 0)),
    ("Hips", "Root", (0, .36, 0), (0, .44, 0)),
    ("Spine", "Hips", (0, .44, 0), (0, .54, 0)),
    ("Chest", "Spine", (0, .54, 0), (0, .65, 0)),
    ("Neck", "Chest", (0, .65, 0), (0, .692, .005)),
    ("Head", "Neck", (0, .692, .005), (0, 1.44, .005)),
    ("HairRoot", "Head", (0, 1.15, -.18), (0, .85, -.26)),
    ("BackSocket", "Chest", (0, .60, -.25), (0, .72, -.26)),
    ("Cape1", "Chest", (0, .68, -.17), (0, .46, -.20)),
    ("Cape2", "Cape1", (0, .46, -.20), (0, .22, -.22)),
    ("WaistSocketL", "Hips", (-.20, .40, 0), (-.22, .28, .02)),
    ("WaistSocketR", "Hips", (.20, .40, 0), (.22, .28, .02)),
]
for side, s in SIDES:
    x = s * LEG_X
    BONES.extend([
        ("Shoulder"+side, "Chest", (.08*s, .65, 0), (.17*s, .63, 0)),
        ("UpperArm"+side, "Shoulder"+side, (.18*s, .63, 0), (.24*s, .51, 0)),
        ("Forearm"+side, "UpperArm"+side, (.24*s, .51, 0), (.27*s, .40, .015)),
        ("Hand"+side, "Forearm"+side, (.27*s, .40, .015), (.29*s, .34, .025)),
        ("WeaponSocket"+side, "Hand"+side, (.29*s, .36, .03), (.29*s, .36, .14)),
        ("Thigh"+side, "Hips", (x, .34, 0), (x, .19, .005)),
        ("Shin"+side, "Thigh"+side, (x, .19, .005), (x, .075, -.005)),
        ("Foot"+side, "Shin"+side, (x, .075, -.005), (x, .025, .09)),
        ("Toe"+side, "Foot"+side, (x, .025, .09), (x, .018, .15)),
    ])
BONE_NAMES = [b[0] for b in BONES]


def create_rig():
    """调用方先清空场景；获得可直接挂 Armature 修改器的对象。"""
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = FPS, 1.0
    arm = bpy.data.objects.new("HeroRig", bpy.data.armatures.new("HeroRig"))
    scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = arm.data.edit_bones
    for name, parent, head, tail in BONES:
        bone = bones.new(name)
        bone.head, bone.tail = XYZ @ Vector(head), XYZ @ Vector(tail)
        bone.roll = 0
        bone.use_deform = "Socket" not in name
        if parent:
            bone.parent = bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


# 一周期十六个造型点：大腿前后摆角、膝盖屈曲角、靴底相对地面的俯仰角（弧度）。
# 前 1/4 周支撑，随后蹬地、折膝收脚、领膝、伸小腿、落跟。另一腿相差半周期。
# 单独控制靴底而不是让鞋头随两段骨骼累加翻转，足尖才不会倒插地面。
RUN = (
    (-.60, .18, -.18), (-.40, .28, -.06), (-.20, .44, 0), (.08, .36, .10),
    (.40, .41, .36), (.66, .58, .67), (.77, .83, .90), (.63, 1.18, 1.00),
    (.36, 1.41, .93), (-.02, 1.53, .70), (-.50, 1.46, .38), (-.94, 1.20, .19),
    (-1.12, .84, .02), (-1.11, .52, -.18), (-1, .26, -.32), (-.81, .14, -.29),
)
WALK = (
    (-.45, .09, -.15), (-.37, .13, -.08), (-.29, .20, -.03), (-.19, .23, 0),
    (-.10, .20, 0), (0, .20, 0), (.10, .20, .034), (.18, .25, .079),
    (.25, .30, .121), (.25, .45, .18), (.06, .77, .20), (-.26, 1.10, .16),
    (-.70, 1.30, .056), (-.79, .93, -.10), (-.71, .48, -.19), (-.59, .20, -.20),
)


def leg_angles(poses, u):
    """首尾相接的 Catmull-Rom；速度跨过步态循环边界时仍然连续。"""
    index = u * len(poses)
    i, t = int(index), index - int(index)
    points = (poses[j % len(poses)] for j in range(i-1, i+3))
    return tuple(b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*(b-c)+d-a)))
                 for a, b, c, d in zip(*points))


def sole_y(thigh, knee, boot):
    """按绑定姿势求足底最低点；只抬髋，不缩放腿骨。靴跟 z=-.093、靴尖 z=.15。"""
    shin = thigh + knee
    ankle = .34 - .15*cos(thigh) - .005*sin(thigh) - .115*cos(shin) + .010*sin(shin)
    return ankle - .075*cos(boot) - (.155 if boot > 0 else -.088)*sin(boot)


def stride(u, running):
    ph = tau * u
    swing = cos(ph + .25*pi)
    beat = sin(2*ph - .65)
    yaw = (.12 if running else .07) * swing
    lean = .16 if running else .055
    drag = .24 if running else .10
    rot = {
        "Hips": (0, -yaw, 0),
        "Spine": (.65*lean, .9*yaw, 0),
        "Chest": (.35*lean, 1.1*yaw, -.025*sin(ph)),
        "Neck": (-.4*lean, -.45*yaw, 0),
        "Head": (-.68*lean + .012*beat - (0 if running else .054), -.55*yaw, .023*sin(ph)),
        "HairRoot": (drag*(1+.30*beat), .055*swing, .064*sin(ph-.5)),
        "Cape1": (1.55*drag + .06*beat, 0, .04*swing),
        "Cape2": (.85*drag + .08*sin(2*ph-1.4), 0, 0),
    }
    ground = []
    for side, s in SIDES:
        thigh, knee, boot = leg_angles(RUN if running else WALK, u if s == 1 else u+.5)
        ground.append(sole_y(thigh, knee, boot))
        rot["Thigh"+side] = (thigh, 0, 0)
        rot["Shin"+side] = (knee, 0, 0)
        rot["Foot"+side] = (boot-thigh-knee, 0, 0)
        rot["Toe"+side] = (-.14*max(0, boot), 0, 0)
        rot["UpperArm"+side] = ((.73 if running else .40)*s*swing, 0, .075*s)
        rot["Forearm"+side] = ((-.58 if running else -.28) - .10*s*swing, 0, 0)
    # 行走保持支撑；跑步允许双脚同时腾空，压低落地后段而不让脚掌陷入地面。
    dy = .002 - min(ground)
    if running:
        dy = max(dy, .006 - .022*sin(2*ph))
    return rot, (0, dy, 0)


def idle(u):
    b = sin(tau*u)
    return {
        "Spine": (.012*b, 0, 0), "Chest": (.014*b, .014*b, 0),
        "Head": (-.064-.019*b, .018*b, .009*b),
        "UpperArmL": (.02*b, 0, -.015), "UpperArmR": (-.02*b, 0, .015),
        "ForearmL": (-.07, 0, 0), "ForearmR": (-.07, 0, 0),
        "HairRoot": (.04+.035*b, 0, .033*sin(tau*u-.45)),
        "Cape1": (.05+.03*b, 0, 0), "Cape2": (.032*sin(tau*u-.6), 0, 0),
    }, ZERO


def dash(u):
    b = .03*sin(tau*u)
    return {
        "Spine": (.24+b, 0, 0), "Chest": (.10, 0, 0),
        "Neck": (-.15, 0, 0), "Head": (-.16, 0, 0),
        "ThighR": (-1.10, 0, .04), "ShinR": (.69, 0, 0), "FootR": (.21, 0, 0),
        "ThighL": (.70, 0, -.04), "ShinL": (.55, 0, 0), "FootL": (-.55, 0, 0),
        "UpperArmR": (.93, 0, .28), "UpperArmL": (.93, 0, -.28),
        "ForearmR": (-.32, 0, 0), "ForearmL": (-.32, 0, 0),
        "HairRoot": (.55+b, 0, 0), "Cape1": (.72+b, 0, 0), "Cape2": (.34, 0, 0),
    }, (0, .018, 0)


def fly(u):
    b = sin(tau*u)
    return {
        "Spine": (.04, 0, 0), "Chest": (.02*b, 0, 0), "Head": (-.04, 0, 0),
        "ThighR": (-.22, 0, .05), "ShinR": (.30, 0, 0), "FootR": (-.08, 0, 0),
        "ThighL": (.18, 0, -.05), "ShinL": (.22, 0, 0), "FootL": (-.4, 0, 0),
        "UpperArmR": (.38+.05*b, 0, .35), "UpperArmL": (.38+.05*b, 0, -.35),
        "ForearmR": (-.25, 0, 0), "ForearmL": (-.25, 0, 0),
        "HairRoot": (.45+.07*b, 0, .03*cos(tau*u)),
        "Cape1": (.60+.08*b, 0, .04*cos(tau*u)), "Cape2": (.32+.08*sin(tau*u-.9), 0, 0),
    }, (0, .02+.013*b, 0)


def meditate(u):
    b = sin(tau*u)
    rot = {
        "Chest": (.02*b, 0, 0), "Head": (.08, 0, 0),
        "HairRoot": (.035+.018*b, 0, 0), "Cape1": (.12, 0, 0), "Cape2": (.4, 0, 0),
    }
    for side, s in SIDES:
        rot["Thigh"+side] = (-1.45, .54*s, 0)
        rot["Shin"+side] = (1.75, 0, -.74*s)
        # 盘腿时有三轴复合旋转，不能直接做欧拉角相减；让靴底水平，靴尖略向内收。
        leg = Euler(rot["Thigh"+side]).to_matrix() @ Euler(rot["Shin"+side]).to_matrix()
        rot["Foot"+side] = (leg.transposed() @ Euler((0, -.62*s, 0)).to_matrix()).to_euler()
        rot["UpperArm"+side] = (-.18, 0, -.05*s)
        rot["Forearm"+side] = (-.95, 0, -.65*s)
    return rot, (0, -.133+.005*b, 0)


def hit(u):
    k = sin(pi*u) * (1-u)*1.72
    return {
        "Spine": (-.24*k, 0, 0), "Chest": (-.11*k, 0, 0), "Head": (-.13*k, 0, 0),
        "UpperArmR": (-.18*k, 0, .5*k), "UpperArmL": (-.18*k, 0, -.5*k),
        "ThighR": (.14*k, 0, 0), "ThighL": (-.24*k, 0, 0),
        "ShinL": (.34*k, 0, 0), "FootL": (-.10*k, 0, 0), "FootR": (-.14*k, 0, 0),
        "HairRoot": (.27*k, 0, 0), "Cape1": (.2*k, 0, 0),
    }, (0, 0, -.04*k)


def death(u):
    # actors.js 已控制身体绕根节点后仰，这里仅做关节放松。
    k = 1 - max(0, 1-1.25*u)**2
    return {
        "Spine": (-.12*k, 0, 0), "Chest": (-.06*k, 0, 0), "Head": (0, .35*k, 0),
        "UpperArmR": (-.2*k, 0, 1.05*k), "UpperArmL": (-.15*k, 0, -1.15*k),
        "ThighR": (-.25*k, 0, .12*k), "ThighL": (.10*k, 0, -.08*k),
        "ShinR": (.45*k, 0, 0), "ShinL": (.18*k, 0, 0),
    }, (0, -.06*k, 0)


CLIPS = (
    ("Idle", 120, idle), ("Walk", 60, lambda u: stride(u, False)),
    ("Run", 36, lambda u: stride(u, True)), ("Dash", 24, dash),
    ("Fly", 120, fly), ("Meditate", 120, meditate),
    ("Hit", 21, hit), ("Death", 60, death),
)


def animate(arm):
    """NLA_TRACKS 导出；仅髋部写位移，所有动作共享同一组静止骨长和挂点。"""
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 0, max(n for _, n, _ in CLIPS)
    anim = arm.animation_data_create()
    # 游戏坐标换到每根骨自身的绑定坐标，不改变蒙皮或父级朝向。
    basis = {b.name: b.matrix_local.to_3x3().inverted() @ XYZ for b in arm.data.bones}
    axes = {k: v.to_quaternion() for k, v in basis.items()}
    pb = arm.pose.bones
    channels = sorted({bone for _, _, sample in CLIPS for bone in sample(0)[0]})
    for b in pb:
        b.rotation_mode = "QUATERNION"
    for name, frames, sample in CLIPS:
        action = bpy.data.actions.new(name)
        anim.action = action
        for frame in range(frames+1):
            rotations, offset = sample(frame/frames)
            for key in channels:
                # 缺省骨也写入零姿势，防止切换 NLA 条带时继承上条动作的姿态。
                if key not in rotations and frame not in (0, frames):
                    continue
                angles = rotations.get(key, ZERO)
                q = axes[key]
                pb[key].rotation_quaternion = q @ Euler(angles, "XYZ").to_quaternion() @ q.inverted()
                pb[key].keyframe_insert("rotation_quaternion", frame=frame)
            pb["Hips"].location = basis["Hips"] @ Vector(offset)
            pb["Hips"].keyframe_insert("location", frame=frame)
        track = anim.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, action)
        strip.name = name
        strip.extrapolation = "NOTHING"
        anim.action = None
        for b in pb:
            b.matrix_basis = Matrix.Identity(4)
    scene.frame_set(0)
