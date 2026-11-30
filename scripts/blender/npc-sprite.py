# 构建页“AR 实景”里站在店门口的 AI 店主：把 CC0 的角色模型（public/assets/chars/cyborg.glb）渲染成一个发光的全息人，
# 挥手的一段动作，24 帧，透明底，拼成一张横排的图（网页里用 CSS 一格一格地放）。
# 用法：blender -b --python scripts/blender/npc-sprite.py   → public/assets/fx/npc-holo.webp（24 × 200×360）
import bpy, os, math, sys
from mathutils import Vector
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TMP = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/npc'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'public/assets/chars/cyborg.glb'))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 16   # （没有显卡的环境里 EEVEE 起不来，用 Cycles）
sc.render.film_transparent = True; sc.render.resolution_x = 200; sc.render.resolution_y = 360
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'
# 全息材质：正对镜头的面几乎是透明的，边缘亮（菲涅尔），整体是琥珀色的光；再叠一层线框
holo = bpy.data.materials.new('holo'); holo.use_nodes = True; nt = holo.node_tree; nt.nodes.clear()
lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.35
em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (1.0, 0.78, 0.34, 1); em.inputs[1].default_value = 1.0
tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix = nt.nodes.new('ShaderNodeMixShader'); out = nt.nodes.new('ShaderNodeOutputMaterial')
mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[3].default_value = 0.16; mp.inputs[4].default_value = 0.95
nt.links.new(lw.outputs['Facing'], mp.inputs[0]); nt.links.new(mp.outputs[0], mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
try: holo.blend_method = 'BLEND'
except Exception: pass
try: holo.surface_render_method = 'BLENDED'
except Exception: pass
wire = bpy.data.materials.new('wire'); wire.use_nodes = True; wn = wire.node_tree; wn.nodes.clear()
we = wn.nodes.new('ShaderNodeEmission'); we.inputs[0].default_value = (1.0, 0.9, 0.6, 1); we.inputs[1].default_value = 3.0; wo = wn.nodes.new('ShaderNodeOutputMaterial'); wn.links.new(we.outputs[0], wo.inputs[0])
arm = None
for o in sc.objects:
    if o.type == 'ARMATURE': arm = o
    if o.type == 'MESH':
        hide = [i for i, m in enumerate(o.data.materials) if m and m.name.startswith('Blade')]
        for i in range(len(o.data.materials)): o.data.materials[i] = holo
        if hide:                                           # 刀不要
            for p in o.data.polygons:
                if p.material_index in hide: p.hide = True
act = bpy.data.actions.get('Wave') or next((a for a in bpy.data.actions if 'Wave' in a.name), None)
if arm and act:
    if not arm.animation_data: arm.animation_data_create()
    arm.animation_data.action = act
    try:
        if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
    except Exception: pass
f0, f1 = (act.frame_range if act else (1, 24))
# 取景按摆好姿势以后的实际大小来（骨骼带着缩放，原始的包围盒不准）
sc.frame_set(int((f0 + f1) / 2)); dg = bpy.context.evaluated_depsgraph_get()
lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for o in sc.objects:
    if o.type == 'MESH':
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        for v in me.vertices:
            w = ev.matrix_world @ v.co; lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        ev.to_mesh_clear()
c = (lo + hi) / 2; H = hi.z - lo.z
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = H * 1.16; sc.collection.objects.link(cam); sc.camera = cam
cam.location = c + Vector((H * 0.9, -H * 3, H * 0.15)); cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
os.makedirs(TMP, exist_ok=True)
for i in range(24):
    sc.frame_set(int(round(f0 + (f1 - f0) * i / 24))); sc.render.filepath = os.path.join(TMP, f'{i:02d}.png'); bpy.ops.render.render(write_still=True)
print('DONE', act.name if act else None, f0, f1)
