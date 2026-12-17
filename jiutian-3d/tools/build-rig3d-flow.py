"""Blender 5.3：从美术剖面、语义贴图与 60 Hz NLA 母架装配换装包。
--sample 只写 dist/models，永不覆盖生产版；--full 同时装配专属角色与四足包。
"""
import argparse
import json
from pathlib import Path
import struct
import sys
import bpy
import bmesh

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0,str(TOOLS))
sys.dont_write_bytecode = True
import v23_motion as motion
from v23_head import base, hair, jade
from v23_robe import clothes
from v23_surface import Part


def materials():
    image = bpy.data.images.load(str(TOOLS/'v23_atlas.png'))
    result = {}
    for name in ('face_npc','face','hair','crown','robe','boots','pants','armor','fur','cape'):
        mat = bpy.data.materials.new(name)
        mat.use_backface_culling = True
        mat['flowAtlas'] = 23
        tree = mat.node_tree
        tex = tree.nodes.new('ShaderNodeTexImage')
        if name=='face_npc':
            mat['flowAtlas']=24
            tex.image=bpy.data.images.load(str(TOOLS/'v23_faces.png'))
        else:
            tex.image = image
        tree.links.new(tex.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
        result[name] = mat
    return result


def hero():
    outfit = dict(zip(['P_body_base','P_hair_bun','P_head_h_cloth','P_a_long_wide',
                       'P_legs_l_cloth','P_feet_f_cloth'], [base(qingyun=True),hair(qingyun=True),jade(qingyun=True),*clothes()]))
    whole = Part()
    for part in outfit.values():
        whole.extend(part)
    outfit['P_char_hero'] = whole
    from v23_dasheng import dasheng
    outfit.update(dasheng())
    return outfit


def geometry_check(ob):
    bm = bmesh.new()
    try:
        bm.from_mesh(ob.data)
        if any(not e.is_manifold or not e.is_contiguous for e in bm.edges):
            raise ValueError(ob.name+': 边界或法线不连续')
        if any(f.calc_area()<1e-12 for f in bm.faces):
            raise ValueError(ob.name+': 退化面')
        if bm.calc_volume(signed=True)<=0:
            raise ValueError(ob.name+': 绕序翻转')
    finally:
        bm.free()


def export(path,arm,parts,animated):
    mats = materials()
    for name,part in parts.items():
        ob = part.mesh(name,arm,mats)
        geometry_check(ob)
    if animated:
        motion.animate(arm)
    path.parent.mkdir(parents=True,exist_ok=True)
    temp = path.with_suffix('.building.glb')
    bpy.ops.export_scene.gltf(filepath=str(temp),export_format='GLB',export_yup=True,
        export_skins=True,export_morph=animated,export_morph_normal=True,export_normals=True,export_extras=True,
        export_materials='EXPORT',export_image_format='AUTO',export_vertex_color='NONE',
        export_animations=animated,export_animation_mode='NLA_TRACKS',
        export_force_sampling=True,export_frame_step=1,export_optimize_animation_size=True,
        export_anim_single_armature=True,export_def_bones=False,export_rest_position_armature=True)
    with temp.open('rb') as fp:
        fp.seek(12)
        size,tag=struct.unpack('<I4s',fp.read(8))
        data=json.loads(fp.read(size))
    assert tag==b'JSON' and all(i['mimeType']=='image/png' for i in data['images'])
    assert {m['name'] for m in data['meshes']}==set(parts)
    assert all(len(skin['joints'])==len(arm.data.bones) for skin in data['skins'])
    if animated:
        assert {a['name'] for a in data['animations']}=={a[0] for a in motion.CLIPS}
    size=temp.stat().st_size
    print(f"[Flow] {path}: {len(parts)} meshes / {len(arm.data.bones)} bones / {size/1048576:.2f} MiB")
    if size>16*1048576:
        raise ValueError('超过 16 MiB 发布门限')
    temp.replace(path)


def main():
    ap=argparse.ArgumentParser()
    mode=ap.add_mutually_exclusive_group(required=True)
    mode.add_argument('--sample',action='store_true')
    mode.add_argument('--full',action='store_true')
    args=ap.parse_args(sys.argv[sys.argv.index('--')+1:])
    target=TOOLS.parent/('dist' if args.sample else 'assets')/'models'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    arm=motion.create_rig()
    parts=hero()
    if args.full:
        from v23_collection import collect
        collect(parts)
    export(target/'rig-hero.glb',arm,parts,True)
    if args.full:
        from v23_beast import wolf
        bpy.ops.wm.read_factory_settings(use_empty=True)
        arm, parts=wolf()
        export(target/'rig-beast.glb',arm,parts,False)


if __name__=='__main__':
    main()
